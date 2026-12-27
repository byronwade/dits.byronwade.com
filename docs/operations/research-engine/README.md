# DITS research operator guide

**Maturity:** Experimental

This page covers the original V1 numerical worker. See the
[assisted operator](assisted.md) for private dashboard startup, signed
plans, the separate assisted ledger, OpenAI and Claude adapters, zero-API
0004 requirements, settlements and emergency stop. The two ledgers have
separate controls. Both are disabled for new work.

Run from the DITS checkout in PowerShell with Git, stable Rust, Python 3.12.10
and Node for the independent audit. Use a private local account and trusted
checkout. State defaults to ignored research/.state/research.sqlite. For
separate storage put --state DIRECTORY before every subcommand. Use the same
directory for the worker and controls. Protect its ACL and backups.

**Offline checks only.** Research execution remains disabled. The provider
slot is consumed and halted. Do not create a new slot or start a worker from
CI. See the [readiness assessment](readiness.md),
[acceptance](../../testing/research-engine-v1.md) and [limitations](known-limitations.md).

For urgent action use [emergency shutdown](#emergency-shutdown). For a
review use [findings and expenditure](#monitor-units-and-review-results)
or [historical reproduction](#archived-insertion-trials).

For website disclosures, use the [publication console](publication.md).
It works with research execution disabled. Running a trial or signing a
scientific decision never grants permission to publish.

## Install and verify

```powershell
if (-not (Test-Path research/.venv/Scripts/python.exe)) {
    python -m venv --without-pip research/.venv
}
$py = 'research/.venv/Scripts/python.exe'
if ((& $py --version) -ne 'Python 3.12.10') { throw 'Use Python 3.12.10' }
cargo build --frozen -p dits-core --example research_probe
cargo test --locked -p dits-core
& $py -E -m unittest discover -s research -v
& $py -I -m unittest discover -s research/release -v
node research/verify-evidence.mjs
& $py -I research/evidence/independent-review.py
```

Stop on a failed check. The frozen build requires cached locked crates. The
final check requires local history and the cached Rust 1.97.1 toolchain.
Use a clean build after any source change. The default Cargo target directory
is required. On Unix the interpreter path is research/.venv/bin/python.
The local worker and offline tests need no additional Python packages or API
key. The tests use temporary local approvals, mocked sources and real bounded
Rust executions. The Node audit
reads checked-in evidence only.

## Run a bounded local study

**Future authorization only.** V1 implements the [one-byte protocol](../../../research/experiments/byte-insertion.md).
All three positions already have [recorded outcomes](../../../research/evidence/README.md).
The [ten research questions](../../research/investigation-roadmap.md) are
proposals. The worker cannot run them. `start next` only selects a position
unknown to that database. A fresh database cannot tell whether the project
has already answered a question.

Require a documented reason to repeat a condition, the approved revision,
source and location, one named operator, local limits and a stopping rule.
For verification of a saved finding prefer [reproduction](#recovery-and-reproduction).
No command below grants an organizational spending allowance.

### Select one private state directory

Use PowerShell 7 from the reviewed checkout. Start with no provider credential
in the shell. Check `git status`, the interpreter, the built probe and the
[readiness report](readiness.md) first. Use the same absolute directory in
every terminal. This example names a future private directory. Substitute the
actual approved directory. Do not point it at the acceptance archive.

```powershell
$ErrorActionPreference = 'Stop'
$root = (git rev-parse --show-toplevel)
if ($LASTEXITCODE -ne 0) { throw 'Open the reviewed DITS checkout first' }
$py = (Resolve-Path "$root/research/.venv/Scripts/python.exe").Path
$engine = (Resolve-Path "$root/research/engine.py").Path
$state = Join-Path $root 'research/.state/authorized-v1'
function Invoke-DitsStudy {
    $lines = & $py -E $engine --state $state @args
    $exitCode = $LASTEXITCODE
    if ($exitCode -ne 0) {
        throw "DITS study command exited $exitCode. Inspect status and history."
    }
    ($lines -join [Environment]::NewLine) | ConvertFrom-Json -Depth 64
}
```

Check the directory before running anything. Even `status` initializes an
absent SQLite store. For a new study provision an empty, access-controlled
directory only after authorization. For recovery confirm the existing path
and `research.sqlite` first. Protect the directory and its WAL and SHM files.
Use the tracked envelopes for read-only inspection without opening a ledger.

```powershell
Invoke-DitsStudy status
Invoke-DitsStudy budget
Invoke-DitsStudy priorities
Invoke-DitsStudy history
```

The source cache belongs to the selected database. Only if its creation is
separately authorized, `Invoke-DitsStudy literature` contacts the USENIX
record and PDF. It checks citation metadata, response bounds and the pinned
paper digest. No model is involved. Stop on a mismatch. There is no CLI
import for an offline paper. If the source is uncached and access is
unavailable, use the read-only evidence checks. Never edit the database to
bypass verification.

### Apply one explicit local budget

The [budget policy](budget-policy.md) governs all six ceilings. This example
is deliberately smaller than `research/local.example.json`. It uses only
fixture advice and synthetic local units. With a cold advice cache the
planner reserves 2 and settles 1, nine solver checkpoints settle 9 in total,
and the reviewer must reserve 4 before settling 2. The peak commitment is 14
and the normal settled total is 12. An interrupted reservation can leave too
little for completion. These limits do not measure CPU time or dollars.

```powershell
$before = Invoke-DitsStudy status
if ($before.policy.enabled -or @($before.jobs).Count -ne 0) {
    throw 'Expected a disabled, unused study ledger. Inspect existing work first.'
}
$policy = Join-Path $state 'approved-local.json'
@'
{
  "enabled": true, "month": 14, "day": 14, "investigation": 14,
  "planner": 2, "solver": 9, "reviewer": 4,
  "models": {"planner": "mock-small", "reviewer": "mock-large"}
}
'@ | Out-File -LiteralPath $policy -Encoding ascii -NoClobber
Invoke-DitsStudy budget --approve-local $policy
Invoke-DitsStudy budget
```

Check every returned field. Stop on any error. Approval is stored in this
database until replaced or revoked. It has no job-count or wall-clock limit.
Use a single authorized job, a local deadline and `emergency` on exit.
Do not use another directory to evade limits.

### Enqueue and execute

Use this section only for an approved controlled repeat. Skip it for
`reproduce`, which submits and runs its own job. The following example uses
`suffix`. Replace it with the explicitly approved `prefix`, `middle` or
`suffix`. Priority ranges from −100 to 100. `--due` takes UTC Unix seconds,
with 0 meaning immediately eligible. An identical design can return its
original ID. Confirm the returned state and position before proceeding.

```powershell
$location = 'suffix'
$job = (Invoke-DitsStudy start $location --priority 5 --due 0).job
$queued = Invoke-DitsStudy status
if (@($queued.jobs).Count -ne 1 -or $queued.jobs[0].id -ne $job -or
    $queued.jobs[0].location -ne $location -or $queued.jobs[0].state -ne 'queued') {
    Invoke-DitsStudy emergency
    throw 'Unexpected study queue'
}
Invoke-DitsStudy worker --once
Invoke-DitsStudy status
```

`start` persists a plan. The worker is a separate process. `worker --once`
tries at most one eligible checkpoint across the queue. It can report zero
steps when nothing is due or affordable. Use `Invoke-DitsStudy worker` for
a finite, unattended drain of **all due jobs** only after checking the queue.
It exits on idle. A successful exit can still mean a failed or suspended job.
The persistent listener is outside this procedure. Nothing requires Codex.

To finish the approved job without a listener, use a finite drain while the
deadline and remaining allowance still permit it. This closes the local
approval even on errors. Use the pause and resume example before this step
if you need to interrupt work.

```powershell
try {
    $current = Invoke-DitsStudy status
    if (-not $current.policy.enabled -or @($current.jobs).Count -ne 1 -or
        $current.jobs[0].id -ne $job -or $current.jobs[0].state -ne 'queued') {
        throw 'Check the approval, queue and job state'
    }
    Invoke-DitsStudy worker
    Invoke-DitsStudy status
} finally {
    Invoke-DitsStudy emergency
}
```

### Pause, resume and stop

From a second terminal repeat the state selection block, then get the actual
job number from `Invoke-DitsStudy status`. Set `$job` to that integer.
For a queued job the following is a valid control exercise.

```powershell
Invoke-DitsStudy pause $job
Invoke-DitsStudy status
Invoke-DitsStudy resume $job
Invoke-DitsStudy stop $job
Invoke-DitsStudy status
```

Pause applies to queued or running jobs. Stop also accepts paused or suspended
jobs. Both invalidate an active claim. Stopping retains the job, evidence and
costs. `Invoke-DitsStudy resume $job` requeues a paused, stopped or suspended
job when an approval is present. It does not start a process. Inspect the
budget and due time before resuming. Completed and failed jobs are terminal.

### Monitor units and review results

```powershell
$bill = Invoke-DitsStudy usage
$bill.entries | Format-Table job, role, at, model, reserved, actual
$committed = 0L
foreach ($entry in $bill.entries) {
    if ($null -eq $entry.actual) { $committed += $entry.reserved }
    else { $committed += $entry.actual }
}
[pscustomobject]@{
    LedgerUnits = $committed
    ProviderRequests = $bill.provider_requests
    Unit = $bill.unit
}
Invoke-DitsStudy history
$report = Invoke-DitsStudy report $job
$report | Select-Object state, classification
$report.checkpoints | Select-Object -Last 1
Invoke-DitsStudy knowledge
```

This total spans the entire ledger. Apply the UTC and per-job or role
filters in the budget policy for individual remaining limits. Unsettled
charges count at the full reservation. Fixture tokens are synthetic. The
worker reports zero provider requests. For the separate, consumed provider
slot see [offline status](#v1-provider-check-and-reconciliation).

A completed investigation has 11 verified checkpoints. Check the method,
nine paired records including the separate photo, final arithmetic audit,
uncertainty, counterexamples, external challenges and current classification.
Use `history` to check errors and retained reservations. Export only a
complete job to a new private file. The export contains the original finding.
Keep later challenges and review documents alongside it.

```powershell
if ($report.state -ne 'complete' -or $report.checkpoints.Count -ne 11) {
    throw 'Inspect the incomplete investigation'
}
$out = Join-Path $state ("job-$job-" + [guid]::NewGuid().ToString('N') + '.json')
$receipt = Invoke-DitsStudy export $job $out
$receipt.sha256
```

The receipt is the SHA-256 of canonical manifest JSON inside the envelope.
A raw file digest covers different bytes. A second export to the same path
is refused. Back up the file and preserve the original revision.

### Emergency shutdown

At the deadline, on completion, on any unexpected event or before leaving an
approved ledger unattended, revoke the local policy. Use a separate shell
with the same state selection if a worker is busy.

```powershell
Invoke-DitsStudy emergency
$after = Invoke-DitsStudy status
if ($after.policy.enabled -or ($after.jobs | Where-Object state -In 'queued','running')) {
    throw 'Check the state path and active processes immediately'
}
Invoke-DitsStudy usage
```

This suspends queued and running jobs, fences late results and retains
charges. It cannot kill a running probe or recall a sent request. Ctrl+C
requests worker exit after the active checkpoint. Stop any existing listener
explicitly and confirm process exit. Every database has its own policy. For
the separate verification slot the offline stop command is shown below.

## Recovery and reproduction

After a crash check `status`, `usage` and `history`. A running claim can be
reclaimed after its 120-second lease expires. With valid remaining approval
and a single eligible job use `Invoke-DitsStudy worker --once` to recover
and verify the checkpoint count. The two-attempt limit includes lost claims.
Stale results cannot replace a checkpoint. A suspended job needs sufficient
budget and explicit resume. After an emergency, check the original limits
and all outstanding reservations. Only with fresh approval reapply the
reviewed file with `Invoke-DitsStudy budget --approve-local $policy`, then
resume the same job. Preserve failed work for review. Never clear the ledger.
Stop all workers before backing up state, including sidecars. Restore into a
separate protected directory and verify state before acting.

To reproduce a matching export, use an authorized ledger with the verified
source cache, an independently reviewed local allowance, and the recorded
source fingerprint. Do not use `start` first. Set `$out` to the full path of
the retained export. `reproduce` runs immediately until terminal or blocked.

```powershell
try {
    $replica = Invoke-DitsStudy reproduce $out
    Invoke-DitsStudy report $replica.job
} finally {
    Invoke-DitsStudy emergency
}
```

A completed duplicate returns the existing job. An incomplete replay exits 1.
Use `status` and `history` to inspect it. Invalid commands or inputs can exit 2.
Never treat a replay as an independent scientific sample.

### Archived insertion trials

Use the [offline audit](../../../research/README.md#verify-offline) first.
A full replay here must reject the changed core fingerprint. Do not edit an
envelope, copy a different binary over the probe or disable the source check.

For an authorized full replay use an unused detached worktree at the original
execution commit. From the current root, after defining the PowerShell helper
above, retain the current interpreter and the original envelope path. The
historical revision predates the evidence files.

```powershell
$out = (Resolve-Path research/evidence/insertion-1.json).Path
$revision = '5c71f67fda951135580bacc6f6517547d6e43352'
$replayRoot = Join-Path $root 'target/readiness/replay-src'
git worktree add --detach $replayRoot $revision
if ($LASTEXITCODE -ne 0) { throw 'Use a new worktree path' }
Set-Location -LiteralPath $replayRoot
if ((git rev-parse HEAD) -ne $revision) { throw 'Wrong execution revision' }
if ((rustc --version) -notlike 'rustc 1.91.1 *') { throw 'Select recorded Rust first' }
cargo build --frozen -p dits-core --example research_probe
if ($LASTEXITCODE -ne 0) { throw 'Probe build failed' }
$engine = (Resolve-Path 'research/engine.py').Path
$state = Join-Path $root 'research/.state/authorized-replay'
```

Use `insertion-2.json` or `insertion-3.json` instead for a different approved
replay. Keep the active directory and its backups private. Verify the source
cache, apply the reviewed limits and run the `reproduce` block above with
these paths. The helper uses the current `$engine` and `$state`. Do not issue
`start` for a replay. Switch back to the integration checkout only after
revocation and backup, then reset the helper paths. Do not discard a worktree
containing private state or exports.

The comparator matches controls, raw cases except elapsed time, metrics, final
finding and numerical audit. Machine details, advice, job links and timings
can differ. No command embedded in an export is executed.

## Review and incident response

After independent review, store the original signed document under operator
control. To attach a reference use `Invoke-DitsStudy review $job $reviewPath` with
a JSON file at `$reviewPath` containing
reviewer (SHA-256 of reviewer identifier), review_sha256 (document digest),
experiment_sha256 (export envelope's sha256 field), and outcome (supports,
disputes or inconclusive). Use lowercase hexadecimal digests. Verify the
reviewer, independence, signature and document outside the engine. A reference
is an operator assertion. Challenges propagate to linked local replications.
Inspect knowledge for current classifications and report for original evidence.

On unexpected charges, suspected tampering, inconsistent results or a changed
dependency, issue emergency, stop listeners, preserve evidence and inspect
history and usage. Never paste keys or raw environment dumps into reports.
The separate one-shot provider verification is locked. See [limitations](known-limitations.md).

## V1 provider check and reconciliation

The owner authorized exactly one GPT-5.4 mini generation. It completed at
2026-12-26 18:31:36 UTC. **Do not repeat it.** The fixed provider ledger
is halted. The research worker is separate and remains disabled. No grant
expiry or additional spending allowance was supplied. See the
[redacted observation](../../../research/evidence/provider-check.json).

The following commands are offline. They do not invoke a model or enable
the worker. Run from the original repository root after the setup above.
Confirm the fixed ledger exists before reading it. The adapter initializes
an absent file. Never substitute a new ledger for the consumed slot.

```powershell
& $py -I -m unittest discover -s research/release -v
if (-not (Test-Path -LiteralPath 'research/.state/v1-provider.sqlite')) {
    throw 'Locate the original halted ledger'
}
& $py -I research/release/openai_check.py status
& $py -I research/release/openai_check.py stop
& $py -I research/evidence/independent-review.py
```

The last command requires Rust 1.97.1 and cached dependencies. See the
[independent review](../../../research/evidence/independent-review.md).
The provider check uses HTTPS to api.openai.com, the existing application
environment key and explicit organization and project headers. It makes
no changes to desktop authentication. The metadata command can list
models and check permissions without inference. Set OPENAI_ORG_ID and
OPENAI_PROJECT_ID to the owner-confirmed identifiers for scoped checks.
Never supply a key as a command argument. The ordinary key cannot read
project administration or Costs on this account. Do not replace it with
an administrator credential.

The one-shot verification used a private approval in research/.state,
an exclusive SQLite slot, a free exact input count and a 32-token output
cap. The owner verified eligibility for the mini snapshot, standard rates,
no overages and a one-cent total ceiling. The local approval window was
ten minutes. It does not establish the provider grant expiry. The status
command shows the original ceiling, maximum reservation, observed tokens,
rate-based cost and any provider settlement, all amounts in USD nanodollars.
The slot cannot be reused even after a failure or successful reconciliation.
Stop blocks future dispatch and cannot recall an already sent request.
Preserve research/.state/v1-provider.sqlite with restricted access.
Never remove the ledger or change working copies to bypass the limit.

For reconciliation, the owner should use the
[Costs export](https://help.openai.com/en/articles/10478918-reviewing-api-usage-and-costs)
filtered to DITS-Research, date, model and the isolated request. Confirm
whether unrelated spend, rounding or credit offsets obscure the amount.
Use only an independently established gross metered USD amount before grant
offsets. Convert exactly to integer nanodollars by multiplying by 10^9.
Do not enter a local estimate, a rounded zero or a pooled project total.
Once the exact isolated amount is established, run the following offline
command with that integer in $providerNanodollars.

```powershell
& $py -I research/release/openai_check.py reconcile $providerNanodollars
& $py -I research/release/openai_check.py status
```

A mismatch persists as disputed and requires investigation. Matching
settlement does not authorize another request. If isolation is unavailable,
keep the gate open and obtain a provider-confirmed breakdown. Never send
credentials, account exports containing unrelated costs or a raw error log.
