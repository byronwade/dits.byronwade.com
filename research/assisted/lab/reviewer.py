"""Independent, blinded replay of raw stores. No primary score is read until sealing."""
from __future__ import annotations

from collections import defaultdict
from dataclasses import asdict
from fractions import Fraction as Q
import math
import statistics

import science
from publication import records as r
from . import archive as a, corpus as src, exact, independent as alt, inference, registration as reg, recheck
from .inventory import entries, original_entries
from .measure import Probe

ORDER = ("C4", "F4", "C8", "F8", "C16", "F16", "C64", "F64", "C256", "F256", "C1024", "F1024")
PREFERENCE = (6, 7, 0, 1, 2, 3, 4, 5, 8, 9, 10, 11)
FORECASTS = {"Append": "A", "Local": "O", "Shift": "ID", "Balanced": "AOID", "Encode": "R",
             "I": "I", "D": "D"}
PRICES = {"Size": 48+math.ceil((16+8*(12*84+166))/1024),
          "Full": 48+math.ceil((16+8*(12*156+310))/1024), "Forecast": 49}


def edits(f, n):
    if f.panel == "tail":
        target = [("I", 1, offset, -1) for offset in (0, n//2, n-1)]+[("A", 1, n, -1)]
    else:
        target = []
        for kind in ("A", "O", "I", "D"):
            for k in (1, max(2, math.ceil(n/1024)), max(3, math.ceil(n/8))):
                offsets = {"A": (n,), "O": (0, (n-k)//2, n-k),
                           "I": (0, n//2, n-1), "D": (0, (n-k)//2, n-k)}
                target.extend((kind, k, offset, -1) for offset in offsets[kind])
    target.append(("U", 0, 0, -1))
    if f.rep == "wrapped" or (f.rep == "native" and f.root.endswith(".png")):
        target.extend(("R", n, 0, j) for j in (1, 9, 0))
    return [src.Edit(*args) for args in target]


def delta(v, f, x, original, item, e, y):
    """Reconstruct the retained edit independently, including identical encodings."""
    reference = item["recipe"]
    recipe = v.load(reference)
    start = e.a
    count = len(x) if e.op == "R" else e.k if e.op in ("O", "D") else 0
    literal = v.read(recipe["patch"])
    archived = bytearray(x)
    archived[start:start+count] = literal
    r.require(recipe["original"] == original and recipe["family"] == asdict(f) and
              recipe["edit"] == asdict(e) == item["edit"] and recipe["offset"] == start and
              recipe["remove"] == count and archived == y and
              item["revision"]["locator"] == reference["locator"]+"#revision", "independent edit record")


def raw_cases(phase, probe, f, unit, record):
    v = phase.vault
    phase.mark(f.name, dict(stage="independent read", original=unit["original"], source=record["cases"]))
    x = alt.source_bytes(f, phase.media, phase.catalog)
    r.require(x == v.read(unit["original"]), "independent input digest")
    arms = ("C64", "F64") if f.panel == "tail" else ORDER
    iterator = iter(v.cases(record["cases"]))
    events = edits(f, len(x))
    r.require(len(events) == len(unit["edits"]), "edit coverage")
    for i, (e, ref) in enumerate(zip(events, unit["edits"], strict=True)):
        y = alt.edit_bytes(f, x, e)
        delta(v, f, x, unit["original"], ref, e, y)
        r.require(e == src.Edit(**ref["edit"]) and len(y) == ref["revision"]["bytes"] and
                  r.sha(y) == ref["revision"]["sha256"], "edit differs")
        rows = [next(iterator) for _ in arms]
        first = rows[0]
        raw = v.load(first["raw"][0])
        cuts = v.load(raw["cuts"])
        r.require(set(raw["stores"]) == set(cuts["x"]) == set(cuts["y"]) == set(arms),
                  "missing or extra arm in raw trace")
        data = {}
        for row, arm in zip(rows, arms, strict=True):
            r.require(row["case_id"] == f"{f.name}-{i}-{arm}" and row["arm"] == arm and
                      row["operation"] == e.op and row["original"] == unit["original"] and
                      row["revision"] == ref["revision"] and row["edit_recipe"] == ref["recipe"] and
                      row["source_family"] == f.family and row["original_id"] == f.name and
                      row["panel"] == f.panel and row["split"] == f.split and row["representation"] == f.rep and
                      row["position"] == str(e.a) and row["control"] == (e.op == "U") and
                      row["magnitude"] == ("level-"+str(e.level) if e.op == "R" else str(e.k)) and
                      row["status"] == "complete" and row["raw"] == first["raw"] and
                      row["validation"] == first["validation"] and row["processed"] == first["processed"] and
                      len(row["validation"]) == len(row["processed"]) == len(row["raw"]) == 1, "case coverage")
            trace = {**raw["stores"][arm], "x": cuts["x"][arm], "y": cuts["y"][arm]}
            try:
                data[arm] = alt.verify(probe, arm, x, y, e, trace)
            except Exception as error:
                partial = v.seal(dict(checked=data, trace=row["raw"], **a.fault_details(v, error)),
                                 "Independent measurements before discrepancy", packed=True)
                phase.mark(f.name, dict(stage="independent reader failed", case=row["case_id"],
                                        arm=arm, evidence=partial))
                raise
        expected = {name: dict(exact_bytes=True, independent=True, sha256=r.digest(values))
                    for name, values in data.items()}
        yield e, data, raw, cuts, (first["processed"][0], first["validation"][0], r.digest(expected))
    r.require(next(iterator, None) is None, "unregistered extra cases")


def independent_rows(f, x, records):
    conditional = defaultdict(list)
    for e, data, _, _, _ in records:
        if e.op != "U":
            denom = len(x)+data["C64"]["m"]
            conditional[e.op].append([Q(data[k]["P"]+40*data[k]["U"]+48*data[k]["N"]+128, denom)
                                      for k in ORDER]+[Q(1, denom)])
    vector = alt.features(x)
    rows = []
    for name, types in FORECASTS.items():
        if types == "R" and "R" not in conditional:
            continue
        means = [statistics.mean(statistics.mean(row[j] for row in conditional[k]) for k in types)
                 for j in range(13)]
        rows.append(dict(name=f.name, panel=f.panel, group=f.group, root=f.root, rep=f.rep,
                         size=f.size, n=len(x), vector=vector, forecast=name,
                         loss=[str(x) for x in means[:-1]], inv=str(means[-1])))
    return rows


def integer(x):
    return round(Q(float(x))*1000000000)


def choose(scores):
    return min(PREFERENCE, key=lambda i: integer(scores[i]))


def forecast(selector, name, vector, policy):
    if policy == "Forecast":
        return selector["Shift" if name in ("I", "D") else name]
    probabilities = [(1/len(FORECASTS[name]) if op in FORECASTS[name] else 0) for op in "AOIDR"]
    original = vector if policy == "Full" else vector[:13]
    columns = probabilities + original + [p*v for p in probabilities for v in original]
    z = [(a-b)/s for a, b, s in zip(columns, selector["means"], selector["scales"], strict=True)]
    return [selector["intercept"][i]+math.fsum(value*weights[i] for value, weights in
            zip(z, selector["coefficients"], strict=True)) for i in range(12)]


def fit(dev, valid):
    def sort(rows):
        return sorted(rows, key=lambda x: (x["group"], x["root"], x["size"], x["rep"],
                                           tuple(FORECASTS).index(x["forecast"])))
    dev, valid = sort(dev), sort(valid)
    all_rows = sort(dev+valid)
    models = {"Forecast": alt.table(all_rows)}
    validation = {}
    w = alt.row_weights(valid)
    for name in ("Size", "Full"):
        candidates = []
        for penalty in (.001, .01, .1, 1.):
            candidate = alt.augmented(dev, name, penalty)
            losses = []
            for row in valid:
                scores = forecast(candidate, row["forecast"], row["vector"], name)
                losses.append(Q(row["loss"][choose(scores)]) + PRICES[name]*Q(row["inv"]))
            loss = sum(value*weight for value, weight in zip(losses, w, strict=True))
            candidates.append((round(loss*10**9), -penalty, exact(loss)))
        models[name] = alt.augmented(all_rows, name, -min(candidates)[1])
        validation[name] = [item[2] for item in candidates]
    return models, validation


def predict(f, x, models):
    v = alt.features(x)
    locked = {}
    for name in FORECASTS:
        if name == "Encode" and not (f.rep == "wrapped" or f.root.endswith(".png")):
            continue
        scores = {k: forecast(model, name, v, k) for k, model in models.items()}
        choices = {k: ORDER[choose(values)] for k, values in scores.items()}
        choices["for_size"] = "C16" if len(x) < 65537 else "C256" if len(x) > 10485760 else "C64"
        locked[name] = {"choices": choices, "scores": scores}
    return locked


def fixed_reference(rows):
    weights = alt.row_weights(rows)
    totals = [sum(Q(row["loss"][i])*w for row, w in zip(rows, weights, strict=True)) for i in range(12)]
    return ORDER[choose(totals)]


def label(delta):
    return "tie" if abs(delta)*200 <= 1 else "CDC" if delta > 0 else "fixed"


def results(rows, locked):
    outcome = []
    for row in rows:
        pred = locked[row["forecast"]]
        raw = list(map(Q, row["loss"]))
        computed = dict(zip(ORDER, raw, strict=True))
        for name, choice in pred["choices"].items():
            computed[name] = computed[choice]+Q(row["inv"])*PRICES.get(name, 0)
        truth = label(raw[7]-raw[6])
        guesses = {name: label(Q(integer(scores[7])-integer(scores[6]), 10**9))
                   for name, scores in pred["scores"].items()}
        deltas = {"P": int(guesses["Full"] == truth)-int(guesses["Size"] == truth)}
        deltas.update({k: computed[k]-computed["Full"] for k in computed if k != "Full"})
        outcome.append(dict(row, truth=truth, contrasts={k: str(x) for k, x in deltas.items()}))
    return outcome


def tail_record(f, e, stats, raw, cuts):
    before, after = cuts["x"]["C64"]["cuts"], cuts["y"]["C64"]["cuts"]
    n = stats["C64"]["n"]
    c = before[-1][1]
    blocks, rem = divmod(n, 65536)
    checks = dict(earlier=before[:-1] == after[:len(before)-1],
                  replaced=after[len(before)-1:len(before)] != before[-1:],
                  grid=cuts["x"]["F64"]["cuts"][:blocks] == cuts["y"]["F64"]["cuts"][:blocks],
                  novel_cdc=max(raw["stores"]["C64"]["matched_occurrences"], default=-1) < len(before)-1,
                  novel_fixed=max(raw["stores"]["F64"]["matched_occurrences"], default=-1) < blocks)
    delta = stats["C64"]["R"]-stats["F64"]["R"]
    applies = all(checks.values()) and e.a == n
    return dict(root=f.root, n=n, offset=e.a, append=e.a == n, f=rem, c=c,
                predicted=(rem > c)-(rem < c), observed=(delta > 0)-(delta < 0),
                applicable=applies, conditions=checks, forced=c == 4*65536,
                identity=delta+c == rem if applies else None, delta=str(Q(delta, n+1)))


def golden(probe):
    r.require(probe.cut("C64", science.lcg(0x12345678), alternate=True)["cuts"] == science.golden(),
              "independent golden check")


def coverage(phase, source):
    panels = recheck.allocation(phase.catalog)
    inventory = phase.summary("inventory")
    r.require(panels.keys() == inventory["originals"].keys(), "independent allocation mismatch")
    for stage, groups in (("development", {"development", "validation"}), ("test", {"test"}),
                          ("transfer", {"large", "mixed", "media"}), ("tail", {"tail"})):
        required = {key for key, value in panels.items() if value in groups}
        if stage == "development":
            required.add("fit")
        elif stage != "tail":
            required |= {"decisions-"+name for name in required}
        r.require(source[stage].keys() == required, "independent unit coverage mismatch")


def check_predictions(phase, locked, index):
    """Check every pre-outcome original, choice, feature window and catalog reference."""
    units, v = phase.units("prediction-lock"), phase.vault
    r.require(locked.keys() == units.keys() == index["predictions"].keys(), "prediction catalog membership")
    count, error = 0, 0.
    for f, original in original_entries(phase):
        key = f.name
        descriptor = index["predictions"][key]
        item = v.load(descriptor)
        n = original["bytes"]
        windows = [[0, n]] if n <= 65536 else [[(n-4096)*i//15, 4096] for i in range(16)]
        inputs = dict(models=index["fit"], vector=alt.features(v.read(original)), windows=windows)
        error = max(error, inference.difference(inputs, v.load(item["raw"])))
        r.require(units[key]["value"] == descriptor and item["original"] == original, "prediction source mismatch")
        cases = iter(v.cases(units[key]["cases"]))
        for forecast_name in FORECASTS:
            if forecast_name not in locked[key]:
                continue
            choices = locked[key][forecast_name]["choices"]
            for policy in (*recheck.STATIC, "Forecast", "Size", "Full"):
                row = next(cases, None)
                r.require(row and row["case_id"] == f"{key}-{forecast_name}-{policy}" and
                          row["status"] == "complete" and row["operation"] == "decision-only" and
                          row["original"] == row["revision"] == original and row["source_family"] == f.family
                          and row["original_id"] == key and row["policy"] == policy and row["forecast"] == forecast_name
                          and row["arm"] == choices.get(policy, policy) and row["raw"] == [item["raw"]]
                          and row["processed"] == [item["predictions"]] and row["split"] == f.split
                          and row["representation"] == f.rep and row["panel"] == f.panel
                          and len(row["validation"]) == 1, "blinded decision mismatch")
                if policy == "C4":
                    check, recipe = row["validation"], row["edit_recipe"]
                    r.require(v.load(check[0]) == dict(arm_count=12, input=original["sha256"]) and
                              v.load(recipe) == dict(edit="none", data="original only"), "future data in lock")
                r.require(row["validation"] == check and row["edit_recipe"] == recipe, "unbound decision")
                count += 1
        r.require(next(cases, None) is None, "extra blinded decisions")
    return count, error


def verify(phase):
    from . import timecheck
    v = phase.vault
    source = {p: phase.units(p) for p in ("development", "test", "transfer", "tail")}
    coverage(phase, source)
    training, grouped = defaultdict(list), defaultdict(list)
    tails, sealed, metric_checks = [], {}, []
    with Probe(reg.tool("adaptive_probe")) as probe:
        golden(probe)
        for f, unit in entries(phase, {"development", "validation"}):
            def observations():
                for e, stats, raw, cuts, ref in raw_cases(phase, probe, f, unit, source["development"][f.name]):
                    metric_checks.append((ref, r.digest(stats)))
                    yield e, stats, raw, cuts, ref
            rows = independent_rows(f, v.read(unit["original"]), observations())
            training[f.panel].extend(x for x in rows if x["forecast"] not in ("I", "D"))
            phase.save(f.name, {"targets": rows})
        models, scores = fit(training["development"], training["validation"])
        phase.save("independent-fit", {"selectors": models, "scores": scores})
        for f, original in original_entries(phase):
            sealed[f.name] = predict(f, v.read(original), models)
        phase.save("independent-lock", sealed)
        for f, unit in entries(phase, {"test", "large", "mixed", "media", "tail"}):
            section = f.panel if f.panel in ("test", "tail") else "transfer"
            def read():
                for item in raw_cases(phase, probe, f, unit, source[section][f.name]):
                    metric_checks.append((item[-1], r.digest(item[1])))
                    yield item
            if section == "tail":
                observed = [tail_record(f, e, stats, raw, cuts) for e, stats, raw, cuts, _ in read() if e.op != "U"]
                phase.save(f.name, {"signs": observed})
                tails.extend(observed)
            else:
                rows = results(independent_rows(f, v.read(unit["original"]), read()), sealed[f.name])
                grouped[f.panel].extend(x for x in rows if x["forecast"] not in ("I", "D"))
                phase.save(f.name, {"targets": rows})
    primary = recheck.confirm(grouped.pop("test"), tick=phase.tick)
    transfer = {k: recheck.transfer(rows) for k, rows in grouped.items()}
    t = recheck.boundary(tails)
    static = fixed_reference(training["development"]+training["validation"])
    phase.save("blinded", dict(primary=primary, transfer=transfer, tail=t, static=static))
    # Only now unseal original processed records. Preserve the alternate
    # tables even on disagreement, with no second look or retuning.
    clocks = timecheck.verify(phase, "timing", sealed, static)
    max_error = clocks["max_discrepancy"]
    for (ref, check, digest), expected in metric_checks:
        r.require(r.digest(v.load(ref)) == expected and r.digest(v.load(check)) == digest,
                  "primary metric or validation disagreement")
    original = v.load(phase.summary("development")["fit"])
    r.require(static == original["static"], "static reference mismatch")
    for name in scores:
        r.require(scores[name] == [x["loss"] for x in original["tuning"][name]] and
                  original["selectors"][name]["penalty"] == models[name]["penalty"], "validation difference")
    for name, params in models.items():
        archived = original["selectors"][name]
        max_error = max(max_error, inference.difference(params, {k: archived[k] for k in params}))
    reference = phase.summary("prediction-lock")
    decisions, delta = check_predictions(phase, sealed, reference)
    max_error = max(max_error, delta)
    r.require(reference["predictions"].keys() == sealed.keys() and
              reference["digest"] == r.digest([reference["fit"], reference["predictions"]]),
              "independent prediction index")
    for name, alternate in sealed.items():
        original = v.load(v.load(reference["predictions"][name])["predictions"])
        max_error = max(max_error, inference.difference(alternate, original))
    for stage, units in source.items():
        for key, item in units.items():
            if key == "fit" or key.startswith("decisions-"):
                continue
            raw = v.load(item["value"])
            yours = phase.saved(key)
            if stage == "tail":
                max_error = max(max_error, inference.difference(yours["signs"], raw["signs"]))
            elif stage == "development":
                observed = [x for x in yours["targets"] if x["forecast"] not in ("I", "D")]
                max_error = max(max_error, inference.difference(observed, raw["rows"]))
            else:
                result = v.load(units["decisions-"+key]["value"])
                for obs, expected in zip(yours["targets"], result["evaluated"]+result["pure_shifts"], strict=True):
                    max_error = max(max_error, inference.difference(obs, {k: expected[k] for k in obs}))
    max_error = max(max_error, inference.difference(primary, phase.summary("test")["test"]["tests"]))
    max_error = max(max_error, inference.difference(t, phase.summary("tail")))
    for group in transfer:
        max_error = max(max_error, inference.difference(transfer[group], phase.summary("transfer")[group]["tests"]))
    return dict(scope="independent recomputation", max_discrepancy=max_error, comparisons=len(metric_checks),
                timing=clocks, decisions=decisions,
                shared="FastCDC, BLAKE3, CPython, zlib, Pillow, NumPy, storage transport and scenario schema",
                human_attestation=False)
