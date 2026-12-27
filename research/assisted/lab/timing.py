"""Fresh-process paired timing on an explicitly authorized offline host."""
from __future__ import annotations

from itertools import groupby
import math
import os
import random
import statistics
import subprocess
import sys
import time

import psutil

from publication import records as r
from .. import ROOT, adaptive, control as c
from . import archive as a, corpus as src, measure as lab, model as m, registration as reg
from .inventory import entries, recover

BATCH_MODULE = "research.assisted.lab.timing"
SCENARIOS = 680
TIMED_ROOTS = ("48", "63")


def schedule(phase):
    scenarios = {}
    for f, unit in entries(phase, {"test", "large"}):
        if f.root not in TIMED_ROOTS:
            continue
        n = unit["original"]["bytes"]
        k = src.magnitudes(n)[1]
        by_op = {}
        for item in unit["edits"]:
            edit = src.Edit(**item["edit"])
            if ((edit.op == "R" and edit.level == 9) or
                (edit.k == k and edit.a == {"A": n, "O": (n-k)//2, "I": n//2, "D": (n-k)//2}.get(edit.op))):
                by_op[edit.op] = item
        for forecast in m.forecasts(f.encodeable):
            for op, prob in zip(m.OPS, m.P[forecast], strict=True):
                if prob:
                    key = f"{f.name}-{forecast}-{op}"
                    scenarios[key] = f, unit["original"], forecast, by_op[op]
    r.require(len(scenarios) == SCENARIOS, "incomplete timing panel")
    return scenarios, process_order(scenarios)


def process_order(scenarios):
    order = sorted(scenarios)
    rng = random.Random(src.seed("timing", "00", 0, "order"))
    rng.shuffle(order)
    output = []
    for key in order:
        policies = list(m.POLICIES)
        rng.shuffle(policies)
        for batch in range(6):
            output.extend((key, batch, name) for name in policies[batch:]+policies[:batch])
    return output


def choice(policy, x, forecast, selectors, profile=False):
    n = len(x)
    if policy in m.ARMS:
        return policy, b"", []
    if policy == "for_size":
        return m.stored_size(n), b"", []
    clock = [time.perf_counter_ns()] if profile else []
    windows = m.sample(x) if policy == "Full" else []
    if profile:
        clock.append(time.perf_counter_ns())
    vector = [] if policy == "Forecast" else m.sizes(n)
    if windows:
        vector.extend(m.content(windows))
    if profile:
        clock.append(time.perf_counter_ns())
    arm = m.best(m.predict(selectors[policy], policy, forecast, vector))
    if profile:
        clock.append(time.perf_counter_ns())
    # The ID and 16-byte decision record are retained with the selected store.
    record = selectors["ids"][policy]+bytes((m.LEARNED.index(policy), tuple(m.P).index(forecast),
                                             m.ARMS.index(arm)))+bytes(13)
    if profile:
        clock.append(time.perf_counter_ns())
    return arm, record, [b-a for a, b in zip(clock, clock[1:])]


def peak(process):
    info = process.memory_info()
    if hasattr(info, "peak_wset"):
        return info.peak_wset
    if sys.platform.startswith("linux"):
        from pathlib import Path
        line = next(s for s in Path(f"/proc/{process.pid}/status").read_text().splitlines()
                    if s.startswith("VmHWM:"))
        return int(line.split()[1])*1024
    raise r.Invalid("peak working set unavailable")


def cpu(process):
    value = process.cpu_times()
    return round((value.user+value.system)*1e9)


def section_bounds(used, tick_ns, clocks=1):
    """Endpoint quantization bounds for the declared process clocks."""
    r.require(used >= 0 and tick_ns > 0 and clocks in (1, 2), "invalid CPU timer")
    error = 2*clocks*tick_ns
    return dict(low_ns=max(0, used-error), high_ns=used+error, resolved=used >= 10*tick_ns)


def clock_calibration():
    """Capture actual positive CPU increments before the schedule, outside all timed sections."""
    nominal = math.ceil(time.get_clock_info("process_time").resolution*1e9)
    # On Linux the helper's CPU comes from /proc at its own resolution.
    helper = math.ceil(1e9/os.sysconf("SC_CLK_TCK")) if sys.platform.startswith("linux") else nominal
    stop = time.monotonic_ns()+1_000_000_000
    previous = time.process_time_ns()
    samples = []
    while len(samples) < 6 and time.monotonic_ns() < stop:
        current = time.process_time_ns()
        if current != previous:
            r.require(current > previous, "nonmonotonic process timer")
            samples.append(current-previous)
            previous = current
    r.require(len(samples) == 6, "insufficient timer calibration")
    return dict(nominal_ns=nominal, helper_ns=helper, positive_steps_ns=samples,
                tick_ns=max(nominal, helper, min(samples)))


def host_sample():
    # Optional sensors vary across operating systems. Do not substitute
    # a nominal frequency or zero temperature for a missing observation.
    result = {"frequency_mhz": None, "temperature_c": []}
    try:
        freq = psutil.cpu_freq()
        if freq and math.isfinite(freq.current) and freq.current > 0:
            result["frequency_mhz"] = freq.current
        sensors = getattr(psutil, "sensors_temperatures", None)
        if sensors:
            result["temperature_c"] = [x.current for group in sensors().values() for x in group
                                       if x.current is not None and math.isfinite(x.current)]
    except (psutil.Error, OSError, NotImplementedError):
        pass
    return result


def batch(packet):
    import tracemalloc
    from threadpoolctl import threadpool_limits
    from .. import runtime
    db = c.connect(inspect_only=True)
    try:
        r.require(runtime.current(db, packet) and c.job(db, packet["id"])["state"] == "running",
                  "timing permission missing")
        job = c.get(db, c.job(db, packet["id"])["fingerprint"])
        r.require(job.get("phase") in ("timing", "replication") and job["mode"] == "adaptive",
                  "wrong phase")
        v = a.Vault(*reg.roots(reg.state_path(db)), 0)
    finally:
        db.close()
    proc = psutil.Process()
    r.require(proc.cpu_affinity() == [job["consent"]["core"]], "child affinity drift")
    policy, name = packet["policy"], packet["forecast"]
    load = time.perf_counter_ns()
    x = v.read(packet["original"])
    y = recover(v, x, packet["edit"])
    read_ns = time.perf_counter_ns()-load
    start = time.perf_counter_ns()
    selectors = v.load(packet["fit"])["selectors"]
    selectors["ids"] = {k: bytes.fromhex(r.digest(value)) for k, value in selectors.items()}
    load_ns = time.perf_counter_ns()-start
    size = len(x)+len(y)
    count = max(1, min(256, math.ceil(8388608/size)))
    clock = time.get_clock_info("process_time")
    ticks = packet["tick_ns"]
    r.require(type(ticks) is int and ticks >= math.ceil(clock.resolution*1e9), "invalid clock calibration")
    prefault = sum(x[::4096])+sum(y[::4096])
    with threadpool_limits(limits=1), lab.Probe(reg.tool("adaptive_probe")) as probe:
        child = psutil.Process(probe.child.pid)
        # Launch cost is measured separately. User+system includes the serial helper.
        start = time.perf_counter_ns()
        initial = time.process_time_ns()
        for _ in range(count):
            pass
        empty = [time.process_time_ns()-initial, time.perf_counter_ns()-start]
        before = cpu(child)
        begin, wall = time.process_time_ns(), time.perf_counter_ns()
        for _ in range(count):
            arm, decision, _ = choice(policy, x, name, selectors)
            r.require(arm == packet["expected"], "timed selection differs from prediction")
            output = lab.reconstruct(x, y, arm, probe.cut(arm, x), probe.cut(arm, y))
            del output
        elapsed = time.perf_counter_ns()-wall
        used = time.process_time_ns()-begin+cpu(child)-before
        start, initial = time.perf_counter_ns(), time.process_time_ns()
        for _ in range(count):
            selected = choice(policy, x, name, selectors)
            r.require(selected[:2] == (arm, decision), "selector replay")
        selector_cpu = time.process_time_ns()-initial
        selector_wall = time.perf_counter_ns()-start
        peak_bytes = peak(proc)+peak(child)
        tracemalloc.start()
        _, _, phases = choice(policy, x, name, selectors, True)
        allocated = tracemalloc.get_traced_memory()[1]
        tracemalloc.stop()
    bounds = {"full_step": section_bounds(used, ticks, 2), "selector": section_bounds(selector_cpu, ticks)}
    return dict(policy=policy, forecast=name, arm=arm, iterations=count, bytes=size, cpu=used,
        wall=elapsed, selector_cpu=selector_cpu, selector_wall=selector_wall, peak=peak_bytes,
        selector_traced_peak=allocated, selector_parts_ns=phases, prefault=prefault, tick_ns=ticks,
        resolved=all(value["resolved"] for value in bounds.values()), clock_bounds=bounds,
        read_ns=read_ns, load_ns=load_ns, empty_ns=empty, ranges=m.ranges(len(x)) if policy == "Full" else [],
        read_bytes=min(len(x), 65536) if policy == "Full" else 0,
        logical_seeks=len(m.ranges(len(x))) if policy == "Full" else 0,
        samples="Per choice. Range requests on resident bytes, no shared chunk cache.",
        bytes_per_second=size*count*1e9/elapsed, decision_bytes=len(decision), transfer_bytes=0)


def measure_batch(phase, original, forecast, item, policy, expected, fit, tick_ns):
    phase.tick(True)
    stamp = time.perf_counter_ns()
    packet = dict(id=phase.job, token=phase.token, policy=policy, expected=expected, fit=fit,
                  original=original, forecast=forecast, edit=item, tick_ns=tick_ns)
    result = subprocess.run([sys.executable, "-B", "-E", "-m", BATCH_MODULE],
                            cwd=ROOT, env=adaptive.child_env(), capture_output=True, timeout=300,
                            input=r.encode(packet).encode(), check=False)
    duration = time.perf_counter_ns()-stamp
    r.require(result.returncode == 0 and len(result.stdout) < 16384, "timing subprocess failed")
    observation = r.parse(result.stdout)
    r.require(observation["arm"] == expected and observation["policy"] == policy,
              "incorrect timed result")
    observation.update(duration=duration, host_load=psutil.cpu_percent(), setup_and_exit_ns=duration-
        observation["wall"]-observation["selector_wall"]-observation["read_ns"]-observation["load_ns"])
    return observation


def summarize(values):
    r.require(len(values) == 5, "incomplete measured batches")
    outcomes = {"peak": max(x["peak"] for x in values), "bytes": values[0]["bytes"],
                "resolved": all(x["resolved"] for x in values)}
    for key in ("cpu", "wall", "selector_cpu", "selector_wall", "bytes_per_second"):
        v = [x[key]/(1 if key == "bytes_per_second" else x["iterations"]) for x in values]
        outcomes[key] = statistics.median(v)
        outcomes[key+"_range"] = [min(v), max(v)]
    return outcomes


def gates(data, omit=None, static="C64"):
    current = [row for row in data if (row["group"], row["root"]) != omit]
    def weight(row):
        count = 1
        pool = current
        for key in ("group", "root", "size", "rep", "forecast", "op"):
            count *= len({item[key] for item in pool})
            pool = [item for item in pool if item[key] == row[key]]
        return 1/count
    weights = list(map(weight, current))
    def mean(policy, metric):
        return math.fsum(w*r["policies"][policy][metric] for w, r in zip(weights, current, strict=True))
    valid = all(row["policies"][key]["resolved"] for key in ("Full", "C64") for row in current)
    full = mean("Full", "cpu")
    base = mean("C64", "cpu")
    slow = [x["policies"]["Full"]["wall"]/x["policies"]["C64"]["wall"] for x in current]
    memory = max(row["policies"]["Full"]["peak"]-row["policies"]["C64"]["peak"] for row in current)
    wall_ratio = mean("C64", "wall")/mean("Full", "wall")
    ratio = full/base if base else None
    selector = mean("Full", "selector_cpu")/base if base else None
    checks = {"cpu": ratio is not None and ratio <= 1.10, "throughput": wall_ratio >= .90,
              "selector": selector is not None and selector <= .10, "memory": memory <= 16*1024**2,
              "exactness": True}
    return dict(gates=checks, resolved=valid, cpu_ratio=ratio, throughput_ratio=wall_ratio, selector_ratio=selector,
                peak_increase=memory, median_slowdown=statistics.median(slow), worst_slowdown=max(slow),
                static_cpu_difference=full-mean(static, "cpu"),
                totals={k: dict(cpu_ns=mean(k, "cpu"), wall_ns=mean(k, "wall"),
                    bytes_per_second=mean(k, "bytes")*1e9/mean(k, "wall")) for k in ("Full", "C64", static)})


def benchmark(phase):
    from .stages import read_lock, checked_lock
    v = phase.vault
    frozen = checked_lock(phase)
    inputs, order = schedule(phase)
    r.require(len(order) == SCENARIOS*16*6, "timing order mismatch")
    phase.save("schedule", order)
    calibration = clock_calibration()
    phase.save("clock", calibration)
    fit = v.load(frozen["fit"])
    results = []
    psutil.cpu_percent()
    for key, calls in groupby(order, key=lambda x: x[0]):
        f, original, forecast, edit = inputs[key]
        selections = read_lock(v, frozen, f.name)[forecast]["choices"]
        samples, cases = {}, []
        sensors = host_sample()
        for _, number, policy in calls:
            arm = selections.get(policy, policy)
            phase.mark(key, dict(stage="begin batch", batch=number, policy=policy, arm=arm, edit=edit,
                                 original=original, forecast=forecast, fit=frozen["fit"]))
            data = measure_batch(phase, original, forecast, edit, policy, arm, frozen["fit"], calibration["tick_ns"])
            data["batch"] = number
            data["warmup"] = number == 0
            ref = v.seal(data, "Timed process, raw counters")
            samples.setdefault(policy, []).append(data)
            metrics = v.seal(dict(throughput=data["bytes_per_second"], cpu_ns=data["cpu"]/data["iterations"],
                                  wall_ns=data["wall"]/data["iterations"]), "Per-iteration mean")
            validation = v.seal(dict(choice=arm, exact=True, sufficient_ticks=data["resolved"]), "Timed checks")
            cases.append(a.case(phase.manifest, f"{key}-{number}-{policy}", f, arm, original,
                edit["revision"], edit["recipe"], phase.parameters, ref, metrics, validation, op=edit["edit"]["op"],
                magnitude=edit["edit"]["k"], position=edit["edit"]["a"], forecast=forecast, policy=policy,
                control=number == 0, duration=data["duration"], iteration=number))
            phase.mark(key, dict(stage="checked batch", batch=number, policy=policy), [cases[-1]])
        r.require(len(cases) == 96 and set(samples) == set(m.POLICIES), "incomplete timing record")
        result = dict(group=f.group, root=f.root, size=f.size, rep=f.rep, forecast=forecast,
                      op=edit["edit"]["op"], policies={p: summarize(vs[1:]) for p, vs in samples.items()})
        phase.save(key, dict(result, sensors_before=sensors, sensors_after=host_sample()), cases)
        results.append(result)
    main = gates(results, static=fit["static"])
    omissions = {group+"/"+root: gates(results, (group, root), fit["static"])
                 for group, root in sorted({(x["group"], x["root"]) for x in results})}
    verdict = ("supported" if all(main["gates"].values()) else "refuted")
    if not main["resolved"] or any(x["gates"] != main["gates"] or not x["resolved"] for x in omissions.values()):
        verdict = "inconclusive"
    roots = {group+"/"+root: gates([x for x in results if x["group"] == group and x["root"] == root],
                                  static=fit["static"])
             for group, root in sorted({(x["group"], x["root"]) for x in results})}
    return dict(main, omissions=omissions, by_root=roots, F=verdict, schedule_sha256=r.digest(order),
                calibration=calibration,
                training_per_1024_ns=fit["training_ns"]/1024, static=fit["static"],
                memory_method="Conservative sum of harness and helper peak resident sizes")


if __name__ == "__main__":
    try:
        print(r.encode(batch(r.parse(sys.stdin.buffer.read(32768)))))
    except Exception:
        sys.exit(1)
