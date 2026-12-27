# Windows timing and CPU attribution

**Disposition** F remains unresolved. Windows cycle counters passed the
excluded diagnostic. A QPC-based scheduler calculation passed synthetic
known answers. Live kernel trace collection, equivalence to the registered
CPU metric, and adequacy for a single choice have not been demonstrated.

## Why the 20 zeros occurred

The [registered timing panel](../../../../research/experiments/adaptive-chunking/benchmark.md#timing-panel)
requires accumulated user plus system CPU for a matched section. Its ten
ticks apply **before** dividing by the iteration count. Each section has a
fixed iteration count. [Timing lines 60–65](../../../../research/assisted/lab/timing.py#L60)
return a constant, an empty record and an empty profile for C64. The
selector-only loop still makes a function call, tests membership and checks
the result. It omits chunking, indexing and reconstruction. The full loop
includes those operations and the serial helper.

- CPython 3.12.10 reported `GetProcessTimes()` with a nominal 100 ns
  resolution. The [Microsoft return contract](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes)
  gives 100 ns units. This says little about the size of an observed
  counter step. [Timing lines 98–126](../../../../research/assisted/lab/timing.py#L98)
  estimate the positive increment and combine it with both clock floors.
  The two existing calibrations and a new instrument-only check saw
  **15,625,000 ns**. The binding threshold here is **156.25 ms**.
- [Lines 163–214](../../../../research/assisted/lab/timing.py#L163)
  take two process-clock readings around the selector and a separate
  matched wall measurement. The parent plus helper CPU applies to the full
  step. A short section can fall entirely between CPU charges. In that
  case both endpoints return the same value regardless of nonzero work.
- In the retained software fixture, all these C64 batches already used
  **256** iterations, the maximum. The longest observed selector wall
  period was **169.2 µs**, less than 1.1% of one CPU increment.
  Coarse charging, the cheap constant path and the small amount of work
  explain the zeros. The original scheduler trace does not exist, so
  exact on-core durations cannot be recovered retrospectively.

| Excluded records, measured batches only | First schedule | Repeat |
| --- | ---: | ---: |
| C64 selector wall min / median / max, µs | 66.9 / 92.4 / 139.9 | 64.3 / 69.75 / 169.2 |
| C64 selector CPU zero / resolved, of 10 | 10 / 0 | 10 / 0 |
| Full selector CPU range, ms | 62.5–156.25 | 78.125–109.375 |
| Full selector resolved, of 10 | 1 | 0 |
| C64 full step resolved, of 10 | 7 | 3 |
| Full full step resolved, of 10 | 8 | 3 |

The [original checker](../../../../research/assisted/lab/timecheck.py#L62)
and [gating implementation](../../../../research/assisted/lab/timing.py#L258)
require **both sections** to resolve for **both** policies. Full selector
divided by the C64 full step is the explicit overhead ratio. Whether
the extra C64 selector resolution requirement is logically necessary is a
question for A and B. Its removal would change the tested rule. Nothing
here removes it. At zero, the existing two-endpoint selector bound gives
[0, 31.25 ms] per section. This remains a bound, never a zero-cost estimate.

## What the Windows control established

The [plan](verification-plan.md#native-clock-check) and [instrument](../../../../scripts/review_0004/windows_clock.py)
were frozen at `050d8c0bba22d663424e638755ae30c3ff46b048`. One run on
Windows 11 build 26220, AMD64 family 25 model 33, logical CPU 0, used
one Python process and no study calls. It restored its own prior affinity.
Twelve positive CPU increments all measured 15.625 ms. A separate 300 ms
busy control accrued 296.875 ms of charged process time. The local QPC
frequency was 10 MHz. The following are medians over seven rotations per
condition. The total elapsed time was approximately 1.609 seconds.

| Known workload | Process cycles | Thread cycles | Process CPU ms | Elapsed ms |
| --- | ---: | ---: | ---: | ---: |
| Empty loop | 122,524 | 116,075 | 0 | 0.0338 |
| 6,000 additions | 766,025 | 765,686 | 0 | 0.2285 |
| 60,000 additions | 5,985,318 | 5,992,446 | 0 | 1.8718 |
| 600,000 additions | 68,433,223 | 68,567,964 | 15.625 | 20.5335 |
| 50 ms sleep | 769,420 | 831,191 | 0 | 50.9332 |
| 60,000 additions plus sleep | 7,375,503 | 7,419,285 | 0 | 53.4566 |

All eleven checks passed. Fourteen nonempty, nonsleeping controls reported
positive cycles in both counters and zero charged process CPU. Sequential
instrument reads have nonzero overhead, and the empty loop is a useful
warning for very short calls. No overhead was subtracted. There is no
claim of statistical power or a causal measure of a DITS policy here.

Use [QueryProcessCycleTime](https://learn.microsoft.com/en-us/windows/win32/api/realtimeapiset/nf-realtimeapiset-queryprocesscycletime)
and [QueryThreadCycleTime](https://learn.microsoft.com/en-us/windows/win32/api/realtimeapiset/nf-realtimeapiset-querythreadcycletime)
for a high-resolution **CPU work diagnostic in cycles**. Both track work
during waits more appropriately than raw elapsed time in these controls.
Microsoft warns against converting thread cycles to elapsed time. A processor
frequency, nominal GHz or an empirical cycle-to-seconds factor cannot
establish the registered user-plus-kernel CPU metric. The thread and process
read intervals differ slightly. Never add them together.

## Proposed higher-resolution CPU duration method

For a separately approved offline host qualification, derive **scheduled
on-core time** using QPC-stamped context switches and interruption intervals.
This is a candidate measurement method requiring equivalence review.
Keep the existing charged CPU, empty-section, memory and wall records in
parallel. No system tracing, additional privilege or logger was used here.

1. On a dedicated isolated machine obtain separately authorized, bounded
   [Windows scheduler events](https://learn.microsoft.com/en-us/windows/win32/etw/cswitch)
   and DPC/ISR coverage on the pinned CPU. Require a [QPC clock](https://learn.microsoft.com/en-us/windows/win32/etw/wnode-header)
   and checked trace frequency. Record exact section markers in the same
   clock domain, guard events outside both edges, thread/process lifetimes,
   process trees and event-loss counters. Exclude unrelated metadata from
   the review extract. Treat raw traces as protected system information.
2. Resolve identities with lifetime keys before summing. Intersect each
   target thread's running intervals with the half-open section. Remove
   the **union** of overlapping interrupt and deferred-procedure intervals
   once. Never charge blocked waits, another process or the interval between
   parent and child merely because the wall clock advanced. Include all
   worker and helper threads for the full step and the worker for the
   matched selection section. Record separate totals by source.
3. Sum integer QPC ticks first. Convert that interval count using the
   recorded QPC frequency. Reject lost events, ambiguous ties, inconsistent
   switch chains, migrations, missing boundary coverage or unsynchronized
   markers. Unattributable intervals enlarge bounds and prevent a pass.
   Use [Windows CPU accounting guidance](https://learn.microsoft.com/en-us/windows-hardware/test/wpt/cpu-analysis)
   to challenge interrupt and kernel attribution. Context-switch occupancy
   and charged process time can have different semantics.
4. [The reference calculator](../../../../scripts/review_0004/residency.py)
   recovered 100, 0, 45, 74 and 5 on-core ticks from five known 100-tick
   traces for pure work, waiting, preemption, nested interruptions across a
   helper handoff and thread-ID reuse. The handoff splits 30 and 44.
   [Adversarial tests](../../../../scripts/review_0004/test_offline.py#L119)
   cover loss, holes, ordering, overlapping masks and 54 integer-window
   comparisons. These exercise reconstructed intervals only. No live
   ETW event decoder or logger is being certified.
5. Before proposing adoption, use excluded empty, addition, sleep, blocked
   IPC, helper-only, mixed and preempted controls. Bound marker skew,
   event loss, instrumentation bias, migration, observer effect, effective
   tick size and CPU attribution against charged user+system counters over
   long sections and an independent trace reader. Freeze the qualification
   criteria before collection. Demand agreement of discrete decisions.
   Preserve zero samples and failures. Obtain measurement and implementation
   review before any use in R01.

A 10 MHz QPC has 100 ns nominal units. Even under ideal conditions a section
below 1 µs cannot resolve ten such ticks. Marker cost and uncertainty can be
larger. Larger files may allow only one iteration. There is no assurance
that F will be decidable. No pooling, increasing the batch count, extending
the iteration formula, replacing CPU with elapsed time, smoothing away a
zero or relaxing the ten-tick requirement is authorized.
