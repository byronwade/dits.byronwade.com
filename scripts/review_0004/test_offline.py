"""Deterministic, software-only adversarial checks. No experiment, approvals or time sampling."""
from fractions import Fraction as R
import hashlib
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parent))
import planning
import recovery
import residency
import secondary as second
import windows_clock


class Lineage(unittest.TestCase):
    def test_matches(self):
        result = planning.lineage()
        self.assertEqual(result["same_arm_uses"], 9)
        self.assertEqual([len(x["controls"]) for x in result["matches"]], [4]*6)
        self.assertEqual([x["length"] for x in result["matches"]],
                         [65535, 65536, 65537, 262143, 262144, 262145])
        for item in result["matches"]:
            self.assertEqual(len(set(item["ff_offsets"])), 4)
            self.assertTrue(item["original"].startswith("tail-tail-32-"))
            self.assertLess(item["length"], result["longest_zero_control"])

    def test_launch_count(self):
        d = planning.schedule_counts()
        self.assertEqual(d["launches_for_both"], 2*16*6*680)
        self.assertEqual(d["decisions"], 77376)
        self.assertEqual(d["logical_pairs"], 73020)
        self.assertEqual(d["registered_evaluations"], 855024)
        self.assertEqual(d["with_tail_unchanged"], 855840)
        self.assertEqual(d["index_draws_per_reader"], 409600000)

    def test_raw_repeat_bounds(self):
        # Derive per case instead of multiplying the schedule in planning.
        import math
        repeats = 0
        for length in (32768, 262145, 2097151, 12582929):
            for op in "AOIDAOID":
                change = int(op in "AI")-int(op == "D")
                size = 2*length + change*math.ceil(length/1024)
                repeats += min(256, (8388608+size-1)//size)
        self.assertEqual(10*96*repeats, planning.schedule_counts()["raw_iterations"])


class Secondary(unittest.TestCase):
    def test_weighted_hierarchy(self):
        rows = [dict(group=0, root=g, size=0, rep=0, forecast=f) for g, f in [(1, 0), (1, 1), (2, 0)]]
        self.assertEqual(second.weights(rows), [R(1, 4), R(1, 4), R(1, 2)])
        with self.assertRaises(ValueError):
            second.weights(rows + rows[:1])

    def test_costs(self):
        self.assertEqual([second.decision_bytes(k) for k in second.MODELS], [49, 58, 66])
        self.assertEqual(second.decision_bytes("Full", uses=None), 48)
        self.assertEqual(second.decision_bytes("Full", uses=1), 17520)
        self.assertTrue(all(second.decision_bytes(a) == 0 for a in second.ARMS))

    def test_break_even(self):
        for model_bytes in (1, 2, 37, 496):
            for units in (R(-1), R(48), R(49), R(491, 10), R(53), R(200)):
                answer = next((j for j in range(1, model_bytes+1)
                               if 48+(model_bytes-1)//j+1 < units), None)
                self.assertEqual(second.lifetime(units/5, R(1, 5), model_bytes), answer)
        with self.assertRaises(ValueError):
            second.lifetime(10, 0, 1)

    def test_ties(self):
        self.assertEqual([second.classify(R(n, 1000)) for n in (-6, -5, 0, 5, 6)],
                         ["fixed", "tie", "tie", "tie", "CDC"])
        for value in (-1.3, -0.001, 0, .1, 1/1024, 3/1024, 11.25):
            self.assertEqual(second.units(value), round(R(float(value))*10**9))

    def test_discrete_no_tolerance(self):
        cmp = second.Comparisons()
        for a, b in [(1, True), ("tie", "CDC"), ("1/4", "1/5"), (2, 2.0),
                     ({"test": 0}, {}), (["A"], []), (float("nan"), 0.0)]:
            with self.assertRaises(ValueError):
                cmp.check(a, b, "invalid")

    def test_float_boundary_and_alert_preservation(self):
        cmp = second.Comparisons()
        cmp.check(0., 1e-9, "endpoint")
        with self.assertRaises(ValueError):
            cmp.check(0., 1.01e-9, "score")
        cmp.check(0., 1.01e-9, "fixture/condition")
        self.assertEqual([a["field"] for a in cmp.alerts], ["score", "fixture/condition"])

    def test_price_and_choice_robustness(self):
        moments = {}
        for op, loss in (("I", 5), ("D", 7)):
            moments[op] = {k: dict.fromkeys(second.ARMS, R(0)) for k in second.FIELDS}
            moments[op]["loss"].update({arm: R(loss) for arm in second.ARMS})
            moments[op]["inv"].update({arm: R(1, 1000) for arm in second.ARMS})
            moments[op]["meta"]["F64"] = R(2, 5)
            moments[op]["loss"]["F64"] = R(loss) + (R(-1, 10) if op == "I" else R(3, 10))
            moments[op]["reuse"]["F64"] = R(7, 10)
        lock = {"scores": {k: [0.0]*12 for k in second.MODELS},
                "choices": {"Full": "C64", "Size": "C64", "Forecast": "C64", "for_size": "C16"}}
        row = dict(name="invented", panel="excluded", forecast="Shift", root=1, n=1000,
                   rep="none", group="none", size=1000, vector=[])
        result = second.derive(row, moments, second.MODELS, "tie", lock)
        self.assertEqual(len(result["sensitivity"]), 24)
        self.assertEqual(result["metadata_break_even"]["F64"], "183/200")
        self.assertEqual(result["misspecification"]["I"]["F64"], "-33/500")
        self.assertTrue(result["matched"]["64"]["conflict"])
        self.assertIn("F64", result["rank_reversals"]["0:1024:modeled"])
        lock["choices"]["Size"] = "F64"
        with self.assertRaises(ValueError):
            second.derive(row, moments, second.MODELS, "tie", lock)


class Scheduler(unittest.TestCase):
    def test_examples(self):
        self.assertEqual(residency.known_answers(), dict(compute=100, preempted=45,
                         blocked=0, handover=74, **{"recycled-thread": 5}))

    def test_loss_and_ambiguity(self):
        base = dict(start=0, stop=8, hz=3, accepted={1}, switches=[(-1, 0, 1), (9, 1, 0)], interrupted=[])
        self.assertEqual(residency.estimate(**base)["on_cpu_ns"], R(8_000_000_000, 3))
        for override in (dict(loss=1), dict(complete=False), dict(stop=20), dict(start=-2),
                         dict(accepted=set()), dict(hz=0), dict(interrupted=[(1, 0)]),
                         dict(switches=[(0, 0, 1), (8, 2, 0)]),
                         dict(switches=[(0, 0, 1), (0, 1, 2), (8, 2, 0)])):
            with self.assertRaises(ValueError):
                residency.estimate(**(base | override))

    def test_integer_enumeration(self):
        switches = [(-1, 0, "a"), (2, "a", "b"), (4, "b", 0), (6, 0, "a"), (10, "a", 0)]
        for i in range(9):
            for j in range(i + 1, 11):
                value = residency.estimate(start=0, stop=10, hz=3, switches=switches,
                                           accepted={"a"}, interrupted=[(i, j), (1, 3)])
                self.assertEqual(value["on_cpu_ticks"], len({0, 1, 6, 7, 8, 9}-set(range(i, j))-{1, 2}))

    def test_clock_detects_wall_proxy(self):
        rows = []
        choices = windows_clock.CONDITIONS
        for i in range(7):
            for count, wait in choices[i % 6:]+choices[:i % 6]:
                wall = 50_000_000 if wait else 1+count
                rows.append(dict(count=count, wait=wait, sum=count*(count-1)//2, elapsed_ns=wall,
                                 process_cycles=wall, thread_cycles=wall, process_ns=0, thread_ns=0))
        result = windows_clock.validate(dict(rows=rows, positive_steps_ns=[1]*12, busy_process_ns=101))
        self.assertFalse(result["passed"])
        self.assertFalse(result["checks"]["thread_cycles_wait"])


class Recovery(unittest.TestCase):
    def test_no_primary_fallback(self):
        with TemporaryDirectory() as name:
            folder = Path(name).resolve()
            with self.assertRaises(FileNotFoundError):
                recovery.Evidence(folder)
            (folder/"receipt.json").write_bytes(b"untrusted")
            with self.assertRaises(ValueError):
                recovery.Evidence(folder)

    def test_lost_or_ambiguous_ledger(self):
        with TemporaryDirectory() as name:
            folder = Path(name).resolve()
            checker = recovery.Evidence.__new__(recovery.Evidence)
            checker.ledger_sha = "0"*64
            with self.assertRaises(ValueError):
                checker.read(folder)
            (folder/"assisted.sqlite").write_bytes(b"not a ledger")
            with self.assertRaisesRegex(ValueError, "digest"):
                checker.read(folder)
            (folder/"assisted.sqlite-wal").write_bytes(b"")
            with self.assertRaisesRegex(ValueError, "sidecar"):
                checker.read(folder)

    def test_object_corruption(self):
        checker = recovery.Evidence.__new__(recovery.Evidence)
        data = b'{"excluded":true}'
        key = hashlib.sha256(data).hexdigest()
        checker.objects = {key: data}
        ref = dict(id="sha256:"+key, sha256=key, locator="objects/"+key[:2]+"/"+key,
                   access="protected-local", bytes=len(data))
        self.assertEqual(checker.data(ref), data)
        for override in (dict(id="x"), dict(access="git"), dict(locator="../x"), dict(bytes=0)):
            with self.assertRaises(ValueError):
                checker.data(ref | override)
        checker.objects[key] = data[:-1] + b"x"
        with self.assertRaises(ValueError):
            checker.data(ref)

    def test_malformed_compression(self):
        sample = zlib.compress(json.dumps({"software": True}).encode())
        self.assertTrue(json.loads(recovery.unpack(sample))["software"])
        for value in (sample[:-1], sample+b"x"):
            with self.assertRaises(ValueError):
                recovery.unpack(value)


if __name__ == "__main__":
    unittest.main(verbosity=2)
