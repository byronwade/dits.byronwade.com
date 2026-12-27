"""Backup-only integrity check for one sealed excluded software rehearsal.

No research imports, discovery, subprocesses, extraction, writable SQLite
connections, signer checks or fallbacks to the original machine. The custodian
supplies the intact set and a separately restored, byte-identical ledger.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import sqlite3
import stat
import zipfile
import zlib


RUN = "32b8a8c191604a262be456e46939bc96"
PREFIX = "target/excluded-inv0004/" + RUN + "/"
CODE = "e712df674e6fc12069093edf1efe7ddfd8517837"
PINS = {
    "receipt.json": "cb1c87f3f09bafddea09c682a223fbb105848aeb742f709bac1b6b877e991a47",
    "members.json": "ea2a615d4696043ea11e2043ecb7640c2c8902b8b8a3c11332aef94d728a4522",
    "result.json": "2184e9604fcf91f9f4d06e3eac17c9b5de5d6a5efbeea0170f5eadd57ca7fc58",
    "excluded-software.zip": "25dc5779ecc01a1fb7e7045575881622e3abacffa6d988841efb7b5a33908c99",
}
PHASES = ("inventory", "controls", "development", "prediction-lock", "test", "transfer", "tail",
          "timing", "verification", "replication", "adjudication")
LIMIT = 32 << 20


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def physical_path(path, *, directory=False):
    # Never use a primary root, environment variable, linked folder or UNC share.
    require(path.is_absolute() and not str(path).startswith(("\\\\", "//")), "absolute local path required")
    require(path.resolve(strict=True) == path and ".." not in path.parts, "redirected or missing path")
    for part in (*path.parents, path):
        info = part.lstat()
        require(not stat.S_ISLNK(info.st_mode) and
                not getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT, "link")
    if directory:
        require(path.is_dir(), "directory expected")
    else:
        require(path.is_file() and info.st_nlink == 1 and info.st_size <= LIMIT, "unsafe member")


def checked_bytes(path, expected):
    physical_path(path)
    with path.open("rb") as stream:
        body = stream.read(LIMIT + 1)
    require(len(body) <= LIMIT and sha(body) == expected, "backup digest mismatch")
    return body


def unpack(body):
    if not body.startswith(b"x"):
        return body
    reader = zlib.decompressobj()
    payload = reader.decompress(body, LIMIT + 1)
    require(reader.eof and not reader.unused_data and len(payload) <= LIMIT, "bad compressed record")
    return payload


class Evidence:
    """Read only the allowlisted archive after hashing it, including both object sets."""

    def __init__(self, folder):
        physical_path(folder, directory=True)
        self.folder = folder
        payload = {name: checked_bytes(folder / name, digest) for name, digest in PINS.items()}
        receipt = json.loads(payload["receipt.json"])
        self.result = json.loads(payload["result.json"])
        require(receipt["scope"] == "EXCLUDED-SOFTWARE-ONLY-WALKTHROUGH" and receipt["test_only"] and
                receipt["commit"] == self.result["commit"] == CODE and not receipt["study_data"] and
                not receipt["human_approval"] and receipt["provider_requests"] == 0 and
                not self.result["human_approval"] and not self.result["study_data"] and
                self.result["provider_requests"] == 0, "not excluded")
        self.index = json.loads(payload["members.json"])
        self.objects = {}
        with zipfile.ZipFile(io.BytesIO(payload["excluded-software.zip"])) as source:
            members = source.namelist()
            require(len(members) == len(self.index) == len(set(members)) == 11544 and
                    set(members) == set(self.index), "member drift")
            require(sum(i.file_size for i in source.infolist()) == 23645660, "archive size drift")
            for name in members:
                require(name.startswith(PREFIX) and ".." not in name and "\\" not in name, "foreign path")
                raw = source.read(name)
                digest = sha(raw)
                require(self.index[name] == digest, "bad archive entry")
                if "/objects/" in name:
                    require(name.endswith("/objects/" + digest[:2] + "/" + digest), "object name")
                    self.objects[digest] = raw
            for digest in self.objects:
                suffix = "objects/" + digest[:2] + "/" + digest
                require(all(self.index.get(PREFIX + part + suffix) == digest
                            for part in ("operator/adaptive/", "mirror/")), "missing object copy")
            require(len(self.objects) == 5758 and source.read(PREFIX + "software-only.txt") ==
                    b"EXCLUDED-SOFTWARE-ONLY-WALKTHROUGH", "domain drift")
        self.ledger_sha = self.index[PREFIX + "operator/assisted.sqlite"]
        self.stages, self.units, self.cases, self.resources = {}, {}, {}, {}
        self.attempts = []

    def data(self, ref):
        key = ref["sha256"]
        require(ref["id"] == "sha256:" + key and ref["access"] == "protected-local" and
                ref["locator"] == "objects/" + key[:2] + "/" + key, "foreign reference")
        raw = self.objects[key]
        require(len(raw) == ref["bytes"] and sha(raw) == key, "object verification")
        return raw

    def obj(self, ref):
        return json.loads(unpack(self.data(ref)))

    def read(self, snapshot):
        # The caller restores only this one identified archive member, with no
        # journal. The input has a pinned, already closed, WAL-mode header.
        # Do not infer safety for arbitrary WAL-mode databases from this test.
        physical_path(snapshot, directory=True)
        path = snapshot / "assisted.sqlite"
        require(list(snapshot.iterdir()) == [path], "unexpected sidecar or restore content")
        checked_bytes(path, self.ledger_sha)
        db = sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)
        try:
            db.execute("PRAGMA trusted_schema=OFF")
            db.execute("PRAGMA query_only=ON")
            db.execute("PRAGMA temp_store=MEMORY")
            require(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)] and
                    not db.execute("PRAGMA foreign_key_check").fetchall(), "ledger integrity")
            self.counts = {}
            for name, expected in {"jobs": 11, "attempts": 12, "outcomes": 12, "units": 163,
                                   "checkpoints": 11, "worklog": 4269}.items():
                count = db.execute("SELECT COUNT(*) FROM " + name).fetchone()[0]
                require(count == expected, "restore count " + name)
                self.counts[name] = count
            for phase, job, key, plan, result, status, used in db.execute("""
                    SELECT a.phase, a.job, a.id, a.manifest, o.manifest, o.status, o.resources
                    FROM attempts a JOIN outcomes o
                      ON a.id=o.attempt AND a.job=o.job AND a.phase=o.phase ORDER BY a.at,a.sequence"""):
                manifest = self.obj(json.loads(result))
                spec = self.obj(json.loads(plan))
                out = manifest["result"]
                require(out["plan"] == json.loads(plan) and spec["attempt_id"] == manifest["attempt_id"] == key
                        and phase == manifest["phase"] == spec["phase"], "broken plan link")
                self.attempts.append((phase, status))
                self.resources[(phase, status)] = json.loads(used)
                if status == "interrupted":
                    require(phase == "inventory" and out["incidents"], "lost interrupted evidence")
                    continue
                require(phase in PHASES and phase not in self.stages and status == "complete", "status")
                self.stages[phase] = self.obj(out["processed"][0])
                self.units[phase] = {name: self.obj(json.loads(record)["value"])
                                     for name, record in db.execute("SELECT name,record FROM units WHERE job=?", (job,))}
                self.cases[phase] = out["case_catalogs"]
        finally:
            db.close()
        require(self.attempts == [("inventory", "interrupted")] + [(p, "complete") for p in PHASES],
                "lost attempt or wrong phase order")
        require(sum(len(x) for x in self.units.values()) == 163, "unit inventory")
        require(list(snapshot.iterdir()) == [path], "sidecar created")
        checked_bytes(path, self.ledger_sha)
        return self

    def rows(self, stage):
        for shard in self.cases[stage]:
            for line in unpack(self.data(shard)).splitlines():
                yield json.loads(line)

    def report(self):
        counts = {p: sum(1 for _ in self.rows(p)) for p in PHASES}
        require(sum(counts.values()) == 11736, "case count")
        require(len(self.stages["controls"]["corruptions_detected"]) == 4, "control loss")
        return dict(scope="EXCLUDED-SOFTWARE-ONLY", archive_members=len(self.index),
                    paired_objects=len(self.objects), sql_sha256=self.ledger_sha, counts=self.counts,
                    attempts=self.attempts, case_counts=counts, phase_total=len(self.stages),
                    physical_independence_verified=False, scientific_verification=False, execution=False)


def deny_fallback(backup, snapshot):
    """Detect unintended Python-level reads during this one CLI rehearsal.

    This tripwire is not OS isolation. It has no effect outside this process.
    """
    import encodings.cp437  # noqa: F401 - No lazy codec import while reading a ZIP.
    import sys
    import urllib.parse  # noqa: F401 - No lazy module import when forming the immutable URI.

    permitted = {backup / f for f in PINS} | {snapshot / "assisted.sqlite"}
    target = (snapshot / "assisted.sqlite").as_uri() + "?mode=ro&immutable=1"

    def observe(event, args):
        if event == "open":
            require(isinstance(args[0], str) and Path(args[0]) in permitted and
                    args[1] in ("r", "rb"), "unexpected file access")
        elif event == "sqlite3.connect":
            require(args[0] == target, "unexpected database")
        elif event in ("os.listdir", "os.scandir"):
            require(Path(args[0]) == snapshot, "unexpected enumeration")
        elif event in ("subprocess.Popen", "os.system", "socket.connect", "socket.getaddrinfo"):
            raise ValueError("no subprocess or network fallback")

    sys.addaudithook(observe)


def inputs(*, tripwire=False):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", type=Path, required=True, help="Absolute path to the four pinned files")
    parser.add_argument("--snapshot", type=Path, required=True, help="Separate offline restore of the closed ledger")
    args = parser.parse_args()
    if tripwire:
        deny_fallback(args.backup, args.snapshot)
    return Evidence(args.backup).read(args.snapshot)


if __name__ == "__main__":
    print(json.dumps(inputs(tripwire=True).report(), sort_keys=True))
