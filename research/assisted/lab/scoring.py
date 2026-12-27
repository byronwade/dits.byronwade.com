"""Sealed per-operation summaries and prospective scoring. Ratios before averages."""
from __future__ import annotations

from collections import Counter, defaultdict
from fractions import Fraction as Q
import math

from publication.records import require
from .measure import ARMS, WIDTHS
from . import corpus, exact, model as m

TAIL_PANELS = {"generated": {f"{i:02d}" for i in range(32)}, "repeated": {"32", "33"}}


def targets(cases, eligible):
    """Input contains (edit, {arm: stats}). No timings or outcomes enter selectors."""
    by_op = defaultdict(list)
    for edit, stats in cases:
        require(set(stats) == set(ARMS), "missing arm")
        if edit.op != "U":
            by_op[edit.op].append(stats)
    require({k: len(v) for k, v in by_op.items()} ==
            dict(A=3, O=9, I=9, D=9, **({"R": 3} if eligible else {})), "missing interventions")
    result = {}
    for op, rows in by_op.items():
        fields = {}
        for key in ("loss", "meta", "reuse", "match", "absolute", "inv", "logical"):
            values = []
            for arm in ARMS:
                total = Q(0)
                for row in rows:
                    s = row[arm]
                    b = s["n"]+s["m"]
                    total += {"loss": Q(s["A"], b), "meta": Q(s["H"], b), "reuse": Q(s["R"], s["m"]),
                              "match": Q(s["match"]), "absolute": s["A"], "inv": Q(1, b), "logical": b}[key]
                values.append(total/len(rows))
            fields[key] = values
        result[op] = fields
    return result


def expectation(values, p, field="loss"):
    return [sum(Q(prob)*values[op][field][j] for op, prob in zip(m.OPS, p, strict=True) if prob)
            for j in range(len(ARMS))]


def decision(f, vector, n, forecast, values):
    loss = expectation(values, m.P[forecast])
    inverse = expectation(values, m.P[forecast], "inv")[0]
    return dict(name=f.name, panel=f.panel, group=f.group, root=f.root, size=f.size,
                rep=f.rep, forecast=forecast, n=n, vector=vector, loss=list(map(str, loss)), inv=str(inverse))


def first_lifetime(delta, inv, size):
    # delta is the expected advantage before D. We need ceil(M/l) strictly
    # below the remaining byte threshold. A zero denominator is unavailable.
    available = math.ceil(delta/inv - 48)-1
    return math.ceil(size/available) if available > 0 else None


def compare(row, frozen, values, fit):
    name = row["forecast"]
    prob = m.P[name]
    losses = list(map(Q, row["loss"]))
    inv = Q(row["inv"])
    best = min(losses)
    meta = expectation(values, prob, "meta")
    reuse = expectation(values, prob, "reuse")
    match = expectation(values, prob, "match")
    absolute = expectation(values, prob, "absolute")
    logical = expectation(values, prob, "logical")[0]
    gap, truth = m.winner(losses)
    scores = frozen[name]["scores"]
    choices = frozen[name]["choices"] | {arm: arm for arm in ARMS}
    idx = {k: ARMS.index(v) for k, v in choices.items()}
    costs = {k: losses[i]+inv*m.charge(k) for k, i in idx.items()}
    full = idx["Full"]
    pred = {k: m.winner(v, True) for k, v in scores.items()}
    guesses = {k: v[1] for k, v in pred.items()} | {k: k for k in m.LABELS} | {"majority": fit["majority"]}
    delta = {"P": int(truth == guesses["Full"])-int(truth == guesses["Size"])}
    delta.update({k: costs[k]-costs["Full"] for k in (*m.BASES, "Size", "Forecast")})
    pair = {}
    for width in WIDTHS:
        i = ARMS.index("C"+str(width))
        gap_cost, gap_reuse = losses[i+1]-losses[i], reuse[i]-reuse[i+1]
        pair[str(width)] = dict(gap=str(gap_cost), reuse_gap=str(gap_reuse),
                                conflict=gap_cost*gap_reuse < 0, label=m.label(gap_cost))
    variants = {}
    reversals = {}
    for factor in (Q(0), Q(1, 2), Q(1), Q(2)):
        for lifetime in (1, 1024, 0):
            for basis in ("modeled", "serialized"):
                alt = {k: losses[i]+(factor-1)*meta[i]+inv*m.charge(
                       k, lifetime, fit["serialized"].get(k) if basis == "serialized" else None)
                       for k, i in idx.items()}
                scenario = f"{factor}:{lifetime or 'infinite'}:{basis}"
                variants[scenario] = {
                    k: str(alt[k]-alt["Full"]) for k in alt if k != "Full"}
                reversals[scenario] = [k for k in alt if (alt[k]-alt["Full"])*delta.get(k, 0) < 0]
    break_even = {}
    for k, j in idx.items():
        slope = meta[j]-meta[full]
        crossing = 1-delta.get(k, 0)/slope if slope else None
        break_even[k] = str(crossing) if crossing is not None and crossing >= 0 else None
    misses = {}
    for j, op in enumerate(m.OPS):
        if op not in values:
            continue
        alt_p = [(x+int(i == j))/2 for i, x in enumerate(prob)]
        alt = expectation(values, alt_p)
        alt_inv = expectation(values, alt_p, "inv")[0]
        revised = {k: alt[i]+alt_inv*m.charge(k) for k, i in idx.items()}
        misses[op] = {k: str(revised[k]-revised["Full"]) for k in revised if k != "Full"}
    return dict(row, truth=truth, gap=str(gap), guesses=guesses, matched=pair, selected=choices,
                contrasts={k: str(x) for k, x in delta.items()}, costs={k: str(v) for k, v in costs.items()},
                oracle=str(best), regret=str(costs["Full"]-best),
                headroom={k: str(v-best) for k, v in costs.items()}, exact=losses[full] == best,
                within=losses[full]-best <= Q(1, 200), logical=str(logical),
                absolute={k: str(absolute[i]+m.charge(k)) for k, i in idx.items()},
                overhead={k: str(meta[i]+inv*m.charge(k)) for k, i in idx.items()},
                net={k: str(1-costs[k]) for k in costs}, match=str(match[full]),
                errors={k: str(v[0]-gap) for k, v in pred.items()}, misspecification=misses,
                sensitivity=variants, rank_reversals=reversals, metadata_break_even=break_even,
                lifetime={k: first_lifetime(costs["C64"]-losses[idx[k]], inv, m.modeled(k))
                          for k in m.LEARNED})


def strata(rows, originals, read):
    """Descriptive only. Preserve the paired forecast weights within each slice."""
    grouped = defaultdict(list)
    for row, weight in zip(rows, m.weights(rows), strict=True):
        grouped[row["name"]].append((row, weight))
    tables = defaultdict(lambda: defaultdict(lambda: defaultdict(float)))
    boundary = defaultdict(lambda: dict(censored=0, denominator=0, unmappable=0, uncensored_lags=[]))
    for original, estimates in grouped.items():
        data = originals[original]
        counts = Counter(item["edit"]["op"] for item in data["cases"])
        for item in data["cases"]:
            edit = item["edit"]
            op = edit["op"]
            if op == "U":
                continue
            stats = read(item["processed"])
            for arm, values in stats.items():
                data_point = values["boundary"]
                group = boundary[arm]
                if data_point.get("correspondence") == "unmappable":
                    group["unmappable"] += 1
                elif data_point["censored"] is not None:
                    group["denominator"] += 1
                    group["censored"] += int(data_point["censored"])
                    if not data_point["censored"]:
                        group["uncensored_lags"].append(data_point["lag"])
            cdc, fixed = stats["C64"], stats["F64"]
            n, logical = cdc["n"], cdc["n"]+cdc["m"]
            observed = m.label(Q(fixed["A"]-cdc["A"], logical))
            for row, w in estimates:
                weight = float(w)*m.P[row["forecast"]][m.OPS.index(op)]/counts[op]
                if not weight:
                    continue
                selected = stats[row["selected"]["Full"]]
                saved = cdc["A"]-selected["A"]-m.charge("Full")
                slices = {"class": row["group"], "representation": row["rep"],
                          "actual_bytes": str(n), "operation": op,
                          "position": "unmappable" if op == "R" else str(edit["a"]),
                          "magnitude": "level-"+str(edit["level"]) if op == "R" else str(edit["k"]),
                          "aligned_64k": str(n % 65536 == 0),
                          "distinct_blocks": "<16" if data["distinct_blocks"] < 16 else ">=16",
                          "incompressible": ("not-assessed" if data["incompressible"] is None
                                             else str(data["incompressible"]))}
                for table, key in slices.items():
                    sums = tables[table][key]
                    sums["weight"] += weight
                    sums["macro"] += weight*saved/logical
                    sums["saved"] += weight*saved
                    sums["logical"] += weight*logical
                    sums["match"] += weight*float(Q(selected["match"]))
                    sums["occurrences"] += weight*selected["N"]
                    sums["label_shift"] += weight*(observed != row["truth"])
                    sums["reuse_delta"] += weight*(cdc["R"]-fixed["R"])/cdc["m"]
    result = {}
    for group, entries in tables.items():
        result[group] = {}
        for key, totals in entries.items():
            weight = totals["weight"]
            result[group][key] = {field: totals[field]/weight for field in
                                  ("macro", "match", "label_shift", "reuse_delta")} | {
                "weight": weight, "byte_weighted": totals["saved"]/totals["logical"],
                "mean_block_bytes": totals["logical"]/totals["occurrences"]}
    # One entry per actual pair, never per forecast. Censored distances remain
    # in the raw cases so they cannot be treated as completed lags.
    result["paired_lags"] = {k: dict(v, uncensored_lags=sorted(v["uncensored_lags"]))
                             for k, v in boundary.items()}
    return result


def diagnostics(rows):
    w = m.weights(rows)
    def mean(field):
        return sum((weight*Q(field(row)) for row, weight in zip(rows, w, strict=True)), Q(0))

    costs = {k: mean(lambda x: x["costs"][k]) for k in m.POLICIES}
    oracle = mean(lambda x: x["oracle"])
    savings = {k: costs[k]-costs["Full"] for k in costs}
    accuracy = {}
    for policy in rows[0]["guesses"]:
        matrix = {a: {b: mean(lambda x: x["truth"] == a and x["guesses"][policy] == b)
                      for b in m.LABELS} for a in m.LABELS}
        recall = {a: (matrix[a][a]/sum(matrix[a].values()) if sum(matrix[a].values()) else None)
                  for a in matrix}
        accuracy[policy] = dict(confusion={k: {a: str(v) for a, v in d.items()} for k, d in matrix.items()},
            accuracy=str(sum(matrix[k][k] for k in m.LABELS)),
            recall={k: str(v) if v is not None else None for k, v in recall.items()},
            balanced=str(sum(recall.values())/3) if None not in recall.values() else None)
        if policy in m.LEARNED:
            accuracy[policy]["mae"] = exact(mean(lambda x: abs(Q(x["errors"][policy]))))
            accuracy[policy]["bias"] = exact(mean(lambda x: x["errors"][policy]))
    logical = mean(lambda x: x["logical"])
    absolute = {k: mean(lambda x: x["absolute"][k]) for k in costs}
    support = {a: len({(x["group"], x["root"]) for x in rows if x["truth"] == a}) for a in m.LABELS}
    lifetime = first_lifetime(savings["C64"]+m.charge("Full")*mean(lambda x: x["inv"]),
                              mean(lambda x: x["inv"]), m.modeled("Full"))
    # Exact magnitudes, weights and errors avoid any post-hoc choice of bins.
    gaps = [dict(original=row["name"], forecast=row["forecast"], weight=str(weight),
                 absolute_true_gap=str(abs(Q(row["gap"]))), signed_errors=row["errors"])
            for row, weight in zip(rows, w, strict=True)]
    gaps.sort(key=lambda item: Q(item["absolute_true_gap"]))
    return dict(accuracy=accuracy, error_by_gap=gaps, support=support, mean={k: exact(v) for k, v in costs.items()},
        absolute={k: exact(v) for k, v in absolute.items()}, logical=exact(logical),
        relative={k: exact(v/costs[k]) for k, v in savings.items()},
        pooled={k: exact((v-absolute["Full"])/logical) for k, v in absolute.items()},
        oracle=exact(oracle), regret=exact(costs["Full"]-oracle),
        headroom_recovered=(exact(savings["C64"]/(costs["C64"]-oracle)) if costs["C64"] > oracle else None),
        optimal=str(mean(lambda x: x["exact"])), near=str(mean(lambda x: x["within"])),
        worst_regret=str(max(Q(x["regret"]) for x in rows)),
        worst_forecast_loss=str(-min(Q(v) for x in rows for op in x["misspecification"].values()
                                       for v in op.values())),
        first_positive_lifetime=lifetime)


def classify(low, high, margin, eligible=True):
    if not eligible:
        return "inconclusive"
    return "supported" if low > margin else "refuted" if high <= margin else "inconclusive"


def conjunction(verdicts):
    choices = set(verdicts)
    return "refuted" if "refuted" in choices else "supported" if choices == {"supported"} else "inconclusive"


def stable(initial, omissions):
    return initial if all(x == initial for x in omissions) else "inconclusive"


def roots(rows):
    groups = defaultdict(list)
    for row in rows:
        groups[(row["group"], row["root"])].append(row)
    out = {}
    for key, group in sorted(groups.items()):
        w = m.weights(group)
        out[key] = ({k: sum(weight*Q(x["contrasts"][k]) for x, weight in zip(group, w, strict=True))
                    for k in group[0]["contrasts"]}, set(x["truth"] for x in group))
    return out


def transfers(rows):
    values = roots(rows)
    def compare_to(k, missing=None):
        by_group = defaultdict(list)
        for key, (measurements, _) in values.items():
            if key != missing:
                by_group[key[0]].append(measurements[k])
        require({a[0] for a in values} == set(by_group), "empty transfer class")
        return sum(sum(v)/len(v) for v in by_group.values())/len(by_group)
    detail = {}
    for k in (*m.BASES, "Size", "Forecast"):
        main = compare_to(k)
        omissions = {"/".join(key): compare_to(k, key) for key in values}
        status = stable(classify(main, main, 0),
                        (classify(v, v, 0) for v in omissions.values()))
        detail[k] = {"value": exact(main), "omissions": {key: exact(v) for key, v in omissions.items()},
                     "decision": status}
    return {"contrasts": detail, "G": conjunction(v["decision"] for v in detail.values())}


def tail_test(cases):
    grid = {(f.root, f.size, a) for f in corpus.tail_members() for a in (0, f.size//2, f.size-1, f.size)}
    require(len(cases) == len(grid) and {(c["root"], c["n"], c["offset"]) for c in cases} == grid and
            all(x["append"] == (x["n"] == x["offset"]) for x in cases),
            "missing boundary challenge")
    applicable = [x for x in cases if x["applicable"]]
    identity = ("untested" if not applicable else
                "supported" if all(x["identity"] for x in applicable) else "refuted")
    panels = {}
    for name, members in TAIL_PANELS.items():
        part = [x for x in cases if x["append"] and x["root"] in members]
        counts = Counter(x["root"] for x in part)
        require(set(counts) == members and len(set(counts.values())) == 1, "tail panel membership")
        expected = len(part)
        goal = (95*expected+99)//100
        def score(rows):
            return sum(x["predicted"] == x["observed"] for x in rows)
        count = score(part)
        omissions = {k: score([v for v in part if v["root"] != k]) for k in {v["root"] for v in part}}
        outcome = stable("supported" if count >= goal else "refuted",
                         ("supported" if 100*x >= 95*(expected-counts[k]) else "refuted"
                          for k, x in omissions.items()))
        panels[name] = dict(correct=count, total=expected, target=goal, omissions=omissions, decision=outcome)
    return dict(identity=identity, count=len(applicable), panels=panels,
                signs=dict(Counter(f"{x['append']}/{x['predicted']}/{x['observed']}" for x in cases)),
                T=conjunction([identity]+[v["decision"] for v in panels.values()]))
