"""Negative controls and independent decisions from invented tables, never study measurements."""
from __future__ import annotations

import unittest
from unittest.mock import patch

import numpy as np

from publication import records as r
from .lab import corpus as src, independent, inference, inventory, recheck, scoring, timecheck, timing

DOMAIN = "EXCLUDED-SOFTWARE-TABLES"


def made_up(group, root, value):
    return dict(group=group, root=root, size=111, rep="invented", forecast="artificial",
                truth="tie", contrasts={name: value for name in inference.CONTRASTS})


class IndependentTests(unittest.TestCase):
    def test_clock_units_are_not_evidence_of_resolution(self):
        with patch.object(timing.time, "process_time_ns", side_effect=[15625000*i for i in range(7)]):
            calibration = timing.clock_calibration()
        self.assertGreaterEqual(calibration["tick_ns"], 15625000)
        self.assertFalse(timing.section_bounds(140625000, calibration["tick_ns"])["resolved"])
        with patch.object(timing.time, "process_time_ns", side_effect=[14, 15, 12]):
            self.assertRaises(r.Invalid, timing.clock_calibration)

    def test_second_timing_schedule_and_precision(self):
        layout = timecheck.design()
        self.assertEqual(len(layout), 680)
        with patch.object(src, "ID", DOMAIN), patch.object(independent, "NAMESPACE", DOMAIN):
            replay = list(timecheck.sequence(layout))
            self.assertEqual(len(replay), 65280)
            self.assertEqual(replay, list(map(list, timing.process_order(layout))))
        count = 256
        raw = dict(policy="Full", arm="C64", forecast="Append", batch=1, warmup=False, iterations=count,
                   bytes=9000, cpu=1010, wall=3000, selector_cpu=900, selector_wall=1800, duration=4900,
                   peak=3, read_ns=20, load_ns=72, transfer_bytes=0, read_bytes=4100, decision_bytes=48,
                   bytes_per_second=9000*count*1e9/3000, ranges=[[0, 4100]], tick_ns=100, resolved=False, logical_seeks=1,
                   selector_traced_peak=5, clock_bounds=dict(full_step=timing.section_bounds(1010, 100, 2),
                                                           selector=timing.section_bounds(900, 100)))
        args = ("C64", 9000, 4100, 1, "Append", "Full")
        timecheck.check_batch(raw, *args)
        for field, value in (("resolved", True), ("iterations", 255), ("transfer_bytes", 1), ("cpu", -1),
                             ("decision_bytes", 47), ("read_bytes", 4101), ("batch", 0)):
            self.assertRaises(r.Invalid, timecheck.check_batch, {**raw, field: value}, *args)

    def test_independent_timing_omissions_and_memory_gate(self):
        def sample(cpu, peak=100):
            return dict(cpu=cpu, wall=1.1, selector_cpu=.05, peak=peak, bytes=7021, resolved=True)
        rows = [dict(group="fictional", root=k, size=912, rep="toy", forecast="Z", op="Z",
                     policies={"Full": sample(1.05), "C64": sample(1.)}) for k in ("800", "801")]
        self.assertEqual(timecheck.gates(rows, "C64"), timing.gates(rows))
        self.assertEqual(timecheck.repeat(rows, "C64")["F"], "supported")
        rows[0]["policies"]["Full"]["peak"] += 16*1024**2 + 1
        self.assertEqual(timecheck.repeat(rows, "C64")["F"], "inconclusive")
        rows[1]["policies"]["Full"]["peak"] += 16*1024**2 + 1
        self.assertEqual(timecheck.repeat(rows, "C64")["F"], "refuted")

    def test_second_enumeration_matches_recipe(self):
        catalog = {name: {"size": 111} for name in src.MEDIA}
        self.assertEqual(recheck.allocation(catalog), {key: x.panel for key, x in inventory.design(catalog).items()})
        self.assertEqual(recheck.COMPARISONS, inference.CONTRASTS)

    def test_tail_thresholds_and_omissions_on_fabricated_signs_only(self):
        rows = [{"root": f.root, "n": f.size, "offset": k, "append": k == f.size,
                 "predicted": 1, "observed": 1, "applicable": False, "identity": None}
                for f in src.tail_members() for k in (0, f.size//2, f.size-1, f.size)]
        def compare():
            first, second = scoring.tail_test(rows), recheck.boundary(rows)
            self.assertEqual(first, second)
            return first
        self.assertEqual(compare()["identity"], "untested")
        rows[3].update(applicable=True, identity=True)
        self.assertEqual(compare()["T"], "supported")
        self.assertEqual([s["target"] for s in compare()["panels"].values()], [365, 23])
        rows[3]["identity"] = False
        self.assertEqual(compare()["T"], "refuted")
        rows[3]["identity"] = True
        rows[-1]["observed"] = -1
        self.assertEqual(compare()["T"], "inconclusive")
        rows[0]["offset"] += 9
        for calculate in (scoring.tail_test, recheck.boundary):
            self.assertRaises(r.Invalid, calculate, rows)

    def test_independent_nested_weights_and_omission_reversal(self):
        rows = [made_up("made-up", "701", "1"), made_up("made-up", "702", "-1/3")]
        rows.extend([dict(rows[0], forecast="fake-b"), dict(rows[0], rep="fake-wrapped")])
        checked = recheck.transfer(rows)
        self.assertEqual(checked, scoring.transfers(list(reversed(rows))))
        self.assertEqual(checked["G"], "inconclusive")
        self.assertEqual(checked["contrasts"]["C4"]["value"], "1/3")
        self.assertRaises(r.Invalid, recheck.transfer, rows+rows[:1])

    def test_all_64000_draws_and_ranks_in_a_disjoint_domain(self):
        # Numbers in a spreadsheet, no source files or registered PRNG stream.
        arrays = [np.arange(16*16, dtype=float).reshape(16, 16)/(200+i) for i in range(5)]
        with patch.object(src, "ID", DOMAIN), patch.object(independent, "NAMESPACE", DOMAIN):
            primary = inference.intervals(arrays, "software-precision")
            replica = recheck.draw(arrays, "software-precision", lambda: None)
        self.assertEqual(primary[-1], replica[-1])
        for x, y in zip(primary[:-1], replica[:-1], strict=True):
            np.testing.assert_allclose(x, y, atol=1e-9, rtol=0)

    def test_classification_disagreement_overrides_float_tolerance(self):
        self.assertLess(inference.difference({"a": 1.0}, {"a": 1.0+5e-10}), 1e-9)
        self.assertRaises(r.Invalid, inference.difference, {"claim": "supported"}, {"claim": "inconclusive"})
        self.assertRaises(r.Invalid, inference.difference, True, 1)
        self.assertRaises(r.Invalid, inference.difference, "1/2", "2/4")
        self.assertRaises(r.Invalid, inference.difference, 1.0, 1.00001)
        self.assertRaises(r.Invalid, inference.difference, float("nan"), float("nan"))
        self.assertRaises(r.Invalid, recheck.confirm, [])
