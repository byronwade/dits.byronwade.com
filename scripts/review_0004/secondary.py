"""Third calculation path for secondary outputs in the pinned excluded archive.

Inputs are accepted pair components, prior alternate targets and sealed choices.
This file does not import the runner, fit a new model, draw a case or start a job.
"""
from collections import Counter, defaultdict
from fractions import Fraction as R
from itertools import product
import json
from math import isfinite
from statistics import mean

from recovery import require, sha

ARMS = "C4 F4 C8 F8 C16 F16 C64 F64 C256 F256 C1024 F1024".split()
TIE_ORDER = ["C64", "F64"] + ARMS[:6] + ARMS[8:]
FORECASTS = dict(Append="A", Local="O", Shift="ID", Balanced="AOID", Encode="R", I="I", D="D")
MODELS = dict(Forecast=496, Size=9408, Full=17472)
POLICIES = ARMS + ["for_size", *MODELS]
LABELS = ("tie", "CDC", "fixed")
FIELDS = ("loss", "meta", "reuse", "match", "absolute", "inv", "logical")
MARGIN = R(1, 200)
EPSILON = 1e-9


def encode(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


class Comparisons:
    def __init__(self):
        self.exact = 0
        self.floating = 0
        self.maximum = 0.0
        self.condition_records = []
        self.alerts = []
        self.within_max = 0.0

    def check(self, a, b, path):
        if isinstance(a, dict):
            require(isinstance(b, dict) and set(a) == set(b), path + " member drift")
            for k in a:
                self.check(a[k], b[k], path + "/" + str(k))
        elif isinstance(a, list):
            require(isinstance(b, list) and len(a) == len(b), path + " length drift")
            for i, (x, y) in enumerate(zip(a, b, strict=True)):
                self.check(x, y, path + "/" + str(i))
        elif isinstance(a, float):
            require(type(b) in (int, float) and isfinite(a) and isfinite(b), path + " invalid float")
            delta = abs(a-b)
            self.maximum = max(self.maximum, delta)
            self.floating += 1
            if delta > EPSILON:
                self.alerts.append(dict(field=path, alternate=a, archived=b, delta=delta))
                require(path.endswith("/condition"), path + " binary64 disagreement")
            else:
                self.within_max = max(self.within_max, delta)
        else:
            require(type(a) is type(b) and a == b, path + " exact disagreement")
            self.exact += 1


def weights(rows):
    # Split unit mass down the tree. Do not assign equal weight to all leaves.
    out = [None] * len(rows)
    fields = ("group", "root", "size", "rep", "forecast")

    def visit(indices, level, mass):
        if level == len(fields):
            require(len(indices) == 1, "duplicate leaf")
            out[indices[0]] = mass
            return
        children = defaultdict(list)
        for i in indices:
            children[rows[i][fields[level]]].append(i)
        for part in children.values():
            visit(part, level+1, mass / len(children))

    visit(range(len(rows)), 0, R(1))
    require(sum(out) == 1, "invalid panel mass")
    return out


def classify(difference):
    if abs(difference) <= MARGIN:
        return "tie"
    return "CDC" if difference > 0 else "fixed"


def units(score):
    # Exact binary64 to nearest integer nanounit, ties to even.
    numerator, denominator = float(score).as_integer_ratio()
    quotient, residue = divmod(10**9 * numerator, denominator)
    return quotient + int(2*residue > denominator or
                          (2*residue == denominator and quotient % 2 == 1))


def decision_bytes(name, sizes=MODELS, uses=1024):
    if name not in MODELS:
        return 0
    return 48 + (0 if uses is None else -(-sizes[name] // uses))


def lifetime(advantage, inverse, size):
    # Strict inequality. Monotone integer search to the last possible reduction.
    require(size > 0 and inverse > 0, "undefined lifetime")
    def profitable(k):
        return (48 + (size + k - 1)//k) * inverse < advantage
    if not profitable(size):
        return None
    left, right = 1, size
    while left < right:
        mid = (left + right)//2
        if profitable(mid):
            right = mid
        else:
            left = mid + 1
    require(profitable(left) and (left == 1 or not profitable(left-1)), "lifetime boundary")
    return left


def row_moments(pairs):
    # Recreate each conditional expectation from the certified components.
    ops = defaultdict(list)
    for edit, stats in pairs:
        if edit["op"] != "U":
            ops[edit["op"]].append(stats)
    require({op: len(arr) for op, arr in ops.items()} ==
            {"O": 9, "I": 9, "D": 9, "A": 3, **({"R": 3} if "R" in ops else {})}, "interventions")
    moments = {}
    for op, arr in ops.items():
        moments[op] = {f: {} for f in FIELDS}
        for arm in ARMS:
            terms = []
            for stats in arr:
                x = stats[arm]
                n, m = x["n"], x["m"]
                h = 40*x["U"] + 48*x["N"] + 2*64
                cost = h + x["P"]
                require(h == x["H"] and x["first"] + x["increment"] == cost == x["A"],
                        "pair cost identity")
                terms.append((R(cost, n+m), R(h, n+m), R(x["R"], m), R(x["match"]),
                              R(cost), R(1, n+m), R(n+m)))
            for field, values in zip(FIELDS, zip(*terms, strict=True), strict=True):
                moments[op][field][arm] = mean(values)
    return moments


def expected(moments, forecast):
    ops = FORECASTS[forecast]
    return {field: {arm: mean(moments[o][field][arm] for o in ops) for arm in ARMS}
            for field in FIELDS}


def derive(row, moments, model_sizes, majority, lock):
    # The verifier already reproduced scores. Re-derive every decision and
    # diagnostic from the stored scores without calling the original scorer.
    forecast = row["forecast"]
    e = expected(moments, forecast)
    loss = e["loss"]
    meta = e["meta"]
    inv = e["inv"]["C64"]
    gap = loss["F64"] - loss["C64"]
    truth = classify(gap)
    guessed = dict(zip(LABELS, LABELS, strict=True), majority=majority)
    choices = dict(zip(ARMS, ARMS, strict=True))
    n = row["n"]
    choices["for_size"] = "C16" if n <= 65536 else ("C64" if n <= 10485760 else "C256")
    errors = {}
    for policy in MODELS:
        scores = dict(zip(ARMS, map(units, lock["scores"][policy]), strict=True))
        prediction = R(scores["F64"] - scores["C64"], 10**9)
        choices[policy] = min(TIE_ORDER, key=scores.get)
        guessed[policy] = classify(prediction)
        errors[policy] = str(prediction-gap)
    require({k: choices[k] for k in (*MODELS, "for_size")} == lock["choices"], "selection disagreement")
    cost = {k: loss[a] + inv * decision_bytes(k) for k, a in choices.items()}
    benchmark = min(loss.values())
    arm = choices["Full"]
    delta = {k: cost[k]-cost["Full"] for k in cost if k != "Full"}
    delta["P"] = int(guessed["Full"] == truth) - int(guessed["Size"] == truth)
    matched = {}
    for c, f in zip(ARMS[::2], ARMS[1::2], strict=True):
        diff, reuse = loss[f]-loss[c], e["reuse"][c]-e["reuse"][f]
        matched[c[1:]] = dict(gap=str(diff), reuse_gap=str(reuse),
                              conflict=(reuse > 0 > diff or diff > 0 > reuse), label=classify(diff))
    variants, reversals = {}, {}
    for scale, life, basis in product((R(0), R(1, 2), R(1), R(2)), (1, 1024, None), ("modeled", "serialized")):
        key = f"{scale}:{life or 'infinite'}:{basis}"
        sizes = MODELS if basis == "modeled" else model_sizes
        other = {k: (loss[a]-meta[a]) + scale*meta[a] + inv*decision_bytes(k, sizes, life)
                 for k, a in choices.items()}
        variants[key] = {k: str(v-other["Full"]) for k, v in other.items() if k != "Full"}
        reversals[key] = sorted(k for k, v in variants[key].items() if delta[k]*R(v) < 0)
    crossings = {}
    for k, a in choices.items():
        slope = meta[a] - meta[arm]
        intercept = cost[k]-cost["Full"]-slope
        crossings[k] = str(-intercept/slope) if slope and intercept*slope <= 0 else None
    mixed = {}
    for op, terms in moments.items():
        pure = {k: terms["loss"][a] + terms["inv"][a]*decision_bytes(k) for k, a in choices.items()}
        mixed[op] = {k: str((delta[k] + v-pure["Full"])/2) for k, v in pure.items() if k != "Full"}
    return {
        **{k: row[k] for k in ("name", "panel", "group", "root", "size", "rep", "n", "vector", "forecast")},
        "loss": [str(loss[a]) for a in ARMS], "inv": str(inv), "truth": truth, "gap": str(gap),
        "matched": matched, "selected": choices, "errors": errors, "guesses": guessed,
        "contrasts": {k: str(v) for k, v in delta.items()}, "costs": {k: str(v) for k, v in cost.items()},
        "oracle": str(benchmark), "regret": str(cost["Full"] - benchmark),
        "headroom": {k: str(v-benchmark) for k, v in cost.items()}, "exact": loss[arm] == benchmark,
        "within": loss[arm] <= benchmark + MARGIN, "logical": str(e["logical"]["C64"]),
        "absolute": {k: str(e["absolute"][a]+decision_bytes(k)) for k, a in choices.items()},
        "overhead": {k: str(meta[a]+inv*decision_bytes(k)) for k, a in choices.items()},
        "net": {k: str(1-v) for k, v in cost.items()}, "match": str(e["match"][arm]),
        "misspecification": mixed, "sensitivity": variants, "rank_reversals": reversals,
        "metadata_break_even": crossings,
        "lifetime": {k: lifetime(cost["C64"] - loss[choices[k]], inv, size) for k, size in MODELS.items()},
    }


def diagnostics(rows):
    mass = weights(rows)

    def avg(expr):
        return sum(w * R(expr(x)) for x, w in zip(rows, mass, strict=True))

    accuracy = {}
    for name in rows[0]["guesses"]:
        counts = {a: dict.fromkeys(LABELS, R(0)) for a in LABELS}
        for item, weight in zip(rows, mass, strict=True):
            counts[item["truth"]][item["guesses"][name]] += weight
        recalls = {a: v[a]/sum(v.values()) if sum(v.values()) else None for a, v in counts.items()}
        result = dict(confusion={a: {b: str(x) for b, x in col.items()} for a, col in counts.items()},
                      accuracy=str(sum(counts[l][l] for l in LABELS)),
                      recall={k: None if v is None else str(v) for k, v in recalls.items()},
                      balanced=None if None in recalls.values() else str(mean(recalls.values())))
        if name in MODELS:
            result.update(bias=str(avg(lambda x: x["errors"][name])),
                          mae=str(avg(lambda x: abs(R(x["errors"][name])))))
        accuracy[name] = result
    support = {a: len({(r["group"], r["root"]) for r in rows if r["truth"] == a}) for a in LABELS}
    base = {k: avg(lambda row: row["costs"][k]) for k in POLICIES}
    absolute = {k: avg(lambda row: row["absolute"][k]) for k in POLICIES}
    logical = avg(lambda r: r["logical"])
    oracle = avg(lambda r: r["oracle"])
    headroom = base["C64"]-oracle
    gain = base["C64"] - base["Full"]
    inv = avg(lambda r: r["inv"])
    unpriced_advantage = avg(lambda r: R(r["costs"]["C64"])-R(r["costs"][r["selected"]["Full"]]))
    gaps = [dict(original=r["name"], forecast=r["forecast"], weight=str(w),
                 absolute_true_gap=str(abs(R(r["gap"]))), signed_errors=r["errors"])
            for r, w in zip(rows, mass, strict=True)]
    return dict(accuracy=accuracy, support=support, logical=str(logical), oracle=str(oracle),
                mean={k: str(v) for k, v in base.items()},
                absolute={k: str(v) for k, v in absolute.items()},
                relative={k: str(1-base["Full"]/v) for k, v in base.items()},
                pooled={k: str((v-absolute["Full"])/logical) for k, v in absolute.items()},
                regret=str(avg(lambda x: x["regret"])), headroom_recovered=str(gain/headroom) if headroom else None,
                optimal=str(avg(lambda r: r["exact"])), near=str(avg(lambda r: r["within"])),
                worst_regret=str(max(R(r["regret"]) for r in rows)),
                worst_forecast_loss=str(max(-R(v) for r in rows for item in r["misspecification"].values()
                                            for v in item.values())),
                error_by_gap=sorted(gaps, key=lambda g: R(g["absolute_true_gap"])),
                first_positive_lifetime=lifetime(unpriced_advantage, inv, MODELS["Full"]))


def strata(rows, pairs, inventory):
    # Stay rational until the final conversion. Lags are actual pairs, never
    # multiplied by forecast coverage or policy.
    counts = defaultdict(Counter)
    lags = {a: dict(censored=0, denominator=0, unmappable=0, uncensored_lags=[]) for a in ARMS}
    for name, cases in pairs.items():
        for edit, measures in cases:
            counts[name][edit["op"]] += 1
            if edit["op"] == "U":
                continue
            for arm, metrics in measures.items():
                table = lags[arm]
                b = metrics["boundary"]
                if edit["op"] == "R":
                    require(b == {"correspondence": "unmappable"}, "encoding map")
                    table["unmappable"] += 1
                elif b["lag"] is not None:
                    table["denominator"] += 1
                    if b["censored"]:
                        table["censored"] += 1
                    else:
                        table["uncensored_lags"].append(b["lag"])
    for table in lags.values():
        table["uncensored_lags"].sort()
    buckets = defaultdict(lambda: defaultdict(lambda: defaultdict(R)))
    for row, weight in zip(rows, weights(rows), strict=True):
        name = row["name"]
        meta = inventory[name]
        ops = FORECASTS[row["forecast"]]
        for edit, values in pairs[name]:
            op = edit["op"]
            if op not in ops:
                continue
            c, f, s = values["C64"], values["F64"], values[row["selected"]["Full"]]
            n, m = c["n"], c["m"]
            w = weight / (len(ops)*counts[name][op])
            saved = c["A"] - (s["A"] + 66)
            label = classify(R(f["A"] - c["A"], n + m))
            attrs = {"class": row["group"], "representation": row["rep"], "actual_bytes": str(n),
                     "operation": op, "position": "unmappable" if op == "R" else str(edit["a"]),
                     "magnitude": ("level-" + str(edit["level"])) if op == "R" else str(edit["k"]),
                     "aligned_64k": str(n % 65536 == 0), "distinct_blocks": "<16" if meta["distinct_blocks"] < 16 else ">=16",
                     "incompressible": ("not-assessed" if meta["incompressible"] is None
                                        else str(meta["incompressible"]))}
            metrics = dict(weight=1, macro=R(saved, n+m), saved=saved, logical=n+m, match=R(s["match"]),
                           occurrences=s["N"], label_shift=int(label != row["truth"]),
                           reuse_delta=R(c["R"]-f["R"], m))
            for group, key in attrs.items():
                for field, value in metrics.items():
                    buckets[group][key][field] += w * value
    output = {"paired_lags": lags}
    for group, table in buckets.items():
        require(sum(x["weight"] for x in table.values()) == 1, "missing stratum weight")
        output[group] = {}
        for key, totals in table.items():
            output[group][key] = {
                "weight": float(totals["weight"]),
                "byte_weighted": float(totals["saved"]/totals["logical"]),
                "mean_block_bytes": float(totals["logical"]/totals["occurrences"]),
                **{field: float(totals[field]/totals["weight"])
                   for field in ("macro", "match", "label_shift", "reuse_delta")},
            }
    return output


def training_checks(fit, rows, compare, archived_rows, holdout, locks):
    # Binary64 SVD of the weighted, centered design. No Cholesky, augmented
    # QR, refit on new inputs, or use of the study's random stream.
    import numpy as np

    def matrix(items, name):
        values = []
        for x in items:
            ops = FORECASTS[x["forecast"]]
            p = [int(k in ops)/len(ops) for k in "AOIDR"]
            v = x["vector"][:13] if name == "Size" else x["vector"]
            values.append(p + v + [a*b for a, b in product(p, v)])
        return np.array(values, dtype=np.float64)

    def average_inputs(items):
        y = np.array([[float(R(v)) for v in x["loss"]] for x in items])
        w = np.array([float(s) for s in weights(items)])
        w /= sum(w)
        return y, w

    recorded = {(item["name"], item["forecast"]): item for item in archived_rows}
    def original_vectors(items):
        return [recorded[x["name"], x["forecast"]] for x in items]

    drift = dict(held_scores=0, held_choices=0, held_labels=0, validation_scores=0, validation_choices=0,
                 max_score_delta=0.0, max_input_delta=0.0, max_residual=0.0, dropped_columns_checked=0)

    def check_scores(items, left, right, scope):
        require(left.shape == right.shape == (len(items), len(ARMS)), "prediction shape")
        for a, b in zip(left, right, strict=True):
            drift[scope + "_scores"] += len(a)
            drift[scope + "_choices"] += 1
            drift["max_score_delta"] = max(drift["max_score_delta"], float(np.max(np.abs(a - b))))
            compare.check(a.tolist(), b.tolist(), scope + "/scores")
            def picked(scores):
                return min(TIE_ORDER, key=lambda arm: units(scores[ARMS.index(arm)]))
            require(picked(a) == picked(b), "discrete prediction changed")
            if scope == "held":
                drift["held_labels"] += 1
                require(classify(R(units(a[7])-units(a[6]), 10**9)) ==
                        classify(R(units(b[7])-units(b[6]), 10**9)), "held label changed")

    def verify(items, name, candidate, label):
        x = matrix(items, name)
        y, w = average_inputs(items)
        keep = ~np.all(x == x[0], axis=0)
        xm, ym = np.einsum("ij,i->j", x, w), np.einsum("ij,i->j", y, w)
        sd = np.sqrt(np.sum((x-xm)**2*w[:, None], axis=0))
        sd[~keep] = 1
        z = (x[:, keep] - xm[keep])/sd[keep]
        root = np.sqrt(w)[:, None]
        u, singular, vh = np.linalg.svd(root*z, full_matrices=False)
        penalty = candidate["penalty"]
        values = (vh.T * (singular/(singular**2+penalty))) @ (u.T @ (root*(y-ym)))
        coeff = np.zeros((x.shape[1], 12))
        coeff[keep] = values
        cond = 1.0
        if len(singular):
            lo = 0 if z.shape[1] > len(singular) else singular[-1] ** 2
            cond = float((singular[0]**2 + penalty)/(lo + penalty))
        saved = np.asarray(candidate["coefficients"])[keep, :]
        derivative = z.T @ (w[:, None]*(z@saved - (y-ym))) + penalty*saved
        scale = np.max(np.sum(np.abs(z.T @ (w[:, None]*(y-ym))), axis=1), initial=1.0)
        residual = float(np.max(np.sum(np.abs(derivative), axis=1), initial=0.)/scale)
        require(residual <= EPSILON, "normal equation residual")
        fields = dict(coefficients=coeff.tolist(), means=xm.tolist(), scales=sd.tolist(),
                      intercept=ym.tolist(), residual=residual, dropped=np.where(~keep)[0].tolist(),
                      condition=cond, penalty=penalty)
        # Diagnostic only. Separately reconstruct the saved, rounded Gram
        # from recorded scaling. Shared NumPy 2-norm replay is never
        # substituted for the independent design-spectrum estimate.
        source_x = matrix(original_vectors(items), name)
        drift["max_input_delta"] = max(drift["max_input_delta"], float(np.max(np.abs(source_x-x))))
        drift["max_residual"] = max(drift["max_residual"], residual)
        drift["dropped_columns_checked"] += int(len(xm)-keep.sum())
        archived_z = (source_x[:, keep]-np.asarray(candidate["means"])[keep])/np.asarray(candidate["scales"])[keep]
        replay_w = np.array([float(v) for v in weights(items)])
        replay_w /= replay_w.sum()
        gram = archived_z.T @ (replay_w[:, None]*archived_z) + penalty*np.eye(archived_z.shape[1])
        shared = float(np.linalg.cond(gram)) if len(gram) else 1.0
        require(len(gram) > len(source_x), "excluded models must be wide for the spectrum check")
        # In exact arithmetic a wide design has a null direction, so lambda
        # is the minimum eigenvalue. Check the same archived inputs before
        # and after explicitly forming the Gram. Keep all three readings.
        sv = np.linalg.svd(archived_z * np.sqrt(replay_w[:, None]), compute_uv=False)
        min_singular = float(np.linalg.svd(gram, compute_uv=False)[-1])
        design_cond = float(1 + sv[0]**2/penalty)
        compare.condition_records.append(dict(key=label, archived=candidate["condition"],
            unmaterialized_archived_design=design_cond,
            smallest_gram_singular=min_singular, shift_from_penalty=min_singular-penalty,
            shared_replay=shared, alternate=cond, delta=abs(cond-candidate["condition"]),
            relative_delta=abs(cond/candidate["condition"]-1), rows=len(x), dimensions=len(gram),
            residual=residual, alpha=penalty))
        compare.check(fields, candidate, label)
        compare.check(shared, candidate["condition"], label+"/shared/condition")
        if label.endswith("/combined"):
            estimates = (matrix(holdout, name)-xm)/sd @ coeff + ym
            expected_scores = [locks[x["name"]][x["forecast"]]["scores"][name] for x in holdout]
            check_scores(holdout, estimates, np.array(expected_scores), "held")
            return None
        estimates = (matrix(valid, name)-xm)/sd @ coeff + ym
        baseline = (matrix(original_vectors(valid), name)-candidate["means"])/candidate["scales"]
        compare_scores = baseline @ candidate["coefficients"] + candidate["intercept"]
        check_scores(valid, estimates, compare_scores, "validation")
        return estimates

    order = list(FORECASTS)
    rows = sorted(rows, key=lambda r: (r["group"], r["root"], r["size"], r["rep"], order.index(r["forecast"])))
    dev = [r for r in rows if r["panel"] == "development"]
    valid = [r for r in rows if r["panel"] == "validation"]
    require((len(dev), len(valid), len(rows)) == (17, 13, 30), "only the excluded fit is supported")
    mass = weights(rows)
    majority = Counter()
    for w, r in zip(mass, rows, strict=True):
        majority[classify(R(r["loss"][7])-R(r["loss"][6]))] += w
    prior = max(LABELS, key=majority.__getitem__)
    sizes = {name: len(encode(v)) for name, v in fit["selectors"].items()}
    compare.check(sizes, fit["serialized"], "serialized size")
    compare.check(prior, fit["majority"], "majority")
    for name in ("Size", "Full"):
        candidates = fit["tuning"][name]
        require([c["penalty"] for c in candidates] == [.001, .01, .1, 1.0], "tuning grid")
        for entry in candidates:
            require(entry["fit"]["penalty"] == entry["penalty"], "penalty mismatch")
            predicted = verify(dev, name, entry["fit"], name + "/validation/" + str(entry["penalty"]))
            total = R(0)
            for record, estimates, w in zip(valid, predicted, weights(valid), strict=True):
                arm = min(TIE_ORDER, key=lambda a: units(estimates[ARMS.index(a)]))
                total += w*(R(record["loss"][ARMS.index(arm)]) + decision_bytes(name)*R(record["inv"]))
            require(entry["loss"] == str(total) and entry["rounded"] == round(total*10**9),
                    "tuning loss discrepancy")
        selected = min(candidates, key=lambda x: (x["rounded"], -x["penalty"]))
        require(fit["selectors"][name]["penalty"] == selected["penalty"], "wrong selected penalty")
        verify(rows, name, fit["selectors"][name], name + "/combined")
    # Independently replay the conditional-frequency table, including the
    # registered use of Shift for pure I and D forecast diagnostics.
    forecast_rows = {}
    for tag in ("Append", "Local", "Shift", "Balanced", "Encode"):
        members = [(w, x) for w, x in zip(mass, rows, strict=True) if x["forecast"] == tag]
        scale = sum(w for w, _ in members)
        forecast_rows[tag] = [float(sum(w*R(x["loss"][i]) for w, x in members)/scale) for i in range(12)]
    estimated = np.array([forecast_rows["Shift" if item["forecast"] in ("I", "D") else item["forecast"]]
                          for item in holdout])
    table = np.array([locks[x["name"]][x["forecast"]]["scores"]["Forecast"] for x in holdout])
    check_scores(holdout, estimated, table, "held")
    return prior, sizes, drift


def bound_pairs(store, originals):
    """Ensure the diagnostics point at exactly the case-checked paired records."""
    expected, lookup = {}, {}
    for phase in ("development", "test", "transfer"):
        for case in store.rows(phase):
            parts = case["case_id"].rsplit("-", 2)
            require(len(parts) == 3 and parts[0] == case["original_id"] and parts[2] == case["arm"],
                    "case binding")
            key = (parts[0], int(parts[1]))
            arms = expected.setdefault(key, set())
            require(parts[2] not in arms and parts[2] in ARMS, "duplicate case")
            arms.add(parts[2])
            refs = (case["raw"][0], case["processed"][0], case["edit_recipe"], case["operation"])
            require(lookup.setdefault(key, refs) == refs, "pair references differ")
    require(all(len(x) == 12 for x in expected.values()), "missing profile")
    all_pairs = {}
    for name, data in originals.items():
        pairs = []
        for i, item in enumerate(data["diagnostics"]):
            raw, processed, recipe, op = lookup.pop((name, i))
            require(item["processed"] == processed and item["raw"] == raw and
                    store.obj(recipe)["edit"] == item["edit"] and item["edit"]["op"] == op,
                    "diagnostic reference mismatch")
            blob = store.obj(raw)
            require(blob["packed_trace_bytes"] == len(store.data(blob["cuts"])) and
                    blob["physical_product_bytes"] is None and blob["network_performance"] is None,
                    "invalid measurement scope")
            require(set(blob["python_object_sizes"]) == set(ARMS) and
                    all(type(x) is int and x >= 0 for item_sizes in blob["python_object_sizes"].values()
                        for x in item_sizes.values()), "invalid observed allocation")
            pairs.append((item["edit"], store.obj(processed)))
        all_pairs[name] = pairs
    require(not lookup and len(expected) == 790, "unexpected diagnostic coverage")
    return all_pairs


def verify(store):
    compare = Comparisons()
    original = {name: item for phase in ("development", "test", "transfer")
                for name, item in store.units[phase].items()
                if name != "fit" and not name.startswith("decisions-")}
    pairs = bound_pairs(store, original)
    alt = store.units["verification"]
    training = [x for name, unit in alt.items() if name.startswith(("development-", "validation-"))
                for x in unit["targets"] if x["forecast"] not in ("I", "D")]
    fit = store.obj(store.stages["development"]["fit"])
    archived_rows = [x for item in store.units["development"].values() if "rows" in item for x in item["rows"]]
    locks = {name: store.obj(item["predictions"]) for name, item in store.units["prediction-lock"].items()}
    held = [x for name in locks for x in alt[name]["targets"]]
    majority, sizes, drift = training_checks(fit, training, compare, archived_rows, held, locks)
    inventory = {name: store.obj(ref) for name, ref in store.stages["inventory"]["originals"].items()}
    summaries = {}
    for name, group in pairs.items():
        values = row_moments(group)
        summaries[name] = values
        flattened = {op: {field: [str(records[a]) for a in ARMS] for field, records in fields.items()}
                     for op, fields in values.items()}
        compare.check(flattened, original[name]["by_op"], "op/" + name)
        alt_rows = [x for x in alt[name]["targets"] if x["forecast"] not in ("I", "D")]
        for raw, alternate in zip(original[name]["rows"], alt_rows, strict=True):
            compare.check({k: alternate[k] for k in raw}, raw, "base row")
        for x in alt[name]["targets"]:
            e = expected(values, x["forecast"])
            compare.check([str(e["loss"][a]) for a in ARMS], x["loss"], "independent op")
            compare.check(str(e["inv"]["C64"]), x["inv"], "inv")
    tables, report = {}, {}
    decision_groups = {}
    for panel, stage in [("test", "test"), ("large", "transfer"), ("mixed", "transfer"), ("media", "transfer")]:
        rows, inputs = [], {}
        for name, unit in store.units[stage].items():
            if not name.startswith(panel + "-"):
                continue
            inputs[name] = pairs[name]
            lock = locks[name]
            decision_groups[name] = dict(evaluated=[], pure_shifts=[])
            for x in alt[name]["targets"]:
                item = derive(x, summaries[name], sizes, majority, lock[x["forecast"]])
                pure = item["forecast"] in ("I", "D")
                decision_groups[name]["pure_shifts" if pure else "evaluated"].append(item)
                if not pure:
                    rows.append(item)
        table = diagnostics(rows)
        table["descriptive_strata"] = strata(rows, inputs, inventory)
        tables[panel] = table
        report[panel] = {"forecasts": len(rows), "pure_shifts": 2*len(inputs), "originals": len(inputs)}
    require(len(decision_groups) == 18, "unexpected decision count")
    # Compare the rebuilt views only after deriving them. Stable order within
    # equal-magnitude error bins is presentation only. Preserve multiplicities.
    digest = sha(encode(dict(rows=decision_groups, tables=tables)))
    for name, derived in decision_groups.items():
        stage = "test" if name.startswith("test-") else "transfer"
        saved = store.units[stage]["decisions-" + name]
        require(set(saved) == set(derived), "decision groups")
        for group in derived:
            for a, b in zip(derived[group], saved[group], strict=True):
                check = dict(b, rank_reversals={key: sorted(arr) for key, arr in b["rank_reversals"].items()})
                compare.check(a, check, "decision/" + name + "/" + a["forecast"])
    for panel, table in tables.items():
        source = store.stages["test" if panel == "test" else "transfer"][panel]
        require(source["examples"] == report[panel]["forecasts"], "example count")
        def ordered(data):
            gaps = data["error_by_gap"]
            order = [R(item["absolute_true_gap"]) for item in gaps]
            require(order == sorted(order), "gap ordering")
            return dict(data, error_by_gap=sorted(gaps, key=lambda g: (g["original"], g["forecast"])))
        compare.check(ordered(table), ordered(source["diagnostics"]), "diagnostics/" + panel)
    for phase in ("timing", "replication"):
        require(store.stages[phase]["training_per_1024_ns"] == fit["training_ns"]/1024, "training charge")
    return dict(panels=report, comparisons=vars(compare), coefficient_check=drift, recomputation_sha256=digest, checked_models=10,
                serialized_bytes=sizes, classified_rows=sum(r["forecasts"] + r["pure_shifts"] for r in report.values()),
                ordinary_pairs=sum(len(group) for group in pairs.values()),
                adjudication=adjudication(store))


def adjudication(store):
    def together(values):
        return ("refuted" if "refuted" in values else
                "supported" if set(values) == {"supported"} else "inconclusive")

    test = store.stages["test"]["test"]["tests"]
    claims = {k: test[k] for k in ("P", "S", "C")}
    claims["G"] = together([panel["tests"]["G"] for panel in store.stages["transfer"].values()])
    claims["T"] = store.stages["tail"]["T"]
    a, b = (store.stages[phase] for phase in ("timing", "replication"))
    agree = (a["F"] == b["F"] and a["gates"] == b["gates"] and
             {k: x["gates"] for k, x in a["omissions"].items()} ==
             {k: x["gates"] for k, x in b["omissions"].items()})
    claims["F"] = a["F"] if agree else "inconclusive"
    result = store.stages["adjudication"]
    require(result["claims"] == claims and not result["product_promotion"] and not result["publication"]
            and result["transferable_selection"] == together([claims[k] for k in "PSCGF"])
            and result["max_discrepancy"] == max(result["replication"]["max_discrepancy"],
                                                 store.stages["verification"]["max_discrepancy"]),
            "adjudication disagreement")
    return "excluded routing checked only"
