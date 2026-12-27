"""Explicit offline phase authorizations for the single registered fourth round."""
from __future__ import annotations

import os
import subprocess
import sys
import time

import ledger
from publication import authority, records as r
from . import ROOT, roles, control as c, runtime
from .lab import archive as a, registration as reg


def preflight():
    return reg.preflight(c.code())


def prior(db, phase):
    r.require(phase in reg.PHASES, "unknown phase")
    parents = {}
    for earlier in reg.PHASES[:reg.PHASES.index(phase)]:
        item = db.execute("""SELECT o.*,j.fingerprint FROM outcomes o JOIN jobs j ON j.id=o.job
                             WHERE o.phase=? AND o.status='complete' AND j.state='complete'""",
                          (earlier,)).fetchone()
        r.require(item, "missing independently accepted predecessor: " + earlier)
        checkpoint = c.verified_checkpoint(db, item["job"])
        manifest_ref = r.parse(item["manifest"])
        r.require(checkpoint["role"] == earlier and checkpoint["evidence"]["phase"] == earlier
                  and checkpoint["evidence"]["manifest"] == manifest_ref, "verified phase manifest mismatch")
        parents[earlier] = manifest_ref
    return parents


def dossier(db, phase):
    parents = prior(db, phase)
    return reg.template(c.code(), phase, r.digest(parents))


def require_disposition(plan):
    r.require(plan["round"] == roles.ADAPTIVE and plan["study"] == "DITS-INV-0004" and
              plan["phase"] in reg.PHASES and plan["flow"] == [plan["phase"]] and
              plan["consent"]["verdict"] == "approve" and plan["budget"] == plan["consent"]["bounds"]
              and plan["budget"]["api_requests"] == 0 and plan["budget"]["external_spend_usd"] == 0 and
              plan["code"] == plan["consent"]["revision"] and plan["consent"]["phase"] == plan["phase"]
              and plan["consent"]["predecessor"] == r.digest(plan["parents"]), "invalid protocol disposition")


def prepare(db, path):
    code = c.code()
    c.clean(code)
    r.require(path.absolute() == reg.state_path(db)/"intake/custody.json", "untrusted intake path")
    raw = r.parse(a.read_file(path.absolute(), 64000))
    parents = prior(db, raw["phase"])
    info, inputs, pins, vault = reg.package(db, path, code, r.digest(parents), c.trust(db)[1])
    phase = info["phase"]
    access = vault.load(inputs["release"])
    r.require(access.get("phase") == phase and access.get("predecessor") == r.digest(parents)
              and access.get("disclosure") == "none" and access.get("events"), "custody log required")
    lineage = vault.load(inputs["lineage_review"])
    r.require(lineage.get("unresolved") == [] and type(lineage.get("adjudicated")) is dict,
              "unresolved lineage")
    if parents:
        original = vault.load(parents["inventory"])
        previous = vault.load(original["independent_protocol_review"])
        for key in ("names", "public_key", "tools", "environment", "revision", "protocol",
                    "source_bundle_sha256", "history_sha256", "core", "power_mode"):
            r.require(info[key] == previous[key], "phase prerequisite drift")
        summary = vault.load(original["result"]["decisions"])
        r.require(all(lineage["adjudicated"].get(k) == "separate-lineage" for k in summary["review_flags"]),
                  "signed lineage adjudication missing")
    body = dict(mode="adaptive", ledger=c.trust(db)[0], study="DITS-INV-0004", round=roles.ADAPTIVE,
                run=info["record_id"], phase=phase, code=code, flow=[phase], pins=pins, inputs=inputs,
                consent=info, parents=parents, budget=info["bounds"], expires=info["expires"],
                reason="One approved offline phase. No provider access.")
    require_disposition(body)
    return c.proposed(db, body)


def ready(db, plan):
    require_disposition(plan)
    phase = plan["phase"]
    r.require(prior(db, phase) == plan["parents"], "prior phase changed")
    r.require(not db.execute("SELECT 1 FROM outcomes WHERE phase=? AND status='complete'", (phase,)).fetchone(),
              "phase already sealed")
    info = plan["consent"]
    reg.check_consent(info, plan["code"], phase, r.digest(plan["parents"]), c.trust(db)[1])
    vault = a.Vault(*reg.roots(reg.state_path(db)), plan["budget"]["storage_bytes"])
    refs = plan["inputs"]
    raw = vault.read(refs["custody"])
    r.require(r.parse(raw) == info and vault.load(refs["hardware"]) == reg.environment(info), "host drift")
    authority.verify_signature("custodian", info["public_key"], reg.APPROVAL, raw, vault.read(refs["signature"]))
    for key in ("publisher", "paper", "source_bundle", "history", "lineage_review", "release"):
        vault.read(refs[key])
    for ref in refs["tools"]:
        vault.read(ref)
    return vault


def run_phase(db, run):
    row = db.execute("SELECT id FROM jobs WHERE json_extract(plan,'$.run')=? AND "
                     "json_extract(plan,'$.mode')='adaptive'", (run,)).fetchone()
    r.require(row, "start the approved phase before working it")
    return runtime.run(db, row["id"], single=True)


def manifest(plan, proof, vault, sequence, previous):
    info, inputs = plan["consent"], plan["inputs"]
    phase, code = plan["phase"], plan["code"]
    attempt = plan["run"]+"-A"+str(sequence)
    docs = {x["locator"].split("/")[-1]: x for x in plan["pins"]}
    readme = vault.read(docs["README.md"]).decode("utf-8")
    question = a.validator().schema["properties"]["question"]["const"]
    r.require(question in readme, "research question changed")
    instrument = vault.load(inputs["hardware"])
    approval = vault.seal(proof, "Scientific review, implementation, finance and operator signatures")
    env = vault.seal({"python": "-B -E", "thread_limits": list(THREADS), "threads": 1, "network": False},
                     "Sanitized execution contract")
    command = {"id": "phase-"+phase, "cwd": ".", "argv": [*reg.COMMAND, plan["run"]],
               "environment": env, "expected_outputs": ["sealed attempt manifest", "ordered case catalogs"]}
    run_history = [roles.DRAFT, *(vault.load(ref)["manifest_id"] for ref in plan["parents"].values())]
    if previous:
        run_history.append(vault.load(previous)["manifest_id"])
    inventory = (vault.load(plan["parents"]["inventory"])["result"]["decisions"]
                 if phase != "inventory" else inputs["catalog"])
    citation = dict(title="FastCDC", creators=["Wen Xia et al."], publisher="USENIX ATC", year=2016,
                    identifier=r.CITATION, retrieved_utc=info["source_retrieved_utc"],
                    scope=roles.SCOPE, verification=inputs["publisher"], local_copies=[inputs["paper"]])
    claims = [tuple(part.strip() for part in line.strip("|").split("|"))
              for line in readme.splitlines() if line.startswith("| ") and line[3:6] == " · "]
    r.require([row[0][:1] for row in claims] == list("PSCTGF") and
              all(len(row) == 3 and all(row) for row in claims), "incomplete registered hypotheses")
    hypothesis = "\n".join(label+" "+alternative for label, _, alternative in claims)
    nulls = "\n".join(label+" "+null for label, null, _ in claims)
    result = dict(investigation_id=plan["study"], round_id=plan["round"], manifest_id=attempt+"-PLAN",
        run_id=plan["run"], attempt_id=attempt, predecessors=run_history, phase=phase, status="planned",
        created_utc=r.utc(), operator=info["names"]["operator"], repository_commit=code, question=question,
        objective="One pre-edit choice for two exact revisions, phase "+phase, hypotheses=hypothesis,
        nulls=nulls, competing_explanations="Forecast, length alignment, metadata price and dependence.",
        assumptions="Declared profile grid and forecast weights. No physical storage inference.",
        equations="A=P+40U+48N+128. L=E[(A+D)/(n+m)]. See frozen analysis and benchmark.",
        initial_conditions="One pristine original per edit and a fresh in-memory store per pair and arm.",
        boundary_conditions="Zero-based offsets. Strict internal-cut correspondence. Final-short exception.",
        limitations="Fixed generators and host. The cut implementations share the same dependency.",
        protocol=plan["pins"], approval=approval, independent_protocol_review=inputs["custody"],
        sources=[citation], dataset_inventory=inventory, split_and_lineage=inputs["lineage_review"],
        seed_recipe=docs["dataset.md"], configurations=[info["engineering_response"], inputs["catalog"], inputs["release"],
              inputs["signature"], inputs["history"], *inputs["tools"], docs["benchmark.md"]],
        environment=dict(os=instrument["os"], cpu=instrument["cpu"], memory=str(instrument["memory"]),
             storage="Exclusive archive and separate protected backup volume", clock=r.encode(instrument["clock"]),
             affinity=str(info["core"]), build_flags=instrument["features"], precision="exact ratios, binary64",
             threads="one", versions=inputs["hardware"], hardware=inputs["hardware"],
             toolchain=inputs["hardware"], lockfiles=[a.source("Cargo.lock", code),
             a.source("research/assisted/requirements-lab.txt", code)], source_bundle=inputs["source_bundle"]),
        bounds=plan["budget"], commands=[command], analysis_plan=docs["analysis.md"],
        replay_instructions=vault.seal(command, "Replay with independent authorization on the frozen checkout"),
        result=None)
    return a.validate(result)


THREADS = ("OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS", "NUMEXPR_NUM_THREADS",
           "VECLIB_MAXIMUM_THREADS", "BLIS_NUM_THREADS")
PHASE_MODULE = "research.assisted.lab.runner"


def child_env():
    names = ("SystemRoot", "WINDIR", "PATH", "TEMP", "TMP", "LANG", "PROGRAMDATA", "SYSTEMDRIVE",
             "DITS_RESEARCH_BACKUP", "PATHEXT", "COMSPEC")
    return {k: os.environ[k] for k in names if k in os.environ} | {k: "1" for k in THREADS}


def resources(db, phase):
    values = []
    for row in db.execute("SELECT phase,resources FROM outcomes"):
        if (row["phase"] == "replication") == (phase == "replication"):
            values.append((row["phase"], r.parse(row["resources"])))
    return values


def remaining(db, phase, limits):
    records = resources(db, phase)
    value = dict(limits)
    for k, full in (("core_seconds", 86400), ("wall_seconds", 129600), ("storage_bytes", 128*a.GIB)):
        used = sum(x[k] for _, x in records)
        phase_used = sum(x[k] for name, x in records if name == phase)
        value[k] = min(full-used, limits[k]-phase_used)
        r.require(value[k] > 0, "cumulative resource ceiling")
    return value


def outcome(db, job, attempt, vault, state, usage, reason, retry, summary=None, *, ticket=None):
    original = r.parse(attempt["manifest"])
    plan = vault.load(original)
    units = [r.parse(x[0]) for x in db.execute("SELECT record FROM units WHERE job=? ORDER BY rowid", (job,))]
    unit_index = vault.seal(units, "Verified unit references in execution order", packed=True)
    usage_ref = vault.seal(usage, "Conservative host usage and resource ledger")
    decisions = summary or vault.seal(dict(outcome=state, cause=reason), "Attempt disposition")
    raw, catalogs = [unit_index], [v["cases"] for v in units]
    pending = db.execute("""SELECT unit,at,payload FROM worklog l WHERE attempt=? AND job=? AND
          NOT EXISTS (SELECT 1 FROM units u WHERE u.job=l.job AND u.name=l.unit) ORDER BY l.id""",
          (attempt["id"], job))
    partial, unfinished = [], []
    for update in pending:
        fragment = r.parse(a.compressed(update["payload"]))
        partial.append({"name": update["unit"], "at": update["at"], **fragment["detail"]})
        unfinished.extend(fragment["cases"])
    if partial:
        r.require(state != "complete", "attempt has unfinished experimental units")
        raw.append(vault.seal(partial, "Interrupted work, retained only for review", packed=True))
        if unfinished:
            catalogs.append(vault.catalog(unfinished))
    fault = [] if state == "complete" else [a.incident(reason, raw[-1])]
    result = dict(plan=original, started_utc=r.utc(attempt["at"]), ended_utc=r.utc(),
                  duration_ns=usage["duration_ns"], usage=usage_ref, checkpoints=[unit_index],
                  case_catalogs=catalogs or [vault.catalog([])], raw=raw,
                  processed=[decisions], validation=[u["check"] for u in units] or [unit_index],
                  incidents=fault, decisions=decisions, limitations=plan["limitations"],
                  unresolved="Dependent findings require independent review. A failed or incomplete gate stays open.",
                  reviews=[plan["independent_protocol_review"]], reproduction=plan["replay_instructions"])
    body = a.validate(dict(plan, status=state, result=result, created_utc=r.utc(), manifest_id=attempt["id"]+"-OUT"))
    final = vault.seal(body, "Sealed outcome and all attempts preserved")
    with ledger.atomic(db):
        if state == "complete":
            r.require(ticket and ticket["id"] == job and runtime.current(db, ticket)
                      and not retry and summary, "stale phase completion")
        db.execute("INSERT INTO outcomes VALUES(?,?,?,?,?,?,?,?)",
                   (attempt["id"], job, c.now(), attempt["phase"], state, r.encode(final), r.encode(usage), int(retry)))
        ledger.event(db, job, "phase outcome", {"attempt": attempt["id"], "status": state,
                                               "digest": final["sha256"], "reason": reason})
        if ticket and retry and runtime.current(db, ticket):
            runtime.suspend(db, c.job(db, job), reason)
        elif ticket and not retry:
            evidence = {"manifest": final, "phase": attempt["phase"], "usage": usage, "summary": summary}
            runtime.finish(db, ticket, evidence, None if state == "complete" else reason, None)
    return final


def usage_record(seconds, peak, written, measured=None):
    # One core is pinned. Charge the complete supervised elapsed duration
    # against both ceilings even when the child was waiting for I/O.
    import math
    cpu_ns = (measured or {}).get("tree_cpu_ns", 0)
    return dict(core_seconds=math.ceil(max(seconds, cpu_ns/1e9)), wall_seconds=math.ceil(seconds),
                duration_ns=int(seconds*1e9), ram_bytes=peak, storage_bytes=written,
                metering="single-core elapsed upper bound", measured=measured or {})


def supervise(db, ticket, attempt, limits, core, observations, started):
    import psutil
    from .lab.resources import Meter
    last, meter = 0, None
    pid = ticket["id"]
    child = subprocess.Popen([sys.executable, "-B", "-E", "-m", PHASE_MODULE],
                              cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL, env=child_env())
    try:
        meter = Meter(child, core, limits)
        if meter.check() or not runtime.current(db, ticket):
            return "stopped", meter.peak, "startup cap or authority"
        child.stdin.write(r.encode({"attempt": attempt, "job": pid, "token": ticket["token"],
                                    "limits": limits}).encode())
        child.stdin.close()
        while child.poll() is None:
            if not runtime.current(db, ticket):
                return "stopped", meter.peak, "authority, interruption or deadline"
            elapsed = time.monotonic()-started
            violation = meter.check()
            if violation or elapsed >= min(limits["wall_seconds"], limits["core_seconds"])-.25:
                return "stopped", meter.peak, violation or "execution ceiling"
            if elapsed-last >= 12:
                with ledger.atomic(db):
                    deadline = r.parse(c.job(db, pid)["plan"])["expires"]
                    db.execute("UPDATE jobs SET expires=? WHERE id=? AND token=? AND state='running'",
                               (min(deadline, c.now()+90), pid, ticket["token"]))
                last = elapsed
            time.sleep(.1)
        violation = meter.check()
        observations["exit_code"] = child.returncode
        if violation or meter.data.get("active", 0):
            return "stopped", meter.peak, violation or "unjoined worker"
        if child.returncode == 0:
            return "complete", meter.peak, "last check sealed"
        if child.returncode == 75:
            return "interrupted", meter.peak, "transient I/O"
        return "failed", meter.peak, "quarantined phase"
    finally:
        try:
            if meter:
                if not meter.job and child.poll() is None:
                    for sub in reversed(meter.process.children(recursive=True)):
                        try:
                            sub.kill()
                        except psutil.NoSuchProcess:
                            pass
                meter.close()
                observations.update(meter.data)
        finally:
            if child.poll() is None:
                child.kill()
            child.wait()
            if not child.stdin.closed:
                child.stdin.close()


def disk(root):
    # Count allocated blocks conservatively, including interrupted writes.
    def blocks(n):
        return ((n+4095)//4096+1)*4096
    size = sum(blocks(x.stat().st_size) for x in root.parent.glob("assisted.sqlite*") if x.is_file())
    if (root/"objects").exists():
        with os.scandir(root/"objects") as prefixes:
            for prefix in prefixes:
                r.require(prefix.is_dir(follow_symlinks=False), "invalid archive prefix")
                with os.scandir(prefix.path) as files:
                    size += sum(blocks(x.stat(follow_symlinks=False).st_size) for x in files)
    return size


def dispatch(db, job_id, plan):
    row = c.job(db, job_id)
    current = c.validate_active(db, row["fingerprint"])
    r.require(current == plan, "plan drift")
    vault = ready(db, plan)
    phase = plan["phase"]
    signed = c.signed_authority(db, row["fingerprint"])
    ticket = runtime.claim(db, job_id, plan, None)
    if not ticket:
        return False
    started = time.monotonic()
    try:
        previous = None
        attempts = db.execute("""SELECT a.*,o.manifest AS sealed,o.retry FROM attempts a LEFT JOIN outcomes o
                                ON o.attempt=a.id WHERE a.job=? ORDER BY sequence""", (job_id,)).fetchall()
        if attempts:
            last = attempts[-1]
            if not last["sealed"]:
                span = max(1, c.now()-last["at"])
                lost = usage_record(span, plan["budget"]["ram_bytes"], disk(vault.root))
                permitted = len(attempts) < plan["budget"]["max_attempts"] and reg.PHASES.index(phase) < 4
                outcome(db, job_id, last, vault, "interrupted", lost, "expired supervisor lease",
                        permitted, ticket=ticket)
                return False
            r.require(last["retry"] and len(attempts) < plan["budget"]["max_attempts"],
                      "no retry permitted")
            previous = r.parse(last["sealed"])
        caps = remaining(db, phase, plan["budget"])
        reserved = disk(vault.root)
        caps["storage_bytes"] = min(caps["storage_bytes"], 128*a.GIB-reserved)
        r.require(caps["storage_bytes"] >= plan["consent"]["storage_estimate_bytes"] and
                  caps["storage_bytes"] > 4*1024**2, "insufficient remaining archival budget")
        seq = len(attempts)+1
        body = manifest(plan, signed, vault, seq, previous)
        ref = vault.seal(body, "Preregistered phase before execution")
        attempt_id = body["attempt_id"]
        with ledger.atomic(db):
            r.require(runtime.current(db, ticket) and not db.execute(
                "SELECT 1 FROM attempts a LEFT JOIN outcomes o ON a.id=o.attempt WHERE o.attempt IS NULL"
            ).fetchone(), "another phase is unresolved")
            db.execute("INSERT INTO attempts VALUES(?,?,?,?,?,?)",
                       (attempt_id, job_id, phase, seq, c.now(), r.encode(ref)))
            ledger.event(db, job_id, "phase sealed", {"phase": phase, "manifest": ref})
        attempt = db.execute("SELECT * FROM attempts WHERE id=?", (attempt_id,)).fetchone()
        observations = {}
        try:
            state, peak, why = supervise(db, ticket, attempt_id, caps, plan["consent"]["core"], observations, started)
        except (OSError, KeyboardInterrupt):
            state, peak, why = "interrupted", caps["ram_bytes"], "transient process interruption"
        except Exception:
            state, peak, why = "failed", caps["ram_bytes"], "supervisor failure"
        value = db.execute("SELECT summary, measured FROM phase_results WHERE attempt=?", (attempt_id,)).fetchone()
        measured = r.parse(value["measured"]) if value else {}
        measured.update(observations)
        usage = usage_record(time.monotonic()-started, peak, max(0, disk(vault.root)-reserved), measured)
        if state == "complete" and (not value or not runtime.current(db, ticket) or
                                    any(usage[k] > caps[k] for k in ("core_seconds", "wall_seconds",
                                                                    "ram_bytes", "storage_bytes"))):
            state, why = "failed", "unverified final result"
        retry = (state in ("interrupted", "stopped") and seq < caps["max_attempts"] and
                 reg.PHASES.index(phase) < 4 and why in ("transient process interruption",
                 "transient I/O", "authority, interruption or deadline"))
        summary = r.parse(value["summary"]) if value and state == "complete" else None
        outcome(db, job_id, attempt, vault, state, usage, why, retry, summary, ticket=ticket)
        if retry:
            return False
    except Exception as exc:
        with ledger.atomic(db):
            if runtime.current(db, ticket):
                runtime.suspend(db, c.job(db, job_id), str(exc) if isinstance(exc, r.Invalid)
                                else "phase authorization failure")
        raise
    return True
