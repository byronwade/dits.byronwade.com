"""Leased offline child. The only entrance is an explicit signed phase on the operator ledger."""
from __future__ import annotations

import os
import sys
import time

import ledger
from publication import records as r
from .. import control as c
from . import archive as a, registration as reg


class Phase:
    def __init__(self, db, packet):
        self.db = db
        self.job = packet["job"]
        self.token = packet["token"]
        self.attempt = packet["attempt"]
        self.limits = packet["limits"]
        self.last = 0
        self.start = time.monotonic()
        row = c.job(db, self.job)
        self.plan = c.validate_active(db, row["fingerprint"])
        self.phase = self.plan["phase"]
        r.require(self.plan["mode"] == "adaptive" and self.phase in reg.PHASES and
                  self.plan["code"] == c.code(), "unapproved code")
        import psutil
        self.supervisor = psutil.Process(os.getppid())
        self.tick(force=True)
        attempt = db.execute("""SELECT manifest FROM attempts WHERE id=? AND job=? AND
            NOT EXISTS(SELECT 1 FROM outcomes WHERE attempt=?)""", (self.attempt, self.job, self.attempt)).fetchone()
        r.require(attempt, "no matching open phase")
        self.state = reg.state_path(db)
        self.vault = a.Vault(*reg.roots(self.state), self.limits["storage_bytes"]-4*1024**2, guard=self.tick)
        self.manifest = a.validate(self.vault.load(r.parse(attempt[0])))
        r.require(self.manifest["status"] == "planned" and self.phase == self.manifest["phase"]
                  and self.manifest["attempt_id"] == self.attempt, "wrong phase manifest")
        self.verified = {row["name"]: r.parse(row["record"]) for row in db.execute(
                         "SELECT * FROM units WHERE job=? ORDER BY rowid", (self.job,))}
        self.parameters = self.vault.seal({"arms": self.manifest["protocol"],
                                          "phase": self.phase, "code": self.plan["code"]}, "Frozen definitions")
        self.inputs = self.plan["inputs"]
        self.media = self.state/"intake/media"
        self.catalog = r.parse(self.vault.read(self.inputs["catalog"]))
        for name, ref in zip(("adaptive_probe", "research_probe"), self.inputs["tools"], strict=True):
            r.require(a.file_digest(reg.tool(name)) == ref["sha256"], "probe drift")
        self.before = time.process_time_ns()

    def tick(self, force=False):
        now = time.monotonic()
        if force or now-self.last >= .25:
            row = c.job(self.db, self.job)
            r.require(row["state"] == "running" and row["token"] == self.token and
                      c.now() < min(row["expires"], self.plan["expires"]) and
                      self.supervisor.is_running() and os.getppid() == self.supervisor.pid and
                      c.allowed(self.db, row["fingerprint"]) and
                      ledger.policy(self.db)["enabled"], "revoked offline lease")
            r.require(now-self.start < min(self.limits["wall_seconds"], self.limits["core_seconds"]),
                      "phase deadline")
            self.last = now

    def save(self, name, value, cases=(), check=None):
        r.require(name not in self.verified, "unit already saved")
        record = {"name": name, "value": self.vault.seal(value, "Unit record "+name, packed=True),
                  "cases": self.vault.catalog(cases),
                  "check": self.vault.seal(check or dict(checked=name, cases=len(cases)), "Validation record")}
        with ledger.atomic(self.db):
            self.tick(True)
            self.db.execute("INSERT INTO units VALUES(?,?,?,?,?)",
                            (self.job, name, self.attempt, c.now(), r.encode(record)))
            ledger.event(self.db, self.job, "verified experimental unit", {
                "unit": name, "attempt": self.attempt, "digest": r.digest(record), "cases": len(cases)})
        self.verified[name] = record
        return record["value"]

    def saved(self, name):
        return self.vault.load(self.verified[name]["value"])

    def parent(self, phase):
        prior = self.vault.load(self.plan["parents"][phase])
        r.require(prior["phase"] == phase and prior["status"] == "complete" and
                  prior["repository_commit"] == self.plan["code"], "invalid predecessor")
        return prior["result"]

    def summary(self, phase):
        return self.vault.load(self.parent(phase)["decisions"])

    def units(self, phase):
        rows = self.vault.load(self.parent(phase)["checkpoints"][0])
        r.require(len({x["name"] for x in rows}) == len(rows), "duplicate experimental unit")
        return {row["name"]: row for row in rows}

    def finish(self, summary):
        self.tick(True)
        import psutil
        obj = self.vault.seal(summary, "Phase results and limitations", packed=True)
        metrics = dict(cpu_ns=time.process_time_ns()-self.before, rss=psutil.Process().memory_info().rss,
                       archive_bytes=self.vault.spent, units=len(self.verified))
        with ledger.atomic(self.db):
            self.tick(True)
            self.db.execute("INSERT INTO phase_results VALUES(?,?,?)", (self.attempt, r.encode(obj), r.encode(metrics)))


def execute(phase):
    from . import stages
    if phase.phase in ("timing", "replication"):
        from .timing import benchmark
        return benchmark(phase)
    routes = {"inventory": stages.inventory, "controls": stages.controls,
              "development": stages.development, "prediction-lock": stages.lock,
              "test": stages.panel, "transfer": stages.panel, "tail": stages.tail,
              "verification": stages.verify, "adjudication": stages.adjudicate}
    return routes[phase.phase](phase)


def main():
    from threadpoolctl import threadpool_limits
    # Load both BLAS users before threadpoolctl sets the limit.
    import numpy  # noqa: F401
    import scipy.linalg  # noqa: F401
    import psutil
    data = sys.stdin.buffer.read(8192)
    db = c.connect()
    phase = None
    try:
        phase = Phase(db, r.parse(data))
        r.require(psutil.Process().cpu_affinity() == [phase.plan["consent"]["core"]], "invalid affinity")
        with threadpool_limits(limits=1):
            phase.finish(execute(phase))
        return 0
    except Exception as exc:
        if phase:
            reason = str(exc) if isinstance(exc, r.Invalid) else type(exc).__name__
            with ledger.atomic(db):
                ledger.event(db, phase.job, "experimental interruption", {
                    "fault": reason, "attempt": phase.attempt, "last_unit": next(reversed(phase.verified), None)})
        return 75 if isinstance(exc, (InterruptedError, TimeoutError, BrokenPipeError)) else 1
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())
