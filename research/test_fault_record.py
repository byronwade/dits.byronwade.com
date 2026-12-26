"""Manual fault exercise against a cached public source. Never uses production state."""
import json
import sqlite3
import subprocess
import sys
import uuid
from pathlib import Path
from unittest.mock import patch

import ledger
import science
import worker


def exercise(cache, output):
    target = science.HERE / ".state" / ("fault-" + uuid.uuid4().hex)
    target.mkdir(parents=True)
    db = ledger.connect(target / "research.sqlite")
    try:
        source = sqlite3.connect(cache.resolve().as_uri() + "?mode=ro", uri=True)
        try:
            page = source.execute("SELECT body FROM sources ORDER BY fetched DESC LIMIT 1").fetchone()[0]
            pdf = source.execute("SELECT body FROM papers WHERE sha=?", (science.PAPER,)).fetchone()[0]
        finally:
            source.close()
        metadata = science.verify_source(page)
        science.verify_paper(pdf)
        with patch.object(science, "retrieve", return_value=(metadata, page, pdf)):
            worker.store_source(db)
        policy = json.loads((science.HERE / "local.example.json").read_text())
        ledger.approve(db, policy)
        corrected = worker.enqueue(db, "prefix")
        worker.once(db, corrected)
        sample = science.measure(0, "prefix")
        sample["sha256"][1] = "deliberate test corruption"
        with patch.object(science, "measure", return_value=sample):
            worker.once(db, corrected)
        science.require(len(worker.checkpoints(db, corrected)) == 1, "corruption advanced checkpoint")
        worker.once(db, corrected)
        science.require(len(worker.checkpoints(db, corrected)) == 2, "correction failed")
        worker.control(db, corrected, "stop")
        failed = worker.enqueue(db, "suffix")
        with patch.object(science, "probe", side_effect=subprocess.TimeoutExpired("probe", 10)):
            for _ in range(2):
                worker.once(db, failed)
            science.require(not worker.once(db, failed), "retry limit bypassed")
        science.require(db.execute("SELECT state FROM jobs WHERE id=?", (failed,)).fetchone()[0]
                        == "failed", "missing failure")
        record = {"type": "injected errors only, excluded from research findings",
                  "code": science.environment()["commit"], "policy": policy,
                  "failed": worker.history(db, failed), "corrected": worker.history(db, corrected),
                  "verified_after_retry": worker.checkpoints(db, corrected)[1]}
        with output.open("x", encoding="utf8") as dest:
            json.dump(record, dest, indent=2)
            dest.write("\n")
    finally:
        ledger.emergency(db)
        db.close()


if __name__ == "__main__":
    exercise(Path(sys.argv[1]), Path(sys.argv[2]))
