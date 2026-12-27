"""Durable, idempotent handoff to the existing approval and publication queue."""
from __future__ import annotations

import ledger
from publication import authority, events, store, records as r
from . import control as c, roles


def refer(db, register, job_id):
    row = c.job(db, job_id)
    subject = row["fingerprint"]
    plan = c.get(db, subject)
    r.require(plan["mode"] in ("audit", "replicate") and plan["round"] in roles.ARCHIVE and
              row["state"] == "complete", "only completed V1 findings can enter this disclosure schema")
    signed = c.decision(db, subject, "verify")
    r.require(signed and not c.decision(db, subject, "dispute"), "independent disposition required")
    message = r.parse(signed["message"])
    r.require(message["action"] == "verify" and message["subject"] == subject and
              message["plan"] == plan and message["evidence"] == c.chain(db, row),
              "review does not bind this evidence")
    keys = c.trust(db)[1]
    authority.verify_signature("verifier", keys["verifier"], c.NAMESPACE,
                               signed["message"], signed["signature"])
    authority_row = register.execute("SELECT keys FROM authority WHERE id=1").fetchone()
    r.require(authority_row, "enroll independent publication custodians first")
    public_keys = r.parse(authority_row[0])
    r.require(public_keys["publisher"] not in keys.values() and
              public_keys["scientist"] not in (keys["operator"], keys["finance"]),
              "publication and operating responsibilities overlap")
    report = roles.source(plan["round"], plan["code"])
    r.require(r.digest(report) == plan["evidence"]["report_sha256"], "evidence drift")
    assessment = r.sha(signed["message"])
    # Either transaction may have succeeded before a crash. A signed
    # assessment can have only one private edition in the destination.
    with store.transaction(register):
        edition = register.execute("""SELECT s.* FROM summaries s JOIN assisted_reviews a
                                USING(study,version) WHERE a.assessment=?""", (assessment,)).fetchone()
        if not edition:
            previous = store.latest(register, plan["study"])
            r.require(not previous or previous["status"] != "withdrawn", "withdrawn report")
            edition = store.stage(register, plan["code"], plan["round"],
                                  "updated-evidence" if previous else "initial",
                                  assessment=(assessment, signed["at"]))
            store.decide(register, plan["study"], "submit")
            events.emit(register, "assisted", assessment, "review_completed",
                        r.utc(signed["at"]), [assessment, edition["digest"]])
        store.checked(register, edition)
    with ledger.atomic(db):
        values = (plan["code"], edition["study"], edition["version"], edition["digest"])
        prior = db.execute("SELECT source,study,version,digest FROM referrals WHERE job=?", (job_id,)).fetchone()
        if prior:
            r.require(tuple(prior) == values, "publication reference mismatch")
        else:
            db.execute("INSERT INTO referrals VALUES(?,?,?,?,?,?)", (job_id, c.now(), *values))
            ledger.event(db, job_id, "submitted privately", {"version": edition["version"],
                                                               "digest": edition["digest"]})
    return dict(study=edition["study"], version=edition["version"], digest=edition["digest"])
