"""Read-only verification of an already sealed attempt. No solver, draw or queue mutation."""
from __future__ import annotations

from publication import authority, records as r
from .. import control as c
from . import archive as a, registration as reg


def inspect_tree(vault, value, seen):
    """Verify referenced Git and mirrored object bytes, including stored deltas."""
    if isinstance(value, list):
        for child in value:
            inspect_tree(vault, child, seen)
        return
    if not isinstance(value, dict):
        return
    if not {"id", "sha256", "access", "locator", "bytes", "media_type"} <= value.keys():
        for child in value.values():
            inspect_tree(vault, child, seen)
        return
    identity = (value["sha256"], value["bytes"], value["media_type"], value["locator"],
                value["access"], value.get("git_commit"))
    r.require(value["id"] == "sha256:"+value["sha256"], "artifact identity drift")
    if identity in seen:
        return
    seen.add(identity)
    if value["locator"].endswith("#revision"):
        locator = value["locator"].removesuffix("#revision")
        key = locator.rsplit("/", 1)[-1]
        r.require(value["access"] == "protected-local" and locator == a.relative({"sha256": key}),
                  "invalid edit recipe locator")
        payload = a.read_file(vault.root/locator)
        r.require(r.sha(payload) == key == a.file_digest(vault.backup/locator), "damaged edit recipe")
        recipe = r.parse(payload)
        x = vault.read(recipe["original"])
        start, size = recipe["offset"], recipe["remove"]
        r.require(0 <= start <= start+size <= len(x), "damaged edit seam")
        a.validate_hash(value, x[:start]+vault.read(recipe["patch"])+x[start+size:])
        return
    if value["media_type"] in (a.JSON, a.PACKED) and value["access"] != "git":
        inspect_tree(vault, vault.load(value), seen)
    else:
        vault.read(value)


def proof(db, vault, subject, plan, body):
    _, keys = c.trust(db)
    records = vault.load(body["approval"])
    order = c.approvals("adaptive")
    r.require([x["role"] for x in records] == [c.SIGNERS[k] for k in order], "approval order mismatch")
    epoch = None
    for action, signed in zip(order, records, strict=True):
        role = signed["role"]
        raw = signed["message"].encode("utf-8")
        msg = r.parse(raw)
        epoch = msg["epoch"] if epoch is None else epoch
        receipt = c.decision(db, subject, action, epoch)
        sig = signed["signature"].encode("ascii")
        r.require(keys[role] == signed["public"] and msg["role"] == role and msg["action"] == action
                  and msg["subject"] == subject and msg["plan"] == plan and msg["purpose"] == c.NAMESPACE
                  and msg["epoch"] == epoch and receipt and receipt["message"] == raw
                  and receipt["signature"] == sig and receipt["at"] == signed["at"], "invalid archived decision")
        signer = authority.verify_signature(role, keys[role], c.NAMESPACE, raw, sig)
        r.require(signer == receipt["actor"], "archived signer mismatch")
    statement = vault.read(plan["inputs"]["custody"])
    r.require(r.parse(statement) == plan["consent"], "archived custody mismatch")
    authority.verify_signature("custodian", plan["consent"]["public_key"], reg.APPROVAL, statement,
                               vault.read(plan["inputs"]["signature"]))


def verify(db, attempt):
    item = db.execute("""SELECT a.job,a.sequence,a.phase,a.manifest AS initial,o.manifest,o.status,o.resources
                         FROM attempts a JOIN outcomes o ON a.id=o.attempt AND a.job=o.job
                         WHERE a.id=?""", (attempt,)).fetchone()
    r.require(item, "unknown or unsealed attempt")
    job = c.job(db, item["job"])
    plan = c.get(db, job["fingerprint"])
    r.require(plan["mode"] == "adaptive" and plan == r.parse(job["plan"]), "not an adaptive phase")
    vault = a.Vault(*reg.roots(reg.state_path(db)), 0)
    ref = r.parse(item["manifest"])
    body = a.validate(vault.load(ref))
    result = body["result"]
    initial = a.validate(vault.load(r.parse(item["initial"])))
    r.require(body["attempt_id"] == attempt and body["run_id"] == plan["run"]
              and body["phase"] == item["phase"] == plan["phase"] and body["status"] == item["status"]
              and body["repository_commit"] == plan["code"] and body["protocol"] == plan["pins"]
              and body["bounds"] == plan["budget"] and body["manifest_id"] == attempt+"-OUT"
              and initial["manifest_id"] == attempt+"-PLAN" and initial["status"] == "planned"
              and result["plan"] == r.parse(item["initial"]) and result["started_utc"] <= result["ended_utc"]
              and body == dict(initial, manifest_id=body["manifest_id"], created_utc=body["created_utc"],
                               status=item["status"], result=result), "attempt scope or immutable plan mismatch")
    proof(db, vault, job["fingerprint"], plan, body)
    consumption = vault.load(result["usage"])
    r.require(consumption == r.parse(item["resources"]) and result["duration_ns"] == consumption["duration_ns"],
              "usage record mismatch")
    subject = job["fingerprint"]
    accepted = bool(c.decision(db, subject, "verify"))
    if item["status"] == "complete":
        r.require(job["state"] == "complete" and not result["incidents"]
                  and all(0 <= consumption[k] <= plan["budget"][k] for k in
                          ("ram_bytes", "storage_bytes", "wall_seconds", "core_seconds")), "invalid completion")
        c.chain(db, job)
        cp = r.parse(db.execute("SELECT result FROM checkpoints WHERE job=? AND step=0",
                                (item["job"],)).fetchone()[0])
        r.require(cp["evidence"]["manifest"] == ref and cp["evidence"]["summary"] == result["decisions"]
                  and cp["evidence"]["usage"] == consumption, "unbound queue checkpoint")
        if accepted:
            c.verified_checkpoint(db, job["id"])
    else:
        r.require(result["incidents"], "missing failure disposition")
    saved = vault.load(result["checkpoints"][0])
    units = db.execute("""SELECT u.record FROM units u JOIN attempts a ON a.id=u.attempt AND u.job=a.job
                          WHERE u.job=? AND a.sequence<=? ORDER BY u.rowid""", (item["job"], item["sequence"]))
    r.require(saved == [r.parse(x[0]) for x in units], "unit restoration mismatch")
    expected = [entry["cases"] for entry in saved]
    catalogs = result["case_catalogs"]
    r.require(catalogs[:len(saved)] == expected and
              (len(catalogs) == max(1, len(saved)) or
               (item["status"] != "complete" and len(catalogs) == len(saved)+1)), "unregistered catalog")
    checked, ids, failures = set(), set(), 0
    # Raw and processed evidence remain in the protected stores. Return digests only.
    inspect_tree(vault, body, checked)
    for i, catalog in enumerate(catalogs):
        count = 0
        for row in vault.cases(catalog):
            name = (row["run_id"], row["attempt_id"], row["case_id"])
            owner = saved[i]["attempt"] if i < len(saved) else attempt
            r.require(name not in ids and name[0] == plan["run"] and name[1] == owner
                      and row["command_id"] == body["commands"][0]["id"], "invalid case lineage")
            ids.add(name)
            failures += int(row["status"] != "complete")
            inspect_tree(vault, row, checked)
            count += 1
        if i < len(saved):
            r.require(count == saved[i]["case_count"], "case count mismatch")
    return dict(attempt=attempt, phase=item["phase"], status=item["status"], checked_artifacts=len(checked),
                cases=len(ids), failed_cases=failures, units=len(saved), manifest_sha256=ref["sha256"],
                plan_sha256=result["plan"]["sha256"], signed_verification=accepted and item["status"] == "complete",
                execution=False, provider_requests=0)
