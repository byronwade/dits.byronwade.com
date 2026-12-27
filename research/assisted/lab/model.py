"""Prospective one-choice rules. This module accepts only original bytes and declared forecasts."""
from __future__ import annotations

from collections import Counter
from fractions import Fraction as Q
import math

import numpy as np

from publication import records as r
from . import exact
from .measure import ARMS, PREFERENCE, WIDTHS

P = {"Append": (1, 0, 0, 0, 0), "Local": (0, 1, 0, 0, 0),
     "Shift": (0, 0, .5, .5, 0), "Balanced": (.25, .25, .25, .25, 0),
     "Encode": (0, 0, 0, 0, 1), "I": (0, 0, 1, 0, 0), "D": (0, 0, 0, 1, 0)}
LEARNED = ("Forecast", "Size", "Full")
BASES = (*ARMS, "for_size")
POLICIES = (*BASES, *LEARNED)
LABELS = ("tie", "CDC", "fixed")
OPS = "AOIDR"
LAMBDA = (.001, .01, .1, 1.0)
DIM = {"Forecast": 0, "Size": 83, "Full": 155}


def forecasts(eligible):
    return tuple(P)[:5 if eligible else 4]


def stored_size(n):
    return "C16" if n <= 65536 else "C64" if n <= 10485760 else "C256"


def ranges(n):
    return [(0, n)] if n <= 65536 else [(i*(n-4096)//15, 4096) for i in range(16)]


def sizes(n):
    return [math.log2(n)] + [value for k in WIDTHS for value in (n % (k*1024)/(k*1024), int(n <= k*1024))]


def sample(data):
    return [data[a:a+b] for a, b in ranges(len(data))]


def content(windows):
    def entropy(data):
        freq = np.bincount(np.frombuffer(data, dtype=np.uint8), minlength=256)
        p = freq[freq > 0] / len(data)
        return float(-np.dot(p, np.log2(p))/8)

    body = b"".join(windows)
    counts = np.bincount(np.frombuffer(body, dtype=np.uint8), minlength=256)
    words = [w[j:j+16] for w in windows for j in range(0, len(w)-15, 16)]
    values = [entropy(body), int(counts[0])/len(body), int(max(counts))/len(body),
              int(np.count_nonzero(counts))/256, 1-len(set(words))/len(words) if words else 0.]
    for lag in (1, 4, 16, 64, 256):
        count = matches = 0
        for w in windows:
            arr = np.frombuffer(w, dtype=np.uint8)
            count += max(len(arr)-lag, 0)
            matches += int(np.sum(arr[lag:] == arr[:-lag]))
        values.append(matches/count if count else 0.)
    entropies = list(map(entropy, windows))
    return values + [min(entropies), max(entropies)]


def inputs(x):
    return sizes(len(x)) + content(sample(x))


def design(vector, forecast, policy):
    p = P[forecast]
    v = vector[:13] if policy == "Size" else vector
    columns = [*p, *v, *(prob*feature for prob in p for feature in v)]
    r.require(len(columns) == DIM[policy], "selector dimension mismatch")
    return columns


def modeled(policy):
    d = DIM[policy]
    return 16+8*(60 if not d else 12*(d+1)+2*d)


def charge(policy, lifetime=1024, size=None):
    if policy in BASES:
        return 0
    m = modeled(policy) if size is None else size
    return 48 + (math.ceil(m/lifetime) if lifetime else 0)


def rounded(x):
    # Round the actual binary64 value, scaling in exact arithmetic.
    return round(Q(float(x))*10**9)


def best(scores):
    return min(PREFERENCE, key=lambda arm: rounded(scores[ARMS.index(arm)]))


def label(gap):
    return "CDC" if gap > Q(1, 200) else "fixed" if gap < -Q(1, 200) else "tie"


def winner(scores, predicted=False):
    f, c = [scores[ARMS.index(arm)] for arm in ("F64", "C64")]
    gap = Q(rounded(f)-rounded(c), 10**9) if predicted else Q(f)-Q(c)
    return gap, label(gap)


def weights(rows):
    """Nested weights, retaining roots as units even for omissions."""
    paths = [(row["group"], row["root"], row["size"], row["rep"], row["forecast"]) for row in rows]
    r.require(len(set(paths)) == len(paths) and paths, "empty or duplicate decision rows")
    children = {}
    for keys in paths:
        for n, item in enumerate(keys):
            children.setdefault(keys[:n], set()).add(item)
    return [Q(1, math.prod(len(children[path[:n]]) for n in range(len(path)))) for path in paths]


def forecast_fit(rows):
    totals = Counter()
    y = {name: [0.]*len(ARMS) for name in forecasts(True)}
    for row, w in zip(rows, weights(rows), strict=True):
        name = row["forecast"]
        totals[name] += w
        for i, cost in enumerate(row["loss"]):
            y[name][i] += float(w*Q(cost))
    r.require(set(totals) == set(y), "incomplete forecast coverage")
    return {name: [v/float(totals[name]) for v in scores] for name, scores in y.items()}


def factors(rows, policy, penalty):
    from scipy.linalg import cho_factor, cho_solve
    x = np.array([design(row["vector"], row["forecast"], policy) for row in rows], dtype="float64")
    y = np.array([[float(Q(v)) for v in row["loss"]] for row in rows])
    w = np.array([float(t) for t in weights(rows)])
    w /= w.sum()
    center, intercept = w @ x, w @ y
    active = np.ptp(x, axis=0) != 0
    sd = np.ones(x.shape[1])
    sd[active] = np.sqrt(w @ ((x[:, active]-center[active])**2))
    r.require(np.isfinite(sd).all() and np.all(sd > 0), "invalid scale")
    z = (x[:, active]-center[active])/sd[active]
    lhs = z.T @ (w[:, None]*z) + penalty*np.eye(z.shape[1])
    rhs = z.T @ (w[:, None]*(y-intercept))
    coefs = np.zeros((x.shape[1], len(ARMS)))
    cond, residual = 1., 0.
    if z.shape[1]:
        cond = float(np.linalg.cond(lhs))
        coefs[active] = cho_solve(cho_factor(lhs), rhs)
        residual = float(np.linalg.norm(lhs @ coefs[active]-rhs, np.inf)/max(1., np.linalg.norm(rhs, np.inf)))
    r.require(math.isfinite(cond) and np.isfinite(coefs).all() and residual <= 1e-9,
              "invalid regularized solution")
    return dict(penalty=penalty, means=center.tolist(), scales=sd.tolist(), intercept=intercept.tolist(),
                coefficients=coefs.tolist(), condition=cond, residual=residual,
                dropped=np.flatnonzero(~active).tolist())


def predict(model, policy, forecast, vector):
    if policy == "Forecast":
        return model["Shift" if forecast in ("I", "D") else forecast]
    row = np.asarray(design(vector, forecast, policy))
    costs = (row-model["means"])/model["scales"] @ np.asarray(model["coefficients"]) + model["intercept"]
    r.require(np.isfinite(costs).all(), "invalid predicted cost")
    return costs.tolist()


def fit(train, valid, solve=factors, table=forecast_fit):
    r.require({x["panel"] for x in train} == {"development"} and
              {x["panel"] for x in valid} == {"validation"}, "label leakage")
    def ordered(rows):
        return sorted(rows, key=lambda x: (x["group"], x["root"], x["size"], x["rep"],
                                           list(P).index(x["forecast"])))
    dev, val, both = map(ordered, (train, valid, train+valid))
    prior = {(row["group"], row["root"]) for row in dev}
    r.require(not prior.intersection((row["group"], row["root"]) for row in val), "family leakage")
    result = {"Forecast": table(both)}
    report = {}
    w = weights(val)
    for policy in ("Size", "Full"):
        scores = []
        for penalty in LAMBDA:
            model = solve(dev, policy, penalty)
            losses = []
            for row in val:
                arm = best(predict(model, policy, row["forecast"], row["vector"]))
                losses.append(Q(row["loss"][ARMS.index(arm)]) + Q(row["inv"])*charge(policy))
            total = sum(x*y for x, y in zip(losses, w, strict=True))
            scores.append(dict(penalty=penalty, loss=exact(total), rounded=round(total*10**9), fit=model))
        chosen = min(scores, key=lambda item: (item["rounded"], -item["penalty"]))
        result[policy] = solve(both, policy, chosen["penalty"])
        report[policy] = scores
    totals = [Q(0)]*len(ARMS)
    counts = Counter()
    for row, weight in zip(both, weights(both), strict=True):
        counts[winner(row["loss"])[1]] += weight
        totals = [t+weight*Q(a) for t, a in zip(totals, row["loss"], strict=True)]
    return {"selectors": result, "tuning": report, "static": best(totals),
            "majority": max(LABELS, key=lambda lab: counts[lab]),
            "serialized": {k: len(r.encode(v).encode()) for k, v in result.items()}}


def lock(vector, eligible, n, models):
    saved = {}
    for forecast in (*forecasts(eligible), "I", "D"):
        scores = {name: predict(models[name], name, forecast, vector) for name in LEARNED}
        choices = {k: best(values) for k, values in scores.items()}
        saved[forecast] = {"scores": scores, "choices": dict(choices, for_size=stored_size(n))}
    return saved
