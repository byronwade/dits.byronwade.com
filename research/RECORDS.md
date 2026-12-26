# Permanent DITS research record

This policy applies to every DITS investigation, round, attempt, result,
reproduction and conclusion, including negative findings and abandoned
approaches. Keep the scientific history recoverable locally without a chat,
network service, API key or live research database. The [index](index.jsonl)
locates the durable records. The [existing engine](README.md) remains the
owner of V1 operational state. A catalog entry never schedules work.

## Find a record

From a local checkout, use Git or PowerShell 7. These queries do not run
the worker or create a database.

```powershell
git grep -in -e 'suffix' -e 'rejected' -- research/index.jsonl
$events = Get-Content -LiteralPath research/index.jsonl -Encoding utf8 |
    ForEach-Object { $_ | ConvertFrom-Json -Depth 64 }
$events | Format-Table id, kind, status, title
$events | Where-Object { $_.investigations -contains 'DITS-INV-0003' }
$events | Where-Object { $_.parents -contains 'DITS-INV-0003-R01' }
git log --follow -- research/index.jsonl
```

| Investigation | First round and interpretation |
| --- | --- |
| `DITS-INV-0001` | [Prefix](evidence/insertion-1.json), accepted on its finite panel. [Replay](evidence/replay-1.json) is a child of this result. |
| `DITS-INV-0002` | [Middle](evidence/insertion-2.json), accepted on its finite panel. |
| `DITS-INV-0003` | [Suffix](evidence/insertion-3.json), rejected, including the contrary photo. Preserve [review and limitations](evidence/independent-review.md). |
| `DITS-INV-0004` | [Adaptive selection](experiments/adaptive-chunking/README.md), draft awaiting independent review. No approval or result. |

The first three IDs map the existing investigations without changing their
original job numbers, canonical manifest hashes or archived classifications.
The index distinguishes the earlier prefix prototype, recorded failure
exercises, other reproductions, supporting benchmarks, internal critiques
and later independent computational checks. A reproduction adds evidence
about a result. It adds no new independent sample to that result.

## Register before work

1. Search by question, method, predecessor, inputs and rejected alternatives.
   Reserve a new permanent ID `DITS-INV-NNNN` and first round `-R01` in an
   isolated Git commit before work. Check the shared index for collisions.
   Never renumber, reuse or silently replace a reserved ID, even after
   cancellation. Use a new round number for a scientifically distinct
   follow-up to the same question. Give each experiment, configuration,
   attempt, checkpoint series, verification and decision a stable ID.
   Keep the local mapping from private ledger and job IDs to these IDs.
2. Preserve the **verbatim original question**, motivation, scope, hypotheses,
   nulls, competing explanations, assumptions, derivations, priors, falsifiers,
   objectives and unresolved issues. Link relevant predecessor rounds and
   name the missing evidence or reason for repetition. Keep the exact source
   documents with authors, title, publisher, date, stable identifier,
   retrieval time, license, hashes, verification, scope and claim links.
3. Freeze the reviewed protocol and every approval by revision and digest.
   Record reviewer, date, dissent, host, budget, limits, splits, stopping
   rules, predictions, analysis and tolerances before the corresponding
   observations. An amendment preserves the old version, diff, rationale,
   exposure to data, authority and applicability. Obtain fresh review before
   changed conditions. Keep retrospective analysis exploratory.
4. Commit a reproducibility manifest and exact offline commands for every
   executable experiment. Record the complete clean DITS commit, toolchain,
   packages, solvers, locks, build flags, hardware, seeds, precision, initial
   and boundary conditions, input bytes, transformations and commands.
   Keep actual parameters and resource use per attempt. Until a replay
   command, verified local inputs and offline dependencies exist, a proposal
   stays blocked. The new [draft schema](experiments/adaptive-chunking/review.md#manifest-specification)
   applies only to its proposed round. Existing V1 envelopes keep their
   original format and checksum rules.
5. Preserve raw outputs, intermediate records, processed results, timing,
   validation, checkpoints, exceptions and failed or partial work as they
   occur. Keep the command, input, exit status, recorded cause, proposed and
   applied correction, verification and outcome. Each retry is a separate
   attempt. Snapshot stopped or failed ledgers even when export is unavailable.
   Never silently rerun a missing or contradictory sample.
6. Append the final decision per claim, supporting and contrary evidence,
   uncertainty, limitations, negative findings, unresolved questions and
   dependencies. Keep independent verification and adversarial reviews,
   including disagreements and limits on independence. Link a challenge to
   the original record. Mark dependent conclusions for reassessment in new
   events. Preserve the old conclusion, citations and raw observations.
   [Product review](../docs/development/contributing.md#research-to-product)
   remains a separate decision.

## Index contract

Use one UTF-8 JSON object per line, no blank rows. Store small, reviewed
metadata in Git. Add lines only. Use a fresh unique `id` for every event.
`investigations` lists all affected IDs. `parents` contains exact earlier
event IDs and forms an acyclic graph, including relevant cross-study links.
`kind`, `status`, `title` and `recorded` describe the event and when it was
cataloged. Keep the original observation time in the evidence. For a new
round use its ID for the first registration. Later events name it in
`round` or `parents`. Use typed events for approval, experiment, failure,
correction, replication, contradiction, review and conclusion. Use empty
investigation lists only for context such as pre-engine benchmark collections.

Include the search terms, decision or pending state and `artifacts`.
Every artifact specifies a locator, `sha256:<hex>` ID, identical lower-case
`sha256`, byte count, provenance and access class. For Git include the
full commit and exact path. Digest the **blob bytes** at that commit, even
on a CRLF checkout. For a V1 envelope also preserve `manifest_sha256`
over the inner canonical JSON. To follow a private artifact use the
archive-relative locator, stable version and restricted custody register.
A local SQL cell or archive member also needs the parent artifact and
unambiguous member identifier. Never use a live path as identity.

Before accepting an index update, compare all preceding lines byte for byte
with the parent, verify uniqueness, parent order, Git objects, sizes, digests
and private receipts. Resolve concurrent appends by preserving both chains.
Reject a changed earlier line, stale pointer, absent receipt or exposed secret.
Use a new event for a correction or a change of access location. Copy every
approved record and its evidence into the local recovery set. The Git commit
adding a record can be found with `git log -S '<event ID>' -- research/index.jsonl`.
These are archival procedures. The existing V1 worker has no automatic index
writer or new experiment type.

## Storage, checkpoints and recovery

- Track code, small redistributable data, definitions, sources' metadata,
  manifests, scientific documentation and reviewed validation records in Git.
  Store complete private originals and large or generated artifacts under
  access control outside Git. Never put credentials, signed links, provider
  databases or personal paths in a scientific export. Record custody,
  attribution, retention rights, version, exact length, SHA-256 and provenance
  for every object. If local retention is prohibited, the input is ineligible
  for a new reproducibility claim.
- Write new paths exclusively, verify content before referencing it and
  make sealed copies read-only. A repeat reference may reuse identical,
  verified bytes. Never overwrite a blob, old result, archive or review.
  Preserve the initial plan and every attempt even when a run fails. Back
  up SQLite with a consistent SQLite backup or quiesce the worker and retain
  the database and necessary sidecars together. Check integrity and event
  counts. Do not activate an archived policy, lease or budget on restore.
- Keep the full Git ancestry in a verified local bundle and retain local
  inputs, recoverable toolchains, lockfiles and dependency caches. Reserve
  capacity for a second protected offline copy on separate media before new
  execution. Record both custody receipts and test recovery without network
  access or an active worker. Recheck after each new round and migration.
  A checksum detects a change. Independent custody protects against loss.
- Restore to a **new** private directory. Check receipts first, then Git
  objects, the full index graph, per-run catalogs, local artifact hashes and
  SQLite integrity. Open snapshot databases read-only with no worker. Check
  events, checkpoints, reviews and negative outcomes against the sealed
  exports. Reconstruct a claim from the archived question through all linked
  evidence and dissent. Preserve any discrepancy before considering a replay.

### Local recovery set

The first private snapshot lives under ignored
`research/artifacts/dits-history-20261226-01/`. Access is restricted to the
local owner and Windows SYSTEM. Its `receipt.json` lists sealed filenames,
byte lengths, SHA-256, origins and the bundle commit. Retain the receipt
digest separately with the custody copy. The bundle is made after the index
commit, so its hash belongs in the private receipt. Keep protected media
and the Git checkout separate when moving or cleaning this workspace.

The five ledger backups cover 14 historical jobs and 134 checkpoints.
`acceptance.sqlite` has the four archived terminal jobs, cached publisher
page and paper. `supplement.json` identifies the early prefix attempt and
replay, clean and release reproductions, deliberate validation failure,
bounded correction and terminal timeout records. Their local job numbers
belong to separate databases. Inspect each in place as archival evidence
only. The pre-commit prototype reports a Git revision that lacks its
uncommitted worker. The export survives, but exact code recovery for that
prototype is unverified. The [pre-engine baseline](../docs/research/baseline.md)
also identifies historical gaps. Do not infer missing experiments, grants,
approvals or failed-run logs from later summaries.

Use PowerShell 7 from the root to check the trusted receipt and restore
source without contacting a remote. On another machine substitute the
protected directory holding the same receipt and files. Compare the
receipt digest to the independently retained value before using its paths.

```powershell
$archive = (Resolve-Path 'research/artifacts/dits-history-20261226-01').Path
$receipt = Join-Path $archive 'receipt.json'
Get-FileHash -Algorithm SHA256 -LiteralPath $receipt
$catalog = Get-Content -LiteralPath $receipt -Raw | ConvertFrom-Json
foreach ($item in $catalog.files) {
    if ($item.locator -notmatch '^[A-Za-z0-9_-]+[.][A-Za-z0-9]+$') { throw 'Bad name' }
    $path = Join-Path $archive $item.locator
    if ((Get-Item -LiteralPath $path).Length -ne $item.bytes -or
        (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $item.sha256) {
        throw "Archive mismatch in $($item.locator)"
    }
}
$bundle = Join-Path $archive 'source.bundle'
$new = Join-Path $archive ('restore-' + [guid]::NewGuid().ToString('N'))
if (Test-Path -LiteralPath $new) { throw 'Use an unused destination' }
git init -q $new
if ($LASTEXITCODE) { throw 'Cannot prepare recovery directory' }
git -C $new bundle verify $bundle
if ($LASTEXITCODE) { throw 'Bundle verification failed' }
git -C $new fetch --no-tags $bundle HEAD
if ($LASTEXITCODE) { throw 'Bundle import failed' }
if ((git -C $new rev-parse FETCH_HEAD) -ne $catalog.git_commit) { throw 'Wrong tip' }
git -C $new checkout --detach $catalog.git_commit
if ($LASTEXITCODE) { throw 'Checkout failed' }
```

The local Rust cache `v1-cargo-cache.zip` contains 356 verified archives
and sparse registry records from the historical lockfile. Its
`inventory.json` lists the 31 archives absent from this machine. Restore
the checked ZIP to an empty private directory and point `CARGO_HOME` at
that directory only in the offline replay shell if needed. Keep the recorded
local compiler, OS build tools, Python and Node available separately. The
snapshot is a scientific record, with no portable OS image, guarantee of
an offline build on a different target or verified second physical copy.

## Historical reproduction

The following are instructions for **separately authorized** verification.
They are never part of reading the index. Use a trusted local checkout with
network access disabled, no provider credentials, Python 3.12.10, Node,
the recorded Rust tools and cached locks. Use a new state and output path
for each bounded attempt. Preserve every result, including disagreements.

| Original | Reproduction input |
| --- | --- |
| `DITS-INV-0001-R01` | `research/evidence/insertion-1.json` |
| `DITS-INV-0002-R01` | `research/evidence/insertion-2.json` |
| `DITS-INV-0003-R01` | `research/evidence/insertion-3.json` |
| `DITS-INV-0001-R02` | `research/evidence/replay-1.json` |

The two separate checks below cover all four envelopes. The first audits
saved traces. The second rebuilds the pinned core using cached Rust 1.97.1.
See the [independent procedure](evidence/independent-review.md).

```powershell
node research/verify-evidence.mjs
python -I research/evidence/independent-review.py
```

For a full worker replay follow [archived insertion trials](../docs/operations/research-engine/README.md#archived-insertion-trials).
Select the approved envelope above for `$out`. Retain the helper, `$py`
and original checkout path. Use Rust 1.91.1 and the original detached
`5c71f67fda951135580bacc6f6517547d6e43352` source. After its frozen probe
build create the fresh, private, empty `$state` directory. Keep `$archive`
at the verified recovery set. The worker has no CLI cache import. This
offline preparation uses the [fault fixture's verification path](test_fault_record.py)
to supply only the archived page and paper to the original source validator.
It cannot grant a budget. Do not run `literature` for this replay.

```powershell
$cache = Join-Path $archive 'acceptance.sqlite'
if ((Get-Item -LiteralPath $cache).Length -ne 1425408 -or
    (Get-FileHash -LiteralPath $cache).Hash -ne '4e7cea94f5a7d91dfcdc0adffe84c42f672fd7e35bfffb5d3876bb50f4cd6313') {
    throw 'Unexpected cache'
}
@'
from pathlib import Path
import sqlite3, sys
from unittest.mock import patch
sys.path.insert(0, str(Path('research').resolve()))
import ledger, science, worker
src, dst = map(Path, sys.argv[1:])
if not dst.is_dir() or any(dst.iterdir()):
    raise RuntimeError('Require an empty private replay directory')
cache = sqlite3.connect(src.resolve().as_uri() + '?mode=ro&immutable=1', uri=True)
try:
    page, = cache.execute('SELECT body FROM sources').fetchone()
    pdf, = cache.execute('SELECT body FROM papers WHERE sha=?', (science.PAPER,)).fetchone()
finally:
    cache.close()
citation = science.verify_source(page)
science.verify_paper(pdf)
db = ledger.connect(dst / 'research.sqlite')
try:
    with patch.object(science, 'retrieve', return_value=(citation, page, pdf)):
        worker.store_source(db)
finally:
    db.close()
'@ | & $py -I - $cache $state
if ($LASTEXITCODE) { throw 'Offline source preparation failed' }
```

Only after separate authorization apply the [one-job local budget](../docs/operations/research-engine/README.md#apply-one-explicit-local-budget).
Use the guide's `Invoke-DitsStudy` helper with the historical engine
and the verified new state. Preserve the new export alongside its parent.

```powershell
try {
    $replica = Invoke-DitsStudy reproduce $out
    if ($replica.state -ne 'complete') { throw 'Preserve incomplete attempt' }
    Invoke-DitsStudy report $replica.job
    $dest = Join-Path $state ('replica-' + [guid]::NewGuid().ToString('N') + '.json')
    Invoke-DitsStudy export $replica.job $dest
} finally {
    Invoke-DitsStudy emergency
}
```

For the two [FastCDC benchmark cases](evidence/fastcdc-benchmark.json)
run the first command below at `5c71f67f`. For the [fault exercise](evidence/faults.json)
use a separate protected checkout at `477bf1217e802fec5a2dc526bc865a0924ad3d89`
where the fixture was committed, with the same probe source, a fresh frozen
probe build and the verified `$cache`. The fixture enables its own local
test allowance and revokes it on exit. Run only the approved exercise.

```powershell
cargo test --frozen -p dits --release --test benchmarks -- bench_fastcdc_ --ignored --nocapture --test-threads=1
$dest = Join-Path $archive ('fault-replay-' + [guid]::NewGuid().ToString('N') + '.json')
& $py -E research/test_fault_record.py $cache $dest
```

Historical product [benchmarks](../benchmarks/README.md) and
[comparative workloads](../benchmarks/comparative/README.md) have their
own commands. Use a disposable detached copy because those runners can
write new public summaries. The [media record](../benchmarks/media/evidence/Research-record.md)
and associated ZIP preserve the available evidence. A missing original
command or licensed input remains a historical limitation. No provider
verification, billing event or synthetic model response is a scientific
trial to rerun. The [next study](experiments/adaptive-chunking/README.md)
is a proposal and has no executable entry point.
