"""Identity and lineage screening before any outcome is measured."""
from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import asdict
from fractions import Fraction
import hashlib
import itertools

from publication import records as r
from . import archive as a, corpus as src, independent as alt

EXPECTED = (2592, 2040, 70980)
TRAIN = frozenset(("development", "validation"))
HELD = frozenset(("test", "large", "mixed", "media"))
RELEASE = {"development": TRAIN, "test": {"test"}, "transfer": HELD-{"test"}, "tail": {"tail"},
           "timing": {"test", "large"}, "replication": {"test", "large"},
           "verification": TRAIN | HELD | {"tail"}}


def design(catalog):
    """The allocation is a closed set of descriptors. No bytes or seeds are needed."""
    expected, owners = {}, {}
    for f in itertools.chain(src.families(catalog), src.tail_members()):
        r.require(f.name not in expected and owners.setdefault(f.family, f.split) == f.split,
                  "duplicate or split source family")
        expected[f.name] = f
    return expected


def check_inventory(summary, catalog):
    expected = design(catalog)
    r.require(set(summary["originals"]) == set(expected) == set(summary["blind"]) and
              summary["allocation"] == r.digest([asdict(f) for f in expected.values()]),
              "inventory membership or allocation drift")
    return expected


def check_member(f, unit):
    size = unit["original"]["bytes"]
    r.require(unit["family"] == asdict(f) and 32 <= size <= src.MAX_BYTES
              and (f.rep == "wrapped" or size == f.size) and
              [x["edit"] for x in unit["edits"]] == list(map(asdict, edit_list(f, size))),
              "unexpected family, length or edit coverage")


class Screen:
    def __init__(self):
        self.exact = {}
        self.splits = {}
        self.members = {}
        self.by_size = defaultdict(list)
        self.flags = {}
        self.collisions = []

    def flag(self, left, right, reason):
        if left == right:
            return
        key = r.digest([*sorted((left, right)), reason])
        self.flags[key] = [left, right, reason]

    def identify(self, digest, family, split, *, revised=False):
        if split != "prior":
            existing = self.splits.setdefault(digest, (family, split))
            if existing[1] != split:
                self.collisions.append(dict(sha256=digest, families=[existing[0], family], edited=revised))
        prior = self.exact.setdefault(digest, (family, split))
        if prior[0] == family:
            return
        self.flag(prior[0], family, "identical")

    def add(self, key, family, split, data):
        self.identify(r.sha(data), family, split)
        blocks = {hashlib.sha256(data[i:i+1024]).digest() for i in range(0, len(data)-1023, 1024)}
        n = len(blocks)
        r.require(key not in self.members, "duplicate original")
        if n >= 16:
            # Jaccard cannot reach .90 outside this size range. Use the
            # smaller set for intersection and integer cross multiplication.
            for count, names in self.by_size.items():
                if 10*min(n, count) < 9*max(n, count):
                    continue
                for name in names:
                    other, peer = self.members[name]
                    if other != family:
                        shared = len(blocks.intersection(peer))
                        if 19*shared >= 9*(count+n):
                            self.flag(name, key, "near-duplicate")
            self.by_size[n].append(key)
        self.members[key] = (family, blocks)
        return n


def edit_list(f, n):
    if f.panel == "tail":
        return [src.Edit("I" if a < n else "A", 1, a) for a in (0, n//2, n-1, n)] + [src.Edit("U", 0, 0)]
    return list(src.edits(f, n))


def revision(f, original, edit):
    if f.panel == "tail":
        return original if edit.op == "U" else original[:edit.a]+b"\xff"+original[edit.a:]
    return src.change(f, original, edit)


def encode_edit(vault, f, x, original, e, y):
    # Retain a lossless delta including literal replacement bytes, not a
    # dependence on random number generation for later recovery.
    start, remove, add = e.seam or ((0, len(x), len(y)) if e.op == "R" else (0, 0, 0))
    require_range = 0 <= start <= len(x) and start+remove <= len(x) and start+add <= len(y)
    r.require(require_range and len(y) <= src.MAX_BYTES, "revision range")
    patch = vault.put(y[start:start+add], "Literal replacement at the signed seam", a.BLOB)
    recipe = vault.seal(dict(original=original, offset=start, remove=remove, patch=patch, edit=asdict(e),
                             family=asdict(f), recipe="prefix + literal + suffix"), "Lossless edit")
    ref = a.metadata(y, recipe["locator"]+"#revision", "Exact revision recovered from "+recipe["id"], a.BLOB)
    return {"edit": asdict(e), "recipe": recipe, "revision": ref}


def recover(vault, x, item):
    recipe, ref = item["recipe"], item["revision"]
    r.require(ref["locator"] == recipe["locator"]+"#revision", "unbound revision")
    d = vault.load(recipe)
    a.validate_hash(d["original"], x)
    pos, size = d["offset"], d["remove"]
    r.require(d["edit"] == item["edit"] and 0 <= pos <= pos+size <= len(x), "invalid delta")
    return a.validate_hash(ref, x[:pos]+vault.read(d["patch"])+x[pos+size:])


def historical(phase, screen):
    import science
    # Existing predecessor bytes are reconstructed locally and excluded from all labels.
    seen = set()
    for index in range(9):
        for position in ("prefix", "middle", "suffix"):
            for data in science.inputs(index, position):
                key = r.sha(data)
                if key not in seen:
                    screen.add("v1-"+key, "prior/v1-"+str(index), "prior", data)
                    seen.add(key)
    prior = phase.vault.load(phase.inputs["history"])
    r.require(prior.get("coverage") and prior.get("sources") and type(prior.get("files")) is list,
              "incomplete prior inventory")
    for item in prior["files"]:
        digest = item["sha256"]
        r.clean_hash(digest)
        body = a.read_file(phase.state/"intake/prior"/digest, src.MAX_BYTES)
        r.require(r.sha(body) == digest and item["provenance"], "historical input mismatch")
        phase.vault.put(body, "Prior comparison only "+digest, a.BLOB)
        if digest not in seen:
            screen.add("prior-"+digest, "prior/"+digest, "prior", body)
            seen.add(digest)
    return sorted(seen)


def inventory(phase):
    v = phase.vault
    screen = Screen()
    before = historical(phase, screen)
    data, blind = {}, {}
    allocation = design(phase.catalog)
    counts = Counter()
    volume = 0
    for f, tail in itertools.chain(((x, None) for x in src.families(phase.catalog)), src.tails()):
        phase.tick()
        r.require(allocation.get(f.name) == f and f.name not in data, "unregistered original")
        prior = phase.verified.get(f.name)
        if prior:
            unit = phase.saved(f.name)
            x = v.read(unit["original"])
        else:
            phase.mark(f.name, dict(stage="inventory", family=asdict(f)))
            x = tail if tail is not None else src.original(f, phase.media, phase.catalog)
            r.require(32 <= len(x) <= src.MAX_BYTES, "invalid original length")
        r.require(x == alt.source_bytes(f, phase.media, phase.catalog), "original generator disagreement")
        diversity = screen.add(f.name, f.family, f.split, x)
        if not prior:
            original = v.put(x, "Approved original "+f.name, a.BLOB)
            cases = []
            for e in edit_list(f, len(x)):
                y = revision(f, x, e)
                item = encode_edit(v, f, x, original, e, y)
                phase.mark(f.name, dict(stage="input pair", original=original, item=item))
                r.require(recover(v, x, item) == y, "lossless delta test")
                cases.append(item)
            encoded = len(src.wrap(x, 6)) if f.rep == "raw" else None
            unit = dict(family=asdict(f), original=original, edits=cases, distinct_blocks=diversity,
                        compressed_bytes=encoded, compression_ratio=str(Fraction(encoded, len(x)))
                        if encoded is not None else None, incompressible=(100*encoded >= 99*len(x))
                        if encoded is not None else None)
            phase.save(f.name, unit)
        check_member(f, unit)
        for item in unit["edits"]:
            if prior:
                recover(v, x, item)
            d = item["revision"]
            screen.identify(d["sha256"], f.family, f.split, revised=True)
            volume += (len(x)+d["bytes"])*(2 if f.panel == "tail" else 12)
        data[f.name] = phase.verified[f.name]["value"]
        blind[f.name] = unit["original"]
        counts[f.panel] += len(unit["edits"])
    r.require(set(data) == set(allocation) and
              (len(data), counts["tail"], sum(counts.values())-counts["tail"]) == EXPECTED,
              "incorrect inventory counts")
    if "lineage" not in phase.verified:
        phase.save("lineage", dict(collisions=screen.collisions, flags=screen.flags, prior=before))
    r.require(not screen.collisions, "quarantine cross-split collision")
    return dict(originals=data, blind=blind, allocation=r.digest([asdict(f) for f in allocation.values()]),
                panel_counts=dict(counts), review_flags=screen.flags,
                prior_sha256=before, logical_profile_bytes=volume, heldout_labels="sealed")


def original_entries(phase):
    """Blind readers never open the revision index or any realized workload."""
    r.require(phase.phase in ("prediction-lock", "verification"), "no prediction access")
    summary = phase.summary("inventory")
    for key, f in check_inventory(summary, phase.catalog).items():
        if f.panel in HELD:
            yield f, summary["blind"][key]


def entries(phase, panels):
    r.require(bool(panels) and set(panels) <= RELEASE.get(phase.phase, set()), "panel is withheld")
    if phase.phase == "verification" and not set(panels) <= TRAIN:
        r.require("independent-lock" in phase.verified, "independent prediction lock required")
    summary = phase.summary("inventory")
    for label, f in check_inventory(summary, phase.catalog).items():
        if f.panel in panels:
            unit = phase.vault.load(summary["originals"][label])
            check_member(f, unit)
            r.require(unit["original"] == summary["blind"][label], "prediction input drift")
            yield f, unit
