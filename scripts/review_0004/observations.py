"""Independent inventory and observation identities for the one pinned software copy."""
from collections import Counter
from fractions import Fraction
from itertools import combinations
from math import ceil
import zlib

from recovery import require, sha
from secondary import encode


def revised(store, original, recipe_ref, result_ref):
    recipe = store.obj(recipe_ref)
    start, removed = recipe["offset"], recipe["remove"]
    require(0 <= start <= start + removed <= len(original), "seam out of range")
    restored = original[:start] + store.data(recipe["patch"]) + original[start + removed:]
    require(sha(restored) == result_ref["sha256"] and len(restored) == result_ref["bytes"],
            "invalid stored delta")
    return restored


def inspect_inventory(store):
    record = store.stages["inventory"]
    require(len(record["originals"]) == len(record["blind"]) == 33, "wrong rehearsal")
    # In this exact archived fixture the prior is a literal in the sealed
    # software source (fixtures/matrix.py:180-183), not a vault attachment.
    sentinel = sha(b"Excluded historical screening sentinel.")
    require(record["prior_sha256"] == [sentinel], "incorrect rehearsal predecessor")
    seen, blocks, counts = {sentinel: ("prior", "fixture", "prior")}, {}, Counter()
    raw = logical = edits = 0
    for key, ref in record["originals"].items():
        unit = store.obj(ref)
        origin = unit["original"]
        family = unit["family"]
        panel = family["panel"]
        owner = (family["group"], family["root"], panel if panel != "large" else "test")
        data = store.data(origin)
        require(record["blind"][key] == origin, "unbound original")
        hashes = {sha(data[pos:pos+1024]) for pos in range(0, len(data)//1024*1024, 1024)}
        blocks[key] = (owner, hashes)
        require(len(hashes) == unit["distinct_blocks"], "block diversity")
        if family["rep"] == "raw":
            raw += 1
            size = len(zlib.compress(data, level=6))
            ratio = Fraction(size, len(data))
            require(size == unit["compressed_bytes"] and unit["compression_ratio"] == str(ratio)
                    and (ratio >= Fraction(99, 100)) is unit["incompressible"], "compression metadata")
        else:
            require(all(unit[k] is None for k in ("compressed_bytes", "compression_ratio", "incompressible")),
                    "false compression evidence")
        require(seen.setdefault(sha(data), owner) == owner, "shared rehearsal original")
        for case in unit["edits"]:
            other = revised(store, data, case["recipe"], case["revision"])
            require(seen.setdefault(sha(other), owner) == owner, "edited rehearsal collision")
            logical += (len(data)+len(other)) * (2 if panel == "tail" else 12)
            edits += 1
            counts[panel] += 1
    screened = 0
    for (owner, left), (peer, right) in combinations(blocks.values(), 2):
        if owner == peer or min(len(left), len(right)) < 16:
            continue
        screened += 1
        require(Fraction(len(left & right), len(left | right)) < Fraction(9, 10), "similar rehearsal family")
    lineage = store.units["inventory"]["lineage"]
    require(not lineage["collisions"] and not lineage["flags"] and not record["review_flags"] and
            record["prior_sha256"] == lineage["prior"], "unexpected rehearsal screen")
    require(counts == record["panel_counts"] and logical == record["logical_profile_bytes"] and edits == 830,
            "logical volume or pair count drift")
    return dict(verified_originals=len(blocks), verified_revisions=edits, level6_checks=raw,
                comparison_pairs=screened, logical_profile_bytes=logical,
                excluded_prior_sentinel_sha256=sentinel)


def check_attempts(store):
    for (phase, status), record in store.resources.items():
        actual = record["measured"]
        elapsed = record["duration_ns"]
        cpu = actual["tree_cpu_ns"]
        require(record["core_seconds"] == ceil(Fraction(max(cpu, elapsed), 10**9))
                and record["wall_seconds"] == ceil(Fraction(elapsed, 10**9)), "rounded resource charge")
        require(record["ram_bytes"] == max(actual["observed_rss_peak_bytes"], actual["tree_peak_commit_bytes"])
                and actual["active"] == 0, "process accounting")
        if status == "complete":
            require(actual["exit_code"] == 0 and actual["units"] == len(store.units[phase]),
                    "closeout coverage")
    for phase in ("timing", "replication"):
        observed = []
        for case in store.rows(phase):
            batch = store.obj(case["raw"][0])
            x = store.data(case["original"])
            y = revised(store, x, case["edit_recipe"], case["revision"])
            expect = sum(data[i] for data in (x, y) for i in range(0, len(data), 4096))
            require(expect == batch["prefault"], "resident input stride check")
            fields = [*batch["empty_ns"], *batch["selector_parts_ns"], batch["selector_traced_peak"]]
            require(len(batch["empty_ns"]) == 2 and len(batch["selector_parts_ns"]) ==
                    (4 if batch["policy"] in {"Forecast", "Size", "Full"} else 0)
                    and all(type(x) is int and x >= 0 for x in fields), "unpaired profiling counters")
            require(0 <= batch["host_load"] <= 100 and batch["duration"] == case["duration_ns"], "load record")
            observed.append(case["case_id"])
        require(len(observed) == len(set(observed)) == 192, "excluded timing coverage")
    return dict(cap_derivations=len(store.resources), checked_timing_traces=384,
                scope="arithmetic and coverage only, no new measurements")


def decision_cost_evidence(store):
    models = store.obj(store.stages["development"]["fit"])["selectors"]
    return {key: {"sha256": sha(encode(model)), "bytes": len(encode(model))} for key, model in models.items()}
