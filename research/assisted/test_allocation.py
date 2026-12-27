"""Registration arithmetic and access controls. No registered source is materialized."""
from collections import Counter
from dataclasses import asdict
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from publication import records as r
from .lab import corpus as src, inventory, reviewer, stages


class AllocationTests(unittest.TestCase):
    def test_registered_membership_and_workload_without_draws(self):
        with patch.object(src, "seed", side_effect=AssertionError("no registered draws")), \
             patch.object(src, "original", side_effect=AssertionError("no original inputs")), \
             patch.object(src, "tails", side_effect=AssertionError("metadata only")):
            panels = inventory.design({name: {"size": 351} for name in src.MEDIA})
        self.assertEqual(Counter(f.panel for f in panels.values()), dict(
            development=960, validation=480, test=480, large=160, mixed=96, media=8, tail=408))
        owners, counts, holdout = {}, Counter(), 0
        for f in panels.values():
            self.assertEqual(owners.setdefault(f.family, f.split), f.split)
            n = f.size if f.rep == "raw" else 351
            candidates = inventory.edit_list(f, n)
            self.assertEqual(candidates, reviewer.edits(f, n))
            self.assertEqual(len(set(candidates)), len(candidates))
            counts["tail" if f.panel == "tail" else "main"] += len(candidates)
            holdout += f.panel in inventory.HELD
        self.assertEqual(holdout, 744)
        self.assertEqual(counts, {"tail": 2040, "main": 70980})
        self.assertEqual(12*counts["main"]+2*(counts["tail"]-408), 855024)
        self.assertEqual({f.family for f in panels.values() if f.panel == "large"},
                         {f.family for f in panels.values() if f.panel == "test"})

    def test_exact_paired_membership_required(self):
        f = src.Family("test", "unit", "777", 251, "raw")
        g = src.Family("large", "unit", "777", 343, "wrapped")
        with patch.object(src, "families", return_value=[f, g]), patch.object(src, "tail_members", return_value=[]):
            self.assertEqual(list(inventory.design({})), [f.name, g.name])
        for invalid in (f, src.Family("development", "unit", "777", 343, "wrapped")):
            with patch.object(src, "families", return_value=[f, invalid]):
                self.assertRaises(r.Invalid, inventory.design, {})
        edits = [{"edit": asdict(e)} for e in reviewer.edits(f, f.size)]
        unit = dict(family=asdict(f), edits=edits, original={"bytes": f.size})
        inventory.check_member(f, unit)
        for change in ({"edits": edits[:-1]}, {"edits": list(reversed(edits))},
                       {"family": asdict(g)}, {"original": {"bytes": f.size+1}}):
            self.assertRaises(r.Invalid, inventory.check_member, f, dict(unit, **change))

    def test_blind_reader_cannot_access_revision_or_tail(self):
        f = src.Family("test", "unit", "777", 251, "raw")
        t = src.Family("tail", "tail", "900", 353, "raw")
        original = {"sha256": "0"*64, "bytes": f.size}
        summary = dict(originals={f.name: "forbidden edits", t.name: "forbidden tail"},
                       allocation=r.digest([asdict(f), asdict(t)]), blind={f.name: original, t.name: "not exposed"})
        phase = SimpleNamespace(phase="prediction-lock", catalog={}, verified={},
                                summary=lambda name: summary, vault=Mock())
        phase.vault.load.side_effect = AssertionError("opened outcomes")
        with patch.object(inventory, "design", return_value={f.name: f, t.name: t}):
            self.assertEqual(list(inventory.original_entries(phase)), [(f, original)])
            for name in ("development", "prediction-lock", "verification", "controls", "transfer"):
                phase.phase = name
                with self.assertRaises(r.Invalid):
                    list(inventory.entries(phase, {"test"}))
            phase.phase = "prediction-lock"
            del summary["blind"][t.name]
            with self.assertRaises(r.Invalid):
                list(inventory.original_entries(phase))
        phase.vault.load.assert_not_called()

    def test_rehashed_lock_cannot_substitute_training_or_drop_a_prediction(self):
        phase = SimpleNamespace(catalog={}, vault=Mock())
        f = src.Family("test", "unit", "777", 251, "raw")
        summaries = {"development": {"fit": "frozen-fit"}, "inventory": {"blind": {f.name: "original"}},
                     "prediction-lock": {"fit": "frozen-fit", "predictions": {f.name: "entry"}}}
        phase.summary = summaries.__getitem__
        records = {"entry": dict(original="original", raw="raw", predictions="predictions"),
                   "raw": dict(models="frozen-fit"), "predictions": {}}
        phase.vault.load.side_effect = records.__getitem__
        with patch.object(stages, "design", return_value={f.name: f}), patch.object(stages, "HOLDOUT_COUNT", 1):
            for fit, index in (("substitute", {f.name: "entry"}), ("frozen-fit", {}), ("frozen-fit", {f.name: "entry"})):
                summaries["prediction-lock"] = dict(fit=fit, predictions=index, digest=r.digest([fit, index]))
                self.assertRaises(r.Invalid, stages.checked_lock, phase)
