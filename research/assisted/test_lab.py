"""Software-only invariants. No registered draw, sealed panel, calibration or timing run."""
from copy import deepcopy
from fractions import Fraction as Q
import hashlib
import unittest
from unittest.mock import Mock, patch

from publication import records as r
from .lab import corpus as c, independent as check, measure as lab
from .lab import exact, inference, model as m, reviewer, scoring as s


class TestLab(unittest.TestCase):
    def test_two_readers_on_handwritten_fixture(self):
        # An invented two-symbol store, with stub byte identities. No DITS measurement.
        x = b"x"*4096
        y = x+b"y"*8192
        def fake(arm, data, alternate=False):
            self.assertTrue(alternate)
            digest = lambda b: hashlib.sha256(b).hexdigest()
            return dict(blake3=digest(data), cuts=[[i, len(data[i:i+4096]), digest(data[i:i+4096])]
                                                   for i in range(0, len(data), 4096)])
        probe = Mock(cut=fake)
        edit = c.Edit("A", 8192, len(x))
        raw, stats = lab.measure(x, y, "F4", edit, fake("F4", x, True), fake("F4", y, True))
        self.assertEqual((stats["R"], stats["Q"], stats["new_duplicates"]), (4096, 4096, 4096))
        self.assertEqual(check.verify(probe, "F4", x, y, edit, raw, stats), stats)
        faults = [lambda d: d["payload_map"].pop(), lambda d: d["references"][0].clear(),
                  lambda d: d["x"]["cuts"][0].__setitem__(2, "0"*64),
                  lambda d: d["x"]["cuts"][0].__setitem__(0, 1),
                  lambda d: d["y"]["cuts"][0].__setitem__(1, 4)]
        for fault in faults:
            bad = deepcopy(raw)
            fault(bad)
            self.assertRaises(r.Invalid, check.verify, probe, "F4", x, y, edit, bad, stats)
        self.assertRaises(r.Invalid, check.verify, probe, "F4", x, y, edit, raw, dict(stats, R=0))

    def test_seam_records_survive_json_and_independent_comparison(self):
        # Exercise the record contracts with manual bytes and SHA-256 stubs,
        # without drawing any DITS source or invoking either Rust reader.
        def cut(arm, data, alternate=False):
            def stub(value):
                return hashlib.sha256(value).hexdigest()
            return dict(blake3=stub(data), cuts=[[i, len(data[i:i+4096]), stub(data[i:i+4096])]
                                                for i in range(0, len(data), 4096)])
        x = b"abcd"*3000
        for e, left, right in [(c.Edit("R", len(x), 0, 1), x, x[:10]+b"new"+x[230:]),
                               (c.Edit("U", 0, 0), b"", b""),
                               (c.Edit("U", 0, 0), x, x),
                               (c.Edit("O", 1, 4096), x, x[:4096]+b"!"+x[4097:]),
                               (c.Edit("I", 2, 8192), x, x[:8192]+b"?!"+x[8192:]),
                               (c.Edit("D", 4096, 0), x, x[4096:])]:
            with self.subTest(operation=e.op):
                raw, stats = lab.measure(left, right, "F4", e, cut("F4", left), cut("F4", right))
                self.assertEqual(check.verify(Mock(cut=cut), "F4", left, right, e, raw, stats),
                                 r.parse(r.encode(stats)))

    def test_dimensions_reference_statistics_and_decision_precision(self):
        for body in [b"software " * 15, b"byte-code fixture" * 4811]:
            v = m.inputs(body)
            self.assertEqual(len(v), 25)
            self.assertLessEqual(max(abs(a-b) for a, b in zip(check.features(body), v, strict=True)), 1e-12)
            self.assertEqual(len(m.design(v, "Shift", "Full")), 155)
            self.assertEqual(len(m.design(v, "Balanced", "Size")), 83)
            slices = m.ranges(len(body))
            self.assertLessEqual(sum(k for _, k in slices), 65536)
            self.assertTrue(all(a+n <= b for (a, n), (b, _) in zip(slices, slices[1:])))
        self.assertEqual(m.label(Q(1, 200)), "tie")
        self.assertEqual(m.label(Q(-1, 200)), "tie")
        self.assertEqual(m.best([1]*12), "C64")
        self.assertEqual(m.stored_size(65536), "C16")
        self.assertEqual(m.stored_size(10485761), "C256")
        self.assertEqual(m.charge("C64"), 0)
        self.assertEqual(m.charge("Forecast"), 49)
        self.assertIsNone(s.first_lifetime(48, Q(1), 100))
        self.assertEqual(s.first_lifetime(50, Q(1), 100), 100)

    def test_solvers_on_invented_matrix(self):
        rows = [dict(root=str(i), group="unit", size=5, rep="toy", panel="development",
                     forecast=name, vector=[i, i**2, i % 3]+[0]*22, inv="1/100",
                     loss=[str(Q(j+i+1, 20)) for j in range(12)])
                for i in range(4) for name in m.forecasts(True)]
        self.assertEqual(sum(m.weights(rows)), 1)
        self.assertEqual(check.row_weights(rows), m.weights(rows))
        inference.difference(m.forecast_fit(rows), check.table(rows))
        for policy in ("Size", "Full"):
            fit = m.factors(rows, policy, .01)
            alt = check.augmented(rows, policy, .01)
            for row in rows:
                values = [m.predict(model, policy, row["forecast"], row["vector"]) for model in (fit, alt)]
                inference.difference(*values)
                self.assertEqual(m.best(values[0]), m.best(values[1]))
        self.assertRaises(r.Invalid, m.fit, rows, rows)
        self.assertRaises(r.Invalid, m.fit, rows, [dict(rows[0], panel="validation")])
        self.assertRaises(r.Invalid, inference.difference, 1., 1.00001)
        self.assertRaises(r.Invalid, inference.difference, "tie", "fixed")

    def test_toy_margins(self):
        self.assertEqual(exact(Q(1, 10**5000)), "1/1"+"0"*5000)
        self.assertEqual(s.classify(.005, .005, .005), "refuted")
        self.assertEqual(s.classify(.04, .09, .03, False), "inconclusive")
        self.assertEqual(s.stable("supported", ["refuted"]), "inconclusive")
        self.assertEqual(s.conjunction(["supported", "untested"]), "inconclusive")
        self.assertEqual(s.conjunction(["refuted", "supported"]), "refuted")
        self.assertRaises(r.Invalid, s.tail_test, [])
        self.assertRaises(r.Invalid, inference.confirm, [])
        self.assertRaises(r.Invalid, s.targets, [], True)
        with patch.object(c, "latent", side_effect=AssertionError("no corpus allowed")):
            f = c.Family("fixture", "unit", "demo", 127, "wrapped")
            self.assertEqual(len(list(c.edits(f, 127))), 34)

    def test_blind_reader_on_invented_cost_tables(self):
        # No DITS data, seed, chunking, experiment, resampling or inference.
        from threadpoolctl import threadpool_limits
        x = b"stand-in row" * 40
        family = c.Family("fixture", "invented", "toy", len(x), "wrapped")
        pairs = []
        for name, n in (("A", 3), ("O", 9), ("I", 9), ("D", 9), ("R", 3)):
            for i in range(n):
                boundary = ({"correspondence": "unmappable"} if name == "R" else
                            {"censored": None if name == "A" else i % 2 == 0, "lag": i+1})
                stats = {arm: dict(A=425+j+i, H=264, R=17, P=161+j+i, U=1, N=2, match="1/2", boundary=boundary,
                                   n=len(x), m=len(x)+i) for j, arm in enumerate(lab.ARMS)}
                pairs.append((c.Edit(name, i+1, 0), stats))
        aggregates = s.targets(pairs, True)
        rows = [s.decision(family, m.inputs(x), len(x), name, aggregates) for name in m.P]
        other = reviewer.independent_rows(family, x, [(*pair, None, None, None) for pair in pairs])
        inference.difference(other, rows)
        train = [dict(row, panel="development") for row in rows[:5]]
        valid = [dict(row, root="distinct", panel="validation") for row in rows[:5]]
        with threadpool_limits(1):
            primary = m.fit(train, valid)
            models, scores = reviewer.fit(train, valid)
        for k in scores:
            self.assertEqual(scores[k], [item["loss"] for item in primary["tuning"][k]])
        locked = m.lock(m.inputs(x), True, len(x), primary["selectors"])
        check_lock = reviewer.predict(family, x, models)
        inference.difference(locked, check_lock)
        report = [s.compare(row, locked, aggregates, primary) for row in rows]
        for alternate, main in zip(reviewer.results(other, check_lock), report, strict=True):
            inference.difference(alternate, {key: main[key] for key in alternate})
        diagnostics = s.diagnostics(r.parse(r.encode(report)))
        self.assertEqual(diagnostics["support"]["tie"], 1)
        self.assertEqual(len(diagnostics["error_by_gap"]), len(report))
        self.assertEqual(sum(Q(x["weight"]) for x in diagnostics["error_by_gap"]), 1)
        cases = [{"edit": vars(e), "processed": metrics} for e, metrics in pairs]
        summary = s.strata(report[:5], {family.name: dict(cases=cases, distinct_blocks=1,
                                                          incompressible=None)}, lambda value: value)
        self.assertAlmostEqual(sum(x["weight"] for x in summary["operation"].values()), 1.)
        self.assertEqual(set(summary["operation"]), set("AOIDR"))
        self.assertEqual(summary["paired_lags"]["F4"], dict(denominator=27, censored=15, unmappable=3,
                         uncensored_lags=sorted([2, 4, 6, 8]*3)))
        self.assertEqual(summary["class"]["invented"]["match"], .5)
        self.assertLess(summary["class"]["invented"]["byte_weighted"], 0)
        self.assertIsNone(report[0]["metadata_break_even"]["C64"])
        # Fixed wins on reuse, yet loses on cost. Raising the assumed
        # metadata price also reverses the Full/C64 economic comparison.
        trade = deepcopy(aggregates)
        trade["A"]["reuse"][7] += Q(1, 100)
        trade["A"]["meta"][6] += Q(1, 5)
        sensitivity = s.compare(rows[0], locked, trade, primary)
        self.assertTrue(sensitivity["matched"]["64"]["conflict"])
        self.assertIn("C64", sensitivity["rank_reversals"]["2:1024:modeled"])
        self.assertTrue(1 < Q(sensitivity["metadata_break_even"]["C64"]) < 2)
