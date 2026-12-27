"""Bounded experimental phases. No top-level job, network or provider calls."""
from __future__ import annotations

from collections import defaultdict
from copy import deepcopy
from dataclasses import asdict
import time

import science
from publication import records as r
from .. import roles
from . import archive as a, corpus as src, independent as alt, inference, measure as lab
from . import model, registration as reg, scoring
from .inventory import entries, inventory as inventory, original_entries, recover, design, HELD

BROKEN = ("digest", "payload", "length", "offset")
TRAIN_COUNTS = (4320, 2160)
HOLDOUT_COUNT = 744
LABEL_COUNTS = {"test": {"test": 2160}, "transfer": {"large": 720, "mixed": 432, "media": 36}}


def corrupt(raw, fault):
    bad = deepcopy(raw)
    if fault == "digest":
        bad["x"]["cuts"][0][2] = "0"*64
    elif fault == "payload":
        bad["payload_map"].pop()
    elif fault == "length":
        bad["x"]["cuts"][0][1] -= 1
    else:
        bad["y"]["cuts"][0][0] += 1
    return bad


def control_store(phase, probe, key, x, y, arm, edit, *, golden=False, unit=None):
    v = phase.vault
    start = time.perf_counter_ns()
    family = src.Family("controls", "calibration", key, len(x), "raw")
    original = v.put(x, "Software control", a.BLOB)
    revision = v.put(y, "Software control edit", a.BLOB)
    recipe = v.seal(asdict(edit), "Control edit parameters")
    unit = unit or key
    phase.mark(unit, dict(stage="control", original=original, revision=revision, recipe=recipe, arm=arm))
    left = None
    try:
        left = probe.cut(arm, x)
        right = probe.cut(arm, y)
    except Exception as error:
        details = a.fault_details(v, error)
        raw = v.seal(dict(x=left, **details), "Incomplete control trace", packed=True)
        event = a.incident(details["fault"], raw)
        row = a.case(phase.manifest, key+"-incomplete", family, arm, original, revision, recipe, phase.parameters,
                     raw, None, v.seal(event, "Failed control"), op=edit.op, position=edit.a, magnitude=edit.k,
                     control=True, incidents=[event], duration=time.perf_counter_ns()-start)
        phase.mark(unit, dict(stage="control cut failed", arm=arm, input="x" if left is None else "y"), [row])
        raise
    traces = v.seal(dict(x=left, y=right), "Unprocessed control cuts", packed=True)
    phase.mark(unit, dict(stage="control cuts", traces=traces))
    raw, stats = lab.measure(x, y, arm, edit, left, right)
    pristine = v.seal(raw, "Pristine store", packed=True)
    alt.verify(probe, arm, x, y, edit, raw, stats)
    processed = v.seal(stats, "Control metrics")
    check = v.seal(dict(traces=traces, independent=True), "Independent reconstruction")
    def row(suffix, raw_ref, report, incidents=()):
        return a.case(phase.manifest, key+suffix, family, arm, original, revision, recipe, phase.parameters,
                      raw_ref, report, check, op=edit.op, position=edit.a, magnitude=edit.k, control=True,
                      incidents=incidents, duration=time.perf_counter_ns()-start)
    rows = [row("-clean", pristine, processed)]
    phase.mark(unit, dict(stage="pristine"), rows)
    if golden:
        r.require(left["cuts"] == science.golden(), "golden triples differ")
        for fault in BROKEN:
            bad = corrupt(raw, fault)
            ref = v.seal(bad, "Deliberate control failure "+fault, packed=True)
            phase.mark(unit, dict(stage="challenge", fault=fault, modified=ref))
            try:
                alt.verify(probe, arm, x, y, edit, bad, stats)
            except r.Invalid:
                rows.append(row("-fault-"+fault, ref, None, [a.incident(fault, ref, expected=True)]))
                phase.mark(unit, dict(stage="detected", fault=fault), [rows[-1]])
            else:
                raise r.Invalid("accepted deliberate corruption")
    return rows, stats


def controls(phase):
    count = 0
    with lab.Probe(reg.tool("adaptive_probe")) as probe:
        for arm in lab.ARMS:
            width = 1024*int(arm[1:])
            thresholds = (width,) if arm.startswith("F") else (width//4, width, width*4)
            sizes = sorted({0, 1} | {x+d for x in thresholds for d in (-1, 0, 1)})
            for size in sizes:
                for pattern in ("zero", "ramp"):
                    key = f"control-{arm}-{size}-{pattern}"
                    if key not in phase.verified:
                        data = bytes(size) if pattern == "zero" else (bytes(range(256))*(size//256+1))[:size]
                        rows, stats = control_store(phase, probe, key, data, data, arm, src.Edit("U", 0, 0))
                        phase.save(key, stats, rows)
                    count += 1
        for round_id in roles.ARCHIVE:
            archive = roles.source(round_id, phase.plan["code"])
            location = archive["condition"]
            for i, pair in enumerate(archive["panel"]):
                key = f"calibration-{location}-{i}"
                if key in phase.verified:
                    continue
                base, edit = science.inputs(i, location)
                offset = {"prefix": 0, "middle": len(base)//2, "suffix": len(base)}[location]
                operation = src.Edit("A" if location == "suffix" else "I", 1, offset)
                rows = []
                for arm, field in (("C64", "cdc"), ("F64", "fixed")):
                    cases, stats = control_store(phase, probe, key+"-"+arm, base, edit, arm, operation,
                                                golden=i == 0 and location == "prefix" and arm == "C64", unit=key)
                    r.require(stats["R"] == pair[field] and stats["m"] == pair["length"],
                              "historical calibration mismatch")
                    rows.extend(cases)
                phase.save(key, {"archived": pair, "weight": 0}, rows)
    r.require(len(phase.verified) == count+27, "incomplete controls")
    return dict(unchanged=count, archived_pairs=27, golden=4, corruptions_detected=list(BROKEN),
                scoring_weight=0, gate="pass")


def original_cuts(phase, probe, f, unit, x, arms):
    """An original is shared by many revisions. A failure here precedes any paired case."""
    cuts = {}
    phase.mark(f.name, dict(stage="begin original", original=unit["original"], arms=arms))
    for arm in arms:
        try:
            cuts[arm] = probe.cut(arm, x)
        except Exception as error:
            partial = phase.vault.seal(cuts, "Original cuts before fault", packed=True)
            phase.mark(f.name, dict(stage="original cut failed", arm=arm, cuts=partial,
                                    **a.fault_details(phase.vault, error)))
            raise
    return cuts


def pair(phase, probe, f, unit, x, item, index, left):
    """Seal the raw cut stream before accounting. Keep every arm on the same x and y."""
    v, arms = phase.vault, tuple(left)
    phase.mark(f.name, dict(stage="open pair", index=index, arms=arms, input=unit["original"], item=item))
    y = recover(v, x, item)
    edit = src.Edit(**item["edit"])
    r.require(alt.edit_bytes(f, x, edit) == y, "independent edit mismatch")
    timings, right = {}, {}
    observed, metadata, check, sizes = {}, {}, {}, {}

    def catalog(arm, inputs, computed, verified, incidents=()):
        return a.case(phase.manifest, f"{f.name}-{index}-{arm}", f, arm, unit["original"], item["revision"],
                      item["recipe"], phase.parameters, inputs, computed, verified, op=edit.op,
                      magnitude=("level-"+str(edit.level) if edit.op == "R" else edit.k), position=edit.a,
                      control=edit.op == "U", duration=timings[arm], incidents=incidents)

    def quarantine(arm, stage, error, cuts, raw=None, metrics=None):
        details = a.fault_details(v, error)
        partial = v.seal(dict(cuts=cuts, stores=metadata, observed=observed, failing=raw, metrics=metrics,
                              python_object_sizes=sizes, **details), "Quarantined measurements", packed=True)
        bad = a.incident(details["fault"], partial)
        records = []
        if observed:
            values = v.seal(observed, "Completed measurements in failed pair", packed=True)
            checks = v.seal(check, "Completed validations in failed pair", packed=True)
            records.extend(catalog(prior, partial, values, checks) for prior in observed)
        records.append(catalog(arm, partial, None, v.seal(bad, "Failed validation"), [bad]))
        phase.mark(f.name, dict(stage=stage, index=index, arm=arm, evidence=partial), records)

    for arm in arms:
        start = time.perf_counter_ns()
        try:
            right[arm] = probe.cut(arm, y)
        except Exception as error:
            timings[arm] = time.perf_counter_ns()-start
            cuts = v.seal(dict(x=left, y=right), "Unfinished revision cuts", packed=True)
            quarantine(arm, "revision cut failed", error, cuts)
            raise
        timings[arm] = time.perf_counter_ns()-start
    cut_ref = v.seal(dict(x=left, y=right), "Raw cuts by arm before derivation", packed=True)
    phase.mark(f.name, dict(stage="cuts", index=index, cuts=cut_ref))
    r.require(len({x["blake3"] for x in right.values()}) == 1 and
              len({x["blake3"] for x in left.values()}) == 1, "inconsistent input hashes")
    for arm in arms:
        start = time.perf_counter_ns()
        raw, metrics = None, None
        try:
            sizes[arm] = {}
            raw, metrics = lab.measure(x, y, arm, edit, left[arm], right[arm], sizes[arm])
            alt.verify(probe, arm, x, y, edit, raw, metrics)
            if f.panel == "tail" and arm == "C64":
                for data, original in ((x, left[arm]), (y, right[arm])):
                    reference = science.probe(data)
                    r.require(reference["memory"] == original["cuts"] == reference["stream"], "probe divergence")
        except Exception as error:
            timings[arm] += time.perf_counter_ns()-start
            quarantine(arm, "invalid pair", error, cut_ref, raw, metrics)
            raise
        metadata[arm] = {k: raw[k] for k in ("references", "payload_map", "matched_occurrences")}
        observed[arm] = metrics
        check[arm] = dict(exact_bytes=True, independent=True, sha256=r.digest(metrics))
        timings[arm] += time.perf_counter_ns()-start
    inputs = v.seal(dict(cuts=cut_ref, stores=metadata, python_object_sizes=sizes,
                         packed_trace_bytes=cut_ref["bytes"], physical_product_bytes=None,
                         network_performance=None), "Paired store maps by arm", packed=True)
    processed = v.seal(observed, "Rational metrics by arm", packed=True)
    checks = v.seal(check, "Second-reader checks", packed=True)
    rows = [catalog(arm, inputs, processed, checks) for arm in arms]
    phase.mark(f.name, dict(stage="checked pair", index=index), rows)
    return rows, edit, observed, inputs


def evaluate(phase, probe, f, unit):
    if f.name in phase.verified:
        return phase.saved(f.name)
    v = phase.vault
    x = v.read(unit["original"])
    left = original_cuts(phase, probe, f, unit, x, lab.ARMS)
    cases, targets, diagnostics = [], [], []
    for i, item in enumerate(unit["edits"]):
        batch, edit, metrics, raw = pair(phase, probe, f, unit, x, item, i, left)
        cases.extend(batch)
        targets.append((edit, metrics))
        diagnostics.append(dict(edit=asdict(edit), raw=raw, processed=batch[0]["processed"][0]))
    values = scoring.targets(targets, f.encodeable)
    vector = model.inputs(x)
    rows = [scoring.decision(f, vector, len(x), name, values) for name in model.forecasts(f.encodeable)]
    out = dict(rows=rows, diagnostics=diagnostics, by_op={k: {key: list(map(str, vec))
               for key, vec in d.items()} for k, d in values.items()})
    phase.save(f.name, out, cases)
    return out


def development(phase):
    rows = defaultdict(list)
    with lab.Probe(reg.tool("adaptive_probe")) as probe:
        for f, unit in entries(phase, {"development", "validation"}):
            rows[f.panel].extend(evaluate(phase, probe, f, unit)["rows"])
    r.require((len(rows["development"]), len(rows["validation"])) == TRAIN_COUNTS, "training count")
    if "fit" not in phase.verified:
        start = time.process_time_ns()
        fit = model.fit(rows["development"], rows["validation"])
        fit["training_ns"] = time.process_time_ns()-start
        phase.save("fit", fit)
    return dict(fit=phase.verified["fit"]["value"], counts={k: len(v) for k, v in rows.items()})


def lock(phase):
    v = phase.vault
    model_ref = phase.summary("development")["fit"]
    fit = v.load(model_ref)
    index = {}
    for f, original in original_entries(phase):
        if f.name not in phase.verified:
            # The predictor only receives original bytes and declared probabilities.
            phase.mark(f.name, dict(stage="prediction", original=original, models=model_ref))
            start = time.perf_counter_ns()
            x = v.read(original)
            vector = model.inputs(x)
            scores = model.lock(vector, f.encodeable, len(x), fit["selectors"])
            raw = v.seal(dict(vector=vector, windows=model.ranges(len(x)), models=model_ref),
                         "Original-only features and read ranges")
            result = v.seal(scores, "Blinded predictions", packed=True)
            check = v.seal(dict(arm_count=12, input=original["sha256"]), "Input lock")
            recipe = v.seal({"edit": "none", "data": "original only"}, "Pre-edit selection")
            rows = []
            for name, item in scores.items():
                for policy in model.POLICIES:
                    choice = item["choices"].get(policy, policy)
                    rows.append(a.case(phase.manifest, f"{f.name}-{name}-{policy}", f, choice, original,
                                original, recipe, phase.parameters, raw, result, check, forecast=name,
                                policy=policy, duration=time.perf_counter_ns()-start))
            phase.mark(f.name, dict(stage="decision lock", predictions=result), rows)
            phase.save(f.name, dict(raw=raw, original=original, predictions=result), rows)
        index[f.name] = phase.verified[f.name]["value"]
    r.require(len(index) == HOLDOUT_COUNT, "incomplete holdout prediction lock")
    return dict(fit=model_ref, predictions=index, digest=r.digest([model_ref, index]))


def checked_lock(phase):
    """Check the entire signed original-only lock before opening a single outcome."""
    v = phase.vault
    lock = phase.summary("prediction-lock")
    fit, index = lock["fit"], lock["predictions"]
    inventory_record = phase.summary("inventory")
    members = {k: x for k, x in design(phase.catalog).items() if x.panel in HELD}
    r.require(r.digest([fit, index]) == lock["digest"] and fit == phase.summary("development")["fit"]
              and index.keys() == members.keys() and len(index) == HOLDOUT_COUNT, "prediction drift")
    for name, f in members.items():
        item = v.load(index[name])
        raw, scores = v.load(item["raw"]), v.load(item["predictions"])
        r.require(item["original"] == inventory_record["blind"][name] and raw["models"] == fit and
                  set(scores) == {*model.forecasts(f.encodeable), "I", "D"}, "incomplete original-only lock")
        for prediction in scores.values():
            r.require(set(prediction["choices"]) == {*model.LEARNED, "for_size"} and
                      all(key in lab.ARMS for key in prediction["choices"].values()) and
                      set(prediction["scores"]) == set(model.LEARNED) and
                      all(len(row) == len(lab.ARMS) for row in prediction["scores"].values()),
                      "missing selector or score")
    return lock


def read_lock(v, frozen, name):
    lock = v.load(frozen["predictions"][name])
    return v.load(lock["predictions"])


def panel(phase):
    from fractions import Fraction as Q
    v = phase.vault
    frozen = checked_lock(phase)
    fit = v.load(frozen["fit"])
    groups = LABEL_COUNTS[phase.phase]
    rows = defaultdict(list)
    originals = {}
    with lab.Probe(reg.tool("adaptive_probe")) as probe:
        for f, unit in entries(phase, set(groups)):
            predictions = read_lock(v, frozen, f.name)
            data = evaluate(phase, probe, f, unit)
            originals[f.name] = dict(cases=data["diagnostics"], distinct_blocks=unit["distinct_blocks"],
                                     incompressible=unit["incompressible"])
            values = {op: {k: list(map(Q, x)) for k, x in fields.items()} for op, fields in data["by_op"].items()}
            evaluated = [scoring.compare(row, predictions, values, fit) for row in data["rows"]]
            rows[f.panel].extend(evaluated)
            pure = [scoring.compare(scoring.decision(f, data["rows"][0]["vector"], unit["original"]["bytes"],
                    name, values), predictions, values, fit) for name in ("I", "D")]
            phase.save("decisions-"+f.name, dict(evaluated=evaluated, pure_shifts=pure))
    report = {}
    for group, expected in groups.items():
        selected = rows[group]
        r.require(len(selected) == expected, "missing evaluation panel")
        stats = scoring.diagnostics(selected)
        stats["descriptive_strata"] = scoring.strata(selected, originals, v.load)
        tests = (inference.confirm(selected, tick=phase.tick) if group == "test"
                 else scoring.transfers(selected))
        report[group] = {"diagnostics": stats, "tests": tests, "examples": expected}
    return report


def tail(phase):
    results = []
    # Reuse the V1 verifier only inside this isolated, explicitly authorized process.
    science.PROBE = reg.tool("research_probe")
    with lab.Probe(reg.tool("adaptive_probe")) as probe:
        for f, unit in entries(phase, {"tail"}):
            x = phase.vault.read(unit["original"])
            left = original_cuts(phase, probe, f, unit, x, ("C64", "F64"))
            records, cases = [], []
            for i, item in enumerate(unit["edits"]):
                rows, edit, stats, raw_ref = pair(phase, probe, f, unit, x, item, i, left)
                cases.extend(rows)
                if edit.op == "U":
                    continue
                raw = phase.vault.load(raw_ref)
                traces = phase.vault.load(raw["cuts"])
                pairs = [({**raw["stores"][a], "x": left[a], "y": traces["y"][a]}, stats[a]) for a in left]
                info = lab.tail(*pairs, append=edit.op == "A")
                records.append(dict(info, root=f.root, n=len(x), offset=edit.a))
            phase.save(f.name, dict(signs=records), cases)
            results.extend(records)
    return scoring.tail_test(results)


def verify(phase):
    from . import reviewer
    return reviewer.verify(phase)


def adjudicate(phase):
    from . import timecheck
    verification = phase.summary("verification")
    r.require(verification["scope"] == "independent recomputation" and
              verification["max_discrepancy"] <= 1e-9, "verification required")
    test = phase.summary("test")["test"]["tests"]
    extra = phase.summary("transfer")
    timing, replication = (phase.summary(k) for k in ("timing", "replication"))
    units = phase.units("verification")
    locked = phase.vault.load(units["independent-lock"]["value"])
    static = phase.vault.load(units["blinded"]["value"])["static"]
    repeated = timecheck.verify(phase, "replication", locked, static)
    verdicts = {k: test[k] for k in "PSC"}
    verdicts["T"] = phase.summary("tail")["T"]
    verdicts["G"] = scoring.conjunction(x["tests"]["G"] for x in extra.values())
    verdicts["F"] = scoring.stable(timing["F"], [replication["F"]])
    if (timing["gates"] != replication["gates"] or
            any(timing["omissions"][k]["gates"] != replication["omissions"][k]["gates"]
                for k in timing["omissions"])):
        verdicts["F"] = "inconclusive"
    outcome = scoring.conjunction(verdicts[k] for k in "PSCGF")
    record = dict(claims=verdicts, transferable_selection=outcome, replication=repeated,
                  max_discrepancy=max(repeated["max_discrepancy"], verification["max_discrepancy"]),
                  historical_counterexample=roles.ARCHIVE[2], product_promotion=False, publication=False,
                  scope="Only the preregistered panels and host. Independent human review pending.")
    phase.save("conclusions", record)
    return record
