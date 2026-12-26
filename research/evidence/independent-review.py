"""Recalculate the archived DITS trial without importing research-engine code."""
import hashlib
import json
import os
import re
import subprocess
from fractions import Fraction
from itertools import combinations
from pathlib import Path
from statistics import mean
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TARGET = ROOT / "target" / "review-v1"
PROGRAM = TARGET / ("review-cuts.exe" if os.name == "nt" else "review-cuts")
ENV = {k: v for k, v in os.environ.items() if k.upper() in {
    "PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "LOCALAPPDATA", "RUSTUP_HOME",
    "CARGO_HOME", "TEMP", "TMP", "PATHEXT", "WINDIR", "PROGRAMFILES",
    "PROGRAMFILES(X86)", "PROGRAMW6432", "APPDATA", "COMSPEC", "PROGRAMDATA",
    "SYSTEMDRIVE", "PROCESSOR_ARCHITECTURE", "LIB", "INCLUDE"}}
ENV["RAYON_NUM_THREADS"] = "2"
REVISION = "5c71f67fda951135580bacc6f6517547d6e43352"


def run(*args, data=None):
    return subprocess.check_output(args, input=data, env=ENV, cwd=ROOT, timeout=180)


def recorded_sources():
    # Never use filenames or executable instructions from an evidence envelope.
    inputs = ("packages/dits-core/tests/golden.rs", "benchmarks/comparative/media/photo.png",
              "research/protocol.json")
    files = ("Cargo.toml", "Cargo.lock", "packages/dits-core/Cargo.toml",
             "packages/dits-core/src/lib.rs", "packages/dits-core/src/chunk.rs",
             "packages/dits-core/src/hash.rs", *inputs)
    sources = {name: run("git", "--no-replace-objects", "show", f"{REVISION}:{name}")
               for name in files}
    for name in inputs:
        data = (ROOT / name).read_bytes()
        assert (data if name.endswith(".png") else data.replace(b"\r\n", b"\n")) == sources[name], name
    return sources


def build(sources):
    # New product code can differ from the study. Compile the exact historical
    # workspace offline, without checking it out over the operator's worktree.
    release = TARGET / "release"
    TARGET.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=TARGET) as folder:
        cli = "apps/cli/Cargo.toml"
        workspace = {**sources, cli: run("git", "--no-replace-objects", "show", f"{REVISION}:{cli}")}
        for name, data in workspace.items():
            path = Path(folder) / name
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(data)
        run("cargo", "+1.97.1", "build", "--frozen", "--release", "--target-dir", TARGET,
            "--manifest-path", Path(folder) / "Cargo.toml", "-p", "dits-core", "--features", "parallel")
    run("rustc", "+1.97.1", "--edition", "2021", "-C", "opt-level=3", "--extern",
        f"dits_core={release / 'libdits_core.rlib'}", "-L", f"dependency={release / 'deps'}",
        HERE / "review-cuts.rs", "-o", PROGRAM)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def cuts(data):
    rows = [line.split() for line in run(PROGRAM, data=data).decode("ascii").splitlines()]
    return [[int(p), int(n), h] for p, n, h in rows]


def generated(seed):
    data = bytearray(300000)
    for j in range(len(data)):
        seed = (seed * 1664525 + 1013904223) & 0xffffffff
        data[j] = seed >> 24
    return bytes(data)


def fixed(data):
    return [data[i:i+65536] for i in range(0, len(data), 65536)]


def partition(data, trace):
    return [data[p:p+n] for p, n, _ in trace]


def matches(before, after):
    return sum(len(piece) for piece in after if any(piece == b for b in before))


def measure(original, edit, at_end):
    old, new = cuts(original), cuts(edit)
    cdc = matches(partition(original, old), partition(edit, new))
    control = matches(fixed(original), fixed(edit))
    if at_end:
        assert cdc == old[-1][0] and control == len(original) - len(fixed(original)[-1])
    return (old, new, [digest(original), digest(edit)],
            {"cdc_bytes": cdc, "fixed_bytes": control, "edited_bytes": len(edit),
             "delta": str(Fraction(cdc-control, len(edit)))})


def replicate():
    cases = {loc: [] for loc in ("prefix", "middle", "suffix")}
    inputs = [generated(seed) for seed in (0x12345678, 1, 2, 3, 4, 5, 6, 7)]
    inputs.append((ROOT / "benchmarks/comparative/media/photo.png").read_bytes())
    for original in inputs:
        for loc, pos in zip(cases, [0, len(original)//2, len(original)]):
            edit = bytearray(original)
            edit.insert(pos, 255)
            cases[loc].append(measure(original, bytes(edit), loc == "suffix"))
    return cases


def compare(path, location, cases, controls, protocol, sources):
    doc = json.loads((HERE / path).read_bytes())
    manifest = doc["manifest"]
    canonical = json.dumps(manifest, separators=(",", ":"), sort_keys=True).encode()
    assert digest(canonical) == doc["sha256"]
    plan = manifest["plan"]
    assert plan["environment"]["commit"] == REVISION
    for name, data in sources.items():
        assert plan["environment"]["sources_sha256"][name] == digest(data), name
    assert plan["location"] == location and plan["protocol"] == protocol
    assert plan["source"]["paper_sha256"] == (
        "2a90f53dd58ccb9f2a19073f1ff8b9e96cd60c74686e08d809f5fafd4d013239")
    assert plan["source"]["url"] == (
        "https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia")
    assert plan["source"]["author"] == "Wen Xia"
    assert plan["source"]["publication_date"] == "2016"
    steps = manifest["checkpoints"]
    assert len(steps) == 11 and steps[0]["controls"] == controls
    differences = []
    for i, (old, new, datasets, metrics) in enumerate(cases):
        point = steps[i+1]
        raw = point["raw"]
        assert raw["index"] == i and raw["sha256"] == datasets
        assert raw["original"]["memory"] == raw["original"]["stream"] == old
        assert raw["edited"]["memory"] == raw["edited"]["stream"] == new
        assert point["metrics"] == metrics
        differences.append(Fraction(metrics["delta"]))
    finding = steps[-1]["finding"]
    panel = differences[:8]
    omitted = [mean(group) for group in combinations(panel, 7)]
    assert len(omitted) == 8
    accepted = sum(x > 0 for x in omitted)
    verdict = {8: "accepted", 0: "rejected"}.get(accepted, "inconclusive")
    assert finding["verdict"] == verdict
    assert finding["range"] == [str(min(panel)), str(max(panel))]
    assert finding["mean_delta"] == str(mean(panel))
    assert finding["photo_delta"] == str(differences[8])
    assert finding["prefix_means"] == [str(mean(panel[:n])) for n in (2, 4, 8)]
    assert finding["leave_one_out_range"] == [str(min(omitted)), str(max(omitted))]
    assert finding["counterexamples_to_strict_dominance"] == [
        i for i, effect in enumerate(differences) if effect <= 0]
    print(path, verdict, mean(panel), min(omitted), max(omitted), differences[8])


def main():
    if not __debug__:
        raise SystemExit("Run without optimization so verification assertions execute.")
    sources = recorded_sources()
    protocol = json.loads(sources["research/protocol.json"])
    build(sources)
    controls = [dict.fromkeys(("memory", "stream"), cuts(bytes(n)))
                for n in (0, 1, 16384, 16385, 262144)]
    results = replicate()
    triples = re.findall(r'(\d+),\s+(\d+),\s+"([0-9a-f]{64})"',
                         sources["packages/dits-core/tests/golden.rs"].decode())
    assert len(triples) == 4
    assert results["prefix"][0][0] == [[int(o), int(n), h] for o, n, h in triples]
    for i, (name, cases) in enumerate(results.items(), 1):
        compare(f"insertion-{i}.json", name, cases, controls, protocol, sources)
    compare("replay-1.json", "prefix", results["prefix"], controls, protocol, sources)


if __name__ == "__main__":
    main()
