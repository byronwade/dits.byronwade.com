"""Verify immutable DITS inputs and project only the V1 disclosure schema."""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
from datetime import datetime, timezone
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

if __package__ == "research.publication":
    from research import science
else:  # discovery with research/ as the test root
    import science

ROOT = Path(__file__).resolve().parents[2]
INDEX = "research/index.jsonl"
BASELINE = "ce944297653a04d0357438d8707895e05bb59061"
METHOD = "5c71f67fda951135580bacc6f6517547d6e43352"
ROUND = r"DITS-INV-[0-9]{4}-R[0-9]{2}"
QUESTION = ("Can measurable characteristics of digital content predict when FastCDC content-defined "
            "chunking will outperform fixed-size block chunking under different modification workloads?")
CITATION = "https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia"
PAPER = "2a90f53dd58ccb9f2a19073f1ff8b9e96cd60c74686e08d809f5fafd4d013239"
LOCATIONS = ("prefix", "middle", "suffix")


class Invalid(ValueError):
    """A fixed, operator-safe reason. Never include raw record or provider text."""


def require(ok, reason):
    if not ok:
        raise Invalid(reason)


def utc(epoch=None):
    t = datetime.now(timezone.utc) if epoch is None else datetime.fromtimestamp(epoch, timezone.utc)
    return t.isoformat(timespec="seconds").replace("+00:00", "Z")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return json.dumps(obj, sort_keys=True, allow_nan=False, separators=(",", ":"))


def digest(obj):
    return sha(encode(obj).encode())


def parse(data):
    def unique(items):
        require(len(dict(items)) == len(items), "duplicate JSON key")
        return dict(items)
    return json.loads(data, object_pairs_hook=unique)


def git(*args):
    safe = {k: v for k, v in os.environ.items() if k.upper() in
            ("PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME", "USERPROFILE",
             "LOCALAPPDATA", "APPDATA", "LANG", "PATHEXT", "COMSPEC")}
    return subprocess.run(["git", "--no-replace-objects", *args], capture_output=True,
                          cwd=ROOT, timeout=25, check=True,
                          env=dict(safe, GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="file",
                                   GIT_OPTIONAL_LOCKS="0")).stdout


@lru_cache(maxsize=128)
def blob(commit, path):
    require(re.fullmatch("[a-f0-9]{40}", commit) and
            re.fullmatch(r"[a-zA-Z0-9_./-]+", path) and ".." not in path, "invalid Git object")
    obj = commit + ":" + path
    require(int(git("cat-file", "-s", obj)) < 8_000_000, "oversize evidence")
    return git("cat-file", "blob", obj)


def registry(commit):
    require(re.fullmatch("[a-f0-9]{40}", commit), "full Git revision required")
    git("merge-base", "--is-ancestor", commit, "HEAD")
    data = blob(commit, INDEX)
    require(data.startswith(blob(BASELINE, INDEX)), "rewritten scientific history")
    rows = {}
    for line in data.splitlines():
        item = parse(line)
        require(item["id"] not in rows and all(p in rows for p in item["parents"]), "invalid predecessor")
        rows[item["id"]] = item
    return rows


def evidence(row, path):
    matches = [a for a in row["artifacts"] if a["access"] == "git" and a["locator"] == path]
    require(len(matches) == 1, "missing or ambiguous Git evidence")
    pin = matches[0]
    data = blob(pin["git_commit"], path)
    require(sha(data) == pin["sha256"] and len(data) == pin["bytes"] and pin["provenance"]
            and pin["id"] == "sha256:" + pin["sha256"], "evidence pin mismatch")
    return data, {k: pin[k] for k in ("bytes", "sha256", "git_commit")}


def clean_hash(s):
    require(type(s) is str and re.fullmatch(r"[0-9a-f]{64}", s), "invalid checksum")
    return s


def safe_version(s):
    require(type(s) is str and re.fullmatch(r"(?:(?:rustc|cargo) )?\d+\.\d+\.\d+(?: \([a-f0-9]+ \d{4}-\d\d-\d\d\))?", s),
            "unrecognized software version")
    return s


def measured(checkpoints, protocol, photo_hash, location):
    """Recheck saved traces and exact arithmetic without running a solver."""
    panel = []
    require(len(checkpoints) == len(protocol["seeds"]) + 3, "incomplete record")
    for i, cp in enumerate(checkpoints[1:-1]):
        raw, metric = cp["raw"], cp["metrics"]
        require(raw["index"] == i and len(raw["sha256"]) == 2, "unmatched panel")
        original, edited = map(clean_hash, raw["sha256"])
        n = metric["edited_bytes"]
        require(type(n) is int and 1 < n <= 1_000_000, "invalid length")
        seed = protocol["seeds"][i] if i < len(protocol["seeds"]) else None
        require(n == protocol["length"] + 1 if seed is not None else original == photo_hash,
                "dataset does not match protocol")
        require(science.validate(raw, i, location) == metric, "dataset, trace or fixed-control mismatch")
        reused, fixed, delta = metric["cdc_bytes"], metric["fixed_bytes"], metric["delta"]
        require(all(type(x) is int and 0 <= x <= n for x in (reused, fixed)), "invalid byte counts")
        panel.append(dict(seed=seed, original=original, edited=edited, length=n,
                          cdc=reused, fixed=fixed, delta=delta))
    return panel


def statistics(panel):
    values = [Fraction(row["delta"]) for row in panel[:-1]]
    n = len(values)
    total = sum(values)
    omissions = [(total - x) / (n - 1) for x in values]
    verdict = "accepted" if min(omissions) > 0 else "rejected" if max(omissions) <= 0 else "inconclusive"
    return {
        "verdict": verdict, "mean_delta": str(total / n),
        "range": [str(min(values)), str(max(values))],
        "leave_one_out_range": [str(min(omissions)), str(max(omissions))],
        "prefix_means": [str(sum(values[:k]) / k) for k in (2, n // 2, n)],
        "photo_delta": panel[-1]["delta"],
        "counterexamples_to_strict_dominance": [i for i, row in enumerate(panel) if Fraction(row["delta"]) <= 0],
    }


def envelope(row):
    paths = [a["locator"] for a in row["artifacts"] if a["access"] == "git" and
             re.fullmatch(r"research/evidence/[a-zA-Z0-9_-]+\.json", a["locator"])]
    require(len(paths) == 1, "expected one exported experiment")
    raw, pin = evidence(row, paths[0])
    obj = parse(raw)
    m = obj["manifest"]
    require(m["version"] == 1 and digest(m) == obj["sha256"] == row["manifest_sha256"],
            "manifest does not match sealed evidence")
    return m, pin


def milestones(rows, round_id):
    """Optional, typed V1 progress. No internal titles, notes or links."""
    allowed = {"protocol-approval": "approved", "experiment-start": "started",
               "failure": "failed", "engineering-proposal": "proposed",
               "product-improvement": "implemented", "contradiction": "disputed",
               "correction": "corrected", "review": "completed",
               "independent-verification": "reproduced"}
    results = []
    for item in rows.values():
        if item.get("round") != round_id or item.get("disclosure") != "candidate":
            continue
        require(item["kind"] in allowed and allowed[item["kind"]] == item["status"] and
                round_id in item["parents"] and item["investigations"] == [round_id.rsplit("-", 1)[0]],
                "unsupported public event")
        date = datetime.strptime(item["recorded"], "%Y-%m-%d").date().isoformat()
        require(item["artifacts"] and len(item["artifacts"]) <= 8, "missing event evidence")
        pins = []
        for pin in item["artifacts"]:
            require(pin["access"] == "git" and
                    pin["locator"].startswith(("docs/adr/", "research/evidence/", "research/experiments/"))
                    and pin["locator"].endswith((".md", ".json")), "protected event reference")
            _, ref = evidence(item, pin["locator"])
            pins.append(ref)
        results.append(dict(kind=item["kind"], date=date, evidence=pins))
    return results


def project(commit, round_id):
    """Free text, file paths, clocks other than experiment times and private IDs never pass through."""
    require(re.fullmatch(ROUND, round_id), "unknown DITS round")
    rows = registry(commit)
    row = rows[round_id]
    study = round_id.rsplit("-", 1)[0]
    require(row["investigations"] == [study], "ambiguous investigation")
    if study == "DITS-INV-0004":
        require(row["kind"] == "registration" and row["question"] == QUESTION and
                row["status"] == "awaiting-independent-review" and
                row["approval"] is None and row["result"] is None, "outside proposal disclosure")
        return dict(id=study, status="proposed", question=QUESTION)
    updates = milestones(rows, round_id)
    if row["kind"] == "registration":
        protocol = parse(blob(METHOD, "research/protocol.json"))
        require(row["question"] == protocol["question"] and row["condition"] in LOCATIONS and
                any(u["kind"] == "protocol-approval" for u in updates), "unapproved progress")
        return dict(id=study, status="active", round=round_id, question=protocol["question"],
                    condition=row["condition"], hypothesis=protocol["hypothesis"], milestones=updates)
    require(row["kind"] == "investigation", "unsupported publication type")
    env, pin = envelope(row)
    checkpoints, plan = env["checkpoints"], env["plan"]
    method = rows["DITS-V1-INSERTION"]
    protocol_bytes, protocol_pin = evidence(method, "research/protocol.json")
    require(protocol_bytes == blob(METHOD, "research/protocol.json") and parse(protocol_bytes) == science.PROTOCOL, "unknown method")
    protocol = parse(protocol_bytes)
    require(plan["protocol"] == protocol and plan["location"] == row["condition"] in LOCATIONS and
            all(row[k] == protocol[k] for k in ("question", "hypothesis", "alternative")), "protocol mismatch")
    citation = plan["source"]
    require(citation["url"] == CITATION and citation["paper_sha256"] == PAPER and
            citation["author"] == "Wen Xia" and citation["publication_date"] == "2016", "citation mismatch")
    platform = plan["environment"]
    source = platform["commit"]
    require(re.fullmatch("[0-9a-f]{40}", source) and row["source_commit"] == source, "commit mismatch")
    git("merge-base", "--is-ancestor", source, commit)
    evidence_pins = {"export": pin, "protocol": protocol_pin}
    for key, path in (("method", "research/experiments/byte-insertion.md"),
                      ("fixture", "benchmarks/comparative/media/photo.png"),
                      ("probe", "packages/dits-core/examples/research_probe.rs"),
                      ("golden", "packages/dits-core/tests/golden.rs"), ("lock", "Cargo.lock")):
        data, evidence_pins[key] = evidence(method, path)
        if key != "method":
            require(platform["sources_sha256"][path] == sha(data) and data == blob(source, path),
                    "source evidence mismatch")
    panel = measured(checkpoints, protocol, evidence_pins["fixture"]["sha256"], plan["location"])
    stats = statistics(panel)
    require(all(checkpoints[-1]["finding"][k] == v for k, v in stats.items())
            and row["mean_delta"] == stats["mean_delta"] and row["photo_delta"] == stats["photo_delta"]
            and row["status"] == stats["verdict"], "contradictory finding")
    review = rows["DITS-V1-REVIEW"]
    reproduced = round_id in review["parents"] and study in review["investigations"]
    if reproduced:
        require(review["status"] == "reproduced" and review["source_commit"] == source and
                row == parse_row(BASELINE, round_id) and review == parse_row(BASELINE, review["id"]),
                "review does not cover this record")
        for name in ("independent-review.md", "independent-review.py", "review-cuts.rs"):
            _, evidence_pins[name] = evidence(review, "research/evidence/" + name)
        if study == "DITS-INV-0001":
            replay, evidence_pins["replay"] = envelope(rows["DITS-INV-0001-R02"])
            require(replay["plan"]["parent_manifest_sha256"] == row["manifest_sha256"] and
                    measured(replay["checkpoints"], protocol, evidence_pins["fixture"]["sha256"], plan["location"]) == panel,
                    "replay mismatch")
    # Only operating system, architecture and thread count.
    system, release, arch, _, threads = platform["hardware"]
    require(system in ("Windows", "Linux", "Darwin") and re.fullmatch(r"[0-9]+(?:\.[0-9]+){0,3}(?:-[0-9]+(?:-generic)?)?", release)
            and arch in ("AMD64", "x86_64", "arm64", "aarch64") and
            type(threads) is int and 0 < threads < 65536, "unsupported public hardware summary")
    versions = {k: safe_version(platform[k]) for k in ("rustc", "python", "cargo", "sqlite")}
    versions.update({k: safe_version(platform["versions"][k]) for k in ("dits-core", "fastcdc", "blake3")})
    events = env["events"]
    require(events[0]["kind"] == "preregistered" and events[-1]["kind"] == "verified"
            and events[-1]["detail"]["outcome"] == "complete", "incomplete lifecycle")
    report = dict(id=study, round=round_id, status="completed", condition=plan["location"],
                question=protocol["question"], hypothesis=protocol["hypothesis"], alternative=protocol["alternative"],
                equation=protocol["equation"], limits=protocol["limits"], fixedBytes=protocol["fixed_bytes"],
                editHex=protocol["edit_hex"], commit=source, manifestSha256=row["manifest_sha256"],
                hardware=dict(system=system, release=release, arch=arch, threads=threads), versions=versions,
                started=utc(events[0]["at"]), completed=utc(events[-1]["at"]),
                reviewDate=review["recorded"] if reproduced else None,
                source=dict(url=CITATION, paperSha256=PAPER), evidence=evidence_pins, panel=panel, result=stats)
    if updates:
        report["milestones"] = updates
    return report


def parse_row(commit, entry):
    return next(row for row in map(parse, blob(commit, INDEX).splitlines()) if row["id"] == entry)
