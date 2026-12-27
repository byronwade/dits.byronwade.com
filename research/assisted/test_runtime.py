"""Isolated DITS integration tests. Real temporary signatures, no live credentials."""
from __future__ import annotations

from email.message import Message
import os
from pathlib import Path
import sqlite3
import ssl
import subprocess
import tempfile
import unittest
from unittest.mock import Mock, patch

import ledger
from publication import authority, delivery, records as r, store
from publication.test_publication import LocalFixture
from . import bridge, control as c, providers as p, roles, runtime as rt


class TestRuntime(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.vault = Path(tmp.name)
        cls.keys = {}
        for name in sorted(set(c.SIGNERS.values()) | {"publisher", "release"}):
            key = cls.vault / name
            subprocess.run([authority.utility(), "-q", "-t", "ed25519", "-N", "", "-f", key],
                           capture_output=True, timeout=15, check=True)
            cls.keys[name] = " ".join(key.with_suffix(".pub").read_text().split()[:2])
        cls.revision = c.code()
        cls.archived = r.project(cls.revision, roles.ARCHIVE[2])

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.state = self.root / "operator"
        self.db = c.connect(self.state, create=True)
        self.addCleanup(lambda: self.db.close())
        c.enroll(self.db, {k: self.keys[k] for k in set(c.SIGNERS.values())})
        self.calls = []
        # Neither checkout writes nor running tests themselves may change the science.
        self.enterContext(patch.object(c, "clean", lambda code: self.assertEqual(code, self.revision)))
        self.enterContext(patch.object(c, "code", return_value=self.revision))
        self.enterContext(patch.object(roles, "source", return_value=self.archived))
        self.enterContext(patch.dict(os.environ, {
            "OPENAI_API_KEY": "unit-test-" + "o"*24, "OPENAI_ORG_ID": "org-unit",
            "OPENAI_RESPONSE_ORGANIZATION": "org-unit", "OPENAI_PROJECT_ID": "proj_unit",
            "ANTHROPIC_API_KEY": "sk-" + "ant-api" + "z"*24, "ANTHROPIC_ORG_ID": "unit-org",
            "ANTHROPIC_WORKSPACE_ID": "wrkspc_unit"}))
        self.real_transport = p.transport
        self.enterContext(patch.object(p, "transport", self.fixture))
        self.enterContext(patch("http.client.HTTPSConnection", side_effect=AssertionError("no external HTTP")))

    def fixture(self, host, endpoint, headers, request):
        self.calls.append((host, endpoint))
        note = r.encode({"note": "Check the paired comparison and preserve the negative case.",
                         "citations": ["protocol"], "concern": True})
        if host == "api.openai.com":
            h = {"openai-project": "proj_unit", "openai-organization": "org-unit",
                 "x-request-id": "fixture-" + str(len(self.calls))}
            if endpoint == "responses/input_tokens":
                return h, {"input_tokens": 100}
            self.assertEqual(endpoint, "responses")
            self.assertFalse(request["store"])
            self.assertNotIn("tools", request)
            value = "READY" if request["input"] == "Reply READY" else note
            return h, {"model": request["model"], "service_tier": "default", "status": "completed",
                       "output": [{"type": "message", "role": "assistant",
                                   "content": [{"type": "output_text", "text": value}]}],
                       "usage": {"input_tokens": 100, "input_tokens_details": {"cached_tokens": 20},
                                 "output_tokens": 30, "total_tokens": 130}}
        self.assertEqual((host, endpoint), ("api.anthropic.com", "messages"))
        self.assertEqual(request["service_tier"], "standard_only")
        value = "READY" if request["messages"][0]["content"] == "Reply READY" else note
        return {"anthropic-workspace-id": "wrkspc_unit", "anthropic-organization-id": "unit-org",
                "request-id": "fixture-" + str(len(self.calls))}, {
            "type": "message", "role": "assistant", "stop_reason": "end_turn", "model": request["model"],
            "content": [{"type": "text", "text": value}],
            "usage": {"input_tokens": 80, "cache_read_input_tokens": 20,
                      "output_tokens": 30, "service_tier": "standard"}}

    def test_synthetic_custody_intake_checks_source_mirror_and_pins_without_launch(self):
        from . import adaptive as ad
        from .lab import registration as reg, archive as a
        # Offline transport exercise. Disjoint placeholder files, identities and host.
        intake = self.state/"intake"
        mirror = self.root/"backup"
        primary = self.state/"adaptive"
        for folder in (intake, mirror, primary, intake/"media"):
            folder.mkdir(mode=0o700)
        self.enterContext(patch.object(reg, "roots", return_value=(primary, mirror)))
        self.enterContext(patch.object(reg, "versions", return_value={"test": "software-only"}))
        self.enterContext(patch.object(reg, "toolchain", return_value={"host": "software-only"}))
        pins, _ = reg.static(self.revision)
        parent = r.digest({})
        marker = b"Software fixture only. Excluded from the registered study."
        filename = "excluded-software-placeholder"
        (intake/"media"/filename).write_bytes(marker)
        (intake/"paper.pdf").write_bytes(marker)
        (intake/"publisher.html").write_bytes(marker)
        for k in ("adaptive_probe", "research_probe"):
            (intake/k).write_bytes(marker)
        files = dict(history="prior.json", source_bundle="source.bundle",
                     lineage_review="lineage.json", release="access.json")
        prior = b"Excluded historical marker, software testing only."
        digest = r.sha(prior)
        (intake/"prior").mkdir()
        (intake/"prior"/digest).write_bytes(prior)
        history = dict(coverage="software", sources=["synthetic"], files=[dict(sha256=digest, provenance="test")])
        (intake/"prior.json").write_bytes(r.encode(history).encode())
        (intake/"access.json").write_bytes(r.encode(dict(phase="inventory", predecessor=parent,
                                                    disclosure="none", events=["fixture"])).encode())
        (intake/"lineage.json").write_bytes(r.encode(dict(adjudicated={}, unresolved=[])).encode())
        r.git("bundle", "create", str(intake/"source.bundle"), "HEAD")
        self.enterContext(patch.object(reg, "tool", side_effect=lambda name: intake/name))
        self.enterContext(patch.object(reg, "PAGE", r.sha(marker)))
        self.enterContext(patch.object(r, "PAPER", r.sha(marker)))
        self.enterContext(patch.object(reg, "static", return_value=(pins, {
            filename: dict(size=len(marker), sha256=r.sha(marker), license="software test")})))
        self.enterContext(patch.object(reg, "preflight", return_value=dict(
            tools={k: r.sha(marker) for k in ("adaptive_probe", "research_probe")},
            environment={"test": "software-only"}, protocol={p["locator"]: p["sha256"] for p in pins})))
        info = reg.template(self.revision, "inventory", parent)
        info.update(verdict="approve", names={k: "software-"+k for k in reg.NAMES},
                    record_id="inert-intake", public_key=self.keys["publisher"], core=0, expires=c.now()+600,
                    independent=True, rights=True, backup_checked=True, isolated=True, blind=True,
                    storage_estimate_bytes=64*1024**2, recorded_utc=r.utc(), source_retrieved_utc=r.utc(),
                    review=dict.fromkeys(reg.SECTIONS, marker.decode()), conflicts="fixture", prior_knowledge="test",
                    resolution="fixture", objections="test", power_mode="test")
        for k, name in files.items():
            info[k+"_sha256"] = a.file_digest(intake/name)
        path = intake/"custody.json"
        message = r.encode(info).encode()
        path.write_bytes(message)
        sig = intake/"custody.json.sig"
        sig.write_bytes(self.signature("operator", message, reg.APPROVAL))
        self.assertRaises(r.Invalid, ad.prepare, self.db, path)
        sig.write_bytes(self.signature("publisher", message, reg.APPROVAL))
        (intake/"media"/filename).write_bytes(b"wrong media")
        self.assertRaises(r.Invalid, ad.prepare, self.db, path)
        (intake/"media"/filename).write_bytes(marker)
        subject = ad.prepare(self.db, path)
        self.assertFalse(c.allowed(self.db, subject))
        self.assertRaises(r.Invalid, c.start, self.db, subject)
        body = c.get(self.db, subject)
        self.assertEqual(body["budget"]["api_requests"], 0)
        v = a.Vault(primary, mirror, 0)
        sources = v.load(body["inputs"]["source_inventory"])
        self.assertEqual(v.read(sources["prior"][digest]), prior)
        self.assertEqual(v.read(sources["media"][filename]), marker)
        for name in ("history", "source_bundle", "release", "lineage_review", "hardware", "source_inventory"):
            ref = body["inputs"][name]
            for path in (primary, mirror):
                self.assertEqual(a.file_digest(path/ref["locator"]), ref["sha256"])
        self.assertFalse(self.db.execute("SELECT 1 FROM jobs").fetchone())
        self.assertFalse(self.calls)

    def proposal(self, mode="audit", model=p.OPENAI, run="fixture-01", **limits):
        monthly = p.USD*10
        policy = dict(cycle=monthly, day=monthly, investigation=monthly, role=monthly,
                      request=monthly, requests=1 if mode == "smoke" else 7)
        policy.update(limits)
        return c.plan(self.db, mode, "CONNECTIVITY" if mode == "smoke" else roles.ARCHIVE[2], run,
                      model, p.identity(p.MENU[model][0]), policy, c.now()+3600,
                      "Offline test fixture for stored evidence")

    def signature(self, name, message, namespace=c.NAMESPACE):
        return subprocess.run([authority.utility(), "-Y", "sign", "-f", self.vault / name,
                               "-n", namespace], input=message, capture_output=True, timeout=15,
                              check=True).stdout

    def decide(self, subject, action, detail=None):
        msg = c.challenge(self.db, subject, action, detail)
        return c.sign(self.db, subject, action, self.signature(c.SIGNERS[action], msg), detail)

    def test_independent_implementation_gate_is_adaptive_only(self):
        from .lab import registration as reg
        from . import server
        db = self.db
        limits = reg.limits("inventory")
        scope = dict(verdict="approve", phase="inventory", bounds=limits, revision=self.revision,
                     predecessor=r.digest({}))
        plan = dict(mode="adaptive", ledger=c.trust(db)[0], phase="inventory", flow=["inventory"],
                    study="DITS-INV-0004", round=roles.ADAPTIVE, run="software-only-guard",
                    budget=limits, consent=scope, parents={}, code=self.revision, expires=c.now()+600)
        subject = c.proposed(db, plan)
        self.assertRaises(r.Invalid, c.challenge, db, subject, "implementation")
        self.decide(subject, "review")
        for op in ("budget", "execute"):
            self.assertRaises(r.Invalid, c.challenge, db, subject, op)
        msg = c.challenge(db, subject, "implementation")
        self.assertRaises(r.Invalid, c.sign, db, subject, "implementation", self.signature("scientist", msg))
        self.assertFalse(c.allowed(db, subject))
        self.decide(subject, "implementation")
        self.assertRaises(r.Invalid, c.challenge, db, subject, "execute")
        self.decide(subject, "budget")
        self.assertFalse(c.allowed(db, subject))
        self.decide(subject, "execute")
        self.assertEqual([row["role"] for row in c.signed_authority(db, subject)],
                         ["scientist", "implementer", "finance", "operator"])
        self.assertEqual(server.inspect(db, subject)["plan"]["budget"]["api_requests"], 0)
        self.assertRaises(r.Invalid, c.challenge, db, self.proposal(), "implementation")
        c.controls(db, None, "emergency")
        self.assertFalse(c.allowed(db, subject))
        self.assertRaises(r.Invalid, c.signed_authority, db, subject)
        self.assertFalse(self.calls)

    def test_existing_four_signer_ledger_cannot_add_adaptive_authority(self):
        other = c.connect(self.root/"original", create=True)
        self.addCleanup(other.close)
        keys = {k: self.keys[k] for k in set(c.SIGNERS.values())}
        self.assertRaises(r.Invalid, c.enroll, other, dict(keys, implementer=keys["scientist"]))
        c.enroll(other, {k: v for k, v in keys.items() if k != "implementer"})
        self.assertRaises(r.Invalid, c.enroll, other, keys)
        subject = c.proposed(other, dict(mode="adaptive", study="DITS-INV-0004", round=roles.ADAPTIVE,
                                         run="guard-test", ledger=c.trust(other)[0]))
        self.assertRaises(r.Invalid, c.challenge, other, subject, "implementation")
        self.assertFalse(c.allowed(other, subject))

    def launch(self, **kw):
        s = self.proposal(**kw)
        for a in ("review", "budget", "execute"):
            self.decide(s, a)
        return s, c.start(self.db, s)

    def test_full_mocked_workflow(self):
        s, job = self.launch()
        self.assertRaises(r.Invalid, rt.once, self.db, job)
        self.assertTrue(rt.once(self.db, job, live=True))
        self.db.close()
        self.db = c.connect(self.state)
        c.controls(self.db, job, "pause")
        self.assertFalse(rt.once(self.db, job, live=True))
        c.controls(self.db, job, "resume")
        self.assertEqual(rt.run(self.db, job, live=True)["state"], "complete")
        result = rt.report(self.db, job)
        self.assertEqual(len(result["checkpoints"]), len(roles.FLOW))
        self.assertEqual(result["checkpoints"][6]["evidence"]["verdict"], "rejected")
        self.assertEqual(len(self.calls), 14)
        meter = rt.usage(self.db)
        self.assertEqual(meter["committed"], 7*(80*750+20*75+30*4500))
        for x in meter["entries"]:
            self.decide(s, "settle", {"step": x["step"], "amount": x["actual"], "proof": r.digest(x)})
        self.assertEqual(rt.usage(self.db)["unmatched"], 0)
        self.assertEqual(rt.usage(self.db)["billed"], meter["committed"])
        self.assertRaises(sqlite3.IntegrityError, self.db.execute, "DELETE FROM checkpoints")
        self.assertRaises(sqlite3.IntegrityError, self.db.execute, "DELETE FROM holds")
        pub = store.connect(self.root / "publication")
        self.addCleanup(pub.close)
        pub.execute("INSERT INTO authority VALUES(1,?)",
                    (r.encode({k: self.keys[k] for k in ("scientist", "publisher", "release")}),))
        self.assertRaises(r.Invalid, bridge.refer, self.db, pub, job)
        decision = self.decide(s, "verify")
        self.assertEqual(decision["disclosure"]["state"], "pending publication review")
        self.assertEqual(bridge.pending(self.db), [])
        self.assertEqual(pub.execute("SELECT count(*) FROM assisted_reviews").fetchone()[0], 1)
        entry = bridge.refer(self.db, pub, job)
        self.assertEqual(entry, bridge.refer(self.db, pub, job))
        self.assertFalse(store.pending(pub))
        study = entry["study"]
        self.assertRaises(r.Invalid, store.decide, pub, study, "approve", b"wrong")
        for action in ["review", "approve"]:
            msg = authority.decision(store.latest(pub, study), action)
            sig = self.signature(authority.ROLE[action], msg, authority.NAMESPACE)
            with store.transaction(pub):
                revision = store.decide(pub, study, action, sig)
        catalog = store.approved_catalog(pub, revision)
        body = catalog["editions"][0]["report"]
        self.assertEqual(body["result"], self.archived["result"])
        self.assertEqual(body["milestones"][-1]["kind"], "review")
        self.assertNotIn("paired comparison", r.encode(catalog))
        self.assertNotIn("input_tokens", r.encode(catalog))
        site = LocalFixture(self.root)
        delivery.drain(pub, site)
        self.assertFalse(store.pending(pub))
        self.assertEqual(pub.execute("SELECT count(*) FROM receipts WHERE target='preview'").fetchone()[0], 1)
        self.assertNotIn(os.environ["OPENAI_API_KEY"], "\n".join(self.db.iterdump()))

    def test_cli_connectivity_is_proposal_only_then_one_bounded_generation(self):
        from . import __main__ as cli
        def call(*args):
            return cli.execute(self.db, cli.parser().parse_args(list(args)))
        with patch.object(p, "identity", side_effect=AssertionError("preview accessed credentials")):
            preview = cli.execute(None, cli.parser().parse_args(["check-plan", "openai", "--preview"]))
            self.assertFalse(self.db.execute("SELECT 1 FROM proposals").fetchone())
        proposal = call("check-plan", "openai")
        self.assertEqual({k: v for k, v in proposal.items() if k != "subject"}, preview)
        subject = proposal["subject"]
        self.assertFalse(proposal["approved"] or proposal["network"] or self.calls)
        self.assertEqual(proposal["cap_nano"], 10_000_000)
        info = call("inspect", subject)
        self.assertEqual(info["rate"]["reserved_nano"], 6_432_000)
        self.assertEqual(info["budget"]["requests"], 1)
        self.assertEqual(info["flow"], ["connectivity"])
        self.assertRaises(r.Invalid, call, "start", subject)
        for action in ("review", "budget", "execute"):
            self.decide(subject, action)
        job = str(call("start", subject)["job"])
        self.assertFalse(self.calls)
        self.assertRaises(r.Invalid, call, "work", job)
        for _ in range(2):
            self.assertEqual(call("work", job, "--live")["state"], "complete")
        self.assertEqual([endpoint for _, endpoint in self.calls], ["responses/input_tokens", "responses"])
        self.assertEqual(call("usage")["committed"], 196_500)
        self.assertEqual(call("usage")["billed"], 0)
        self.assertRaises(r.Invalid, self.decide, subject, "verify")
        other = call("check-plan", "anthropic")
        rate = call("inspect", other["subject"])["rate"]
        self.assertEqual(rate["reserved_nano"], 200_320_000)
        self.assertEqual(other["cap_nano"], 210_000_000)
        self.assertEqual(len(self.calls), 2)

    def test_custom_plan_cannot_replace_the_connectivity_offer(self):
        from . import __main__ as cli
        path = self.root/"plan.json"
        cfg = dict(mode="smoke", round_id="CONNECTIVITY", run="nonstandard",
                   model="gpt-5.4-2026-03-05", pin=p.identity("openai"),
                   budget=dict(cli.connectivity("openai")["budget"], investigation=p.USD, request=p.USD),
                   expires=c.now()+7200, reason="Nonstandard test settings")
        path.write_text(r.encode(cfg), encoding="ascii")
        args = cli.parser().parse_args(["plan", str(path)])
        self.assertRaises(r.Invalid, cli.execute, self.db, args)
        self.assertFalse(self.db.execute("SELECT 1 FROM proposals").fetchone())
        cfg.update(mode="audit", round_id=roles.ARCHIVE[2], run="fixture-audit")
        path.write_text(r.encode(cfg), encoding="ascii")
        subject = cli.execute(self.db, args)["subject"]
        self.assertEqual(c.get(self.db, subject)["mode"], "audit")
        self.assertFalse(c.allowed(self.db, subject) or self.calls)

    def test_transport_rejects_redirects_ambiguous_replies_and_leaks(self):
        # Exercise HTTPS framing below the usual fixture. Never open a socket.
        self.enterContext(patch.dict(os.environ, {"SSLKEYLOGFILE": ""}))
        self.enterContext(patch("socket.socket.connect", side_effect=AssertionError("network disabled")))
        self.enterContext(patch.object(p, "transport", self.real_transport))
        connect = self.enterContext(patch("http.client.HTTPSConnection"))
        connection = connect.return_value
        response = connection.getresponse.return_value

        def request(method, path, body, headers):
            (host,), kwargs = connect.call_args
            self.assertEqual(kwargs["context"].verify_mode, ssl.CERT_REQUIRED)
            self.assertTrue(kwargs["context"].check_hostname)
            self.assertEqual(method, "POST")
            self.assertTrue(path.startswith("/v1/"))
            self.assertEqual(headers["Accept-Encoding"], "identity")
            self.assertEqual("x-api-key" in headers, host == "api.anthropic.com")
            self.assertEqual("Authorization" in headers, host == "api.openai.com")
            meta, data = self.fixture(host, path[4:], headers, r.parse(body))
            response.status = 200
            response.headers = Message()
            response.headers["Content-Type"] = "application/json; charset=utf-8"
            for key, value in meta.items():
                response.headers[key] = value
            response.read.return_value = r.encode(data).encode()

        for model in (p.OPENAI, p.CLAUDE):
            rate = p.price(model, 64)
            pin = p.identity(rate["provider"])
            connection.request.side_effect = request
            calls = []
            self.assertEqual(p.request(rate, "Reply READY", pin, calls.append).text, "READY")
            self.assertEqual(calls, ["count", "dispatch"] if model == p.OPENAI else ["dispatch"])
            response.read.assert_called_with(p.MAX_BODY+1)
            for error in (302, 401, 429, 500, "timeout", "invalid", "oversize"):
                response.status = error if isinstance(error, int) else 200
                marker = "private-response-marker"
                response.read.return_value = marker.encode() + (b"."*p.MAX_BODY if error == "oversize" else b"")
                connection.request.side_effect = TimeoutError(marker) if error == "timeout" else None
                before = connect.call_count
                with self.assertRaises(r.Invalid) as problem:
                    p.request(rate, "Reply READY", pin, Mock())
                self.assertNotIn(marker, str(problem.exception))
                if isinstance(error, int):
                    self.assertEqual(str(problem.exception), "provider HTTP "+str(error))
                elif error == "oversize":
                    self.assertEqual(str(problem.exception), "provider body too large")
                self.assertEqual(connect.call_count, before + 1)
                self.assertEqual(connection.close.call_count, connect.call_count)

    def test_count_scope_mismatch_blocks_generation(self):
        _, job = self.launch(mode="smoke")
        def wrong(*args):
            headers, usage = self.fixture(*args)
            return dict(headers, **{"openai-project": "proj_unexpected"}), usage
        with patch.object(p, "transport", wrong):
            self.assertEqual(rt.run(self.db, job, live=True)["state"], "suspended")
        self.assertEqual(self.calls, [("api.openai.com", "responses/input_tokens")])
        self.assertEqual(rt.usage(self.db)["committed"], 6_432_000)
        self.assertNotIn("proj_unexpected", r.encode(rt.report(self.db, job)))

    def test_claude_and_pinned_scope(self):
        _, job = self.launch(mode="smoke", model=p.CLAUDE)
        with patch.dict(os.environ, {"ANTHROPIC_WORKSPACE_ID": "wrkspc_different"}):
            self.assertRaises(r.Invalid, rt.run, self.db, job, live=True)
        self.assertFalse(self.calls)
        self.assertEqual(rt.run(self.db, job, live=True)["state"], "complete")
        self.assertEqual(rt.usage(self.db)["committed"], 80*1000+20*100+30*5000)
        self.assertEqual(len(self.calls), 1)
        self.assertRaises(r.Invalid, self.launch, mode="smoke", model=p.CLAUDE, run="fixture-02")

    def test_claude_roles_replay_saved_trace_and_reject_corruption(self):
        import science
        envelope = r.parse((c.HERE/"evidence/insertion-3.json").read_bytes())
        self.assertEqual(r.digest(envelope["manifest"]), self.archived["manifestSha256"])
        saved = envelope["manifest"]["checkpoints"][1:10]
        with patch.object(science, "environment", return_value={"trace": "sealed fixture"}), \
                patch.object(science, "measure", side_effect=lambda index, loc: saved[index]["raw"]):
            s, job = self.launch(mode="replicate", model=p.CLAUDE)
            self.assertEqual(rt.run(self.db, job, live=True)["state"], "complete")
        report = rt.report(self.db, job)
        self.assertEqual(len(report["checkpoints"]), 18)
        self.assertEqual(len(self.calls), 7)
        self.assertEqual({x for x, _ in self.calls}, {"api.anthropic.com"})
        self.assertEqual(rt.usage(self.db)["committed"], 7*(80*1000+20*100+30*5000))
        record = {item["role"]: item["evidence"] for item in report["checkpoints"]}
        self.assertEqual(record["crosscheck"]["trace_audit"]["arithmetic"], "verified")
        self.assertEqual(record["calculate"]["finding"]["verdict"], "rejected")
        record["pair-0"]["metrics"]["cdc_bytes"] += 1
        self.assertRaises(r.Invalid, rt.compute, c.get(self.db, s), self.archived,
                          {"prior": record, "role": "calculate"})
        self.assertEqual(self.decide(s, "verify")["disclosure"]["state"], "pending handoff")
        self.assertEqual(bridge.pending(self.db)[0]["job"], job)

    def test_pause_after_dispatch_retains_receipt_once(self):
        _, job = self.launch(model=p.CLAUDE)
        def respond(*args):
            c.controls(self.db, job, "pause")
            return self.fixture(*args)
        with patch.object(p, "transport", respond):
            rt.run(self.db, job, live=True)
        self.assertEqual(c.job(self.db, job)["state"], "paused")
        self.assertEqual(c.job(self.db, job)["step"], 1)
        c.controls(self.db, job, "resume")
        self.assertEqual(rt.run(self.db, job, live=True)["state"], "complete")
        self.assertEqual(len(self.calls), 7)

    def test_signed_billing_mismatch_suspends_next_call(self):
        s, job = self.launch()
        rt.run(self.db, job, live=True, single=True)
        self.decide(s, "settle", {"step": 0, "amount": 12345, "proof": "0"*64})
        self.assertEqual(rt.run(self.db, job, live=True)["state"], "suspended")
        self.assertEqual(rt.usage(self.db)["entries"][0]["status"], "disputed")
        self.assertEqual(len(self.calls), 2)

    def test_late_receipt_cannot_undercount_or_restart(self):
        s, job = self.launch()
        plan = c.get(self.db, s)
        ticket = rt.claim(self.db, job, plan, self.archived)
        rt.gate(self.db, ticket, "dispatch")
        c.controls(self.db, job, "stop")
        with patch.object(c, "now", return_value=c.now()+130):
            self.decide(s, "settle", {"step": 0, "amount": 0, "proof": "1"*64})
        receipt = p.receipt(plan["rate"], "late", 40, 0, 1, "late-receipt")
        rt.finish(self.db, ticket, {"verified": False}, None, receipt)
        usage = rt.usage(self.db)
        self.assertEqual(usage["entries"][0]["status"], "disputed")
        self.assertEqual(usage["committed"], plan["rate"]["reserved_nano"])
        self.assertEqual(c.job(self.db, job)["step"], 0)
        self.assertFalse(self.calls)

    def test_stop_preserves_inflight_receipt_without_redispatch(self):
        _, job = self.launch(model=p.CLAUDE)
        def respond(*args):
            c.controls(self.db, job, "stop")
            return self.fixture(*args)
        with patch.object(p, "transport", respond):
            self.assertEqual(rt.run(self.db, job, live=True)["state"], "stopped")
        self.assertEqual(c.job(self.db, job)["step"], 1)
        self.assertEqual(len(self.calls), 1)
        c.controls(self.db, job, "resume")
        self.assertEqual(rt.run(self.db, job, live=True)["state"], "complete")
        self.assertEqual(len(self.calls), 7)

    def test_daily_and_request_caps(self):
        ceiling = p.price(p.OPENAI)["reserved_nano"]
        for name, limit in (("requests", 1), ("day", ceiling+196500), ("cycle", ceiling+393000)):
            _, job = self.launch(run="fixture-"+name, **{name: limit})
            self.assertEqual(rt.run(self.db, job, live=True)["state"], "suspended")
            self.assertEqual(c.job(self.db, job)["step"], 1)
        self.assertEqual(len(self.calls), 6)

    def test_order_identity_expiry(self):
        s = self.proposal()
        self.assertRaises(r.Invalid, c.start, self.db, s)
        self.assertRaises(r.Invalid, c.challenge, self.db, s, "budget")
        msg = c.challenge(self.db, s, "review")
        self.assertRaises(r.Invalid, c.sign, self.db, s, "review", self.signature("operator", msg))
        self.decide(s, "review")
        with patch.object(c, "now", return_value=c.now()+86401):
            self.assertRaises(r.Invalid, c.challenge, self.db, s, "budget")
        self.assertRaises(r.Invalid, self.proposal, model=p.CLAUDE, request=100_000_000)
        self.assertRaises(r.Invalid, roles.validate, "design", '{"note":"x","concern":true,"citations":["unknown"]}', ["protocol"])

    def test_cap_and_reservation_race(self):
        import concurrent.futures
        ceiling = p.price(p.OPENAI)["reserved_nano"]
        jobs = [self.launch(run=f"fixture-{i}", investigation=ceiling)[1] for i in range(2)]

        def claim(j):
            db = c.connect(self.state)
            try:
                return rt.claim(db, j, c.get(db, c.job(db, j)["fingerprint"]), self.archived)
            finally:
                db.close()
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            tickets = list(pool.map(claim, jobs))
        self.assertEqual(sum(bool(t) for t in tickets), 1)
        self.assertEqual(rt.usage(self.db)["committed"], ceiling)
        self.assertIn("suspended", [c.job(self.db, job)["state"] for job in jobs])

    def test_interrupted_call_is_never_replayed(self):
        s, job = self.launch()
        ticket = rt.claim(self.db, job, c.get(self.db, s), self.archived)
        rt.gate(self.db, ticket, "dispatch")
        with patch.object(c, "now", return_value=c.now()+121):
            self.assertFalse(rt.once(self.db, job, live=True))
        self.assertEqual(c.job(self.db, job)["state"], "suspended")
        self.assertRaises(r.Invalid, c.controls, self.db, job, "resume")
        self.assertEqual(rt.usage(self.db)["committed"], p.price(p.OPENAI)["reserved_nano"])
        self.assertFalse(self.calls)

    def test_emergency_stops_before_generation(self):
        s, job = self.launch()
        def interrupt(*args):
            c.controls(self.db, None, "emergency")
            return self.fixture(*args)
        with patch.object(p, "transport", interrupt):
            rt.once(self.db, job, live=True)
        self.assertEqual(len(self.calls), 1)
        self.assertFalse(c.allowed(self.db, s))
        self.assertFalse(ledger.policy(self.db)["enabled"])
        self.assertEqual(c.job(self.db, job)["state"], "suspended")
        self.assertEqual(rt.report(self.db, job)["checkpoints"], [])

    def test_unknown_response_suspends_without_fallback(self):
        _, job = self.launch(model=p.CLAUDE)
        def fail(*args):
            headers, response = self.fixture(*args)
            response["usage"]["cache_creation_input_tokens"] = 50
            return headers, response
        with patch.object(p, "transport", fail):
            rt.run(self.db, job, live=True)
        self.assertEqual(c.job(self.db, job)["state"], "suspended")
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(rt.usage(self.db)["committed"], p.price(p.CLAUDE)["reserved_nano"])
