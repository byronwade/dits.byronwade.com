# Full-scope runtime and recovery assessment

**Hold the schedule.** The current host has no demonstrated capacity margin for R01.
The earlier 34.93 h stress number used child durations. Accounting for the
rest of the supervised time pushes the two schedules alone to **37.84 h**.
Scaling all eleven phases gives **43 h 38 min 08 s** before any human
review, setup outside the supervisor, recovery or backup delay. These are
stress cases from the **excluded software rehearsal**, with no observed
scientific execution. They are neither predictions nor worst-case bounds.

## Frozen work

The [registration](../../../../research/experiments/adaptive-chunking/benchmark.md#timing-panel)
and [independent arithmetic](../../../../scripts/review_0004/planning.py#L54)
give 2,592 originals. There are 70,980 ordinary pairs, 1,632 T interventions
and 408 T unchanged controls, totaling **73,020** pairs. The registered
855,024 arm evaluations become **855,840** with the extra T controls.
The threshold checks add 192 unchanged cases. The original 27 V1 pairs
supply 54 arm checks and four deliberate corruptions. Keep all 12 arms,
77,376 locked decision rows and the independent calculations. Each
inference implementation needs 81 × 64,000 resamples with 409,600,000
root draws. A timing repeat cannot take the place of independent inference.

Ten timed roots × four lengths × (8 raw + 9 wrapped forecast-operation
combinations) give 680 scenarios. Each uses all 16 policies with one
warm-up and five measured batches, a fixed rotation and fresh processes.
Each schedule includes 10,880 warm-ups and 54,400 measured launches.
Together the two require **130,560 batch processes** and normally the
same number of fresh probe children. The supervised clock includes both.

The repeat rule is `min(256,max(1,ceil(8388608/(n+m))))`. The 30,720 raw
launches give 1,136,640 iterations per schedule and 403,828,849,920
logical pair bytes. The 34,560 wrapped launches require the as-yet
unavailable encoded lengths. The design alone bounds the total at
1,171,200–9,984,000 iterations **per schedule**, each with a separate
selector section. Retain every batch in its own right. The two reduced
software scenarios are raw, append-only, and use 256 iterations. Larger
inputs change the mix of overhead and work.

## Reconcile timing scope

For each excluded phase sum all 192 raw durations, including 32 warm-ups.
Require `duration = setup_and_exit + read + load + wall + selector_wall`.
The final residual is the full recorded supervised duration minus the sum
of the child durations. It includes unallocated supervision, sequencing,
sealing and other activity. It cannot be wholly attributed to a particular
component. [The archived observation](../../../../research/assisted/lab/timing.py#L216)
and [counter check](../../../../scripts/review_0004/planning.py#L84)
use that decomposition. Scale each summand by 65,280 / 192 = 340.

| Component, seconds after scaling | First | Repeat |
| --- | ---: | ---: |
| Setup and exit residual within the child interval | 57,795.66 | 38,087.87 |
| Input read and recovery | 325.04 | 229.03 |
| Fit load | 887.01 | 677.35 |
| End-to-end work | 16,028.39 | 10,396.54 |
| Separate selector | 748.19 | 560.97 |
| **Child duration subtotal** | **75,784.29** | **49,951.75** |
| Additional supervised time outside launches | 6,118.65 | 4,368.69 |
| **Supervised total before rounding** | **81,902.94** | **54,320.44** |

The two subtotals imply 21.05 + 13.88 h. The outside-launch residual adds
2.91 h. Never add the table's subtotals a second time. Setup includes
interpreter start, imports, validation, helper lifetime, profiling, IPC
and shutdown. It is not a measured opportunity to eliminate all that time.

## Eleven-phase stress case

One linear proxy per phase uses the count ratio below multiplied by
the corresponding archived completed attempt. This deliberately keeps
the smaller fixture's conditional mix. For each phase charge the ceiling
of the greater scaled wall and process-tree CPU seconds. Here elapsed
dominates. The [implementation](../../../../research/assisted/adaptive.py#L368)
uses this conservative rule even while blocked. The prior interrupted
inventory consumed another five charged seconds in its own **software**
ledger. It did not complete the panel. Contingencies are evaluated separately.

| Phase in dependency order | Scale unit | Excluded → full | Excluded supervisor s | Stress charge s |
| --- | --- | ---: | ---: | ---: |
| Inventory | Pairs incl. U | 830 → 73,020 | 37.093 | 3,264 |
| Controls | Cases incl. faults | 16 → 250 | 4.500 | 71 |
| Development | Arm rows | 2,676 → 561,600 | 31.063 | 6,520 |
| Prediction lock | Decision rows | 1,776 → 77,376 | 9.640 | 420 |
| Test | Arm rows | 4,128 → 187,200 | 78.687 | 3,569 |
| Transfer | Arm rows | 2,676 → 102,960 | 39.109 | 1,505 |
| Tail | Arm rows incl. U | 80 → 4,080 | 10.032 | 512 |
| Timing | Batch processes | 192 → 65,280 | 240.891 | 81,903 |
| Verification | Rechecked pairs | 830 → 73,020 | 45.437 | 3,998 |
| Replication | Batch processes | 192 → 65,280 | 159.766 | 54,321 |
| Adjudication | Repeat batches checked | 192 → 65,280 | 2.953 | 1,005 |

- **Primary** uses 102,767 charged seconds, exceeding 86,400 by 16,367.
  **Replication** uses 54,321 against its separately authorized 86,400.
  Spare repeat CPU cannot transfer to the first pass. T uses 512 under
  its nested 7,200 ceiling in this scenario only.
- The [predecessor check](../../../../research/assisted/adaptive.py#L75)
  requires verified replication before primary adjudication. The
  [original elapsed deadline](../../../../research/assisted/adaptive.py#L253)
  keeps running throughout the repeat and the intervening approvals.
  The 157,088-second chain exceeds 129,600 by **27,488 seconds**.
  Every signed expiry can impose a tighter constraint.
- The 20,864 seconds outside the two timing phases leave 65,536 primary
  charge seconds for the first timing schedule, about 1.004 s per launch
  all-in. Across both schedules the mean must stay at or below 0.833 s
  even with no outside time. These numbers are necessary conditions of
  this scenario. The original limits, whole-second rounding and each
  phase's residual budget still bind.
- The surrogate ignores variation with sizes and thresholds, a substituted
  calibration, the differing number of classes, fit dimensions, omissions,
  volume, CPU competition, cold device costs, database growth and the cost
  of a remote human decision. Verification also rechecks timing. Scaling
  it by pair count alone can understate that work. The two timing schedules
  used different observed machine conditions. Do not extrapolate a speedup
  from their difference. Do not add the original [9–18 h traversal
  estimate](../../../../research/experiments/adaptive-chunking/benchmark.md#resource-estimate-and-stop-rule)
  to the same work a second time.

## Preserve recovery capacity

The following is sensitivity analysis with **four hours** provisionally
set aside for all outside work. This is an engineering assumption for
review, not a new limit. One largest full early attempt costs 6,520
seconds in the proxy. All four together cost 10,275. Actual incomplete
attempts are charged from the ledger. A phase-specific signed cap can
prohibit a retry even when the overall pass would fit.

| Contingency | Primary seconds left for timing | Both schedules wall s left | Mean s/launch if symmetric | Reduction needed across both s |
| --- | ---: | ---: | ---: | ---: |
| Outside work only | 65,536 | 94,336 | 0.72255 | 41,888 |
| Plus one largest eligible attempt | 59,016 | 87,816 | 0.67261 | 48,408 |
| Plus every eligible early attempt once | 55,261 | 84,061 | 0.64385 | 52,163 |

If all the savings came from setup and exit, these reductions consume
43.69%, 50.49% and 54.40% of the current 95,883.53 s residual respectively.
Timing, replication and revealed holdouts have no retry. Only qualifying
transient pre-disclosure failures in the first four phases can use one
linked retry under [the original rule](../review-0004-r01/authorization.md#emergency-and-recovery-card).
Leave sufficient time for independent review, signatures, backups and
incident handling. Pause before a phase with no auditable fit. A pause
does not reset the clock.

## Capacity and improvements to evaluate

The largest excluded charged memory peak was 153,968,640 bytes in
verification. The phase-linear storage proxy gives 7,013,566,176 bytes
across completed attempts. Neither value is an upper bound. Running
at scale must fit one worker, one pinned physical core, 8 GiB RAM,
128 GiB local storage, T at 2 GiB RAM and 4 GiB scratch, and a separately
reserved backup. Preserve the [earlier memory and retention breakdown](../review-0004-r01/operations.md#resource-ledger-and-feasibility).
Measure peak RSS and committed bytes separately. Include ledger growth,
all 130,560 timing records, raw traces, progress markers, indices, WAL,
lossless recovery, failure closure and temporary data. Validate the
actual serialized sizes, allocation units and burst quota. Do not assume
a second independent 128 GiB allocation in the shared vault.

1. Before any authority window, stage signed dependencies, offline Python
   and native libraries locally, verify disk throughput, allowlists and
   monitoring with excluded material. Prepare separate reviewers and a
   realistic shift plan in advance. Each actual decision still requires
   its exact sealed predecessor. Do not predetermine a verdict.
2. Profile import, interpreter, native helper, repeated validation and
   shutdown costs **separately** on permitted non-study controls. Test
   reducing unrelated imports and precompiling pinned modules off the
   critical path in a separately reviewed candidate. Keep fresh processes,
   scope checks, one core, start order, allocator accounting and repeat.
   No worker pools, unrecorded warm-ups or reuse of stores.
3. Measure protected local NTFS and independently attached backup latency,
   ledger flushes, terminal writes and cold-read effects. Preserve each
   [work marker and verified unit](../../../../research/assisted/lab/runner.py#L75).
   Do not turn off synchronous writes, verification or endpoint security.
   Profile content-addressed duplicate checks without eliding verification.
4. A future separately permitted qualification should cover the smallest
   and largest permitted input/work ratios, worst trace growth and host
   load on excluded material. Replace every proxy with signed conservative
   phase estimates including human time and recovery. Reconcile the
   counters at each phase. If even the conservative schedule cannot fit,
   decline authorization and request a new reviewed disposition. No
   threshold, iteration, sample or approval change is part of this report.
