"""Stratified paired resampling at the source-family level, never at edit level."""
from __future__ import annotations

from collections import Counter
import hashlib
import random

import numpy as np
from publication.records import require
from . import corpus, model, scoring

CONTRASTS = ("P", *model.BASES, "Size", "Forecast")
MARGINS = (.03,) + (.005,)*13 + (.001,)*2


def intervals(matrix, tag, *, alternate=False, tick=lambda: None):
    sizes = [len(a) for a in matrix]
    require(len(matrix) == 5 and sorted(sizes) in [[16]*5, [15]+[16]*4], "invalid strata")
    seed = corpus.seed("analysis", "00", 0, tag)
    if alternate:
        seed = int(hashlib.sha256(("DITS-INV-0004-R01|analysis|00|0|" + tag).encode()).hexdigest(), 16)
    rng = random.Random(seed)
    fingerprint = hashlib.sha256()
    stats = np.empty((64000, len(CONTRASTS)))
    for start in range(0, len(stats), 1000):
        tick()
        # Each byte is a zero-based offset in its sorted, possibly omitted stratum.
        payload = bytes(rng.randrange(n) for _ in range(1000) for n in sizes for _ in range(n))
        fingerprint.update(payload)
        indices = np.frombuffer(payload, dtype=np.uint8).reshape(1000, -1)
        total = np.zeros((1000, len(CONTRASTS)))
        j = 0
        for a, n in zip(matrix, sizes, strict=True):
            chosen = indices[:, j:j+n]
            if alternate:
                counts = np.zeros((1000, n))
                np.add.at(counts, (np.arange(1000)[:, None], chosen), 1)
                total += (counts @ a) / n
            else:
                total += a[chosen].mean(axis=1)
            j += n
        stats[start:start+1000] = total / 5
    require(np.isfinite(stats).all(), "invalid bootstrap")
    ordered = np.sort(stats, axis=0) if not alternate else np.partition(stats, (99, 63900), axis=0)
    return ordered[99], ordered[63900], stats.std(axis=0, ddof=1), fingerprint.hexdigest()


def confirm(rows, *, alternate=False, tick=lambda: None):
    values = scoring.roots(rows)
    keys = sorted(values)
    require(keys == [(g, f"{i:02d}") for g in corpus.CLASSES for i in range(48, 64)]
            and len(rows) == 2160, "incomplete primary test")
    checks = {}
    for omit in [None, *keys]:
        remaining = [k for k in keys if k != omit]
        tag = "bootstrap/omit/" + "/".join(omit) if omit else "bootstrap/all"
        support = Counter(label for k in remaining for label in values[k][1])
        data = [np.array([[float(values[k][0][name]) for name in CONTRASTS]
                          for k in remaining if k[0] == g]) for g in corpus.CLASSES]
        mean = sum(x.mean(axis=0) for x in data)/5
        spread = np.concatenate(data).std(axis=0, ddof=1)
        low, high, error, digest = intervals(data, tag, alternate=alternate, tick=tick)
        items = {}
        for i, (key, limit) in enumerate(zip(CONTRASTS, MARGINS, strict=True)):
            valid = key != "P" or all(support[label] >= 5 for label in model.LABELS)
            items[key] = dict(mean=float(mean[i]), sd=float(spread[i]), se=float(error[i]), margin=limit,
                              low=float(low[i]), high=float(high[i]), degenerate=bool(low[i] == high[i]),
                              width_over_margin=float((high[i]-low[i])/limit),
                              outcome=scoring.classify(low[i], high[i], limit, valid))
        checks[tag] = dict(indices=digest, labels=dict(support), items=items)
    decisions = {}
    for name in CONTRASTS:
        status = checks["bootstrap/all"]["items"][name]["outcome"]
        decisions[name] = scoring.stable(status, (c["items"][name]["outcome"] for c in checks.values()))
    return {"roots": {"/".join(k): {key: str(v) for key, v in value[0].items()} for k, value in values.items()},
            "checks": checks, "contrasts": decisions, "P": decisions["P"],
            "S": scoring.conjunction(decisions[k] for k in model.BASES),
            "C": scoring.conjunction(decisions[k] for k in ("Size", "Forecast"))}


def difference(first, second):
    """Compare all decisions exactly, including near-ties. Only measured floats have tolerance."""
    if type(first) is float and type(second) is float:
        delta = abs(first-second)
        require(delta <= 1e-9, "numerical disagreement")
        return delta
    if type(first) is dict and type(second) is dict:
        require(set(first) == set(second), "verification key mismatch")
        return max((difference(first[k], second[k]) for k in first), default=0.)
    if type(first) is list and type(second) is list:
        require(len(first) == len(second), "verification length mismatch")
        return max((difference(a, b) for a, b in zip(first, second, strict=True)), default=0.)
    require(type(first) is type(second) and first == second, "exact verification mismatch")
    return 0.
