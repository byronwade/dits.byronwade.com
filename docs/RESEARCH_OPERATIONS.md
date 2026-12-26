# DITS research operator guide

**Maturity:** Experimental

Run from the DITS checkout in PowerShell with Git, stable Rust, Python 3.12.10
and Node for the independent audit. Use a private local account and trusted
checkout. State defaults to ignored research/.state/research.sqlite. For
separate storage put --state DIRECTORY before every subcommand. Use the same
directory for the worker and controls. Protect its ACL and backups.

## Install and verify

```powershell
python -m venv --without-pip research/.venv
$py = 'research/.venv/Scripts/python.exe'
& $py --version
cargo build --locked -p dits-core --example research_probe
cargo test --locked -p dits-core
& $py -E -m unittest discover -s research -v
node research/verify-evidence.mjs
& $py -E research/engine.py status
```

Use a clean build after any source change. The default Cargo target directory
is required. On Unix the interpreter path is research/.venv/bin/python.
No Python packages or API key are needed. The tests use temporary local
approvals, mocked sources and real bounded Rust executions. The Node audit
reads checked-in evidence only.

## Run a bounded local study

Review the [budget policy](RESEARCH_BUDGET_POLICY.md) first. Only run the
approval line if authorizing these local limits. No command enables paid work.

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

For a fresh replay, check out the recorded commit, build the probe, retrieve
literature, approve a local policy and run one command, for example

```powershell
& $py -E research/engine.py reproduce research/evidence/insertion-1.json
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
The live integration is unavailable. See [limitations](KNOWN_LIMITATIONS.md).
