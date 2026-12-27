"""Isolated DITS integration tests. Real temporary signatures, no live credentials."""
from __future__ import annotations

import json
import os
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import unittest
from unittest.mock import patch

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
        self.decide(s, "verify")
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

    def test_claude_and_pinned_scope(self):
        _, job = self.launch(mode="smoke", model=p.CLAUDE)
        with patch.dict(os.environ, {"ANTHROPIC_WORKSPACE_ID": "wrkspc_different"}):
            self.assertRaises(r.Invalid, rt.run, self.db, job, live=True)
        self.assertFalse(self.calls)
        self.assertEqual(rt.run(self.db, job, live=True)["state"], "complete")
        self.assertEqual(rt.usage(self.db)["committed"], 80*1000+20*100+30*5000)
        self.assertEqual(len(self.calls), 1)
        self.assertRaises(r.Invalid, self.launch, mode="smoke", model=p.CLAUDE, run="fixture-02")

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
