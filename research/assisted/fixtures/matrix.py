"""Off-grid software inputs. No study samples, legacy experiments, secrets or network."""
from __future__ import annotations

from contextlib import contextmanager, ExitStack
import hashlib
import io
import os
import random
import re
import sys
from unittest.mock import patch

from publication import records as r
from .. import ROOT, adaptive, control, providers

DOMAIN = "EXCLUDED-SOFTWARE-ONLY-WALKTHROUGH"
OUTPUT = ROOT / "target" / "excluded-inv0004"
PROCESS = "research.assisted.fixtures.matrix"
MARKER = "software-only.txt"
VARIABLE = "DITS_EXCLUDED_FIXTURE_ID"
MEDIA = ("unusable-demo.glb", "invented-pixels.png")
ROOTS = ("770", "771")
TAIL_IDS = ("990", "991", "992", "993")
LENGTHS = (5399, 8603)
SEED_INPUT = b"Software fixture for cross-reading. No study observations.\n"*3913


def checked_root(name):
    r.require(re.fullmatch(r"[0-9a-f]{32}", name), "invalid excluded run ID")
    root = OUTPUT / name
    r.require(root.resolve() == root and (root/MARKER).read_bytes() == DOMAIN.encode(), "wrong fixture root")
    return root


def reject(*args, **kwargs):
    raise AssertionError("registered inputs, external requests and non-fixture paths are prohibited")


def restrict(root, stack):
    r.require(checked_root(root.name) == root, "excluded software root required")
    import science
    original_env = adaptive.child_env
    original_connect = control.connect
    state = root/"operator"
    def connect(path=state, **kw):
        r.require(path == state, "forbidden operator ledger")
        return original_connect(state, **kw)
    def roots(path):
        r.require(path == state, "forbidden archive")
        return state/"adaptive", root/"mirror"
    from ..lab import registration
    for module, name, value in (
        (control, "connect", connect), (registration, "roots", roots),
        (science, "inputs", reject), (science, "lcg", reject), (providers, "request", reject),
        (providers, "transport", reject), (adaptive, "PHASE_MODULE", PROCESS),
        (adaptive, "child_env", lambda: {**original_env(), VARIABLE: root.name}),
    ):
        stack.enter_context(patch.object(module, name, value))
    stack.enter_context(patch("socket.socket.connect", reject))


def media(directory):
    from PIL import Image
    # An intentionally non-parseable direct byte file and a tiny valid PNG.
    pixels = hashlib.shake_256(DOMAIN.encode()).digest(53*41*3)
    data = io.BytesIO()
    Image.frombytes("RGB", (53, 41), pixels).save(data, "PNG", compress_level=6)
    catalog = {}
    for name, raw in zip(MEDIA, (SEED_INPUT[:4373], data.getvalue()), strict=True):
        with (directory/name).open("xb") as out:
            out.write(raw)
        catalog[name] = dict(size=len(raw), sha256=r.sha(raw), license="excluded test content")
    return catalog


def families(catalog):
    from ..lab.corpus import Family
    for panel, group, root, n, wrapped in (
        ("development", "noise", "700", 7251, False),
        ("development", "periodic", "701", 5833, True),
        ("development", "records", "702", 9073, False),
        ("validation", "lines", "720", 9971, True),
        ("validation", "raster", "721", 4019, False),
    ):
        yield Family(panel, group, root, n, "raw")
        if wrapped:
            yield Family(panel, group, root, n, "wrapped")
    for i, group in enumerate(("lines", "noise", "periodic", "raster", "records")):
        for root in ROOTS:
            yield Family("test", group, root, 9251+i, "raw")
            if group == "noise" and root == ROOTS[0]:
                yield Family("test", group, root, 9251+i, "wrapped")
    for root in ROOTS:
        yield Family("large", "noise", root, 74733, "raw")
    for root in ("870", "871"):
        yield Family("mixed", "mixed", root, 12459, "raw")
    yield Family("mixed", "mixed", "871", 12459, "wrapped")
    for name in MEDIA:
        yield Family("media", "media", name, catalog[name]["size"], "native")


def tail_members():
    from ..lab.corpus import Family
    for root in TAIL_IDS:
        for n in LENGTHS:
            yield Family("tail", "tail", root, n, "raw")


def tails():
    from ..lab import corpus as src
    for f in tail_members():
        if f.root in TAIL_IDS[:2]:
            data = f.draw("software-prefix", max(LENGTHS))
        else:
            data = (b"excluded-" + f.root.encode()) * 1024
        yield f, data[:f.size]


def challenge(probe):
    # A fixture oracle for the alternate interface. No invocation of the V1 golden sample.
    return probe.cut("C64", SEED_INPUT, alternate=True)["cuts"]


def controls(phase):
    import science
    from ..lab import stages, measure, registration, corpus
    detected = []
    with measure.Probe(registration.tool("adaptive_probe")) as probe:
        reference = challenge(probe)
        with patch.object(science, "golden", return_value=reference):
            for arm in measure.ARMS:
                marker = "excluded-control-"+arm
                cases, metrics = stages.control_store(phase, probe, marker, SEED_INPUT, SEED_INPUT, arm,
                                                     corpus.Edit("U", 0, 0), golden=arm == "C64")
                detected.extend(x["incidents"][0]["observed"] for x in cases if x["status"] == "failed")
                phase.save(marker, metrics, cases)
    r.require(tuple(detected) == stages.BROKEN, "faults undetected")
    return dict(excluded=True, corruptions_detected=detected, scoring_weight=0, gate="pass")


def schedule(phase):
    from ..lab import timing, inventory, corpus
    selected = {}
    for f, unit in inventory.entries(phase, {"test"}):
        if f.group == "noise" and f.rep == "raw":
            k = corpus.magnitudes(unit["original"]["bytes"])[1]
            item = next(x for x in unit["edits"] if x["edit"]["op"] == "A" and x["edit"]["k"] == k)
            selected[f.name+"-Append-A"] = f, unit["original"], "Append", item
    r.require(len(selected) == 2, "incorrect reduced timing fixture")
    return selected, timing.process_order(selected)


@contextmanager
def matrix(root):
    from ..lab import corpus as src, independent as alt, inventory, inference, stages, timing
    from ..lab import recheck, reviewer, runner, scoring, timecheck
    original_source, original_mark = alt.source_bytes, runner.Phase.mark
    original_seed = src.seed

    def software_source(f, directory, catalog):
        r.require(f.root in MEDIA or int(f.root) >= 700, "registered source forbidden")
        if f.group != "tail":
            return original_source(f, directory, catalog)
        if f.root in TAIL_IDS[:2]:
            value = f"{DOMAIN}|tail|{f.root}|{f.size}|software-prefix".encode()
            return random.Random(int(hashlib.sha256(value).hexdigest(), 16)).randbytes(8603)[:f.size]
        return (("excluded-"+f.root).encode()*1000)[:f.size]

    def fake_seed(group, key, n, tag):
        r.require(src.ID == alt.NAMESPACE == DOMAIN and (
            key in MEDIA or group in {"timing", "analysis"} or int(key) >= 700), "registered draw forbidden")
        return original_seed(group, key, n, tag)

    def interrupted(self, name, detail, rows=()):
        original_mark(self, name, detail, rows)
        if (self.phase == "inventory" and self.attempt.endswith("-A1") and len(self.verified) == 1
                and detail["stage"] == "input pair"):
            raise InterruptedError("intentional interruption of software fixture")

    def prior(phase, screen):
        x = b"Excluded historical screening sentinel."
        screen.add("excluded", "prior/fixture", "prior", x)
        return [r.sha(x)]

    with ExitStack() as stack:
        restrict(root, stack)
        for module, key, value in (
            (src, "ID", DOMAIN), (src, "seed", fake_seed), (alt, "NAMESPACE", DOMAIN),
            (src, "MEDIA", MEDIA), (src, "families", families), (src, "tail_members", tail_members),
            (src, "tails", tails), (alt, "source_bytes", software_source),
            (inventory, "historical", prior), (inventory, "EXPECTED", (33, 40, 790)),
            (stages, "controls", controls), (reviewer, "golden", challenge), (stages, "TRAIN_COUNTS", (17, 13)),
            (stages, "HOLDOUT_COUNT", 18), (stages, "LABEL_COUNTS", {
                "test": {"test": 45}, "transfer": {"large": 8, "mixed": 13, "media": 9}}),
            (recheck, "allocation", lambda cat: {x.name: x.panel for x in (*families(cat), *tail_members())}),
            (inference, "TEST_ROOTS", ROOTS), (recheck, "ROOT_IDS", ROOTS),
            (inference, "EXAMPLES", 45), (recheck, "N_TEST", 45),
            (recheck, "GENERATED", TAIL_IDS[:2]), (recheck, "REPEATED", TAIL_IDS[2:]),
            (recheck, "LENGTHS", LENGTHS),
            (scoring, "TAIL_PANELS", dict(generated=set(TAIL_IDS[:2]), repeated=set(TAIL_IDS[2:]))),
            (timing, "schedule", schedule), (timing, "SCENARIOS", 2), (timing, "BATCH_MODULE", PROCESS),
            (timecheck, "SCENARIOS", 2), (timecheck, "design", lambda: {
                f"test-noise-{k}-9252-raw-Append-A":
                (f"test-noise-{k}-9252-raw", "noise", k, 9252, "raw", "Append", "A") for k in ROOTS}),
            (runner.Phase, "mark", interrupted),
        ):
            stack.enter_context(patch.object(module, key, value))
        yield


def main():
    packet = r.parse(sys.stdin.buffer.read(32768))
    root = checked_root(os.environ[VARIABLE])
    r.require(not any(k in os.environ for k in ("ANTHROPIC_API_KEY", "OPENAI_API_KEY")), "credential inheritance")
    if "policy" in packet:
        from ..lab import timing
        with ExitStack() as stack:
            restrict(root, stack)
            print(r.encode(timing.batch(packet)))
        return 0
    r.require(packet["attempt"].startswith("excluded-"), "software-only lease")
    from ..lab import runner
    with matrix(root):
        return runner.worker_main(control.connect(), packet)


if __name__ == "__main__":
    sys.exit(main())
