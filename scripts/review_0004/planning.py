"""Descriptor arithmetic and receipt-based stress cases. No generator or lab imports."""
from fractions import Fraction as Q
from math import ceil
from statistics import median

WIDTHS = (4, 8, 16, 64, 256, 1024)
SECOND = 1_000_000_000
SCENARIOS = 5 * 2 * 4 * (8 + 9)
LAUNCHES = SCENARIOS * 16 * 6


def check(ok, msg):
    if not ok:
        raise ValueError(msg)


def lineage():
    # Literal patterns are symbols throughout. Do not materialize an input.
    controls = []
    for kib in WIDTHS:
        for family in "CF":
            width = 1024 * kib
            thresholds = {width}
            if family == "C":
                thresholds |= {width // 4, width * 4}
            sizes = {n + shift for n in thresholds for shift in range(-1, 2)} | {0, 1}
            controls.extend((family + str(kib), n, pattern)
                            for n in sorted(sizes) for pattern in ("zero", "ramp"))
    roots = {"32": "zero", "33": "repeated-DITS"}
    intersections = []
    for root, name in roots.items():
        for h in (1, 2, 4, 8):
            for d in (-1, 0, 1):
                n = 65536 * h + d
                arms = sorted(arm for arm, length, pattern in controls if (length, pattern) == (n, name))
                if arms:
                    intersections.append({
                        "original": f"tail-tail-{root}-{n}-raw", "length": n, "h": h, "d": d,
                        "controls": [f"control-{a}-{n}-{name}-clean" for a in arms],
                        "same_arm_unchanged": sorted(set(arms) & {"C64", "F64"}),
                        "ff_offsets": [0, n // 2, n - 1, n],
                    })
    check([s["length"] for s in intersections] ==
          [65535, 65536, 65537, 262143, 262144, 262145], "unresolved overlap")
    check(len(controls) == 192 and all(len(i["controls"]) == 4 for i in intersections), "control drift")
    return {"method": "symbols only", "unchanged_controls": len(controls), "matches": intersections,
            "exact_uses": sum(len(x["controls"]) for x in intersections),
            "same_arm_uses": sum(len(x["same_arm_unchanged"]) for x in intersections),
            "affected_t_originals": len(intersections), "altered_cases_with_shared_parent": len(intersections)*4,
            "longest_zero_control": max(n for _, n, p in controls if p == "zero"),
            "outcomes_examined": 0}


def schedule_counts():
    raw = [32768, 262145, 2097151]
    large = 12582929
    ordinary = (5 * 64 * 3 + 5 * 16 + 16 * 3) * (31 + 34) + 8 * 31 + 4 * 3
    t = 34 * 12
    lock = (2160 + 720 + 432 + 36 + 2 * 744) * 16
    arms = ordinary * 12 + t * 4 * 2
    check((ordinary, t, arms, lock, SCENARIOS, LAUNCHES) == (70980, 408, 855024, 77376, 680, 65280),
          "scope drift")
    # Eight non-Encode realizations per original, two of each A/O/I/D.
    # The wrapped sizes cannot be derived without generating registered bytes.
    raw_iters = 0
    raw_volume = 0
    for n in raw + [large]:
        mid = max(2, ceil(Q(n, 1024)))
        for m in (n + mid, n, n + mid, n - mid):
            it = min(256, max(1, ceil(Q(8388608, n + m))))
            raw_iters += 10 * 2 * 16 * 6 * it
            raw_volume += 10 * 2 * 16 * 6 * it * (n + m)
    wrapped_launches = 40 * 9 * 16 * 6
    return dict(ordinary=ordinary, tail=t, logical_pairs=ordinary + 5*t,
                registered_evaluations=arms, with_tail_unchanged=arms + 2*t,
                decisions=lock, scenarios=SCENARIOS, launches_per_schedule=LAUNCHES,
                warmups_per_schedule=LAUNCHES // 6, measured_per_schedule=5*LAUNCHES // 6,
                launches_for_both=LAUNCHES * 2, raw_iterations=raw_iters, raw_logical_bytes=raw_volume,
                wrapped_launches=wrapped_launches, iteration_bounds_per_schedule=[
                    raw_iters + wrapped_launches, raw_iters + wrapped_launches * 256],
                resamples_per_reader=81 * 64000, index_draws_per_reader=64000 * (80 + 80*79))


def timing(stage, archive):
    data = [archive.obj(item["raw"][0]) for item in archive.rows(stage)]
    check(len(data) == 192 and sum(r["warmup"] for r in data) == 32, "excluded schedule")
    total = {key: sum(item[key] for item in data) for key in
             ("duration", "wall", "selector_wall", "read_ns", "load_ns", "setup_and_exit_ns")}
    all_ns = archive.resources[(stage, "complete")]["duration_ns"]
    for row in data:
        check(row["duration"] == sum(row[f] for f in ("wall", "selector_wall", "read_ns", "load_ns",
                                                       "setup_and_exit_ns")), "accounting identity")
        check(row["resolved"] == (min(row["selector_cpu"], row["cpu"]) >= 10 * row["tick_ns"]),
              "clock misclassification")
    residual = all_ns - total["duration"]
    check(residual >= 0 and all(v >= 0 for v in total.values()), "unexpected phase residual")
    total.update(supervised=all_ns, outside_launch=residual)
    critical = {}
    for policy in ("C64", "Full"):
        rows = [b for b in data if b["policy"] == policy and not b["warmup"]]
        check(len(rows) == 10, "policy coverage")
        critical[policy] = dict(
            iteration_counts=sorted(set(b["iterations"] for b in rows)),
            ticks=sorted(set(b["tick_ns"] for b in rows)),
            zeros=sum(b["selector_cpu"] == 0 for b in rows),
            selector_resolved=sum(b["selector_cpu"] >= 10*b["tick_ns"] for b in rows),
            end_resolved=sum(b["cpu"] >= 10*b["tick_ns"] for b in rows),
            wall_ns=sorted(b["selector_wall"] for b in rows), cpu_ns=sorted(b["selector_cpu"] for b in rows),
            median_wall_ns=median(b["selector_wall"] for b in rows))
    return dict(totals_ns=total, scaled_seconds={k: v * (LAUNCHES // len(data)) / SECOND for k, v in total.items()},
                critical=critical, units="Excluded telemetry only. Scale factor 340 for every row.")


def stress(archive):
    """What if every full-scale unit cost the same as an excluded unit? Never a bound."""
    counts = schedule_counts()
    cal = lineage()
    schedules = {p: timing(p, archive) for p in ("timing", "replication")}
    cases = archive.report()["case_counts"]
    inv = sum(archive.stages["inventory"]["panel_counts"].values())
    # One proxy per phase. Adjudication also rechecks the entire repeat.
    weights = {
        "inventory": (counts["logical_pairs"], inv),
        "controls": (cal["unchanged_controls"] + 2*27 + 4, cases["controls"]),
        "development": (12*46800, cases["development"]),
        "prediction-lock": (counts["decisions"], cases["prediction-lock"]),
        "test": (12*15600, cases["test"]), "transfer": (12*(5200+3120+260), cases["transfer"]),
        "tail": (2*5*408, cases["tail"]), "timing": (LAUNCHES, cases["timing"]),
        "verification": (counts["logical_pairs"], archive.stages["verification"]["comparisons"]),
        "replication": (LAUNCHES, cases["replication"]), "adjudication": (LAUNCHES, cases["replication"]),
    }
    scaled, total, costs = {}, {}, {}
    for phase, (demand, baseline) in weights.items():
        row = archive.resources[phase, "complete"]
        cpu = row["measured"]["tree_cpu_ns"]
        check(row["core_seconds"] == ceil(Q(max(cpu, row["duration_ns"]), SECOND)), "charge mismatch")
        factor = Q(demand, baseline)
        scaled[phase] = dict(full=demand, excluded=baseline, duration_ns=row["duration_ns"],
                             tree_cpu_ns=cpu, peak_bytes=row["ram_bytes"], storage_bytes=row["storage_bytes"],
                             scaled_storage_bytes=ceil(row["storage_bytes"]*factor))
        total[phase] = ceil(row["duration_ns"]*factor/SECOND)
        costs[phase] = ceil(max(row["duration_ns"], cpu)*factor/SECOND)
    non_timing = sum(v for k, v in costs.items() if k not in schedules)
    cases_by_reserve = {}
    for hours in (0, 2, 4, 8):
        # External decision, backup, idle and incident windows consume wall.
        # They are distinct from active retry work charged to BOTH clocks.
        residual = 129600 - non_timing - hours * 3600
        per = Q(residual, 2*LAUNCHES)
        cases_by_reserve[str(hours)] = {
            "timing_pair_remaining_s": residual,
            "max_mean_s_symmetric": float(min(per, Q(86400-non_timing, LAUNCHES), Q(86400, LAUNCHES))),
            "reduction_fraction": float(1 - Q(residual, costs["timing"] + costs["replication"])),
        }
    reserves = {}
    early = ["inventory", "controls", "development", "prediction-lock"]
    setup = sum(z["scaled_seconds"]["setup_and_exit_ns"] for z in schedules.values())
    for label, retry in (("none", 0), ("one_largest", max(costs[x] for x in early)),
                         ("four_early", sum(costs[x] for x in early))):
        # A sensitivity scenario, not permission to repeat. Rounding up
        # each phase accounts for whole-second charges.
        primary = 86400 - non_timing - retry
        both = 129600 - non_timing - retry - 4*3600
        savings = max(0, costs["timing"] + costs["replication"] - both)
        reserves[label] = dict(active_retry_s=retry, primary_remaining_s=primary,
                               both_remaining_s=both, mean_s_if_symmetric=both/(2*LAUNCHES),
                               reduction_s=savings, fraction_of_current_setup_only=savings/setup)
    return dict(scope="COUNTERFACTUAL, NOT AN AUTHORIZATION OR FORECAST", schedule=counts,
                with_four_hours_outside_work=reserves,
                evidence=schedules, phases=scaled, ceil_elapsed_s=total, ceil_charges_s=costs,
                primary_charge_s=sum(costs.values()) - costs["replication"],
                replication_charge_s=costs["replication"], critical_path_s=sum(total.values()),
                non_schedule_charge_s=non_timing, scaled_storage_bytes=sum(v["scaled_storage_bytes"] for v in scaled.values()),
                interrupted_excluded_inventory_charge_s=archive.resources["inventory", "interrupted"]["core_seconds"],
                additional_wall_reserve_h=cases_by_reserve)
