"""Offline publication acceptance. No signed science or real web deployments."""
import copy
import json
import sqlite3
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from . import __main__ as console
from . import authority, delivery, events, records, store
from .records import BASELINE, ROOT, Invalid, digest, encode, parse

FIRST = "DITS-INV-0001"
REV = "b" * 40
UUID = "a811abbb-f367-4eca-b5a7-4d18d68bf11a"


class LocalFixture:
    """A deterministic transport double. All source checks run on actual bytes."""
    def __init__(self, folder):
        self.path = folder / "site/catalog.json"
        self.lock = folder / "site.lock"
        self.builds = self.deploys = self.verifications = 0
        self.fault = ""
        self.stale = False
        self.online = False

    def build(self, target):
        self.builds += 1
        if self.fault == "build":
            raise OSError("private log must not appear in history")
        if self.fault == "crash":
            raise KeyboardInterrupt
        return "build-" + str(self.builds)

    def fetch(self, _, path, status=200):
        catalog = parse(self.path.read_bytes())
        if status == 404:
            for e in catalog["editions"]:
                root = f'/research/{e["report"]["id"]}/v/{e["version"]}'
                if path == root or (path == root + "/manifest.json" and e["report"]["status"] == "completed"):
                    raise Invalid("page still available")
            if self.fault == "leak":
                raise Invalid("stale withdrawn download")
            return b""
        if path == "/research/catalog.json":
            return encode(catalog).encode()
        if path.endswith(".json"):
            for e in catalog["editions"]:
                if f'/{e["report"]["id"]}/v/{e["version"]}/' in path:
                    return b"{}" if self.stale else encode(e["report"]).encode()
            raise AssertionError(path)
        return (f'data-research-revision="{catalog["revision"]}" ' +
                " ".join(f'data-report-sha256="{e["sha256"]}"' for e in catalog["editions"])).encode()

    def preview(self, body, deployment):
        self.verify(body)
        return "http://127.0.0.1:4001"

    def check_dispatch(self):
        if self.fault == "missing-credentials":
            raise Invalid("explicit deployment credentials required")

    def deploy(self):
        self.deploys += 1
        if self.fault == "dispatch":
            raise TimeoutError
        return UUID

    def verify(self, body):
        self.verifications += 1
        if self.fault == "once":
            self.fault = ""
            raise TimeoutError
        delivery.verify_site("fixture", body, self.fetch)


class Publication(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = {study: records.project(BASELINE, study + "-R01") for study in authority.PREVIEW}
        cls.keydir = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.keydir.cleanup)
        cls.keys = {}
        for role in ("scientist", "publisher", "release"):
            key = Path(cls.keydir.name, role)
            subprocess.run([authority.utility(), "-q", "-t", "ed25519", "-N", "", "-f", key],
                           check=True, capture_output=True, timeout=15)
            cls.keys[role] = " ".join(key.with_suffix(".pub").read_text().split()[:2])

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.site = LocalFixture(self.root)
        self.db = store.connect(self.root / "private")
        self.addCleanup(lambda: self.db.close())
        self.db.execute("INSERT INTO authority VALUES(1,?)", (encode(self.keys),))

        def projection(commit, round_id):
            if commit == BASELINE and round_id.endswith("-R01"):
                return copy.deepcopy(self.source[round_id[:-4]])
            # Synthetic revision to exercise the state machine, never exported to apps/web.
            if round_id == FIRST + "-R03":
                return dict(self.source[FIRST], round=round_id, reviewDate=None)
            raise AssertionError(round_id)
        patcher = patch.object(store, "project", side_effect=projection)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.wait = lambda _: None

    def sign(self, role, message):
        return subprocess.run([authority.utility(), "-Y", "sign", "-n", authority.NAMESPACE,
                               "-f", Path(self.keydir.name, role)], input=message, capture_output=True,
                              check=True, timeout=10).stdout

    def decide(self, action, role=None):
        row = store.subject(self.db, FIRST, action)
        proof = self.sign(role or authority.ROLE[action], authority.decision(row, action))
        with store.transaction(self.db):
            return store.decide(self.db, FIRST, action, proof)

    def seed(self):
        with store.transaction(self.db):
            return store.bootstrap(self.db)

    def drain(self, **options):
        return delivery.drain(self.db, self.site, wait=self.wait, **options)

    def test_console_separates_trust_decisions_preview_and_public_site(self):
        state = self.root / "operator"
        db = store.connect(state)
        self.addCleanup(db.close)

        def invoke(*args):
            cmd = console.parser().parse_args(["--state", str(state), *map(str, args)])
            with patch.object(delivery, "Website", return_value=self.site):
                return console.execute(db, cmd)

        keys = self.root / "trust.json"
        keys.write_text(encode(self.keys))
        self.assertEqual(invoke("trust", keys)["provisioned"], sorted(self.keys))
        with self.assertRaises(sqlite3.IntegrityError):
            invoke("trust", keys)
        draft = invoke("stage", FIRST + "-R01", "--source", BASELINE)
        self.assertEqual(invoke("inspect", FIRST)["report"], self.source[FIRST])
        self.assertEqual(invoke("submit", FIRST)["status"], "internal")

        def proof(action):
            challenge = invoke("challenge", action, FIRST)
            body = (state / challenge["file"]).read_bytes()
            self.assertEqual(parse(body), challenge["sign"])
            self.assertEqual(parse(body)["report"], draft["digest"])
            signature = state / (challenge["file"] + ".sig")
            signature.write_bytes(self.sign(authority.ROLE[action], body))
            return signature

        review = proof("review")
        invoke("review", FIRST, review)
        with self.assertRaises(Invalid):
            invoke("approve", FIRST, review)
        self.assertEqual(invoke("status")["deliveries"], [])
        self.assertEqual(invoke("approve", FIRST, proof("approve")), {"delivery": "verified"})
        self.assertEqual(invoke("drain"), {"delivery": "idle"})
        with patch.object(delivery, "CATALOG", self.site.path):
            self.assertTrue(invoke("verify-source")["verified"])
        edition = invoke("status")["summaries"][0]
        self.assertEqual(edition["delivery_targets"], ["preview"])
        self.assertEqual(edition["review"], "review")
        self.assertIsNone(edition["public_url"])
        self.assertEqual(len(invoke("history", FIRST)["receipts"]), 1)
        self.assertEqual(self.site.deploys, 0)

    def test_source_pins_negative_evidence_and_disclosure(self):
        self.assertEqual({k: digest(r) for k, r in self.source.items()}, authority.PREVIEW)
        suffix = self.source["DITS-INV-0003"]
        self.assertEqual(suffix["result"]["mean_delta"], "-66587/2400008")
        self.assertEqual(sum(x["fixed"] > x["cdc"] for x in suffix["panel"][:-1]), 6)
        self.assertEqual(suffix["result"]["photo_delta"], "722/13807")
        self.assertEqual(set(self.source["DITS-INV-0004"]), {"id", "question", "status"})
        exported = encode(self.source)
        for word in ("provider-check", "advice", "ledger", "private", ".sqlite", "C:\\", "account", "token"):
            self.assertNotIn(word, exported)
        for body in list(self.source.values())[:3]:
            self.assertEqual(len(body["panel"]), 9)
            self.assertIn("independent-review.md", body["evidence"])
        index = records.registry(BASELINE)
        row = copy.deepcopy(index[FIRST + "-R01"])
        row["artifacts"][0]["sha256"] = "a" * 64
        with self.assertRaises(Invalid):
            records.envelope(row)
        row = copy.deepcopy(index[FIRST + "-R01"])
        row["artifacts"][0]["access"] = "protected-local"
        with self.assertRaises(Invalid):
            records.envelope(row)

    def test_approval_is_separate_immutable_and_bound_to_content(self):
        row = store.stage(self.db, BASELINE, FIRST + "-R01")
        self.assertEqual(row["status"], "private")
        self.assertEqual(self.drain(), "idle")
        with self.assertRaises(Invalid):
            self.decide("approve")
        store.decide(self.db, FIRST, "submit")
        with self.assertRaises(Invalid):
            self.decide("review", "publisher")
        self.decide("review")
        self.assertEqual(store.latest(self.db, FIRST)["status"], "pending_review")
        with self.assertRaises(Invalid):
            self.decide("approve", "scientist")
        self.assertFalse(self.site.path.exists())
        self.decide("approve")
        self.assertEqual(store.latest(self.db, FIRST)["status"], "approved_for_publication")
        self.assertEqual(self.drain(), "verified")
        self.assertEqual(store.latest(self.db, FIRST)["status"], "published")
        self.assertEqual(self.drain(), "idle")
        self.assertEqual(self.site.builds, 1)
        for table in ("history", "editions", "receipts", "authority", "journal"):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute("DELETE FROM " + table)
        keys = self.root / "keys"
        keys.write_text(encode(dict(self.keys, scientist=self.keys["publisher"])))
        with self.assertRaises(Invalid):
            authority.trusted_keys(keys)

    def test_reject_requires_new_edition_and_no_self_approval(self):
        store.stage(self.db, BASELINE, FIRST + "-R01")
        store.decide(self.db, FIRST, "submit")
        self.decide("reject")
        with self.assertRaises(Invalid):
            store.decide(self.db, FIRST, "submit")
        self.assertEqual(self.drain(), "idle")
        self.assertFalse(self.site.path.exists())
        row = store.stage(self.db, BASELINE, FIRST + "-R01", "correction")
        self.assertEqual(row["version"], 2)
        self.assertFalse(authority.preview_only(row))

    def test_two_checkouts_cannot_deliver_one_register_twice(self):
        self.seed()
        other = store.connect(self.root / "private")
        self.addCleanup(other.close)
        checkout = LocalFixture(self.root / "other-checkout")
        build = self.site.build

        def compete(target):
            # A second checkout has a different site lock but the very same queue.
            with self.assertRaisesRegex(Invalid, "publication is already running"):
                delivery.drain(other, checkout, wait=self.wait)
            return build(target)

        with patch.object(self.site, "build", side_effect=compete):
            self.assertEqual(self.drain(), "verified")
        self.assertEqual(checkout.builds, 0)
        self.assertFalse(checkout.path.exists())
        self.assertEqual(delivery.drain(other, checkout, wait=self.wait), "idle")
        self.assertEqual(len(store.dashboard(self.db)["receipts"]), 4)

    def test_recovery_failed_verification_and_duplicate_prevention(self):
        revision = self.seed()
        self.site.fault = "crash"
        with self.assertRaises(KeyboardInterrupt):
            self.drain()
        self.db.close()
        self.db = store.connect(self.root / "private")
        self.assertEqual(self.seed(), revision)
        self.site.fault = ""
        self.site.stale = True
        with self.assertRaises(Invalid):
            self.drain()
        pending = store.pending(self.db)
        self.assertEqual((pending["state"], pending["attempts"]), ("blocked", 3))
        self.assertEqual(store.latest(self.db, FIRST)["status"], "approved_for_publication")
        self.assertEqual(len(store.dashboard(self.db)["receipts"]), 0)
        self.site.stale = False
        self.assertEqual(self.drain(retry=True), "verified")
        self.assertEqual(self.seed(), revision)
        self.assertEqual(self.drain(), "idle")
        self.assertEqual(len(store.dashboard(self.db)["receipts"]), 4)
        self.assertEqual(self.site.builds, 4)

    def test_rollback_no_loss_and_bounded_error_reporting(self):
        self.seed()
        self.site.fault = "build"
        with self.assertRaises(Invalid):
            self.drain()
        self.assertEqual(self.site.builds, 3)
        self.assertNotIn("private log", encode(store.dashboard(self.db)))
        self.site.path.write_text('{"unexpected":true}')
        self.site.fault = ""
        with self.assertRaises(Invalid):
            self.drain(retry=True)
        self.assertEqual(parse(self.site.path.read_bytes()), {"unexpected": True})

    def test_revision_withdrawal_and_retention(self):
        self.seed()
        self.drain()
        original = parse(self.site.path.read_bytes())["editions"][0]
        store.stage(self.db, BASELINE, FIRST + "-R03", "correction")
        store.decide(self.db, FIRST, "submit")
        self.decide("review")
        self.decide("approve")
        self.drain()
        editions = parse(self.site.path.read_bytes())["editions"]
        self.assertEqual(editions[0], original)
        self.assertEqual(editions[-1]["version"], 2)
        urls = [r["url"] for r in store.dashboard(self.db, FIRST)["receipts"]]
        self.assertTrue(urls[-2].endswith(FIRST + "/v/1"))
        self.assertTrue(urls[-1].endswith(FIRST))
        self.assertEqual(store.dashboard(self.db, FIRST)["summaries"][0]["status"], "superseded")
        self.decide("withdraw")
        self.drain()
        catalog = parse(self.site.path.read_bytes())
        visible = [e for e in catalog["editions"] if e["report"]["id"] == FIRST]
        self.assertEqual([e["report"]["status"] for e in visible], ["withdrawn"])
        self.assertEqual(len(visible[0]["removed"]), 2)
        self.assertNotIn(original["report"]["manifestSha256"], encode(catalog))
        self.assertEqual(len(store.dashboard(self.db, FIRST)["summaries"]), 3)
        self.assertEqual(store.latest(self.db, FIRST)["status"], "withdrawn")

    def promote(self):
        revision = self.seed()
        self.drain()
        sig = self.sign("release", authority.release_action("promote", revision, REV))
        delivery.promote(self.db, sig)
        return revision

    @patch.object(delivery, "clean_head", return_value=REV)
    def test_verified_transport_retries_checks_not_deployment(self, _):
        self.promote()
        self.site.fault = "once"
        self.drain()
        self.assertEqual(self.site.deploys, 1)
        self.assertEqual(self.site.verifications, 3)
        receipt = store.dashboard(self.db)["receipts"][-1]
        self.assertEqual(receipt["deployment"], UUID)
        self.assertTrue(receipt["url"].startswith(delivery.PRODUCTION + "/research/"))

    @patch.object(delivery, "clean_head", return_value=REV)
    def test_missing_release_credentials_never_reaches_dispatch(self, _):
        self.promote()
        self.site.fault = "missing-credentials"
        with self.assertRaises(Invalid):
            self.drain()
        self.assertEqual(self.site.deploys, 0)
        self.assertEqual(store.pending(self.db)["phase"], "build")
        self.site.fault = ""
        self.assertEqual(self.drain(retry=True), "verified")
        self.assertEqual(self.site.deploys, 1)

    @patch.object(delivery, "clean_head", return_value=REV)
    def test_ambiguous_dispatch_requires_trusted_receipt(self, _):
        revision = self.promote()
        self.site.fault = "dispatch"
        with self.assertRaises(Invalid):
            self.drain()
        with self.assertRaises(Invalid):
            self.drain(retry=True)
        msg = delivery.reconciliation(self.db, store.pending(self.db), UUID)
        self.assertEqual(parse(msg)["revision"], revision)
        delivery.reconcile(self.db, UUID, self.sign("release", msg))
        self.drain()
        self.assertEqual(self.site.deploys, 1)

    def test_private_transactional_events_and_index_ingest(self):
        path = self.root / "research.sqlite"
        engine = sqlite3.connect(path, isolation_level=None)
        self.addCleanup(engine.close)
        engine.executescript("""
          CREATE TABLE jobs(id INTEGER PRIMARY KEY, fingerprint TEXT, plan TEXT);
          CREATE TABLE events(id INTEGER PRIMARY KEY, job,at,kind,detail);
          CREATE TABLE checkpoints(job,step,result);
          CREATE TABLE policy(id);
          INSERT INTO jobs VALUES(1,'fixture','{}');
          INSERT INTO events VALUES(1,1,42,'preregistered','{}');
        """)
        self.assertEqual(events.bind(path), 2)
        self.assertEqual(events.bind(path), 2)
        engine.execute("BEGIN")
        engine.execute("INSERT INTO events VALUES(2,1,43,'error','{}')")
        engine.rollback()
        self.assertEqual(engine.execute("SELECT count(*) FROM publication_events").fetchone()[0], 2)
        engine.execute("""INSERT INTO checkpoints VALUES(1,10,'{"finding":{"verdict":"rejected"}}')""")
        for i, (kind, detail) in enumerate([
            ("claimed", {"step": 0}), ("error", {"cause": "protected"}),
            ("verified", {"step": 10, "outcome": "complete"}),
            ("operator review reference", {}), ("contradiction", {}),
        ], 2):
            engine.execute("INSERT INTO events VALUES(?,1,?,?,?)", (i, 42+i, kind, encode(detail)))
        rows = records.registry(BASELINE)
        for kind in ("engineering-proposal", "protocol-approval"):
            rows[kind] = dict(kind=kind, id=kind, status="approved", recorded="2026-12-26")
        with patch.object(events, "registry", return_value=rows):
            events.ingest(self.db, BASELINE, path)
            events.ingest(self.db, BASELINE, path)
        journal = store.dashboard(self.db)["journal"]
        self.assertNotIn("protected", json.dumps(journal))
        self.assertTrue({"investigation_created", "hypothesis_added", "protocol_approved", "experiment_started",
                         "experiment_failed", "experiment_completed", "results_independently_reproduced",
                         "finding_accepted", "finding_rejected", "independent_review_completed",
                         "engineering_proposal_created", "finding_challenged"} <= {s["kind"] for s in journal})
        self.assertFalse(self.site.path.exists())

    def test_clean_checkout_projection_matches_integrated_catalog(self):
        revision = self.seed()
        self.assertEqual(revision, authority.PREVIEW_REVISION)
        catalog = store.approved_catalog(self.db, revision)
        actual = parse(delivery.CATALOG.read_bytes())
        self.assertEqual(actual["revision"], digest(actual["editions"]))
        self.assertEqual(set(actual), {"editions", "schema", "revision"})
        self.assertTrue(set(authority.PREVIEW) <= {e["report"]["id"] for e in actual["editions"]})
        # New signed publications do not require an update to this fixture.
        if actual["revision"] == revision:
            self.assertEqual(encode(catalog), encode(actual))
        for entry in actual["editions"]:
            r = entry["report"]
            self.assertEqual(entry["sha256"], digest(r))
            if r["status"] == "withdrawn":
                self.assertEqual(set(r), {"id", "status"})
                self.assertEqual(entry["notice"], "withdrawal")
            elif entry["version"] == 1 and r["id"] in authority.PREVIEW:
                self.assertIn(entry, catalog["editions"])
            else:
                # Validate the actual source tree independent of private operator state.
                commit = records.git("rev-parse", "HEAD").decode().strip()
                source = records.project(commit, r["round"])
                self.assertEqual(encode({k: v for k, v in source.items() if k != "milestones"}),
                                 encode({k: v for k, v in r.items() if k != "milestones"}))
                self.assertTrue(all(e in source.get("milestones", []) for e in r.get("milestones", [])))
        self.site.path.parent.mkdir()
        self.site.path.write_text(encode(catalog))
        self.assertEqual(self.drain(), "verified")
        self.assertEqual(self.drain(), "idle")

    def test_rejected_or_private_revision_cannot_block_withdrawal(self):
        self.seed()
        self.drain()
        store.stage(self.db, BASELINE, FIRST + "-R03", "correction")
        store.decide(self.db, FIRST, "submit")
        self.decide("reject")
        draft = store.stage(self.db, BASELINE, FIRST + "-R03", "correction")
        self.assertEqual(draft["version"], 3)
        self.decide("withdraw")
        self.site.fault = "leak"
        with self.assertRaises(Invalid):
            self.drain()
        self.assertEqual(store.pending(self.db)["state"], "blocked")
        self.site.fault = ""
        self.assertEqual(self.drain(retry=True), "verified")
        current = store.latest(self.db, FIRST)
        self.assertEqual((current["status"], current["version"]), ("withdrawn", 4))
        self.assertIsNone(store.subject(self.db, FIRST, "withdraw"))
        self.assertEqual(store.dashboard(self.db, FIRST)["summaries"][2]["status"], "superseded")

    @patch.object(delivery, "clean_head", return_value=REV)
    def test_no_dispatch_needs_fresh_proof_per_interruption(self, _):
        self.promote()
        self.site.fault = "dispatch"
        with self.assertRaises(Invalid):
            self.drain()
        msg = delivery.reconciliation(self.db, store.pending(self.db), "not-deployed")
        proof = self.sign("release", msg)
        with self.assertRaises(Invalid):
            delivery.reconcile(self.db, "not-deployed", self.sign("publisher", msg))
        delivery.reconcile(self.db, "not-deployed", proof)
        with self.assertRaises(Invalid):
            self.drain()
        with self.assertRaises(Invalid):
            delivery.reconcile(self.db, "not-deployed", proof)
        self.assertEqual(self.site.deploys, 2)

    @patch.object(delivery, "clean_head", return_value=REV)
    def test_reconciliation_cannot_interrupt_an_active_dispatch(self, _):
        self.promote()
        dispatch = self.site.deploy

        def in_progress():
            job = store.pending(self.db)
            msg = delivery.reconciliation(self.db, job, "not-deployed")
            with self.assertRaisesRegex(Invalid, "publication is already running"):
                delivery.reconcile(self.db, "not-deployed", self.sign("release", msg))
            self.assertEqual(store.pending(self.db)["phase"], "dispatching")
            return dispatch()

        with patch.object(self.site, "deploy", side_effect=in_progress):
            self.assertEqual(self.drain(), "verified")
        self.assertEqual(self.site.deploys, 1)
        self.assertEqual(self.drain(), "idle")

    def test_website_release_entry_requires_the_signed_publisher(self):
        scripts = parse((delivery.WEB / "package.json").read_bytes())["scripts"]
        self.assertEqual(scripts["deploy"], "cd ../.. && python -B -E -m research.publication promote")
        self.assertNotIn("upload", scripts)
        for name, command in scripts.items():
            if name != "deploy":
                self.assertNotRegex(command, r"\b(?:deploy|upload)\b")

    def test_worker_commands_pin_the_reviewed_config(self):
        # Never start a real child process or use provider credentials here.
        site = delivery.Website()
        web = self.root / "checkout/apps/web"
        (web / "dist").mkdir(parents=True)
        (web / "dist/BUILD_ID").write_text("fake-build")
        fake = {"CLOUDFLARE_ACCOUNT_ID": "fixture", "CLOUDFLARE_API_TOKEN": "fixture"}
        with patch.object(delivery, "WEB", web), patch.object(delivery, "preflight"), \
                patch.dict(delivery.os.environ, fake, clear=True), \
                patch.object(delivery.subprocess, "run") as run:
            run.return_value.returncode = 0
            run.return_value.stdout = f"Current Version ID: {UUID}".encode()
            self.assertEqual(site.build("production"), "fake-build")
            self.assertEqual(site.deploy(), UUID)
            build, local, dispatch = run.call_args_list
            self.assertEqual(build.kwargs["cwd"], web)
            self.assertEqual(build.args[0], [site.node, site.vite_bin, "build"])
            self.assertEqual(local.args[0][1], ROOT / "scripts/test_research_worker.mjs")
            self.assertEqual(dispatch.kwargs["cwd"], web)
            self.assertEqual(dispatch.args[0], [site.node, site.wrangler_bin, "deploy", "--config", "dist/server/wrangler.json"])
            for key in fake:
                self.assertNotIn(key, build.kwargs["env"])
                self.assertNotIn(key, local.kwargs["env"])
                self.assertEqual(dispatch.kwargs["env"][key], "fixture")

    def test_private_and_redirected_website_inputs_block_before_build(self):
        with self.assertRaises(Invalid):
            store.connect(ROOT / "apps/web/public")
        site = self.root / "checkout/apps/web"
        (site / "src/lib/research").mkdir(parents=True)
        (site / "public").mkdir()
        (site / ".wrangler/deploy").mkdir(parents=True)
        for path in [".env.local", ".wrangler/deploy/config.json",
                     "public/secret.sqlite-wal", "public/credentials.json",
                     "src/lib/research/operator.token"]:
            item = site / path
            item.write_text("private")
            with self.assertRaises(Invalid):
                delivery.preflight(site)
            item.unlink()
        linked = site / "public/external.json"
        source = self.root / "outside.json"
        source.write_text("synthetic")
        linked.hardlink_to(source)
        with self.assertRaises(Invalid):
            delivery.preflight(site)
        linked.unlink()
        self.assertNotIn("OPENAI_API_KEY", delivery.environment(True))

    def test_binding_real_disabled_ledger_records_only_committed_events(self):
        # Use the actual V1 schema and transaction helper. No worker or approved budget.
        import sys
        with patch.object(sys, "path", [str(ROOT / "research"), *sys.path]):
            import ledger
        path = self.root / "research.sqlite"
        engine = ledger.connect(path)
        self.addCleanup(engine.close)
        self.assertEqual(events.bind(path), 0)
        with ledger.atomic(engine):
            engine.execute("INSERT INTO jobs(id,fingerprint,plan) VALUES(1,?,?)", ("fixture", "{}"))
            ledger.event(engine, 1, "preregistered", {})
        with self.assertRaises(RuntimeError), ledger.atomic(engine):
            ledger.event(engine, 1, "error", {"cause": "private test"})
            raise RuntimeError()
        events.ingest(self.db, BASELINE, path)
        self.assertEqual([r[0] for r in engine.execute("SELECT kind FROM publication_events ORDER BY kind")],
                         ["hypothesis_added", "investigation_created"])
        self.assertEqual(ledger.policy(engine), {"enabled": False})
        self.assertEqual(engine.execute("SELECT count(*) FROM charges").fetchone()[0], 0)
        self.assertIsNone(store.pending(self.db))
