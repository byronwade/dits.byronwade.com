"""Local software loads only. No lab phase, corpus, provider or user data."""
import os
import subprocess
import sys
import time
import unittest
from unittest.mock import patch

import psutil

from publication import records as r
from . import adaptive
from .lab import registration, resources


class ResourceTests(unittest.TestCase):
    def setUp(self):
        if not hasattr(psutil.Process(), "cpu_affinity"):
            self.skipTest("no process affinity support on host")
        self.core = psutil.Process().cpu_affinity()[0]
        self.limits = dict(registration.limits("tail"), wall_seconds=9, core_seconds=6, ram_bytes=384*1024**2)

    def process(self, code, ram=None):
        child = subprocess.Popen([sys.executable, "-B", "-I", "-c", "input()\n"+code],
                                 env=adaptive.child_env(), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                 stderr=subprocess.DEVNULL)
        def finish():
            if child.poll() is None:
                child.kill()
                child.wait()
            child.stdin.close()
            child.stdout.close()
        self.addCleanup(finish)
        limits = dict(self.limits, ram_bytes=ram) if ram else self.limits
        meter = resources.Meter(child, self.core, limits)
        self.addCleanup(meter.close)
        self.assertIsNone(meter.check())
        self.assertEqual(meter.process.cpu_affinity(), [self.core])
        child.stdin.write(b"go\n")
        child.stdin.close()
        return child, meter

    def test_meter_captures_subprocess_and_holds_no_provider_credentials(self):
        child, meter = self.process(
            "import os, sys, subprocess, time\n"
            "assert not any('API_KEY' in k for k in os.environ)\n"
            "subprocess.run([sys.executable, '-I', '-c', 'x=bytearray(24000000); sum(x)'], check=True)\n"
            "time.sleep(.12)")
        while child.poll() is None:
            self.assertIsNone(meter.check())
            time.sleep(.03)
        self.assertEqual(child.returncode, 0)
        self.assertIsNone(meter.check())
        self.assertGreater(meter.peak, 1024**2)
        if os.name == "nt":
            self.assertEqual(meter.data["processes"], 2)
            self.assertGreater(meter.data["tree_cpu_ns"], 0)
            self.assertGreater(meter.data["tree_peak_commit_bytes"], 24_000_000)
        print("software-only process guard", meter.data)

    @unittest.skipUnless(os.name == "nt", "Windows Job Objects")
    def test_kernel_refuses_commit_over_private_limit_and_terminates_on_close(self):
        child, meter = self.process(
            "try:\n x=bytearray(96*1024**2)\nexcept MemoryError:\n print('DENIED', flush=True)\n",
            ram=64*1024**2)
        self.assertEqual(child.wait(6), 0)
        self.assertEqual(child.stdout.read().strip(), b"DENIED")
        # Windows can report exit code zero for termination on last-handle close.
        # Prove the worker was live and never reached its completion marker.
        other, watch = self.process("import time\nprint('LIVE', flush=True)\ntime.sleep(60)\nprint('DONE')")
        self.assertEqual(other.stdout.readline().strip(), b"LIVE")
        self.assertIsNone(other.poll())
        watch.close()
        other.wait(4)
        self.assertEqual(other.stdout.read(), b"")

    def test_clock_and_memory_watchdog_and_cumulative_ledger(self):
        child, meter = self.process("import time\ntime.sleep(60)")
        self.limits["wall_seconds"] = 0
        self.assertEqual(meter.check(), "wall ceiling")
        self.limits["ram_bytes"] = 1
        self.assertEqual(meter.check(), "memory ceiling")
        self.limits.update(wall_seconds=9, ram_bytes=384*1024**2, core_seconds=0)
        self.assertEqual(meter.check(), "CPU ceiling")
        record = adaptive.usage_record(.2, 20, 1024, {"tree_cpu_ns": 1_300_000_000})
        self.assertEqual((record["wall_seconds"], record["core_seconds"]), (1, 2))
        with patch.object(adaptive, "resources", return_value=[("tail", record)]):
            caps = adaptive.remaining(None, "tail", registration.limits("tail"))
            self.assertEqual(caps["core_seconds"], 7198)
            self.assertEqual(caps["storage_bytes"], 4*1024**3-1024)
            self.assertRaises(r.Invalid, adaptive.remaining, None, "tail", dict(caps, core_seconds=2))
