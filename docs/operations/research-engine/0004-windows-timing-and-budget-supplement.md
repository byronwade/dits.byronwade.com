# DITS-INV-0004 R01 — Windows Clock Resolution and Capacity Supplement

**Maturity:** Experimental

- **Event ID:** `DITS-INV-0004-R01-TIMING-NOTE-01`
- **Parent:** `DITS-INV-0004-R01-DRAFT-01`
- **Status:** Append-only engineering note for post-first-reading review
  (`approval: null`, `execution: disabled`)
- **Blinding notice:** Withhold from Reviewers A and B until both signed first
  readings are independently preserved by the custodian.

> This supplement modifies **zero** frozen files in `research/experiments/adaptive-chunking/`,
> `docs/operations/research-engine/review-0004-r01/`, or
> `docs/operations/research-engine/handoff-0004-r01/`. It supplies measured
> Windows clock-resolution facts and non-authoritative technical options for
> a possible future `DITS-INV-0004-R02` amendment if both independent reviewers
> and the custodian concur.

## 1. Local Win32 Clock Resolution Probe (2026-12-27)

Executed offline via standard-library Python `ctypes` against `kernel32.dll`
on the local workstation (no `research/assisted/` code, no panel data, no
provider calls):

- **OS / Architecture / Python:** `Windows-11-10.0.26220-SP0`, `AMD64`,
  CPython `3.12.10`
- **`QueryPerformanceFrequency`:** `10,000,000 Hz` (`100.0 ns` step)
- **`GetProcessTimes` user-time quantum:** `12/12` consecutive tick transitions
  measured exactly `15.625 ms` (`64 Hz` scheduler tick)
- **50 short CPU bursts (`40.1 us` median QPC duration):**
  - `GetProcessTimes` delta = `0` on **`50 / 50`** bursts (`100%` blind)
  - `QueryProcessCycleTime` delta > `0` on **`50 / 50`** bursts
    (`137,457` median cycles; calibrated at `3.345 GHz` over `100 ms`)

### Implication for the 20 Zero-CPU `C64` Selector Readings

The `20` zero-CPU observations documented in
[`handoff-0004-r01/timing.md`](handoff-0004-r01/timing.md) are fully consistent
with `GetProcessTimes`'s `15.625 ms` quantization masking sub-millisecond
selector execution. Switching the Windows timing harness in a separately
reviewed revision to record `QueryProcessCycleTime` (with explicit
64-bit `GetCurrentProcess.restype = c_void_p`) alongside `QueryPerformanceCounter`
wall timestamps resolves sub-microsecond work cleanly without altering any
FastCDC or selector algorithm. Keep `GetProcessTimes` recorded side by side
during qualification so prior and new records remain directly comparable.

## 2. Disposition Options for the 43 h 38 min Stress Proxy vs. 36 h Ceiling

Per [`handoff-0004-r01/schedule.md`](handoff-0004-r01/schedule.md), the
11-phase linear stress projection totals `157,088 s` (`43 h 38 min 08 s`)
against the `129,600 s` (`36 h`) elapsed deadline, and primary phases total
`102,767 s` against the `86,400 s` (`24 h`) primary cap:

| Component (scaled, 65,280 launches each) | First schedule (s) | Repeat schedule (s) |
| --- | ---: | ---: |
| Setup and exit residual inside child interval | `57,795.66` | `38,087.87` |
| End-to-end work | `16,028.39` | `10,396.54` |
| Input read, recovery, fit load, selector | `1,960.24` | `1,467.35` |
| Outside-launch supervisor residual | `6,118.65` | `4,368.69` |
| **Supervised total (before rounding)** | **`81,902.94`** | **`54,320.44`** |

Notice that **`95,883.53 s` (`61.0%`)** of the entire `157,088 s` chain is
per-launch **process setup and exit residual**, while actual end-to-end work
plus read/load/selector totals only `29,852.52 s` (`8.29 h`) across both full
schedules.

Three concrete, non-mutating options for Reviewers A and B to evaluate under
a future `DITS-INV-0004-R02` amendment (none enacted here):

1. **Option 1 — Offline Linux worker preserving all `130,560` launches:**
   Eliminates Win32 `CreateProcessW` + Python startup overhead and NTFS file
   flush jitter on a dedicated air-gapped Linux host. Measure actual excluded
   startup overhead on the target Linux host before locking a new deadline.
2. **Option 2 — Separate primary and repeat authority windows:**
   Retain all `130,560` fresh launches with zero sample reduction, but decouple
   the `24 h` primary window and `36 h` total elapsed clock across two
   independently signed custody windows (removing the `27,488 s` collision
   without dropping a single launch). Still requires reducing primary setup
   residual by `>= 16,367 s` (`28.3%` of `57,795.66 s`) to fit `86,400 s`.
3. **Option 3 — In-process pinned batch runner + separate spot-spawn audit:**
   Under a separately reviewed `R02` harness, execute measured iterations per
   `(scenario, policy)` without spawning a full Python interpreter for every
   setup/validation pass while preserving independent process isolation on a
   preregistered stratified audit subset. Must be formally rejected or
   accepted by both human reviewers before any change to `research/assisted/`.

## 3. Non-Claims

This supplement does not close the six dataset overlaps, the three numerical
conditioning discrepancies, physical backup recovery, or offline isolation
gates listed in [`handoff-0004-r01/README.md`](handoff-0004-r01/README.md).
No `DITS-INV-0004` panel run, model request, or spending occurred.
