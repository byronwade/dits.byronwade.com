"""Second calculations for P, S, C, T and G. No primary scorer, model or draw helpers."""
from __future__ import annotations

from collections import Counter, defaultdict
from fractions import Fraction as Q
import hashlib
import math
import random
from statistics import mean

import numpy as np
from publication.records import require
from . import exact, independent

CLASSES = ("lines", "noise", "periodic", "raster", "records")
GRID = tuple(prefix+str(size) for size in (4, 8, 16, 64, 256, 1024) for prefix in "CF")
STATIC = (*GRID, "for_size")
COMPARISONS = ("P", *STATIC, "Size", "Forecast")
ROOT_IDS = tuple(map(str, range(48, 64)))
N_TEST = 2160
REPEATED = ("32", "33")
GENERATED = tuple(str(i).zfill(2) for i in range(32))
LENGTHS = tuple(base+offset for base in (65536, 131072, 262144, 524288) for offset in (-1, 0, 1))
NATIVE = ("Avocado.glb", "WaterBottle.glb", "brick.png", "camera.png", "coffee.png",
          "gravel.png", "hubble_deep_field.jpg", "rocket.jpg")


def allocation(catalog):
    """Inventory keys rebuilt from the registration without the primary enumerator."""
    result = {}
    for category in (*CLASSES, "mixed"):
        for i in range(16 if category == "mixed" else 64):
            group = ("mixed" if category == "mixed" else
                     "development" if i < 32 else "validation" if i < 48 else "test")
            for size in (32768, 262145, 2097151, 12582929):
                if size == 12582929 and group != "test":
                    continue
                for rep in ("raw", "wrapped"):
                    panel = "large" if size == 12582929 else group
                    result[f"{panel}-{category}-{i:02d}-{size}-{rep}"] = panel
    for name in NATIVE:
        result[f"media-media-{name}-{catalog[name]['size']}-native"] = "media"
    for root in GENERATED + REPEATED:
        for size in LENGTHS:
            result[f"tail-tail-{root}-{size}-raw"] = "tail"
    return result


def joint(states):
    states = list(states)
    require(states, "empty independent conjunction")
    if "refuted" in states:
        return "refuted"
    return "supported" if all(x == "supported" for x in states) else "inconclusive"


def collapse(rows):
    # Equal-weight successive reductions in reverse order from forecast to root.
    layer, labels = {}, defaultdict(set)
    for row in rows:
        path = tuple(row[field] for field in ("group", "root", "size", "rep", "forecast"))
        require(path not in layer and set(row["contrasts"]) == set(COMPARISONS), "invalid decision cell")
        layer[path] = tuple(Q(row["contrasts"][k]) for k in COMPARISONS)
        labels[path[:2]].add(row["truth"])
    require(layer, "missing decision rows")
    for _ in range(3):
        buckets = defaultdict(list)
        for key, scores in layer.items():
            buckets[key[:-1]].append(scores)
        layer = {key: tuple(sum(col, Q()) / len(values) for col in zip(*values, strict=True))
                 for key, values in buckets.items()}
    return layer, labels


def draw(classes, tag, tick):
    """Count multiplicities instead of indexing into the primary estimator's arrays."""
    counts = [len(x) for x in classes]
    require(len(counts) == 5 and min(counts) > 0, "empty independent stratum")
    material = f"{independent.NAMESPACE}|analysis|00|0|{tag}".encode("utf8")
    rng = random.Random(int(hashlib.sha256(material).hexdigest(), 16))
    digest = hashlib.sha256()
    width = sum(counts)
    draws = np.empty((64_000, 16))
    for start in range(0, 64_000, 500):
        tick()
        samples = np.fromiter((rng.randrange(n) for _ in range(500) for n in counts for _ in range(n)),
                              dtype=np.uint8, count=500*width).reshape(500, width)
        digest.update(samples.tobytes())
        centered = []
        j = 0
        for n, group in zip(counts, classes, strict=True):
            bins = np.zeros((500, n))
            np.add.at(bins, (np.arange(500).reshape(-1, 1), samples[:, j:j+n]), 1)
            centered.append((bins @ group) / n)
            j += n
        draws[start:start+500] = np.mean(centered, axis=0)
    require(np.isfinite(draws).all(), "nonfinite independent estimate")
    endpoints = np.partition(draws, (99, 63900), axis=0)
    return endpoints[99], endpoints[63900], draws.std(axis=0, ddof=1), digest.hexdigest()


def confirm(rows, tick=lambda: None):
    values, labels = collapse(rows)
    require(len(rows) == N_TEST and set(values) == {(c, k) for c in CLASSES for k in ROOT_IDS},
            "independent primary coverage")
    history = {}
    for excluded in (None, *sorted(values)):
        keep = sorted(set(values)-{excluded})
        titles = Counter(item for key in keep for item in labels[key])
        eligible = min(titles[k] for k in ("tie", "CDC", "fixed")) >= 5
        classes = [np.asarray([values[k] for k in keep if k[0] == name], dtype=float) for name in CLASSES]
        tag = "bootstrap/all" if excluded is None else "bootstrap/omit/%s/%s" % excluded
        left, right, se, fingerprint = draw(classes, tag, tick)
        stats = {}
        for index, name in enumerate(COMPARISONS):
            low, high = float(left[index]), float(right[index])
            limit = .03 if name == "P" else .005 if name in STATIC else .001
            result = "inconclusive"
            if name != "P" or eligible:
                if high <= limit:
                    result = "refuted"
                elif low > limit:
                    result = "supported"
            col = [float(values[k][index]) for k in keep]
            center = mean(mean(float(value) for value in group[:, index]) for group in classes)
            average = mean(col)
            spread = math.sqrt(math.fsum((v-average)**2 for v in col)/(len(col)-1))
            stats[name] = dict(low=low, high=high, margin=limit, outcome=result, mean=center, sd=spread,
                               se=float(se[index]), degenerate=high == low, width_over_margin=(high-low)/limit)
        history[tag] = dict(items=stats, labels=dict(titles), indices=fingerprint)
    decisions = {}
    for name in COMPARISONS:
        observed = {x["items"][name]["outcome"] for x in history.values()}
        decisions[name] = observed.pop() if len(observed) == 1 else "inconclusive"
    table = {"/".join(k): dict(zip(COMPARISONS, map(str, v), strict=True)) for k, v in values.items()}
    return dict(roots=table, checks=history, contrasts=decisions, P=decisions["P"],
                S=joint(decisions[x] for x in STATIC), C=joint([decisions["Size"], decisions["Forecast"]]))


def transfer(rows):
    values, _ = collapse(rows)
    groups = {key[0] for key in values}
    results = {}
    for column, name in enumerate(COMPARISONS[1:], 1):
        reductions = {}
        for omitted in (None, *values):
            parts = [[v[column] for k, v in values.items() if k[0] == g and k != omitted] for g in groups]
            require(all(parts), "unidentified transfer omission")
            reductions[omitted] = mean(map(mean, parts))
        favorable = {v > 0 for v in reductions.values()}
        verdict = ("inconclusive" if len(favorable) > 1 else "supported" if True in favorable else "refuted")
        overall = reductions.pop(None)
        results[name] = dict(value=exact(overall), decision=verdict,
                             omissions={"/".join(key): exact(v) for key, v in reductions.items()})
    return dict(contrasts=results, G=joint(row["decision"] for row in results.values()))


def boundary(cases):
    table = {(v["root"], v["n"], v["offset"]): v for v in cases}
    expected = {(k, n, pos) for k in GENERATED + REPEATED for n in LENGTHS for pos in (0, n//2, n-1, n)}
    require(set(table) == expected and len(table) == len(cases), "independent boundary coverage")
    signs, applicable = Counter(), []
    for (k, n, pos), value in table.items():
        require(value["append"] == (pos == n), "misidentified append")
        signs["%s/%s/%s" % (pos == n, value["predicted"], value["observed"])] += 1
        if value["applicable"]:
            applicable.append(value["identity"])
    identity = "untested" if not applicable else "supported" if all(applicable) else "refuted"
    panels = {}
    for name, roots in (("generated", GENERATED), ("repeated", REPEATED)):
        correct = {root: sum(table[root, n, n]["observed"] == table[root, n, n]["predicted"]
                            for n in LENGTHS) for root in roots}
        matched, size = sum(correct.values()), len(roots)*len(LENGTHS)
        omissions = {k: matched-value for k, value in correct.items()}
        pass_set = {Q(matched, size) >= Q(19, 20)}
        pass_set.update(Q(ok, size-len(LENGTHS)) >= Q(19, 20) for ok in omissions.values())
        verdict = "supported" if pass_set == {True} else "refuted" if pass_set == {False} else "inconclusive"
        panels[name] = dict(correct=matched, total=size, target=math.ceil(Q(19*size, 20)),
                            omissions=omissions, decision=verdict)
    return dict(identity=identity, count=len(applicable), panels=panels, signs=dict(signs),
                T=joint([identity, *[v["decision"] for v in panels.values()]]))
