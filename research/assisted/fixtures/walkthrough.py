"""Finite end-to-end SOFTWARE TEST. Uses only a new ignored directory and disposable keys."""
from __future__ import annotations

import argparse
from contextlib import ExitStack, closing
from pathlib import Path
import secrets
import subprocess
import tempfile
import time
from unittest.mock import patch

import psutil

from publication import authority, records as r
from .. import adaptive as ad, control as c, runtime, server
from ..lab import archive as a, audit, registration as reg
from . import matrix as fx


def check_denied(func, *args):
    try:
        func(*args)
    except r.Invalid:
        return
    raise AssertionError("unexpected authorization")


def keys(directory):
    result = {}
    for role in sorted(set(c.SIGNERS.values()) | {"custodian"}):
        key = directory/role
        subprocess.run([authority.utility(), "-q", "-t", "ed25519", "-N", "", "-f", key],
                       check=True, capture_output=True, timeout=15)
        result[role] = " ".join(key.with_suffix(".pub").read_text().split()[:2])
    return result


def signature(directory, role, purpose, message):
    return subprocess.run([authority.utility(), "-Y", "sign", "-f", directory/role, "-n", purpose],
                          input=message, capture_output=True, timeout=15, check=True).stdout


def sign(console, db, directory, subject, action):
    query = dict(op="challenge", subject=subject, action=action)
    answer = console.command(db, query)
    msg = answer["message"].encode()
    r.require(r.sha(msg) == answer["sha256"] and answer["namespace"] == c.NAMESPACE and
              r.parse(msg)["plan"]["run"].startswith("excluded-"), "unsigned synthetic scope")
    sig = signature(directory, c.SIGNERS[action], c.NAMESPACE, msg)
    console.command(db, dict(query, op="sign", signature=sig.decode("ascii")))


def proposal(db, phase, public, directory, catalog, pins, vault):
    """Substitute test-only receipts for real intake, never use a study mirror, paper or source bundle."""
    state = reg.state_path(db)
    info = ad.dossier(db, phase)
    parent = info["predecessor"]
    previous = ad.prior(db, phase)
    flags = {}
    if previous:
        original = vault.load(previous["inventory"])
        flags = vault.load(original["result"]["decisions"])["review_flags"]
    release = dict(phase=phase, predecessor=parent, disclosure="none", events=["excluded software test"])
    lineage = dict(unresolved=[], adjudicated={k: "separate-lineage" for k in flags})
    stub = vault.seal(dict(synthetic=True, scope=fx.DOMAIN), "Excluded software placeholder")
    retained = {name: vault.put(a.read_file(state/"intake/media"/name), "Excluded media "+name, a.BLOB)
                for name in catalog}
    refs = dict(paper=stub, publisher=stub, history=stub, source_bundle=stub,
                source_inventory=vault.seal(dict(prior={}, media=retained), "Synthetic inputs only"),
                catalog=vault.seal(catalog, "Excluded test media"),
                release=vault.seal(release, "Excluded software release"),
                lineage_review=vault.seal(lineage, "Software fixture lineage"))
    limits = dict(info["bounds"], core_seconds=2700, wall_seconds=3000, ram_bytes=a.GIB, storage_bytes=a.GIB)
    info.update(verdict="approve", record_id="excluded-"+phase, public_key=public["custodian"],
                names={k: "excluded-software-"+k for k in reg.NAMES}, review={k: fx.DOMAIN for k in reg.SECTIONS},
                core=psutil.Process().cpu_affinity()[0], expires=c.now()+3600, bounds=limits,
                storage_estimate_bytes=128*1024**2, recorded_utc=r.utc(), source_retrieved_utc=r.utc(),
                conflicts=fx.DOMAIN, objections=fx.DOMAIN, prior_knowledge=fx.DOMAIN,
                resolution=fx.DOMAIN, power_mode=fx.DOMAIN, independent=True, rights=True,
                isolated=True, blind=True, backup_checked=True)
    for key in ("history", "source_bundle", "lineage_review", "release"):
        info[key+"_sha256"] = refs[key]["sha256"]
    raw = r.encode(info).encode()
    path = state/"intake/custody.json"
    # The live intake slot accepts only that fixed filename. Use one separate
    # fixture slot per phase and retain every original byte in both test stores.
    if path.exists():
        prior = r.parse(a.read_file(path))
        path.rename(path.with_name(prior["record_id"]+".json"))
    with path.open("xb") as fp:
        fp.write(raw)
    signers = c.trust(db)[1]
    check_denied(reg.package, db, path, info["revision"], parent, signers)
    reg.check_consent(info, info["revision"], phase, parent, signers)
    refs["custody"] = vault.put(raw, "Excluded test authority")
    refs["signature"] = vault.put(signature(directory, "custodian", reg.APPROVAL, raw),
                                  "Excluded test signature", "application/ssh-signature")
    refs["hardware"] = vault.seal(reg.environment(info), "Fixture software and host")
    refs["tools"] = [vault.put(a.read_file(reg.tool(k)), "Test executable "+k, a.BLOB)
                     for k in ("adaptive_probe", "research_probe")]
    with patch.object(reg, "package", return_value=(info, refs, pins, vault)):
        return ad.prepare(db, path)


def wait_for_job(db, console, subject, job, desired):
    deadline = time.monotonic()+3000
    while True:
        with console.lock:
            thread = console.workers.get(job)
        if not thread:
            break
        if time.monotonic() >= deadline:
            c.controls(db, job, "emergency")
            raise AssertionError("software rehearsal timeout")
        thread.join(timeout=1)
    row = c.job(db, job)
    if row["state"] != desired:
        for item in runtime.report(db, job)["events"][-5:]:
            detail = item["detail"]
            print(item["kind"], {k: detail[k] for k in ("fault", "cause", "reason", "last_unit") if k in detail})
        raise AssertionError(f"expected {desired}, observed {row['state']}")
    r.require(row["fingerprint"] == subject, "job identity drift")


def exercise(db, root, directory, public, catalog, pins):
    console = server.Console(root/"operator", secrets.token_hex(32), operate=True, live=False)
    vault = a.Vault(*reg.roots(root/"operator"), 2*a.GIB)
    c.enroll(db, {k: public[k] for k in set(c.SIGNERS.values())})
    report = []
    for phase in reg.PHASES:
        print("Software fixture", phase, flush=True)
        subject = proposal(db, phase, public, directory, catalog, pins, vault)
        check_denied(c.start, db, subject)
        for action in ("review", "implementation", "budget", "execute"):
            sign(console, db, directory, subject, action)
        plan = next(x for x in console.command(db, {"op": "status"})["plans"] if x["id"] == subject)
        r.require(plan["ready"] and not plan["rate"], "offline authorization missing")
        job = console.command(db, dict(op="start", subject=subject))["job"]
        if phase == "inventory":
            wait_for_job(db, console, subject, job, "suspended")
            r.require(db.execute("SELECT COUNT(*) FROM units WHERE job=?", (job,)).fetchone()[0] == 1,
                      "missing verified restart point")
            console.command(db, dict(op="resume", subject=subject, job=job))
        wait_for_job(db, console, subject, job, "complete")
        details = console.command(db, dict(op="inspect", subject=subject))
        r.require(len(details["record"]["checkpoints"]) == 1, "bad phase checkpoint")
        if phase != reg.PHASES[-1]:
            check_denied(ad.prior, db, reg.PHASES[reg.PHASES.index(phase)+1])
        sign(console, db, directory, subject, "verify")
        checkpoint = c.verified_checkpoint(db, job)
        for row in db.execute("SELECT o.* FROM outcomes o JOIN attempts a ON a.id=o.attempt "
                              "WHERE o.job=? ORDER BY a.sequence", (job,)):
            ref = r.parse(row["manifest"])
            body = a.validate(vault.load(ref))
            result = body["result"]
            before = a.validate(vault.load(result["plan"]))
            r.require(before["attempt_id"] == body["attempt_id"] and before["status"] == "planned"
                      and body["status"] == row["status"], "manifest identity")
            if row["status"] == "complete":
                r.require(ref == checkpoint["evidence"]["manifest"], "verified artifact mismatch")
            else:
                r.require(phase == "inventory" and row["status"] == "interrupted" and len(result["raw"]) == 2
                          and result["incidents"], "lost synthetic failure")
            with closing(c.connect(inspect_only=True)) as later:
                audit_report = audit.verify(later, row["attempt"])
            r.require(audit_report["manifest_sha256"] == ref["sha256"] and
                      audit_report["attempt"].startswith("excluded-"), "unverified software scope")
            usage = vault.load(result["usage"])
            r.require(usage == r.parse(row["resources"]) and usage["duration_ns"] > 0 and
                      all(usage[k] <= before["bounds"][k] for k in
                          ("core_seconds", "wall_seconds", "storage_bytes", "ram_bytes")), "unbounded execution")
            item = dict(attempt=body["attempt_id"], manifest=ref["sha256"], plan=result["plan"]["sha256"],
                        status=row["status"], cases=audit_report["cases"], usage=usage,
                        checked_artifacts=audit_report["checked_artifacts"],
                        deliberate_failures=audit_report["failed_cases"])
            if phase == "verification":
                verification = vault.load(result["decisions"])
                r.require(verification["max_discrepancy"] <= 1e-9 and not verification["human_attestation"],
                          "verification error")
                item["verification"] = verification
            with (root/(item["attempt"]+".json")).open("x", encoding="utf-8") as out:
                out.write(r.encode(item))
            report.append(item)
            print(item["attempt"], item["status"], item["cases"], "catalog rows", usage["wall_seconds"],
                  "wall s charged", flush=True)
        check_denied(c.start, db, subject)
    r.require(not runtime.usage(db)["entries"] and not db.execute("SELECT 1 FROM referrals").fetchone()
              and not console.workers, "fixture escaped its scope")
    c.controls(db, None, "emergency")
    return report


def excluded_manifest(builder, root):
    """Keep fixture provenance truthful even when a manifest is viewed outside the test log."""
    def build(plan, proof, vault, sequence, previous):
        r.require(plan["run"].startswith("excluded-") and vault.root == root/"operator/adaptive",
                  "fixture cannot seal research evidence")
        doc = builder(plan, proof, vault, sequence, previous)
        doc["objective"] = fx.DOMAIN+" · exercise "+plan["phase"]+" software only"
        doc["limitations"] = ("Excluded software test. Synthetic media, controls, custody, disclosures and signers. "
                              "No scientific approvals, real evidence, study inputs, claims or publication.")
        doc["seed_recipe"] = a.source("research/assisted/fixtures/matrix.py", plan["code"])
        doc["environment"]["storage"] = "Test-only separate directories on the same volume"
        doc["sources"][0]["scope"] = "Test receipt placeholder. No source verification claimed."
        args = ["python", "-B", "-E", "-m", "research.assisted.fixtures.walkthrough"]
        for index, cmd in enumerate(doc["commands"]):
            cmd["argv"] = args if index == 0 else args+["--verify", root.name]
            env = vault.load(cmd["environment"])
            env.update(domain=fx.DOMAIN, phase=[*args[:4], fx.PROCESS], timing=[*args[:4], fx.PROCESS])
            cmd["environment"] = vault.seal(env, "Software-only child environment")
        doc["replay_instructions"] = vault.seal(
            dict(launch=doc["commands"][0], check=doc["commands"][1],
                 prerequisites=["Use the exact checkout and release examples. Every replay has a new excluded ID.",
                                "The check command opens this test's ledger read-only."]),
            "Synthetic software test only")
        return a.validate(doc)
    return build


def recheck(run):
    root = fx.checked_root(run)
    raw = a.read_file(root/"result.json")
    report = r.parse(raw)
    r.require(report["scope"] == fx.DOMAIN and report["study_data"] is False and
              report["human_approval"] is False and report["provider_requests"] == 0, "wrong fixture report")
    with ExitStack() as stack:
        fx.restrict(root, stack)
        db = stack.enter_context(closing(c.connect(inspect_only=True)))
        attempts = [x[0] for x in db.execute("SELECT id FROM attempts ORDER BY rowid")]
        expected = ["excluded-inventory-A1"]+["excluded-"+phase+("-A2" if phase == "inventory" else "-A1")
                                           for phase in reg.PHASES]
        r.require(attempts == expected and len(attempts) == len(report["attempts"]) and
                  not runtime.usage(db)["entries"], "unexpected attempt set or provider use")
        for n, (key, item) in enumerate(zip(attempts, report["attempts"], strict=True)):
            sealed = audit.verify(db, key)
            r.require(r.parse(a.read_file(root/(key+".json"))) == item and key == item["attempt"]
                      and sealed["manifest_sha256"] == item["manifest"] and sealed["plan_sha256"] == item["plan"]
                      and sealed["signed_verification"] == bool(n) and sealed["cases"] == item["cases"]
                      and sealed["failed_cases"] == item["deliberate_failures"]
                      and sealed["status"] == item["status"] == ("complete" if n else "interrupted"),
                      "inconsistent fixture manifest")
            print(key, sealed["status"], sealed["cases"], "rows verified", flush=True)
    print("Checked excluded software only", run, r.sha(raw), flush=True)


def main():
    parser = argparse.ArgumentParser(description=fx.DOMAIN)
    parser.add_argument("--verify", metavar="FIXTURE_ID", help="Reopen a completed software test read-only.")
    args = parser.parse_args()
    if args.verify is not None:
        return recheck(args.verify)
    code = c.code()
    c.clean(code)
    pins, _ = reg.static(code)
    preflight = reg.preflight(code)
    r.require("missing" not in preflight["tools"].values(), "both frozen release examples required")
    root = fx.OUTPUT / secrets.token_hex(16)
    r.require(root.resolve() == root and not root.exists(), "new fixture root required")
    root.mkdir(mode=0o700, parents=True)
    (root/fx.MARKER).write_bytes(fx.DOMAIN.encode())
    print(fx.DOMAIN, root.name, code, flush=True)
    state = root/"operator"
    for directory in (state, state/"adaptive", state/"intake", state/"intake/media", root/"mirror"):
        directory.mkdir(mode=0o700)
    started = time.monotonic_ns()
    with ExitStack() as stack:
        fx.restrict(root, stack)
        stack.enter_context(patch.object(ad, "manifest", excluded_manifest(ad.manifest, root)))
        stack.enter_context(patch.object(reg, "preflight", return_value=preflight))
        db = stack.enter_context(closing(c.connect(state, create=True)))
        signer = Path(stack.enter_context(tempfile.TemporaryDirectory(prefix="excluded-software-")))
        report = exercise(db, root, signer, keys(signer), fx.media(state/"intake/media"), pins)
    c.clean(code)
    summary = dict(scope=fx.DOMAIN, study_data=False, human_approval=False, provider_requests=0,
                   commit=code, versions=preflight["environment"], tools=preflight["tools"],
                   attempts=report, elapsed_ns=time.monotonic_ns()-started, same_volume_test_copies=True,
                   source_manifest_hashes=preflight["protocol"])
    with (root/"result.json").open("xb") as stream:
        stream.write(r.encode(summary).encode())
    print("PASS", root.name, a.file_digest(root/"result.json"), flush=True)


if __name__ == "__main__":
    main()
