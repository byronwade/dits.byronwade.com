# Physical restore and offline host qualification

**Q10 remains open.** The local drill recovered the sealed software
example using a portable kit. Nobody disconnected the primary storage.
No separate backup device, restore host, isolation, human witness,
production recovery or execution authority has been established.

## What the local drill tested

On 2026-12-27 the custodian copy was split into `portable-tools`,
`software-backup` and an empty private practice directory. Only the
four pinned files and an offline interpreter are needed to stage and
check the excluded ledger. The arithmetic checks additionally require
the pinned numerical environment. The [stager](../../../../scripts/review_0004/stage_restore.py)
verifies the archive before reading its single named ledger member. It
rejects linked or nested locations and nonempty scratch, writes a new
exclusive file, flushes it and checks the digest. It never activates it.

The [reader](../../../../scripts/review_0004/recovery.py#L118) opens only
the pinned, closed snapshot with no sidecars, using read-only immutable
SQLite, untrusted schema, query-only mode and in-memory temporary storage.
It checks integrity and foreign keys, compares identities and outcomes and
rehashes the ledger on close. [A process-local guard](../../../../scripts/review_0004/recovery.py#L188)
rejects unexpected Python file opens, database connections, enumeration,
subprocesses and socket fallback during the standalone reader's data step.
It cannot observe every native access or replace OS enforcement.

| Evidence | Observed on the local software copy |
| --- | --- |
| Immutable input | Four [SHA-256 pins](../../../../scripts/review_0004/recovery.py#L19), 11,544 ZIP members and 5,758 primary/mirror object pairs matched. |
| Ledger | 6,848,512 bytes, `15418e37542ed5e9e1027b910d1eaabc8dd4b3f76bfb37a186633da50bcc2c15`. Integrity OK, no foreign key errors. |
| Completeness | 11 jobs, 12 attempts and outcomes, interrupted first inventory and 11 completed phases, 11 software checkpoints, 163 units, 4,269 work-log entries, 11,736 cases and four recorded control faults. These are separate from the 134 historical checkpoints. |
| Failures | A deliberate second stage into the occupied scratch failed, exit 1. The restored bytes were unchanged. [18 unit checks](../../../../scripts/review_0004/test_offline.py) passed, including absent or ambiguous inputs, bad objects and malformed compression. |
| Arithmetic | Portable [secondary readback](calculations.md) returned exit 2 with three condition alerts. No package or deployment approval follows from recovering the bytes. |
| Host | Windows PowerShell 5.1 and PowerShell 7 each produced 40 expected synthetic decisions. The real development host at 07:21:22 UTC returned **2, HOLD**. Nine up adapters including hidden interfaces, a default route, nonlocal TCP and permissive firewall evidence prevent certification. Only the inspection process had provider variables stripped. No system-wide secret check can be inferred. |

The earlier [host inventory](../review-0004-r01/operations.md#host-evidence-and-unresolved-controls)
reported one up **physical** adapter. This screen includes hidden and
virtual interfaces. Both found an active route. The checkout volume then
had 53.25 GiB free, below the 128 GiB maximum request. Neither the two
other candidate volumes nor an external backup has been qualified.

## Gate 1 · Construct a physically separate recovery test

The following steps are for an independently supervised **future** drill
using the excluded rehearsal only. No reviewer needs to run code to form a
first opinion. Do not copy research signing keys, live accounts, passwords,
private worktrees or active ledgers onto the drill media.

1. Under dual custody, verify the private distribution index against its
   separate receipt. Verify the raw file inventory against that index.
   Transfer only `software-backup` (receipt, members, result and excluded
   software ZIP), `portable-tools`, the approved offline runtime, its locks
   and a separate authenticated list of exact digests to protected media.
   Use original bytes. Do not extract arbitrary ZIP paths. Validate tool
   hashes before running anything. The four-file check requires only the
   standard library of the pinned Python. Retain the immutable originals.
2. Assign an independent witness, restore operator, source device, offline
   backup and a third clean recovery destination. Trace each volume through
   partitions to the [physical disk](https://learn.microsoft.com/en-us/powershell/module/storage/get-disk)
   and verify actual devices, media custody, controllers, VM parents,
   pooled storage, power and common failure domains. Two drive letters,
   mounted images or distinct OS disk numbers do not prove independence.
   Retain stable identifiers and evidence privately. Record ACLs, usable
   quotas, encryption and the ability to unlock without the original host.
3. Use a clean offline recovery machine with the primary computer powered
   off and its media physically unavailable. Require witnessed disconnect,
   no mounts, remote shares, credentials, caches, prior copies, fallback
   paths, redirection or sync. Attach the verified backup read-only.
   Require independent device and access logs before and after. Set up
   separate protected scratch, local temporary space and a new evidence
   directory on the recovery machine. Check Gate 2 before and after.
4. Run the following **software-only** steps on verified absolute local
   paths supplied by the custodian. `$kit` is the root of the separate
   media. `$scratch` is a new empty private directory outside the kit.
   `$python` is the absolute path of the verified local CPython 3.12.10
   interpreter on the clean host. Use a separately enforced 180 s and
   1 GiB working limit per tool with one numerical thread. The commands
   themselves do not enforce OS resource limits. Retain exact outputs,
   exit codes, monitor log, elapsed time and observer signatures.

```powershell
$ErrorActionPreference = 'Stop'
$tools = Join-Path $kit 'portable-tools'
$backup = Join-Path $kit 'software-backup'
$restored = Join-Path $scratch 'excluded-ledger'
$ledger = Join-Path $restored 'assisted.sqlite'
$expected = '15418e37542ed5e9e1027b910d1eaabc8dd4b3f76bfb37a186633da50bcc2c15'
& $python -B -I -X utf8 (Join-Path $tools 'stage_restore.py') --backup $backup --scratch $scratch
if ($LASTEXITCODE) { throw 'Preserve failed restore' }
if ((Get-FileHash -LiteralPath $ledger -Algorithm SHA256).Hash -ne $expected) { throw 'Ledger mismatch' }
& $python -B -I -X utf8 (Join-Path $tools 'recovery.py') --backup $backup --snapshot $restored
if ($LASTEXITCODE) { throw 'Quarantine failed integrity check' }
if ((Get-FileHash -LiteralPath $ledger -Algorithm SHA256).Hash -ne $expected) { throw 'Ledger changed' }
& $python -B -I -X utf8 (Join-Path $tools 'test_offline.py')
if ($LASTEXITCODE) { throw 'Software control failure' }
```

5. Compare every result with the table above. Check media digests again,
   confirm the restored tree contains only the expected ledger, and
   preserve the full verified object archive. No user or service may
   supply files from the primary. Using a **separate disposable copy**,
   withhold one pinned file. Require rejection with no usable restore.
   Reject every unexplained open, changed byte, extra ledger sidecar,
   access to the primary or missing observation. Keep failed runs.
6. To compare the arithmetic under the same limits with NumPy 2.5.3
   and threadpoolctl 3.6.0 present, run the optional verification below. Exit 2
   only reproduces the current hold if the full JSON, scope, three field
   names, counts and decisions agree. An argument error, missing report,
   changed alert list or different finding needs its own record.

```powershell
& $python -B -I -X utf8 (Join-Path $tools 'readback.py') --backup $backup --snapshot $restored
$diagnosticExit = $LASTEXITCODE
if ($diagnosticExit -ne 2) { throw 'Changed diagnostic outcome, retain and review' }
```

7. Seal the evidence independently. Record authority for the drill,
   device chain, UTC, loss scenario, inventory cut, duration, data loss
   relative to that cut, version, receipt digests, isolation evidence,
   failed controls, unexpected reads, witness and signed disposition.
   Protect the recovery copy. Never point a running worker at the drill.

## Gate 2 · Offline execution procedure

This procedure qualifies the host without launching an investigation.
Use a dedicated local account and trusted observer. Do not attempt to
isolate the current development machine from a remote session.

- Before the window verify the clean image, registered source tree,
  signed custody package, offline tools, dependency and binary hashes,
  clocks, single-core binding, private storage, quotas, read separation
  and shutdown controls. Verify [the complete capacity assessment](schedule.md).
  No AI credentials, provider accounts, online updates, remote control,
  telemetry, network time, cloud sync, signers' keys or automatic tasks.
  Require independent media-transfer and clock-drift records.
- Physically remove networking including wired LAN, radios, tethering,
  out-of-band management and alternate USB adapters. Verify hidden and
  virtual adapters, Wi-Fi, Bluetooth, VPNs, bridges, forwarding, WWAN,
  host or guest networking and external controllers. Seal ports. Confirm
  fail-closed network controls covering all accounts, protocols, inbound
  and outbound traffic, including child processes. Use a dedicated image
  with approved effective policy. Check [rule precedence](https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/rules).
  Inventory effective allowances, IPsec, application exceptions, listeners
  and DNS paths. No external connectivity probe is required or permitted.
- Verify OS evidence locally. The [screen](../../../../scripts/review_0004/host-screen.ps1)
  reads [adapters](https://learn.microsoft.com/en-us/powershell/module/netadapter/get-netadapter),
  addresses, interfaces, [routes](https://learn.microsoft.com/en-us/powershell/module/nettcpip/get-netroute),
  TCP and firewall facts. Keep output private. Run a separate process to
  retain exit status, under verified execution policy, with no bypass.

```powershell
$screen = Join-Path $tools 'host-screen.ps1'
powershell.exe -NoProfile -NonInteractive -File $screen -SelfTest
if ($LASTEXITCODE) { throw 'Invalid host screen' }
powershell.exe -NoProfile -NonInteractive -File $screen
$screenExit = $LASTEXITCODE
if ($screenExit -ne 3) { throw 'Host held or evidence incomplete' }
```

- Exit 2 is a hold, 4 an incomplete inspection, 3 **witness still
  required**. Only self-test returns 0. Inspect the JSON and the complete
  OS evidence. A clean instant, absent process environment names or a
  default-deny checkbox cannot certify the host. Check datagrams, other
  network compartments, non-IP paths, tunnels, saved credentials, changes
  between samples and tamper protection separately. Explicit allow entries
  trigger a conservative hold even when their effective reach is uncertain.
- Require independently retained continuous device, firewall, network,
  access and process-tree logs throughout the window. Recheck after each
  boot, device or account change, before any new phase, on interruption
  and at close. Witness and sign UTC, host image and policy digests,
  adapter and physical inspection, evidence locations, tool versions,
  storage checks, revocation test and any missing coverage. Test response
  to simulated monitor loss on excluded material before requesting access.
- On any isolation loss, evidence gap, leak or resource risk, deny the
  next transition. For a later authorized running job the operator follows
  the [emergency and recovery card](../review-0004-r01/authorization.md#emergency-and-recovery-card),
  verifies no surviving helper, preserves both stores and accounts for all
  time and exposure. No automatic resume. No live control command was
  used here.

## Evidence still required for an operational backup

The mirror alone omits the authority ledger. In a separate future
qualification, preserve a controlled consistent cut of trust, decisions,
attempts, units, checkpoints, outcomes, access records, incident history,
usage, work log, all referenced objects, source bundles, dependencies and
evidence. Check both stores and record the last durable transaction and
all ledger/object links. Demonstrate recovery of a representative full
backup, including interruption and terminal evidence, in an empty
environment. Verify with both original and independent readers. Never
resurrect authorization, waive a charge or re-expose held-out data.

Use [SQLite's backup interface](https://www.sqlite.org/backup.html) at
a controlled boundary. Preserve consistent [WAL state](https://www.sqlite.org/wal.html)
and sidecars. Never copy a live main file alone. The
[immutable URI](https://www.sqlite.org/uri.html) used here is valid only
for the separately verified closed copy. The software helper deliberately
refuses other ledgers. No live backup location is commissioned.
