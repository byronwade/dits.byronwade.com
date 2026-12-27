# Operational assessment · Hold the Windows host

The host supports inspecting the source and existing software receipts.
It has no clearance for a scientific phase. This assessment combines
read-only host observations with arithmetic on the design and existing
**excluded** counters. No timing calibration, study data or new rehearsal
was run. None of the following changes the registered gates.

## Clock resolution

The [registration](../../../../research/experiments/adaptive-chunking/benchmark.md#timing-panel)
requires summed user and kernel CPU, independent wall duration, and at least
ten ticks for a resolved section. Windows [GetProcessTimes](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes)
expresses times in 100 ns units. Effective increments must be checked
separately. A high-resolution [elapsed clock](https://learn.microsoft.com/en-us/windows/win32/sysinfo/acquiring-high-resolution-time-stamps)
cannot supply missing CPU information.

`lab/timing.py:98–126,146–214` in [research/assisted](../../../../research/assisted/__init__.py)
takes the largest of nominal resolution, helper resolution and the smallest
of six positive process increments. It measures harness and helper CPU
for the full step and harness CPU for the selector. The bound is ±4 ticks
or ±2 ticks respectively with a zero floor. The excluded host recorded
15.625 ms per tick, hence **156.25 ms per accumulated section**. This
threshold applies before dividing by iterations. Zero ticks is unresolved.

| Reopened counters from the excluded archive | Timing | Repeat |
| --- | ---: | ---: |
| Warm-ups / measured batches, all policies | 32 / 160 | 32 / 160 |
| Measured batches with at least one short section | 159 | 160 |
| C64 with resolved end-to-end CPU / 10 | 7 | 3 |
| C64 with resolved selection CPU / 10 | 0 | 0 |
| Full with resolved end-to-end CPU / 10 | 8 | 3 |
| Full with resolved selection CPU / 10 | 1 | 0 |
| Full selector observed range, ms | 62.5–156.25 | 78.125–109.375 |
| F from the existing software receipts | Inconclusive | Inconclusive |

C64 returns a constant at `lab/timing.py:60–65`. All 20 measured C64
selector deltas were zero. Both implementations require the two sections
to resolve for the Full and C64 rows, then every measured repeat and
scenario (`timing.py:205–209,235–241,258–268,315–327` and
`timecheck.py:62–75,99–124` inside `lab/`). This also makes resolution of
the constant C64 selector a prerequisite even though the explicit overhead
ratio uses only Full selection and C64 end-to-end CPU. It is a potentially
decisive measurement problem. The entire 159/160 and 160/160 counts
alone are not the gating subset. Independently check the actual two
policies and obtain a signed interpretation before accepting feasibility.

**Disposition.** Keep F unresolved on the current evidence. Demand evidence
that a quiet, offline host can distinguish these CPU sections with the
registered iteration rule. Any later host qualification must be separately
permitted and confined to excluded materials. Keep all batches, warm-ups
and bounds. No pooling short measurements across batches, extending
iterations, changing clocks to wall time or treating short constants as free.
If F remains unanswerable, the reviewers can decline or request a new
reviewed method before data access.

## Resource ledger and feasibility

All sizes below are binary units. The registered
[estimate and stop rule](../../../../research/experiments/adaptive-chunking/benchmark.md#resource-estimate-and-stop-rule)
is a planning assumption. No full-scale runtime or working set has been
measured.

| Quantity | Arithmetic and interpretation |
| --- | --- |
| Primary traversal | 1,810,367,824 latent bytes × 65 pairs plus 18,624,304 media bytes × 34 pairs, multiplied by 12 and an assumed 2.5 source lengths per pair, gives 3.228 TiB before T. Native direct-only files make the 34-count conservative. Confirm every length assumption, particularly PNG R and wrapped edits. |
| Timed traversal | 65,280 launches × assumed 30 MiB ≈ 1.868 TiB per schedule. The design's three traversals of 5.1 TiB at 250–500 MiB/s imply 8.91–17.83 hours excluding extra costs. These are logical traffic estimates. |
| Inference | 81 × 64,000 = 5,184,000 resamples per implementation. 64,000 × (80 + 80 × 79) = 409,600,000 root-index draws each. Draws are shared across contrasts. Both implementations incur work. An 8,192,000-byte binary64 score array and its ordering storage are only part of peak memory. |
| Fit and screening | A 6,480 × 155 binary64 matrix alone is 8,035,200 bytes. Additional copies, QR workspaces, held Python objects and the in-memory sets of aligned block digests in `lab/inventory.py:47–91` persist. Include all historical screening inputs. No reliable full peak follows from matrix size. |
| Working set | Two unwrapped Large copies alone occupy just over 24 MiB. At peak count revised bytes, decoded buffers, stores, multiple traces, verifier records, serialized shards, SQLite, process tree, OS and closeout. The input limit is 32 MiB per frame and the artifact limit is 384 MiB per object. Neither bounds total RAM. |
| Retention | Raw generated lengths, native files and T prefixes total 1,929,262,208 logical bytes before wrapped sources, deltas, R payloads, compressed cut catalogs, decisions and duplicates. Reserve SQLite plus WAL, work log, indexes, interrupted writes, manifests, mirrored objects, independent pass, temporary space and cold recovery sets. |

The supervisor charges the ceiling of the larger of supervised elapsed
time and process-tree CPU per attempt (`adaptive.py:368–375`). It stops
near the lesser of the two remaining time limits. Even if a pass spent
every core second on the timing panel it could average only
**86,400/65,280 = 1.32353 seconds per launch**. Inventory, fitting,
verification, review and preservation cost additional time.

| Fixture time, all 192 batches in each schedule | Timing | Repeat |
| --- | ---: | ---: |
| Median setup and exit, s | 0.830306 | 0.525553 |
| Mean setup and exit, s | 0.885350 | 0.583454 |
| Mean process duration, s | 1.160911 | 0.765192 |
| Arithmetic setup-only scenario, 65,280 × mean | 16.05 h | 10.58 h |
| Arithmetic duration scenario, 65,280 × mean | 21.05 h | 13.88 h |

**These extrapolations are stress scenarios, not forecasts.** Each
multiplies a small fixture mean by the launch count. Different input
sizes, host load, mirrored storage and security controls may move either
number substantially. Duration already includes setup. Do not add setup to
duration or blindly add overlapping throughput estimates.

The replication gets separate CPU and wall accounting. However,
`adaptive.py:75–88,245–272` and `lab/registration.py:28–29` require
replication before adjudication. The original pass's 36-hour deadline keeps
advancing while the repeat and all human decisions occur. Together the
duration scenarios take **34.93 hours**, leaving about **1.07 hours** for
everything else before primary adjudication. A signed schedule must include
all predecessor reviews and closeout within those windows. Treat capacity as
unproven. Do not start in the hope that gates can be relaxed mid-run.

## Host evidence and unresolved controls

Read-only local inspection at 2026-12-27 06:41:32–06:42:02 UTC found
Windows 10.0.26220, 16 reported CPU cores, 32 logical processors,
63.91 GiB visible memory and about 8.47 GiB free. The inspection shell
was unpinned, power mode balanced. No conclusion about dedicated core
availability, background load, thermal state or worker isolation follows.
The checkout volume had **53.25 GiB free**. No research backup variable
was set in the inspected scopes. One physical adapter was up, a default
route existed and no active-policy firewall profile reported explicit
default outbound blocking. No connection attempt was made. A sandbox,
loopback binding or missing credentials cannot certify isolation.

Two other healthy writable NTFS fixed volumes reported 357 GiB and
4,147 GiB free on different Windows disk numbers. Drive letters and a
**proposed only** layout are in the private custodian copy. No new volume
was mounted, provisioned, written or selected. The existing vault checks
a different `st_dev`, available free space and canonical external path
(`lab/registration.py:165–174,220–236`). Different volumes may share a
physical device. The rehearsal deliberately mirrored to the same volume.

### Conditions for a future signed host report

1. Use a dedicated local host and single isolated physical core. Map the
   logical affinity and keep its sibling idle. Pin tools, trusted paths,
   OS, BIOS/power configuration, one numerical thread, wall-clock source
   and UTC window. Record competing load, temperatures and frequency where
   available. Reject a host without sufficient idle RAM and reserved disk.
2. Account for process-tree committed memory, resident pages and user plus
   kernel CPU independently. Windows [job time](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_basic_limit_information)
   limits user mode. [Job memory](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_extended_limit_information)
   limits commitment. `lab/resources.py:31–133` and `adaptive.py:378–433`
   add sampled RSS, CPU, deadlines, one logical affinity and kill on close.
   A 100 ms polling interval can miss short peaks. The sum of two process
   high-water marks in `lab/timing.py:200` need not be simultaneous.
   Obtain host-level limits and an independent record of overshoot and
   accounting outside the child, including supervision and closeout.
3. Before generation, bound lossless retention for *each* phase and for
   the whole pass. Count distinct artifact writes at
   `4,096 × (ceil(bytes/4,096)+1)` plus the actual ledger, WAL, sidecars,
   intake, temporary writes, workspace, failure/closeout allowance and a
   consistent backup. `lab/archive.py:139–157`, `lab/runner.py:40,75–105`
   and `adaptive.py:435–446,477–519` are accounting checks. The 16 MiB
   terminal reserve and charged deltas are not a filesystem quota. Include
   the SQLite work log and independently reserve space for backup and
   restoration. The shared vault still checks 128 GiB less occupied bytes
   when dispatching replication. Never presume an extra 128 GiB on top.
4. Trace [partitions](https://learn.microsoft.com/en-us/powershell/module/storage/get-partition?view=windowsserver2025-ps)
   to [physical storage](https://learn.microsoft.com/en-us/powershell/module/storage/get-disk?view=windowsserver2025-ps).
   Confirm separate underlying devices and failure domains, including
   virtualization or pooled storage, controller, power loss and common
   access risk. Have a second person check stable device identities privately.
   Verify encryption, named ACLs, quotas, local paths outside synced folders,
   backup availability and a disconnected recovery generation. Record a
   successful restore independent of the primary device. Stop if any proof
   is absent.
5. Disconnect external network paths on the future host under separate
   authority. Verify wired, wireless, virtual adapters, routes, sharing,
   forwarding, proxies, firewall policy, listeners, sync, telemetry, remote
   access and credential absence from the worker. Keep middleware offline.
   Require logged deny-by-default enforcement, an independent witness and a
   fail-closed loss-of-isolation response. Check the Python supervisor,
   children and Rust binaries. The private loopback console supplies no
   network enforcement. Keep private signing devices off the worker.
6. Have the custodian demonstrate separate access for originals, edits,
   labels, locked predictions, inference and the verifier. Assess what the
   actual operator, archive reader and backup operator can access. Record
   access and deny the phase if the embargo is procedural in name only.

## Recovery and shutdown

The [authorization sheet](authorization.md#emergency-and-recovery-card)
gives exact future commands. Verify the following before any signature.

- The archived excluded attempt demonstrates interruption, recovery from
  one verified unit, four expected faults, a clean read-only check and
  a same-machine offline restore. Earlier evidence covers stale authority,
  corrupt mirror references and a killed child. None certifies the target
  deployment, disk loss or power loss.
- The object mirror alone omits the SQLite authority and job state.
  Preserve the trust ledger, decisions, jobs, attempts, units, checkpoints,
  work log, outcomes, events, custody, source bundle, dependencies and both
  object trees. Take a [consistent SQLite snapshot](https://sqlite.org/backup.html)
  into a new protected location at a controlled boundary. Reconcile
  committed [WAL state](https://sqlite.org/wal.html#the_wal_file). Never
  copy a running database file in isolation or discard sidecars.
- On an isolated restore with no running supervisor or network, compare
  receipt sizes and digests, run read-only SQLite integrity checks and
  reconcile all IDs, outcomes, approvals, ledger totals, units and partial
  results. Verify the source in an empty repository and check every sealed
  attempt against both stores. Keep `PROGRAMDATA` available for Windows
  OpenSSH. Record any restore failure. Never promote a stale snapshot into
  a new authority or reissue a consumed holdout.
