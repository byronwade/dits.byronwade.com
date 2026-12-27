"""Reconstruct the ordered timing experiment and its F decision from saved counters."""
from __future__ import annotations

from collections import defaultdict
import hashlib
import math
import random
from statistics import median

from publication import records as r
from . import independent, inference, recheck

ORDER = (*recheck.STATIC, "Forecast", "Size", "Full")
SCENARIOS = 680


def design():
    result = {}
    for group in recheck.CLASSES:
        for root in ("48", "63"):
            for n in (32768, 262145, 2097151, 12582929):
                for rep in ("raw", "wrapped"):
                    panel = "test" if n < 12582929 else "large"
                    name = f"{panel}-{group}-{root}-{n}-{rep}"
                    for forecast, ops in (("Append", "A"), ("Local", "O"), ("Shift", "ID"),
                                          ("Balanced", "AOID"), ("Encode", "R" if rep == "wrapped" else "")):
                        for op in ops:
                            result[f"{name}-{forecast}-{op}"] = (name, group, root, n, rep, forecast, op)
    return result


def sequence(layout):
    material = independent.NAMESPACE.encode()+b"|timing|00|0|order"
    randomizer = random.Random(int.from_bytes(hashlib.sha256(material).digest(), "big"))
    ids = sorted(layout)
    randomizer.shuffle(ids)
    for key in ids:
        policies = list(ORDER)
        randomizer.shuffle(policies)
        for run in range(6):
            for offset in range(16):
                yield [key, run, policies[(offset+run) % 16]]


def check_batch(raw, expected, size, n, batch, forecast, policy):
    count = min(256, 1+(8388608-1)//size)
    r.require(raw["batch"] == batch and raw["warmup"] is (batch == 0) and raw["iterations"] == count
              and raw["arm"] == expected and raw["bytes"] == size and raw["policy"] == policy
              and raw["forecast"] == forecast and raw["transfer_bytes"] == 0, "timing scope drift")
    for key in ("wall", "cpu", "selector_wall", "selector_cpu", "peak", "read_ns", "load_ns", "duration",
                "selector_traced_peak", "tick_ns"):
        r.require(type(raw[key]) is int and raw[key] >= 0, "invalid timer or memory counter")
    tick = raw["tick_ns"]
    r.require(raw["wall"] and tick and raw["peak"] and raw["selector_wall"] and
              raw["duration"] >= raw["wall"] + raw["selector_wall"] and
              raw["bytes_per_second"] == size*count*1e9/raw["wall"], "invalid timing ratio")
    r.require(raw["decision_bytes"] == (0 if policy in recheck.STATIC else 48) and
              raw["read_bytes"] == (min(65536, n) if policy == "Full" else 0), "selector accounting drift")
    windows = ([[0, n]] if n <= 65536 else [[k*(n-4096)//15, 4096] for k in range(16)])
    r.require(raw["ranges"] == (windows if policy == "Full" else []) and
              raw["logical_seeks"] == len(raw["ranges"]), "timing reader drift")
    for key, value, error in (("full_step", raw["cpu"], tick*4), ("selector", raw["selector_cpu"], tick*2)):
        r.require(raw["clock_bounds"][key] == dict(low_ns=max(0, value-error), high_ns=value+error,
                                                  resolved=value >= 10*tick), "timer precision drift")
    r.require(raw["resolved"] is (min(raw["cpu"], raw["selector_cpu"]) >= 10*tick),
              "unresolved measurement presented as conclusive")


def summarize(rows):
    r.require(len(rows) == 6 and [x["batch"] for x in rows] == list(range(6)), "missing timed repeats")
    results = dict(peak=max(x["peak"] for x in rows[1:]), bytes=rows[0]["bytes"],
                   resolved=all(x["resolved"] for x in rows[1:]))
    for metric in ("cpu", "wall", "selector_cpu", "selector_wall", "bytes_per_second"):
        values = sorted(float(x[metric]) if metric == "bytes_per_second" else x[metric]/x["iterations"]
                        for x in rows[1:])
        results[metric], results[metric+"_range"] = values[2], [values[0], values[4]]
    return results


def gates(results, static):
    leaves = {}
    branches = defaultdict(set)
    for row in results:
        path = tuple(row[k] for k in ("group", "root", "size", "rep", "forecast", "op"))
        r.require(path not in leaves, "duplicate timing cell")
        leaves[path] = row["policies"]
        for depth, child in enumerate(path):
            branches[path[:depth]].add(child)
    mass = {path: 1/math.prod(len(branches[path[:i]]) for i in range(6)) for path in leaves}
    r.require(math.isclose(math.fsum(mass.values()), 1, abs_tol=1e-12), "invalid timing weights")

    def average(policy, key):
        return math.fsum(mass[x]*p[policy][key] for x, p in leaves.items())

    totals = {}
    for name in ("Full", "C64", static):
        totals[name] = dict(cpu_ns=average(name, "cpu"), wall_ns=average(name, "wall"),
                            bytes_per_second=average(name, "bytes")*1e9/average(name, "wall"))
    reference, trial = totals["C64"], totals["Full"]
    ratio = trial["cpu_ns"]/reference["cpu_ns"] if reference["cpu_ns"] else None
    selector = average("Full", "selector_cpu")/reference["cpu_ns"] if reference["cpu_ns"] else None
    throughput = reference["wall_ns"]/trial["wall_ns"]
    peak = max(item["Full"]["peak"]-item["C64"]["peak"] for item in leaves.values())
    slow = [item["Full"]["wall"]/item["C64"]["wall"] for item in leaves.values()]
    passed = dict(exactness=True, throughput=throughput >= .90, cpu=ratio is not None and ratio <= 1.10,
                  selector=selector is not None and selector <= .10, memory=peak <= 16_777_216)
    return dict(totals=totals, gates=passed, cpu_ratio=ratio, selector_ratio=selector, throughput_ratio=throughput,
                static_cpu_difference=trial["cpu_ns"]-totals[static]["cpu_ns"], peak_increase=peak,
                resolved=all(p[k]["resolved"] for p in leaves.values() for k in ("Full", "C64")),
                median_slowdown=median(slow), worst_slowdown=max(slow))


def repeat(results, static):
    overall = gates(results, static)
    root_ids = {(x["group"], x["root"]) for x in results}
    omissions = {"/".join(key): gates([x for x in results if (x["group"], x["root"]) != key], static)
                 for key in root_ids}
    checks = [overall, *omissions.values()]
    verdict = "inconclusive"
    if all(x["resolved"] and x["gates"] == overall["gates"] for x in checks):
        verdict = "refuted" if False in overall["gates"].values() else "supported"
    roots = {"/".join(key): gates([x for x in results if (x["group"], x["root"]) == key], static)
             for key in root_ids}
    return dict(overall, omissions=omissions, by_root=roots, F=verdict)


def verify(phase, source, locked, static):
    """Check schedule, warm-ups, medians, selector costs and every omitted-root decision."""
    layout, units = design(), phase.units(source)
    v = phase.vault
    schedule = list(sequence(layout))
    r.require(len(layout) == SCENARIOS and units.keys() == {"schedule", "clock", *layout}
              and v.load(units["schedule"]["value"]) == schedule, "independent timing order")
    clock = v.load(units["clock"]["value"])
    steps = clock["positive_steps_ns"]
    r.require(len(steps) == 6 and all(type(x) is int and x > 0 for x in steps)
              and clock["tick_ns"] == max(min(steps), clock["nominal_ns"], clock["helper_ns"]),
              "bad clock calibration")
    observations = []
    offset = 0
    peak_error = 0.
    inventory = phase.summary("inventory")
    for _ in layout:
        key = schedule[offset][0]
        original_id, group, root, length, rep, forecast, op = layout[key]
        original = inventory["blind"][original_id]
        n = original["bytes"]
        k = n if op == "R" else max(2, (n+1023)//1024)
        pos = {"A": n, "O": (n-k)//2, "I": n//2, "D": (n-k)//2, "R": 0}[op]
        edits = v.load(inventory["originals"][original_id])["edits"]
        pair, = [e for e in edits if e["edit"] == dict(op=op, k=k, a=pos, level=9 if op == "R" else -1)]
        selected = locked[original_id][forecast]["choices"]
        rows = defaultdict(list)
        for record, (_, batch, policy) in zip(v.cases(units[key]["cases"]), schedule[offset:offset+96], strict=True):
            expected = selected.get(policy, policy)
            r.require(record["case_id"] == f"{key}-{batch}-{policy}" and record["arm"] == expected
                      and record["status"] == "complete" and record["control"] == (batch == 0)
                      and record["iteration"] == batch and record["policy"] == policy
                      and record["operation"] == op and record["forecast"] == forecast
                      and record["original"] == original and record["revision"] == pair["revision"]
                      and record["edit_recipe"] == pair["recipe"], "unmatched timing case")
            raw = v.load(record["raw"][0])
            check_batch(raw, expected, n+pair["revision"]["bytes"], n, batch, forecast, policy)
            r.require(raw["tick_ns"] == clock["tick_ns"] and record["duration_ns"] == raw["duration"] and
                      v.load(record["validation"][0]) == dict(choice=expected, exact=True,
                                                             sufficient_ticks=raw["resolved"]),
                      "timing validation mismatch")
            derived = v.load(record["processed"][0])
            peak_error = max(peak_error, inference.difference(derived, dict(throughput=raw["bytes_per_second"],
                cpu_ns=raw["cpu"]/raw["iterations"], wall_ns=raw["wall"]/raw["iterations"])))
            rows[policy].append(raw)
        offset += 96
        observation = dict(group=group, root=root, size=length, rep=rep, forecast=forecast, op=op,
                           policies={k: summarize(rows[k]) for k in ORDER})
        archived = v.load(units[key]["value"])
        peak_error = max(peak_error, inference.difference(observation, {k: archived[k] for k in observation}))
        observations.append(observation)
    independent_result = dict(repeat(observations, static), static=static, calibration=clock, schedule_sha256=r.digest(schedule))
    phase.save("independent-"+source, independent_result)
    primary = phase.summary(source)
    peak_error = max(peak_error, inference.difference(independent_result, {k: primary[k] for k in independent_result}))
    return dict(checked_batches=offset, max_discrepancy=peak_error, F=independent_result["F"])
