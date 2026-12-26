# DITS research operator guide

**Maturity:** Experimental

Run from the DITS checkout in PowerShell with Git, stable Rust, Python 3.12.10
and Node for the independent audit. Use a private local account and trusted
checkout. State defaults to ignored research/.state/research.sqlite. For
separate storage put --state DIRECTORY before every subcommand. Use the same
directory for the worker and controls. Protect its ACL and backups.

This guide describes operator actions. The repository integration authorizes
offline checks only. Research execution remains disabled. The provider slot
is consumed and halted. Do not create a new slot or start a worker from CI.
See [acceptance](../../testing/research-engine-v1.md) and
[limitations](known-limitations.md).

## Install and verify

```powershell
python -m venv --without-pip research/.venv
$py = 'research/.venv/Scripts/python.exe'
& $py --version
cargo build --locked -p dits-core --example research_probe
cargo test --locked -p dits-core
& $py -E -m unittest discover -s research -v
& $py -I -m unittest discover -s research/release -v
node research/verify-evidence.mjs
& $py -I research/evidence/independent-review.py
```

The final check requires local history and the cached Rust 1.97.1 toolchain.
Use a clean build after any source change. The default Cargo target directory
is required. On Unix the interpreter path is research/.venv/bin/python.
The local worker and offline tests need no additional Python packages or API key. The tests use temporary local
approvals, mocked sources and real bounded Rust executions. The Node audit
reads checked-in evidence only.

## Run a bounded local study

Review the [budget policy](budget-policy.md) first. Only run the
approval line if authorizing these local limits. The local study commands below cannot start paid work.

```powershell
& $py -E research/engine.py literature
& $py -E research/engine.py budget --approve-local research/local.example.json
& $py -E research/engine.py priorities
& $py -E research/engine.py start next --priority 5
& $py -E research/engine.py worker --once
& $py -E research/engine.py status
```

Literature needs HTTPS to www.usenix.org and files.usenix.org. It fails closed
on changed metadata, a redirect or an unexpected PDF. Preserve the existing
cache and investigate changes manually. The worker reads only cached sources.
Use prefix, middle or suffix in place of next to select a location.
Priority is −100 to 100. Optional --due takes Unix UTC seconds.
Restarting an identical design returns its original ID. Substitute that ID
for 1 below. The controls are shown in valid sequence from a queued job.

```powershell
& $py -E research/engine.py pause 1
& $py -E research/engine.py resume 1
& $py -E research/engine.py stop 1
& $py -E research/engine.py resume 1
& $py -E research/engine.py worker
& $py -E research/engine.py report 1
& $py -E research/engine.py knowledge
& $py -E research/engine.py history
& $py -E research/engine.py usage
& $py -E research/engine.py export 1 research/.state/run-1.json
& $py -E research/engine.py reproduce research/.state/run-1.json
& $py -E research/engine.py emergency
```

The default worker drains due work. Check status and report after it exits.
A successful worker process can record a failed experiment. Use worker --listen
in an independent terminal or operator-managed service for future due work.
Use Ctrl+C for graceful shutdown after the active bounded checkpoint. For
immediate suspension issue emergency from a second terminal. This fences result
publication but does not kill a running probe. No listener is installed.

## Recovery and reproduction

Relaunch worker --listen after an unexpected exit. It can recover an abandoned
lease after 120 seconds. A one-shot invocation before expiry may find no work.
Inspect history for loss, retained reservations, corrected errors and failures.
Paused or stopped jobs require resume. Suspended jobs require sufficient
budget and explicit resume. After emergency reapprove first. Repeated failed
attempts are terminal. Retain the failure and investigate on a separate branch.
Stop workers before copying the entire state directory, including WAL and
shared memory. Restore into a separate private directory and check status.

### Archived insertion trials

For a read-only audit from this checkout use the [offline commands](../../../research/README.md#verify-offline).
The current core contains changes since the experiments. A direct full-engine
replay here must refuse the different source fingerprint. Never change the
envelope or disable that check.

For authorized full replay, use a **new** detached worktree at the execution
commit and an isolated state directory. From the integration root in PowerShell
with the pinned interpreter and dependencies already installed, prepare the
checkout and build its probe.

```powershell
$archive = (Resolve-Path research/evidence).Path
$python = (Resolve-Path research/.venv/Scripts/python.exe).Path
git worktree add --detach ../dits-v1-replay 5c71f67fda951135580bacc6f6517547d6e43352
Set-Location ../dits-v1-replay
cargo +1.91.1 build --frozen -p dits-core --example research_probe
```

Stop on any failed command. Verify the matching primary source and apply an
explicit local budget in that worktree as described above. Only an authorized
operator may retrieve literature. With those prerequisites satisfied, select
one of `insertion-1.json`, `insertion-2.json` or `insertion-3.json` and run

```powershell
& $python -E research/engine.py reproduce (Join-Path $archive 'insertion-1.json')
& $python -E research/engine.py emergency
```

The evidence files are stored after the originating commit. When using that
earlier checkout, pass the path to a retained copy. The same scientific sources
must match, with LF-normalized text. Inputs regenerate from seeds or the tracked
photo. Time, machine, job identifiers and mock advice may differ. A duplicate
replay returns its existing state. Never overwrite an export. A nonzero exit
requires inspection. No commands embedded in exported data are run.

## Review and incident response

After independent review, store the original signed document under operator
control. To attach a reference use review 1 PATH with a JSON object containing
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

The following commands are offline. They neither invoke a model nor enable
the worker. Run from the repository root after the setup above.

```powershell
& $py -I -m unittest discover -s research/release -v
& $py -I research/release/openai_check.py status
& $py -I research/release/openai_check.py stop
python -I research/evidence/independent-review.py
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
