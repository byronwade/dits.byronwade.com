"""Reference arithmetic for synthetic, normalized Windows scheduler intervals.

No logger, control of a provider, thread inspection or live-trace decoding.
One selected CPU. Switches have already been resolved to thread *lifetimes*.
Interrupt intervals may be nested. No correction is applied to DITS results.
"""
from fractions import Fraction


def estimate(*, start, stop, hz, switches, interrupted, accepted, loss=0, complete=True):
    """Return exact on-core ticks inside [start,stop), split by lifetime.

    The switch just before the window and the first one at or after its
    end are required. The producer must certify identity, CPU, interrupt
    coverage and no migrations. Rounded durations must not drive decisions.
    """
    if (not complete or loss != 0 or type(hz) is not int or hz <= 0 or not accepted or
            not switches or type(start) is not int or type(stop) is not int or start >= stop or
            switches[0][0] > start or switches[-1][0] < stop):
        raise ValueError("incomplete scheduler evidence")
    masked = []
    for a, b in sorted(interrupted):
        if type(a) is not int or type(b) is not int or a >= b:
            raise ValueError("invalid ISR/DPC interval")
        if not masked or a > masked[-1][1]:
            masked.append((a, b))
        else:
            masked[-1] = (masked[-1][0], max(masked[-1][1], b))
    ticks = dict.fromkeys(accepted, 0)
    for (a, _, running), (b, old, _) in zip(switches, switches[1:]):
        if type(a) is not int or type(b) is not int or b <= a or running != old:
            raise ValueError("switch chain is ambiguous")
        lo, hi = max(a, start), min(b, stop)
        if hi <= lo or running not in accepted:
            continue
        excluded = sum(max(0, min(y, hi) - max(x, lo)) for x, y in masked)
        ticks[running] += hi - lo - excluded
    value = sum(ticks.values())
    if not 0 <= value <= stop - start:
        raise ValueError("impossible attribution")
    return {"per_lifetime": ticks, "on_cpu_ticks": value, "on_cpu_ns": Fraction(value * 10**9, hz),
            "wall_ticks": stop - start}


def known_answers():
    """Ten MHz QPC examples, synthetic labels only. No clock qualification."""
    result = {}
    common = dict(start=10, stop=110, hz=10**7, accepted={"driver/1", "helper/1"})
    examples = (
        ("compute", [(0, "idle", "driver/1"), (120, "driver/1", "idle")], [], (100, 0)),
        ("blocked", [(2, "driver/1", "idle"), (115, "idle", "driver/1")], [], (0, 0)),
        ("preempted", [(0, "idle", "driver/1"), (35, "driver/1", "other"),
                       (90, "other", "driver/1"), (112, "driver/1", "idle")], [], (45, 0)),
        ("handover", [(10, "idle", "driver/1"), (40, "driver/1", "helper/1"),
                      (90, "helper/1", "driver/1"), (110, "driver/1", "idle")],
         [(5, 12), (32, 46), (35, 40), (100, 160)], (30, 44)),
        ("recycled-thread", [(5, "idle", "driver/1"), (15, "driver/1", "driver/2"),
                             (113, "driver/2", "idle")], [], (5, 0)),
    )
    for name, switches, interrupted, expected in examples:
        value = estimate(**common, switches=switches, interrupted=interrupted)
        if value["per_lifetime"] != dict(zip(("driver/1", "helper/1"), expected, strict=True)):
            raise ValueError("wrong target or CPU duration")
        if value["on_cpu_ns"] != 100*sum(expected):
            raise ValueError("invalid QPC conversion")
        result[name] = value["on_cpu_ticks"]
    return result
