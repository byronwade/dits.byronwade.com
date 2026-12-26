"""Preregistered DITS insertion experiment. All inputs are local or generated."""
import hashlib
import json
import os
import platform
import tomllib
import re
import sqlite3
import subprocess
import time
import urllib.request
from fractions import Fraction
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PROTOCOL = json.loads((HERE / "protocol.json").read_text())
PROBE = ROOT / "target/debug/examples" / ("research_probe.exe" if os.name == "nt" else "research_probe")
PHOTO = ROOT / "benchmarks/comparative/media/photo.png"
GOLDEN = ROOT / "packages/dits-core/tests/golden.rs"
SOURCE = ROOT / "docs/research/technical-foundations.md"
URL = "https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia"
PAPER = "2a90f53dd58ccb9f2a19073f1ff8b9e96cd60c74686e08d809f5fafd4d013239"
CITATION = {
    "title": "{FastCDC}: A Fast and Efficient {Content-Defined} Chunking Approach for Data Deduplication",
    "author": "Wen Xia",
    "publication_date": "2016",
    "pdf_url": "https://files.usenix.org/s3fs-public/cdn/atc16-paper-xia.pdf",
}
ENV = {k: v for k, v in os.environ.items() if k.upper() in
       ("PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME", "USERPROFILE",
        "CARGO_HOME", "RUSTUP_HOME", "PATHEXT", "LOCALAPPDATA")}


class Invalid(ValueError):
    pass


def require(condition, reason):
    if not condition:
        raise Invalid(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise Invalid("source redirected")


def verify_source(raw):
    require(len(raw) <= 250000, "oversize source")
    page = raw.decode("utf-8")
    for key, value in CITATION.items():
        require(f'<meta name="citation_{key}" content="{value}"' in page, "citation mismatch")
    require("atc16-paper-xia.pdf" in SOURCE.read_text(encoding="utf8"), "missing local citation")
    return dict(CITATION, url=URL, sha256=digest(raw), paper_sha256=PAPER,
                supports="FastCDC method provenance only", discovery=str(SOURCE.relative_to(ROOT).as_posix()))


def retrieve():
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    with opener.open(URL, timeout=10) as response:
        require(response.geturl() == URL and response.status == 200, "source unavailable")
        raw = response.read(250001)
    metadata = verify_source(raw)
    with opener.open(CITATION["pdf_url"], timeout=10) as response:
        require(response.geturl() == CITATION["pdf_url"] and response.status == 200, "paper unavailable")
        pdf = response.read(2000001)
    verify_paper(pdf)
    return metadata, raw, pdf


def verify_paper(pdf):
    require(pdf.startswith(b"%PDF-") and digest(pdf) == PAPER, "paper requires manual review")


def command(*args):
    return subprocess.check_output(args, cwd=ROOT, env=ENV, timeout=10,
                                   stderr=subprocess.DEVNULL, text=True).strip()


def environment():
    require(platform.python_version() == (HERE / ".python-version").read_text().strip(),
            "use pinned interpreter")
    require(PHOTO.stat().st_size <= 2097152 and 0 < PROTOCOL["length"] <= 2097152,
            "oversize dataset")
    require(len(set(PROTOCOL["seeds"])) == len(PROTOCOL["seeds"]) == 8
            and all(type(v) is int and 0 <= v < 2**32 for v in PROTOCOL["seeds"])
            and PROTOCOL["seeds"][0] == 0x12345678 and PROTOCOL["edit_hex"] == "ff"
            and PROTOCOL["fixed_bytes"] == 65536 and PROTOCOL["timeout_seconds"] == 10
            and PROTOCOL["max_attempts_per_step"] == 2, "unsupported protocol")
    files = [HERE / "protocol.json", HERE / ".python-version",
             *sorted(p for p in HERE.glob("*.py") if not p.name.startswith("test_")), PHOTO, GOLDEN, SOURCE,
             ROOT / "Cargo.lock", ROOT / "Cargo.toml", ROOT / "packages/dits-core/Cargo.toml",
             ROOT / "packages/dits-core/examples/research_probe.rs",
             *sorted((ROOT / "packages/dits-core/src").glob("*.rs"))]
    sums = {p.relative_to(ROOT).as_posix(): digest(
        p.read_bytes() if p == PHOTO else p.read_bytes().replace(b"\r\n", b"\n")
    ) for p in files}
    return {
        "commit": command("git", "rev-parse", "HEAD"),
        "sources_sha256": sums, "probe_sha256": digest(PROBE.read_bytes()),
        "python": platform.python_version(), "sqlite": sqlite3.sqlite_version,
        "rustc": command("rustc", "--version"), "cargo": command("cargo", "--version"),
        "text_checksum_normalization": "CRLF to LF, original binary fixture bytes",
        "hardware": [platform.system(), platform.release(), platform.machine(),
                     platform.processor(), os.cpu_count()],
        "solver": "dits-core default FastCDC v2020, Cargo.lock",
        "versions": {pkg["name"]: pkg["version"] for pkg in
                     tomllib.loads((ROOT / "Cargo.lock").read_text())["package"]
                     if pkg["name"] in ("dits-core", "fastcdc", "blake3")},
        "commands": ["cargo build --locked -p dits-core --example research_probe",
                     "python research/engine.py worker --once",
                     "target/debug/examples/research_probe < generated-input"],
    }


def lcg(seed):
    data = bytearray()
    for _ in range(PROTOCOL["length"]):
        seed = (1664525 * seed + 1013904223) % (1 << 32)
        data.append(seed >> 24)
    return bytes(data)


def golden():
    rows = re.findall(r'(\d+),\s+(\d+),\s+"([a-f0-9]{64})"', GOLDEN.read_text())
    require(len(rows) == 4, "unrecognized golden vector")
    return [[int(a), int(b), c] for a, b, c in rows]


def probe(data):
    result = subprocess.run([PROBE], input=data, capture_output=True, cwd=ROOT,
                            env=ENV, timeout=PROTOCOL["timeout_seconds"], check=True)
    traces = {"memory": [], "stream": []}
    for row in result.stdout.decode("ascii").splitlines():
        mode, offset, size, identity = row.split()
        traces[mode].append([int(offset), int(size), identity])
    return traces


def pieces(data, traces):
    rows = traces["memory"]
    require(rows == traces["stream"], "stream divergence")
    parts = []
    cursor = 0
    for offset, size, identity in rows:
        require(offset == cursor and 0 < size <= 262144 and
                (size >= 16384 or cursor + size == len(data)), "boundary error")
        require(re.fullmatch("[a-f0-9]{64}", identity), "invalid identity")
        cursor += size
        parts.append(data[offset:cursor])
    require(cursor == len(data) and b"".join(parts) == data, "byte conservation")
    return parts


def reused(before, after):
    known = set(before)
    return sum(len(part) for part in after if part in known)


def inputs(index, location):
    seeds = PROTOCOL["seeds"]
    base = lcg(seeds[index]) if index < len(seeds) else PHOTO.read_bytes()
    position = {"prefix": 0, "middle": len(base) // 2, "suffix": len(base)}[location]
    return base, base[:position] + bytes.fromhex(PROTOCOL["edit_hex"]) + base[position:]


def measure(index, location):
    start = time.monotonic()
    base, edit = inputs(index, location)
    return {"index": index, "sha256": [digest(base), digest(edit)],
            "original": probe(base), "edited": probe(edit),
            "elapsed_ns": int((time.monotonic() - start) * 1e9)}


def validate(raw, index, location):
    base, edit = inputs(index, location)
    require(raw["index"] == index and raw["sha256"] == [digest(base), digest(edit)],
            "dataset mismatch")
    left, right = raw["original"], raw["edited"]
    old, new = pieces(base, left), pieces(edit, right)
    if index == 0:
        require(left["memory"] == golden(), "golden mismatch")
    cdc = reused(old, new)
    ids = {(h, n) for _, n, h in left["stream"]}
    check = sum(n for _, n, h in right["stream"] if (h, n) in ids)
    require(check == cdc, "identity accounting mismatch")
    size = PROTOCOL["fixed_bytes"]
    fixed = reused(*[[b[i:i+size] for i in range(0, len(b), size)] for b in (base, edit)])
    require(0 <= cdc <= len(edit) and 0 <= fixed <= len(edit), "invalid units")
    return {"cdc_bytes": cdc, "fixed_bytes": fixed, "edited_bytes": len(edit),
            "delta": str(Fraction(cdc - fixed, len(edit)))}


def analyze(records):
    count = len(PROTOCOL["seeds"])
    require(len(records) == count + 1 and count >= 2, "incomplete panel")
    values = [Fraction(row["delta"]) for row in records[:count]]
    total = sum(values)
    means = [sum(values[:n]) / n for n in (2, count // 2, count)]
    omissions = [(total - v) / (count - 1) for v in values]
    verdict = ("accepted" if min(omissions) > 0 else
               "rejected" if max(omissions) <= 0 else "inconclusive")
    holdout = Fraction(records[-1]["delta"])
    return {"verdict": verdict, "mean_delta": str(total / count),
            "range": [str(min(values)), str(max(values))],
            "leave_one_out_range": [str(min(omissions)), str(max(omissions))],
            "prefix_means": list(map(str, means)), "photo_delta": str(holdout),
            "counterexamples_to_strict_dominance": [i for i, x in enumerate(values + [holdout]) if x <= 0],
            "review": "Check small-file and tail effects. The fixture is outside the synthetic estimand.",
            "next": "Test a different insertion location with identical seeds."}
