"""Immutable local artifacts. The public site has no path to this directory."""
from __future__ import annotations

from functools import lru_cache
from datetime import datetime
import hashlib
import os
from pathlib import Path
import zlib

from publication import records as r
from .. import HERE

DIRECTORY = HERE / "experiments/adaptive-chunking"
SCHEMA_FILE = DIRECTORY / "manifest.schema.json"
BLOB = "application/octet-stream"
JSON = "application/json"
PACKED = "application/zlib+json"
CATALOG = "application/zlib+jsonl"
GIB = 1024**3
MAX_ARTIFACT = 384 * 1024**2
TERMINAL_SPACE = 16 * 1024**2


@lru_cache
def validator(name=""):
    from jsonschema import Draft202012Validator, FormatChecker
    schema = r.parse(SCHEMA_FILE.read_bytes())
    Draft202012Validator.check_schema(schema)
    if name:
        schema = {"$defs": schema["$defs"], "$ref": "#/$defs/"+name}
    checker = FormatChecker()

    @checker.checks("date-time", raises=ValueError)
    def timestamp(text):
        return (type(text) is str and "T" in text and text.endswith("Z") and
                datetime.fromisoformat(text).tzinfo is not None)
    return Draft202012Validator(schema, format_checker=checker)


def validate(value, name=""):
    error = next(validator(name).iter_errors(value), None)
    if error:
        raise r.Invalid("invalid " + (name or "manifest") + " field " +
                        ".".join(str(x) for x in error.absolute_path)[:80])
    return value


def metadata(data, path, provenance, mime=JSON, git=None):
    h = r.sha(data)
    entry = dict(id="sha256:"+h, sha256=h, bytes=len(data), locator=path, provenance=provenance,
                 access="git" if git else "protected-local", media_type=mime)
    if git:
        entry["git_commit"] = git
    return entry


def safe(path, size=None):
    path = Path(path)
    r.require(path.is_absolute() and path.resolve() == path and path.is_file() and
              path.stat().st_nlink == 1 and (size is None or path.stat().st_size == size), "unsafe artifact")
    return path


def read_file(path, maximum=MAX_ARTIFACT):
    path = safe(path)
    r.require(path.stat().st_size <= maximum, "artifact exceeds limit")
    return path.read_bytes()


def file_digest(file):
    with safe(file).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def source(path, commit):
    data = r.blob(commit, path)
    return metadata(data, path, "DITS Git source at approved revision", "text/plain", commit)


def validate_hash(ref, data):
    r.require(ref["id"] == "sha256:"+ref["sha256"] and ref["bytes"] == len(data)
              and ref["sha256"] == r.sha(data), "corrupt artifact")
    return data


def store_once(file, data):
    file.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    r.require(file.resolve() == file, "linked output path")
    if file.exists():
        r.require(read_file(file) == data, "existing immutable object differs")
        return
    # A torn write is preserved under a unique attempt name. Publish
    # complete bytes by a non-replacing link or a Windows no-replace rename.
    temp = file.with_suffix(".partial-"+os.urandom(8).hex())
    with temp.open("xb") as stream:
        stream.write(data)
        stream.flush()
        os.fsync(stream.fileno())
    if os.name == "nt":
        temp.rename(file)
    else:
        os.link(temp, file)
        temp.unlink()
        fd = os.open(file.parent, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)
    r.require(file_digest(file) == r.sha(data), "artifact persistence failure")


def relative(ref):
    digest = ref["sha256"]
    r.clean_hash(digest)
    return f"objects/{digest[:2]}/{digest}"


def compressed(data):
    decoder = zlib.decompressobj()
    text = decoder.decompress(data, MAX_ARTIFACT + 1)
    r.require(len(text) <= MAX_ARTIFACT and decoder.eof and not decoder.unused_data and
              not decoder.unconsumed_tail, "invalid compressed artifact")
    return text


class Vault:
    """Every unique object is mirrored before the ledger can reference it."""

    def __init__(self, root, mirror, cap, *, spent=0, guard=lambda: None):
        for path in (root, mirror):
            r.require(path.is_absolute() and path.resolve() == path and path.is_dir(), "private vault missing")
            if os.name != "nt":
                r.require(path.stat().st_mode & 0o077 == 0, "vault must be private")
        r.require(not root.is_relative_to(mirror) and not mirror.is_relative_to(root), "separate backup required")
        self.root, self.backup, self.cap = root, mirror, cap
        self.spent, self.guard = spent, guard

    def reserve(self, size):
        self.spent += ((size+4095)//4096 + 1)*4096
        r.require(self.spent <= self.cap, "storage ceiling reached")

    def put(self, data, reason, mime=JSON):
        self.guard()
        r.require(isinstance(data, bytes) and len(data) <= MAX_ARTIFACT, "oversize raw object")
        path = relative({"sha256": r.sha(data)})
        ref = metadata(data, path, reason, mime)
        if not (self.root/path).exists():
            self.reserve(len(data))
        for top in (self.root, self.backup):
            store_once(top/path, data)
        return ref

    def seal(self, value, reason, *, packed=False):
        body = r.encode(value).encode()
        r.require(len(body) <= MAX_ARTIFACT, "oversize record")
        return self.put(zlib.compress(body, 1) if packed else body, reason, PACKED if packed else JSON)

    def read(self, ref):
        self.guard()
        if ref["access"] == "git":
            return validate_hash(ref, r.blob(ref["git_commit"], ref["locator"]))
        r.require(ref["access"] == "protected-local" and ref["locator"] == relative(ref),
                  "external or unsealed artifact")
        contents = validate_hash(ref, read_file(self.root/ref["locator"]))
        r.require(file_digest(self.backup/ref["locator"]) == ref["sha256"], "missing backup or digest mismatch")
        return contents

    def load(self, ref):
        data = self.read(ref)
        r.require(ref["media_type"] in (PACKED, JSON), "unexpected record type")
        return r.parse(compressed(data) if ref["media_type"] == PACKED else data)

    def catalog(self, rows):
        ids = set()
        for row in rows:
            validate(row, "case")
            key = row["case_id"]
            r.require(key not in ids, "duplicate case")
            ids.add(key)
        body = b"".join((r.encode(row)+"\n").encode() for row in rows)
        r.require(len(body) <= MAX_ARTIFACT, "catalog shard too large")
        return self.put(zlib.compress(body, 1), "Ordered case catalog, UTF-8 JSON lines", CATALOG)

    def cases(self, ref):
        r.require(ref["media_type"] == CATALOG, "invalid catalog encoding")
        for line in compressed(self.read(ref)).splitlines():
            yield validate(r.parse(line), "case")


def case(manifest, key, family, arm, original, revision, recipe, parameters, raw, processed, validation,
         *, op="decision-only", magnitude="none", position="none", forecast="unconditional", policy="arm",
         control=False, iteration=0, duration=0, incidents=()):
    return dict(case_id=key, run_id=manifest["run_id"], attempt_id=manifest["attempt_id"],
                command_id=manifest["commands"][0]["id"], panel=family.panel, split=family.split,
                source_family=family.family, original_id=family.name, representation=family.rep, operation=op,
                magnitude=str(magnitude), position=str(position), original=original, revision=revision,
                edit_recipe=recipe, seed_derivation=f"{family.group}|{family.root}|{family.size} / see recipe",
                parameters=parameters, forecast=forecast, policy=policy, arm=arm, control=control,
                iteration=iteration, status="failed" if incidents else "complete", duration_ns=duration,
                raw=[raw], processed=[processed] if processed else [], validation=[validation],
                incidents=list(incidents))


def fault_details(vault, error):
    """Only a bounded reply from the pinned numerical reader is eligible for quarantine."""
    from .measure import IncompleteTrace
    reason = str(error) if isinstance(error, r.Invalid) else type(error).__name__
    frame = vault.put(error.raw, "Rejected numerical reply", BLOB) if isinstance(error, IncompleteTrace) else None
    return dict(fault=reason, rejected_reply=frame)


def incident(fault, reference, *, expected=False):
    return dict(observed=fault, cause="deliberate fault" if expected else "unknown pending review",
                proposed="reject modified copy" if expected else "inspect sealed attempt",
                applied="retained original" if expected else "none", verification="independent byte reader"
                if expected else "manual review required", outcome="detected" if expected else "quarantined",
                evidence=[reference])
