"""Finite phase resource metering. No provider or research dependencies."""
from __future__ import annotations

import ctypes as ct
import os
import time

import psutil
from publication.records import require

# Windows SDK winnt.h. Use pointer-sized working sets and affinity on Win64.
DWORD, SIZE, LARGE = ct.c_uint32, ct.c_size_t, ct.c_int64


class _Basic(ct.Structure):
    _fields_ = [("process_time", LARGE), ("job_time", LARGE), ("flags", DWORD),
                ("min_working_set", SIZE), ("max_working_set", SIZE), ("active_limit", DWORD),
                ("affinity", SIZE), ("priority", DWORD), ("scheduling", DWORD)]


class _Limits(ct.Structure):
    _fields_ = [("basic", _Basic), ("io", ct.c_uint64*6), ("process_memory", SIZE),
                ("job_memory", SIZE), ("peak_process", SIZE), ("peak_job", SIZE)]


class _Totals(ct.Structure):
    _fields_ = [("user", LARGE), ("kernel", LARGE), ("period_user", LARGE), ("period_kernel", LARGE),
                ("faults", DWORD), ("processes", DWORD), ("active", DWORD), ("terminated", DWORD)]


class WindowsJob:
    """Uninheritable, unnamed, closed on every exit. The worker waits for stdin before loading inputs."""
    def __init__(self, child, core, limits):
        from ctypes import wintypes as w
        self.kernel = ct.WinDLL("kernel32", use_last_error=True)
        self.bind("CreateJobObjectW", w.HANDLE, w.LPVOID, w.LPCWSTR)
        self.bind("CloseHandle", w.BOOL, w.HANDLE)
        self.bind("SetInformationJobObject", w.BOOL, w.HANDLE, ct.c_int, w.LPVOID, DWORD)
        self.bind("QueryInformationJobObject", w.BOOL, w.HANDLE, ct.c_int, w.LPVOID, DWORD, w.LPVOID)
        self.bind("AssignProcessToJobObject", w.BOOL, w.HANDLE, w.HANDLE)
        self.handle = self.call("CreateJobObjectW", None, None)
        try:
            require(0 <= core < ct.sizeof(SIZE)*8, "unsupported processor group")
            info = _Limits()
            # Kill on close, aggregate committed memory, processor mask, total user time.
            info.basic.flags = 0x2000 | 0x0200 | 0x0010 | 0x0004
            info.job_memory = limits["ram_bytes"]
            info.basic.affinity = 1 << core
            info.basic.job_time = limits["core_seconds"]*10_000_000
            self.call("SetInformationJobObject", self.handle, 9, ct.byref(info), ct.sizeof(info))
            self.call("AssignProcessToJobObject", self.handle, int(child._handle))
            check = self.query(9, _Limits())
            require(check.basic.flags & info.basic.flags == info.basic.flags and
                    check.job_memory == info.job_memory and check.basic.affinity == info.basic.affinity,
                    "host failed to install job limits")
        except BaseException:
            self.close()
            raise

    def bind(self, name, result, *args):
        fn = getattr(self.kernel, name)
        fn.argtypes, fn.restype = args, result

    def call(self, name, *args):
        value = getattr(self.kernel, name)(*args)
        if not value:
            raise ct.WinError(ct.get_last_error())
        return value

    def query(self, item, instance):
        self.call("QueryInformationJobObject", self.handle, item, ct.byref(instance), ct.sizeof(instance), None)
        return instance

    def snapshot(self):
        current, info = self.query(1, _Totals()), self.query(9, _Limits())
        return dict(tree_cpu_ns=(current.user+current.kernel)*100,
                    tree_peak_commit_bytes=info.peak_job, processes=current.processes,
                    active=current.active, tree_io_write_bytes=info.io[4],
                    enforcement="Windows Job Object and lease watchdog")

    def close(self):
        if self.handle is not None:
            self.call("CloseHandle", self.handle)
            self.handle = None


class Meter:
    def __init__(self, child, core, limits):
        self.start = time.monotonic_ns()
        self.process = psutil.Process(child.pid)
        self.data = dict(observed_rss_peak_bytes=0, tree_cpu_ns=0, enforcement="affinity and sampled watchdog")
        self.limits = limits
        self.job = None
        self.process.cpu_affinity([core])
        require(self.process.cpu_affinity() == [core], "enforce one CPU")
        if os.name == "nt":
            self.job = WindowsJob(child, core, limits)

    def check(self):
        if self.job:
            self.data.update(self.job.snapshot())
        try:
            rss, cpu = 0, 0
            for proc in (self.process, *self.process.children(recursive=True)):
                try:
                    rss += proc.memory_info().rss
                    times = proc.cpu_times()
                    cpu += round((times.user+times.system)*1e9)
                except psutil.NoSuchProcess:
                    continue
            self.data["observed_rss_peak_bytes"] = max(rss, self.data["observed_rss_peak_bytes"])
            if not self.job:
                self.data["tree_cpu_ns"] = max(cpu, self.data["tree_cpu_ns"])
        except psutil.NoSuchProcess:
            pass
        if self.peak >= self.limits["ram_bytes"]:
            return "memory ceiling"
        if self.data["tree_cpu_ns"] >= self.limits["core_seconds"]*10**9:
            return "CPU ceiling"
        if time.monotonic_ns()-self.start >= self.limits["wall_seconds"]*10**9:
            return "wall ceiling"
        return None

    @property
    def peak(self):
        return max(self.data["observed_rss_peak_bytes"], self.data.get("tree_peak_commit_bytes", 0))

    def close(self):
        if self.job:
            try:
                self.data.update(self.job.snapshot())
            finally:
                self.job.close()
