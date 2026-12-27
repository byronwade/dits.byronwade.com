"""Custody, recovery and authorization tests. Never execute a registered phase."""
from __future__ import annotations

import os
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from publication import records as r
from . import adaptive as ad, control as c, roles, runtime
from .lab import archive as a, audit, corpus, inventory, registration as reg, reviewer, runner, timing


class TestCustody(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.revision = c.code()
        cls.pins, cls.catalog = reg.static(cls.revision)

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name).resolve()
        vault, backup = root/"data", root/"mirror"
        vault.mkdir(0o700)
        backup.mkdir(0o700)
        self.v = a.Vault(vault, backup, 64*1024**2)
        self.db = c.connect(root/"unit", create=True)
        self.addCleanup(self.db.close)

    def test_artifacts_and_delta(self):
        v = self.v
        f = corpus.Family("test-fixture", "unit", "stub", 6, "raw")
        x, y = b"opaque", b"opaque!"
        with self.assertRaises(r.Invalid):
            a.Vault(v.root, v.root, 4096)
        sealed = v.put(x, "Fixture literal", a.BLOB)
        item = inventory.encode_edit(v, f, x, sealed, corpus.Edit("A", 1, len(x)), y)
        self.assertEqual(inventory.recover(v, x, item), y)
        audit.inspect_tree(v, item, set())
        self.assertRaises(r.Invalid, audit.inspect_tree, v, dict(item["revision"], bytes=88), set())
        with self.assertRaises(r.Invalid):
            inventory.recover(v, y, item)
        with self.assertRaises(r.Invalid):
            v.read(dict(sealed, locator="../external"))
        (v.backup/sealed["locator"]).write_bytes(b"damage")
        self.assertRaises(r.Invalid, audit.inspect_tree, v, item, set())
        with self.assertRaises(r.Invalid):
            v.read(sealed)
        with self.assertRaises(r.Invalid):
            v.put(x, "Fixture literal")
        self.assertEqual((v.root/sealed["locator"]).read_bytes(), x)
        v.cap = 1
        self.assertRaises(r.Invalid, v.seal, {"value": "more"}, "Disallowed")

    def test_pass_elapsed_includes_idle_time_and_stops_on_clock_regression(self):
        now = c.now()
        self.db.execute("INSERT INTO attempts VALUES('practice', 1, 'controls', 1, ?, '{}')", (now-129599,))
        with patch.object(c, "now", return_value=now):
            self.assertEqual(ad.remaining(self.db, "timing", reg.limits("timing"))["wall_seconds"], 1)
            self.assertEqual(ad.remaining(self.db, "replication", reg.limits("replication"))["wall_seconds"], 129600)
        for when in (now+1, now-130000):
            with patch.object(c, "now", return_value=when):
                self.assertRaises(r.Invalid, ad.remaining, self.db, "verification", reg.limits("verification"))

    def test_screen_catches_prior_masking_and_near_duplicates(self):
        s = inventory.Screen()
        x = b"".join(bytes([n])*1024 for n in range(24))
        s.add("first", "file-0", "prior", x)
        s.add("second", "file-1", "development", x)
        s.add("third", "file-2", "test", x)
        self.assertEqual(len(s.collisions), 1)
        s.add("fourth", "file-3", "test", x[:-1]+b"!")
        self.assertTrue(any("near-duplicate" in v for v in s.flags.values()))

    def fixture_plan(self):
        v = self.v
        ref = v.seal({"test": True}, "Placeholder evidence in a schema test only")
        host = v.seal(dict(os="mock", cpu="cpu", memory=1024, clock={}, features="fixture"), "Host")
        inputs = {k: ref for k in ("custody", "paper", "publisher", "catalog", "signature", "release",
                                  "lineage_review", "history", "source_bundle", "source_inventory")}
        inputs.update(hardware=host, tools=[ref])
        consent = dict(names={"operator": "fixture"}, core=0, source_retrieved_utc=r.utc(), engineering_response=ref)
        body = dict(pins=self.pins, inputs=inputs, phase="inventory", parents={}, code=self.revision,
                    run="schema-check", consent=consent, round=roles.ADAPTIVE, study="DITS-INV-0004",
                    budget=reg.limits("inventory"))
        return body

    def test_reopen_phase_reads_predecessor_and_retains_verified_units(self):
        # Exercise the real lease reader and vault on inert records only.
        # No experimental function or probe runs in this fixture.
        v, body = self.v, self.fixture_plan()
        previous = ad.manifest(body, [], v, 1, None)
        prior = dict(phase="inventory", id=previous["attempt_id"], at=c.now(),
                     manifest=r.encode(v.seal(previous, "Inert prior plan")))
        summary = v.seal({"fixture": "predecessor"}, "Inert summary")
        prior_ticket = dict(id=1, step=0, token="test", role="inventory", billed=False, started=0)
        self.db.execute("INSERT INTO jobs(id,fingerprint,plan,state,token) VALUES(1,'prior',?,'running','test')",
                        (r.encode({"flow": ["inventory"]}),))
        with patch.object(runtime, "current", return_value=True):
            ref = ad.outcome(self.db, 1, prior, v, "complete", ad.usage_record(1, 1, 4096),
                             "fixture", False, summary, ticket=prior_ticket)
        tools = {name: v.seal({"fixture": name}, "Inert bytes")
                 for name in ("adaptive_probe", "research_probe")}
        body["inputs"]["tools"] = list(tools.values())
        body.update(mode="adaptive", phase="controls", parents={"inventory": ref},
                    run="schema-followup", expires=c.now()+300)
        plan = ad.manifest(body, [], v, 1, None)
        packet = dict(job=2, token="fixture", attempt=plan["attempt_id"], limits=body["budget"])
        self.db.execute("""INSERT INTO jobs(id,fingerprint,plan,state,token,expires)
                           VALUES(2,'toy',?,'running','fixture',?)""", (r.encode(body), body["expires"]))
        self.db.execute("INSERT INTO attempts VALUES(?,?,?,?,?,?)",
                        (packet["attempt"], 2, "controls", 1, c.now(), r.encode(v.seal(plan, "Inert followup"))))
        self.enterContext(patch.object(c, "validate_active", return_value=body))
        self.enterContext(patch.object(c, "allowed", return_value=True))
        self.enterContext(patch.object(runner.ledger, "policy", return_value={"enabled": True}))
        self.enterContext(patch.object(reg, "roots", return_value=(v.root, v.backup)))
        self.enterContext(patch.object(reg, "tool", side_effect=lambda name: v.root/tools[name]["locator"]))
        phase = runner.Phase(self.db, packet)
        self.assertEqual(phase.summary("inventory"), {"fixture": "predecessor"})
        self.assertEqual(phase.units("inventory"), {})
        phase.save("inert", {"checkpoint": 17})
        reopened = runner.Phase(self.db, packet)
        self.assertEqual(reopened.saved("inert"), {"checkpoint": 17})
        self.assertRaises(r.Invalid, reopened.save, "inert", {})
        self.db.execute("UPDATE jobs SET state='paused' WHERE id=2")
        self.assertRaises(r.Invalid, reopened.tick, True)

    def test_immutable_phase_and_failed_manifests(self):
        v, body = self.v, self.fixture_plan()
        plan = ad.manifest(body, [], v, 1, None)
        self.assertNotEqual(plan["hypotheses"], plan["nulls"])
        for key in ("hypotheses", "nulls"):
            self.assertEqual([line[0] for line in plan[key].splitlines()], list("PSCTGF"))
        self.assertEqual(plan["result"], None)
        self.assertEqual(plan["commands"][1]["argv"][-2:], ["verify-attempt", plan["attempt_id"]])
        self.assertEqual(v.load(plan["replay_instructions"])["launch"], plan["commands"][0])
        self.assertRaises(r.Invalid, a.validate, dict(plan, bounds=dict(plan["bounds"], api_requests=1)))
        self.assertRaises(r.Invalid, a.validate, dict(plan, bounds=dict(plan["bounds"], workers=2)))
        ref = v.seal(plan, "Fixture only")
        row = {"phase": "inventory", "id": plan["attempt_id"], "manifest": r.encode(ref), "at": c.now()}
        out = ad.outcome(self.db, 1, row, v, "interrupted", ad.usage_record(2.5, 10, 700), "mock I/O", True)
        self.assertEqual(v.load(out)["result"]["plan"], ref)
        self.assertEqual(len(v.load(out)["result"]["incidents"]), 1)
        self.assertEqual(ad.remaining(self.db, "inventory", plan["bounds"])["core_seconds"], 86397)
        second = ad.manifest(body, [], v, 2, out)
        self.assertNotEqual(plan["attempt_id"], second["attempt_id"])
        self.assertIn(v.load(out)["manifest_id"], second["predecessors"])
        self.assertRaises(sqlite3.IntegrityError, self.db.execute, "DELETE FROM outcomes")
        f = corpus.Family("fixture", "toy", "demo", 23, "raw")
        case = a.case(plan, "fixture-a", f, "C4", ref, ref, ref, ref, ref, ref, ref)
        self.assertEqual(list(v.cases(v.catalog([case]))), [case])
        self.assertRaises(r.Invalid, v.catalog, [case, case])
        self.assertRaises(r.Invalid, v.catalog, [dict(case, arm="C2")])

        # A crash just before the queue checkpoint must roll back the outcome
        # row too. Retrying this database transaction never invokes a phase.
        ticket = dict(id=2, step=0, token="mock", role="inventory", billed=False, started=0)
        self.db.execute("INSERT INTO jobs(id,fingerprint,plan,state,token) VALUES(2,'demo',?,'running','mock')",
                        (r.encode({"flow": ["inventory"]}),))
        terminal = dict(row, id=second["attempt_id"], manifest=r.encode(v.seal(second, "Fixture plan")))
        with patch.object(runtime, "current", return_value=True):
            with patch.object(runtime, "finish", side_effect=RuntimeError):
                self.assertRaises(RuntimeError, ad.outcome, self.db, 2, terminal, v, "complete",
                                  ad.usage_record(1, 8, 4096), "fixture", False, ref, ticket=ticket)
            self.assertFalse(self.db.execute("SELECT 1 FROM outcomes WHERE job=2").fetchone())
            self.assertEqual(c.job(self.db, 2)["step"], 0)
            sealed = ad.outcome(self.db, 2, terminal, v, "complete", ad.usage_record(1, 8, 4096),
                                "fixture", False, ref, ticket=ticket)
            self.assertEqual(c.job(self.db, 2)["state"], "complete")
            self.assertEqual(runtime.report(self.db, 2)["checkpoints"][0]["evidence"]["manifest"], sealed)

    def test_abandoned_expired_attempt_closes_once_without_relaunch(self):
        now = c.now()
        body = self.fixture_plan()
        body.update(mode="adaptive", expires=now-5, flow=["inventory"])
        body["consent"].update(verdict="approve", phase="inventory", revision=self.revision, bounds=body["budget"],
                               predecessor=r.digest({}))
        manifest = ad.manifest(body, [], self.v, 1, None)
        key = manifest["attempt_id"]
        self.db.execute("INSERT INTO jobs(id,fingerprint,plan,state,expires) VALUES(1,'inert',?,'running',?)",
                        (r.encode(body), body["expires"]))
        self.db.execute("INSERT INTO attempts VALUES(?,?,?,?,?,?)",
                        (key, 1, "inventory", 1, now-120, r.encode(self.v.seal(manifest, "Inert fixture"))))
        self.enterContext(patch.object(c, "clean"))
        self.enterContext(patch.object(c, "get", return_value=body))
        self.enterContext(patch.object(reg, "roots", return_value=(self.v.root, self.v.backup)))
        # No authority simulation can execute in this case. Test just the expired-receipt state machine.
        self.enterContext(patch.object(ad, "supervise", side_effect=AssertionError))
        self.assertRaises(r.Invalid, ad.seal_interruption, self.db, key)
        with patch.object(c, "now", return_value=now+91):
            with patch.object(audit, "proof", side_effect=r.Invalid("no proof")):
                self.assertRaises(r.Invalid, ad.seal_interruption, self.db, key)
                self.assertFalse(self.db.execute("SELECT 1 FROM outcomes").fetchone())
            with patch.object(audit, "proof"):
                receipt = ad.seal_interruption(self.db, key)
                self.assertFalse(receipt["execution"] or receipt["retry"])
                self.assertRaises(r.Invalid, ad.seal_interruption, self.db, key)
        self.assertEqual(c.job(self.db, 1)["state"], "failed")
        self.assertEqual(self.db.execute("SELECT status FROM outcomes").fetchone()[0], "interrupted")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM checkpoints").fetchone()[0], 0)

    def fault_pair(self):
        from dataclasses import asdict
        from types import SimpleNamespace
        v, body = self.v, self.fixture_plan()
        inventory_record = v.seal(dict(manifest_id="toy-inventory-A1-OUT",
                                         result={"decisions": body["inputs"]["catalog"]}), "Inert input index")
        body.update(phase="development", parents={"inventory": inventory_record})
        plan = ad.manifest(body, [], v, 1, None)
        item = dict(phase="development", id=plan["attempt_id"], manifest=r.encode(v.seal(plan, "Plan")), at=c.now())
        phase = SimpleNamespace(vault=v, manifest=plan, parameters=v.seal({}, "Toy definitions"),
                                db=self.db, job=8, attempt=item["id"], tick=lambda: None)
        phase.mark = lambda *args: runner.Phase.mark(phase, *args)
        x = b"Excluded local software fixture for fault preservation."
        f = corpus.Family("development", "noise", "900", len(x), "raw")
        original = v.put(x, "Toy", a.BLOB)
        e = corpus.Edit("U", 0, 0)
        edit = inventory.encode_edit(v, f, x, original, e, x)
        self.assertEqual(asdict(e), edit["edit"])
        fake = dict(blake3="2"*64, cuts=[[0, len(x), "3"*64]])
        return phase, item, f, x, original, edit, fake

    def test_failed_arm_partial_output_survives_terminal_record(self):
        from types import SimpleNamespace
        from .lab import stages
        phase, item, f, x, original, edit, fake = self.fault_pair()
        v = self.v
        probe = SimpleNamespace(cut=lambda a, b: fake)
        with patch.object(stages.alt, "verify", side_effect=r.Invalid("injected disagreement")):
            self.assertRaises(r.Invalid, stages.pair, phase, probe, f, dict(original=original), x,
                              edit, 0, {"F4": fake})
        ref = ad.outcome(self.db, 8, item, v, "failed", ad.usage_record(1, 1, 2000), "probe fault", False)
        saved = v.load(ref)["result"]
        row, = v.cases(saved["case_catalogs"][0])
        self.assertEqual((row["status"], row["arm"]), ("failed", "F4"))
        self.assertEqual(row["incidents"][0]["observed"], "injected disagreement")
        self.assertEqual(v.load(row["raw"][0])["metrics"]["R"], len(x))
        self.assertEqual(v.load(saved["raw"][-1])[-1]["stage"], "invalid pair")
        self.assertFalse(self.db.execute("SELECT 1 FROM units").fetchone())

    def short_probe(self, x, suffix):
        from io import BytesIO
        from struct import pack
        from types import SimpleNamespace
        from .lab.measure import Probe
        first = pack("<32sIII32s", b"\x22"*32, 1, 0, len(x), b"\x33"*32)
        probe = Probe(None)
        probe.child = SimpleNamespace(stdin=BytesIO(), stdout=BytesIO(first+suffix))
        return probe

    def failed_output(self, item):
        ref = ad.outcome(self.db, 8, item, self.v, "failed", ad.usage_record(1, 1, 2000), "probe fault", False)
        saved = self.v.load(ref)["result"]
        self.assertFalse(self.db.execute("SELECT 1 FROM units").fetchone())
        return self.v.load(saved["raw"][-1])[-1], list(self.v.cases(saved["case_catalogs"][0]))

    def test_original_cut_fault_does_not_invent_a_paired_case(self):
        from .lab import stages
        phase, item, f, x, original, _, fake = self.fault_pair()
        with self.assertRaisesRegex(r.Invalid, "incomplete numerical response"):
            stages.original_cuts(phase, self.short_probe(x, b"short"), f, {"original": original},
                                 x, ("F4", "F8"))
        event, rows = self.failed_output(item)
        self.assertEqual(rows, [])
        self.assertEqual((event["stage"], event["arm"]), ("original cut failed", "F8"))
        self.assertEqual(self.v.load(event["cuts"]), {"F4": fake})
        self.assertEqual(self.v.read(event["rejected_reply"]), b"short")

    def test_truncated_revision_reply_preserves_earlier_traces(self):
        from struct import pack
        from .lab import stages
        phase, item, f, x, original, edit, fake = self.fault_pair()
        short = pack("<32sI", b"\x22"*32, 1)+b"incomplete"
        with self.assertRaisesRegex(r.Invalid, "missing cut record"):
            stages.pair(phase, self.short_probe(x, short), f, {"original": original}, x, edit, 0,
                        {"F4": fake, "F8": fake, "F16": fake})
        event, rows = self.failed_output(item)
        self.assertEqual(event["stage"], "revision cut failed")
        row, = rows
        self.assertEqual((row["arm"], row["status"], row["processed"]), ("F8", "failed", []))
        saved = self.v.load(row["raw"][0])
        self.assertEqual(self.v.read(saved["rejected_reply"]), short)
        self.assertEqual(self.v.load(saved["cuts"])["y"], {"F4": fake})

    def test_control_rejects_oversize_header_before_reading_records(self):
        from struct import pack
        from .lab import stages
        phase, item, _, x, _, _, fake = self.fault_pair()
        invalid = pack("<32sI", b"\x22"*32, 0xffffffff)
        probe = self.short_probe(x, invalid+b"not part of header")
        with self.assertRaisesRegex(r.Invalid, "unexpected cut count"):
            stages.control_store(phase, probe, "toy-control", x, x, "F4", corpus.Edit("U", 0, 0))
        event, rows = self.failed_output(item)
        row, = rows
        self.assertTrue(row["control"])
        self.assertEqual((event["stage"], event["input"], row["status"]), ("control cut failed", "y", "failed"))
        raw = self.v.load(row["raw"][0])
        self.assertEqual(self.v.read(raw["rejected_reply"]), invalid)
        self.assertEqual(raw["x"], fake)
        self.assertEqual(probe.child.stdout.read(), b"not part of header")

    def test_independent_reader_retains_first_disagreement_without_acceptance(self):
        from types import SimpleNamespace
        from .lab import stages
        phase, item, f, x, original, edit, fake = self.fault_pair()
        unit = dict(original=original, edits=[edit])
        with patch.object(phase, "mark"):
            ok = SimpleNamespace(cut=lambda arm, data, alternate=False: fake)
            rows, e, _, _ = stages.pair(phase, ok, f, unit, x, edit, 0, {"F4": fake, "F8": fake})
        probe = SimpleNamespace(cut=lambda arm, data, alternate=False: fake if arm == "F4" else {})
        record = dict(cases=self.v.catalog(rows))
        with (patch.object(reviewer.alt, "source_bytes", return_value=x), patch.object(reviewer, "ORDER", ("F4", "F8")),
              patch.object(reviewer, "edits", return_value=[e]), self.assertRaisesRegex(r.Invalid, "trace disagreement")):
            phase.media, phase.catalog = None, {}
            list(reviewer.raw_cases(phase, probe, f, unit, record))
        event, rows = self.failed_output(item)
        self.assertFalse(rows)
        self.assertEqual((event["stage"], event["arm"]), ("independent reader failed", "F8"))
        self.assertEqual(set(self.v.load(event["evidence"])["checked"]), {"F4"})

    def test_no_scores_for_unreached_arms_in_failed_group(self):
        from types import SimpleNamespace
        from .lab import stages
        phase, item, f, x, original, edit, fake = self.fault_pair()
        def reply(arm, _, alternate=False):
            return dict(fake, blake3="4"*64) if alternate and arm == "F8" else fake
        with self.assertRaisesRegex(r.Invalid, "trace disagreement"):
            stages.pair(phase, SimpleNamespace(cut=reply), f, {"original": original}, x, edit, 0,
                        {"F4": fake, "F8": fake, "F16": fake})
        event, rows = self.failed_output(item)
        self.assertEqual(event["stage"], "invalid pair")
        self.assertEqual([(row["arm"], row["status"]) for row in rows],
                         [("F4", "complete"), ("F8", "failed")])
        self.assertEqual(set(self.v.load(rows[0]["processed"][0])), {"F4"})
        self.assertFalse(rows[1]["processed"])

    def test_incomplete_source_bundle_rejected(self):
        bundle = self.v.root/"test.bundle"
        bundle.write_bytes(b"not a Git repository")
        self.assertRaises(r.Invalid, reg.check_bundle, bundle, self.revision)

    def test_holdouts_and_pending_disposition_blocked(self):
        self.assertRaises(r.Invalid, ad.prior, self.db, "test")
        self.assertRaises(r.Invalid, ad.run_phase, self.db, "bad")
        with patch.object(c, "clean"):
            self.assertRaises(r.Invalid, ad.prepare, self.db, Path("../other.json"))
        # CI runs software tests, never a scientific execution host. Its
        # OS compression library may differ from the pinned Windows build.
        with patch.object(reg.zlib, "ZLIB_RUNTIME_VERSION", "different"):
            self.assertRaises(r.Invalid, reg.versions)
        with patch.object(reg, "versions", return_value={"test_host": True}):
            incomplete = reg.template(self.revision, "inventory", r.digest({}))
        with patch.object(reg, "template", return_value=incomplete):
            self.assertRaises(r.Invalid, reg.check_consent, incomplete, self.revision, "inventory",
                              r.digest({}), {})
        with patch.dict(os.environ, {"OPENAI_API_KEY": "private", "ANTHROPIC_API_KEY": "private"}):
            self.assertFalse(any("API_KEY" in k for k in ad.child_env()))
        self.assertRaises(r.Invalid, ad.require_disposition,
                          dict(round="unknown", mode="adaptive", study="DITS-INV-0004"))

    def test_no_billing_for_same_named_phase(self):
        import ledger
        plan = {"mode": "adaptive", "flow": ["verification"], "expires": c.now()+90}
        self.db.execute("INSERT INTO jobs(fingerprint,plan,state) VALUES('fixture',?,'queued')",
                        (r.encode(plan),))
        with patch.object(c, "allowed", return_value=True), patch.object(ledger, "policy",
                return_value={"enabled": True}), patch.object(runtime, "reserve", side_effect=AssertionError):
            result = runtime.claim(self.db, 1, plan, None)
        self.assertFalse(result["billed"])
        self.assertEqual(runtime.usage(self.db)["committed"], 0)

    def test_dossier_requires_every_independent_disposition(self):
        import base64
        from copy import deepcopy

        def public(n):
            raw = b"\0\0\0\x0bssh-ed25519\0\0\0 "+bytes([n])*32
            return "ssh-ed25519 "+base64.b64encode(raw).decode("ascii")

        # Placeholder public bytes for schema checks only. No private key,
        # disposition signature, plan, job, worker or generated input exists.
        keys = {k: public(i) for i, k in enumerate(sorted(set(c.SIGNERS.values())), 1)}
        template = dict(phase="inventory", predecessor=r.digest({}), revision="toy",
                        protocol={}, engineering_response={}, tools={"fixture": "mock"}, environment={},
                        round="toy", paper_sha256="0"*64, catalog_sha256="0"*64)
        fixture = dict(template, public_key=public(9), verdict="approve", core=0, record_id="toy-schema",
                       review={k: "Illustrative schema validation only" for k in reg.SECTIONS},
                       names={k: "test-"+k for k in reg.NAMES},
                       recorded_utc=r.utc(), source_retrieved_utc=r.utc(), expires=c.now()+1400,
                       storage_estimate_bytes=8192, bounds=reg.limits("inventory"),
                       **{k: "0"*64 for k in ("source_bundle_sha256", "history_sha256",
                                              "lineage_review_sha256", "release_sha256")},
                       **{k: True for k in ("independent", "rights", "isolated", "blind", "backup_checked")},
                       **{k: "fixture" for k in ("conflicts", "objections", "resolution", "power_mode",
                                                "prior_knowledge")})
        def inspect(value):
            return reg.check_consent(value, "toy", "inventory", r.digest({}), keys)
        with patch.object(reg, "template", return_value=deepcopy(fixture)):
            inspect(fixture)
            for field in reg.SECTIONS:
                invalid = deepcopy(fixture)
                invalid["review"][field] = ""
                self.assertRaises(r.Invalid, inspect, invalid)
            for field, value in (("public_key", keys["operator"]), ("verdict", "pending"),
                                 ("independent", False), ("blind", False), ("revision", "other"),
                                 ("names", dict(fixture["names"], reviewer="test-author")),
                                 ("names", dict(fixture["names"], custodian="  ")),
                                 ("bounds", dict(fixture["bounds"], api_requests=1))):
                self.assertRaises(r.Invalid, inspect, {**fixture, field: value})
        self.assertFalse(self.db.execute("SELECT 1 FROM jobs").fetchone())

    def test_schedule_weight_and_clocks(self):
        self.assertEqual(timing.section_bounds(0, 50), {"low_ns": 0, "high_ns": 100, "resolved": False})
        self.assertTrue(timing.section_bounds(500, 50, 2)["resolved"])
        self.assertRaises(r.Invalid, timing.section_bounds, 9, 0)
        def fake(cpu):
            return dict(cpu=cpu, wall=10, selector_cpu=1, peak=10, bytes=25, resolved=True)
        rows = [dict(group="test", root=key, size=6, rep="toy", forecast="A", op="A",
                     policies={"Full": fake(11), "C64": fake(10)}) for key in ("r", "s")]
        self.assertTrue(all(timing.gates(rows)["gates"].values()))
        rows[0]["policies"]["Full"]["resolved"] = False
        self.assertFalse(timing.gates(rows)["resolved"])
        self.assertEqual(reviewer.label(0), "tie")
