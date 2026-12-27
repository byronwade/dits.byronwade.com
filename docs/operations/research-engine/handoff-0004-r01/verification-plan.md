# Offline technical checks for the R01 review

**DITS-INV-0004-R01-HANDOFF-01** · 2026-12-27 UTC · successor to
`DITS-INV-0004-R01-REVIEW-PREP-01` · [original receipt](../implementation-progress.md#private-custody-receipt-for-review-preparation).
Review branch base `ab15d96cb9617d3d4c113b60cc31225f66c6860d`, candidate
`24d9113e6a1c5fa54c3564714ce822dafddf474d`, [registration and input pins](../review-0004-r01/pins.json).
These are software checks and symbolic calculations. They grant no authority.
The earlier excluded measurements were visible before this plan. No inference
about the scientific effect or human independence will be made from these checks.

## Delimit the checks before collecting new diagnostic observations

| Check | Prediction and competing explanation | Required evidence and stop |
| --- | --- | --- |
| Lineage | The intersection follows from lengths and literal patterns. A control might contain an actual edited label. | Enumerate names, profiles, equality, prefix ancestry and altered positions algebraically. Stop on a disagreement with the six named lengths or control mapping. Never evaluate the byte generators. |
| CPU instrument | An early return can consume work well below one charged CPU tick. A broken cycle counter could also read zero or track sleep. | One finite native Windows check on the current interpreter. Measure process and thread cycles, charged CPU and QPC independently. See criteria below. No system profiler, other processes, alternate power scheme or requested privilege. |
| Time accounting | Reconstruct on-core duration with QPC-stamped switch events. Plain elapsed duration should fail under a wait, interruption or preemption. | Require exact integer ticks for constructed traces with known schedules, one helper, nested interruptions, waits and loss checks. A trace example is insufficient to qualify an operating system. |
| Schedule | Summing only child durations omits time charged by the supervisor. Fresh launches and verification may consume the parent window. | Check both full schedules and all non-timing phases from the existing excluded receipts. Keep every warm-up and repeat. Distinguish exact counts, scenarios, conditional bounds and unmeasured quantities. Stop on incomplete evidence. |
| Secondary calculations | Matching primary labels can coexist with an incorrect secondary result. | Independently derive from the retained **excluded** measurements and locks only. Integer, exact rational, key, count, selection and verdict equality are mandatory. Require finite binary64 and absolute error ≤ 1e−9 for the registered floating comparisons. Keep all discrepancies. No generation, training on new data, claim, promotion or adjustment to pass. |
| Recovery | A copy with the mirrored objects alone may be unrecoverable. | Use the sealed excluded evidence only. Verify a self-contained recovery set and test rejection of missing, altered and ambiguous material. No live database or original worktree fallback. A local exercise cannot certify physical independence. |
| Isolation | A connected device may pass superficial loopback checks. | Use read-only local evidence. Reject missing or adverse evidence. Test failure paths with invented host facts. No network probes, driver, firewall, account, adapter, route or production changes. |

### Native clock check

Run one single-threaded series of seven balanced rotations over an empty
loop, 6,000, 60,000 and 600,000 integer additions, a 50 ms sleep and
60,000 additions followed by that sleep. Use the exact triangular sums
as controls. Record all samples. Use an independent 0.30 s busy interval
and up to 12 positive process increments within two seconds to expose
coarse accounting. No random draws or adaptive repeats. Watchdog 15 s
inside the script, outer limit 30 s. Use only one logical processor for
the diagnostic and restore this process's original affinity.

Require monotonic counters, a positive process tick and at least ten
measured ticks of busy CPU. For **both** cycle counters, median work must
increase from empty through all three sizes, each larger nonempty size
must exceed the previous nonempty size by at least 3×, sleep must use less
than one tenth of the largest work median, and mixed cycles must be within
0.25× to 4× the 60,000-addition median. Both waiting medians must include
at least 40 ms of elapsed time. Require a nonempty positive-cycle sample
with a zero charged process CPU delta to demonstrate sub-tick sensitivity.
Keep the first run even on failure. These are engineering diagnostic
criteria only. They do not calibrate cycles into seconds or replace the
registered ten-tick rule. No registered input, selector, probe or runner
will be executed.

### Limits and custody

Use the [original excluded archive](../review-0004-r01/evidence.md#originals)
only after matching its outer digest. Use read-only data access, bound all
archive reads by its exact size/contents, and never extract operational
files into a checkout. Analysis scripts run as isolated Python processes
with one numerical thread and finite inputs. Limit each archive readback
to 180 seconds and 1 GiB working memory. Stop on missing data or an invalid
digest. Keep the artifacts and their checksums in the protected local
custody copy. Keep the first-reading materials and reviewer responses
separate from all diagnostics. No collection or sign-off by a human has
been assumed.
