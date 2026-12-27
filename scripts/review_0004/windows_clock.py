"""Local instrument control only. No DITS code, files, subprocesses or network."""
import ctypes as ct
import json
import os
import platform
import statistics
import sys
import time
from ctypes import wintypes as win

COUNTS = (0, 6_000, 60_000, 600_000)
CONDITIONS = tuple((n, False) for n in COUNTS) + ((0, True), (60_000, True))


def validate(data):
    rows = data["rows"]
    checks = {}
    checks["repetitions"] = [(r["count"], r["wait"]) for r in rows] == [
        pair for i in range(7) for pair in CONDITIONS[i % 6:] + CONDITIONS[:i % 6]]
    checks["arithmetic"] = all(row["sum"] == row["count"] * (row["count"] - 1) // 2 for row in rows)
    checks["nonnegative"] = all(
        type(row[k]) is int and row[k] >= 0 for row in rows
        for k in ("elapsed_ns", "process_ns", "thread_ns", "process_cycles", "thread_cycles"))
    checks["tick"] = len(data["positive_steps_ns"]) == 12 and min(data["positive_steps_ns"]) > 0
    checks["long_busy"] = checks["tick"] and data["busy_process_ns"] >= 10 * min(data["positive_steps_ns"])
    checks["subtick"] = any(
        r["process_cycles"] > 0 and r["thread_cycles"] > 0 and r["process_ns"] == 0
        and r["count"] > 0 and not r["wait"] for r in rows)
    medians = {}
    for field in ("process_cycles", "thread_cycles", "elapsed_ns", "process_ns", "thread_ns"):
        seq = [statistics.median(r[field] for r in rows if (r["count"], r["wait"]) == pair)
               for pair in CONDITIONS]
        medians[field] = seq
        empty, small, medium, large, wait, mixed = seq
        if field.endswith("cycles"):
            checks[field + "_scaling"] = empty < small and medium >= 3 * small and large >= 3 * medium
            checks[field + "_wait"] = 10 * wait < large and medium <= 4 * mixed <= 16 * medium
        if field == "elapsed_ns":
            checks["wait_duration"] = min(wait, mixed) >= 40_000_000
    return {"checks": checks, "passed": all(checks.values()), "medians": medians}


def collect():
    if os.name != "nt":
        raise RuntimeError("Windows only")
    lib = ct.WinDLL("kernel32", use_last_error=True)
    mask = ct.c_size_t
    qword = ct.c_uint64

    def api(name, args, result=win.BOOL):
        method = getattr(lib, name)
        method.argtypes = args
        method.restype = result
        return method

    def call(method, *args):
        if not method(*args):
            raise ct.WinError(ct.get_last_error())

    proc = api("GetCurrentProcess", [], win.HANDLE)()
    thread = api("GetCurrentThread", [], win.HANDLE)()
    write_mask = api("SetProcessAffinityMask", [win.HANDLE, mask])
    get_mask = api("GetProcessAffinityMask", [win.HANDLE, ct.POINTER(mask), ct.POINTER(mask)])
    cycle = [api("Query" + name + "CycleTime", [win.HANDLE, ct.POINTER(qword)])
             for name in ("Process", "Thread")]
    freq = qword()
    call(api("QueryPerformanceFrequency", [ct.POINTER(qword)]), ct.byref(freq))

    def affinity():
        own = mask()
        other = mask()
        call(get_mask, proc, ct.byref(own), ct.byref(other))
        return own.value

    def read():
        p, t = qword(), qword()
        call(cycle[0], proc, ct.byref(p))
        call(cycle[1], thread, ct.byref(t))
        return p.value, t.value, time.process_time_ns(), time.thread_time_ns(), time.perf_counter_ns()

    started = time.monotonic()
    previous_mask = affinity()
    single = previous_mask & -previous_mask
    rows, steps = [], []
    try:
        call(write_mask, proc, single)
        if affinity() != single:
            raise RuntimeError("affinity mismatch")
        now = time.process_time_ns()
        until = time.monotonic() + 2.0
        while len(steps) < 12 and time.monotonic() < until:
            then = time.process_time_ns()
            if then != now:
                steps.append(then - now)
                now = then
        start = time.process_time_ns()
        until = time.monotonic() + 0.30
        while time.monotonic() < until:
            pass
        busy = time.process_time_ns() - start
        for i in range(7):
            for count, wait in CONDITIONS[i % 6:] + CONDITIONS[:i % 6]:
                if time.monotonic() - started >= 15:
                    raise TimeoutError("instrument check timed out")
                total = 0
                before = read()
                for value in range(count):
                    total += value
                if wait:
                    time.sleep(0.05)
                after = read()
                readings = [end - begin for begin, end in zip(before, after, strict=True)]
                rows.append(dict(zip(("process_cycles", "thread_cycles", "process_ns", "thread_ns",
                                      "elapsed_ns"), readings, strict=True),
                                 count=count, wait=wait, rotation=i, sum=total))
    finally:
        call(write_mask, proc, previous_mask)
        if affinity() != previous_mask:
            raise RuntimeError("affinity not restored")
    return {"scope": "EXCLUDED-INSTRUMENT-CONTROL", "study_data": False, "execution_authorized": False,
            "api_requests": 0, "system": platform.platform(), "machine": platform.machine(),
            "python": platform.python_version(), "processor": os.environ.get("PROCESSOR_IDENTIFIER"),
            "qpc_hz": freq.value, "logical_cpu": single.bit_length() - 1, "restored": True,
            "elapsed_s": time.monotonic() - started, "busy_process_ns": busy,
            "positive_steps_ns": steps, "process_clock": vars(time.get_clock_info("process_time")),
            "elapsed_clock": vars(time.get_clock_info("perf_counter")), "rows": rows}


if __name__ == "__main__":
    if sys.argv[1:] != ["--excluded-clock-control"]:
        sys.exit("Requires --excluded-clock-control. No lab or dataset arguments accepted.")
    observations = collect()
    report = validate(observations)
    print(json.dumps({"observations": observations, "validation": report}, sort_keys=True, allow_nan=False))
    sys.exit(0 if report["passed"] else 1)
