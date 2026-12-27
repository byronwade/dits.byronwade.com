# DITS-INV-0004 execution and verification record

**Maturity:** Experimental

**Disposition** Independent approval pending. No generation, measurement,
pilot, spending, automatic continuation or publication is authorized.
The [registration](../../../research/experiments/adaptive-chunking/README.md)
and its five companions are preserved at
`9eef2d70628dfb9e20697a27f6422641ff2ac70a`. This engineering record adds
no scientific observation and supersedes no historical finding.

See the [final excluded regression](#final-excluded-regression) for
the measured resources, verification results, evidence locations
and remaining conditions for independent approval.

## Implementation record

- Baseline `b66b471b9b7d38b3aa9614dde09e508aca1d5768` had a separate
  `research.assisted` queue, adaptive laboratory modules and a serial
  `adaptive_probe` example. The historical V1 worker continues to implement
  only the earlier insertion rounds. Its controls and outputs are independent.
- The audit identified an unseparated implementation decision, shared
  verification calculations, incomplete checks on panel membership and no
  integrated demonstration of all eleven phases. Work stays on the private
  operator surface and in the experimental laboratory. No change to production
  chunking, repository formats, frozen registration or public reports.
- Verification uses only off-design software fixtures with isolated temporary
  authority. Those artifacts have zero scientific standing. A human verdict,
  disclosure permission and authorization to execute are separate decisions.
- First checkpoint. The assisted control and custody modules require a fifth
  key for implementation approval and revalidate signed predecessor evidence.
  The operator approval tab exposes that decision only for offline phases.
  The laboratory now checks exact family and edit membership and opens a
  separate original-only projection for prediction. Twenty-eight custody
  and runtime tests and ten allocation and laboratory tests passed. Counts
  are registration arithmetic alone. Full workflow verification remains
  separate from these component checks.
- Second checkpoint. Separate arithmetic for P, S, C, T and G now lives
  in the laboratory verifier. Fifteen allocation, checker and laboratory
  tests passed, including all 64,000 resampling draws on an invented number
  table with a disjoint seed. Three resource tests passed, including kernel
  denial of a 96 MiB request under a 64 MiB limit. A first termination test
  expected a nonzero Windows exit status. The corrected test observes a
  live child, closure of the job, prompt exit and no completion marker.
  The isolated Rust example checked all twelve configurations on a software
  marker. The append-only work log, interrupted unit capture and excluded
  walkthrough were then exercised through the real private operator.

## Scope and procedure

Use the [full operating instructions](assisted.md#dits-inv-0004-offline-preparation)
and [first execution checklist](investigation-0004-checklist.md). These
commands inspect the registration without enrollment, data generation or
a launch. Run in Windows PowerShell with the pinned interpreter.

```powershell
Set-Location -LiteralPath 'C:\Dev\dits\.worktrees\dits-ai-research'
git status --short --branch
git rev-parse HEAD
git diff --exit-code 9eef2d70628dfb9e20697a27f6422641ff2ac70a -- research/experiments/adaptive-chunking
python -B -E -m research.assisted preflight
python -B -E -m research.assisted status
python -B -E -m research.assisted dossier inventory
```

The [operator](../../../apps/web/src/operator/index.tsx) shows the draft,
stage order, separate decisions, verified unit and case counts, active job,
attempt receipts, clock charges and resource totals. It starts read-only
with `npm.cmd --workspace apps/web run operator`. Only the private loopback
service can accept authenticated controls. The public portal cannot start
a job. A plan always requires a signed offline intake. Neither console mode
nor a software test can supply real review decisions.

| Scope | Implementation and evidence |
| --- | --- |
| Paired arms | [Serial probe](../../../packages/dits-core/examples/adaptive_probe.rs) uses all six reviewed FastCDC constructors and matched 4, 8, 16, 64, 256 and 1,024 KiB grids. Each side retains the stream hash, owned chunks and ordered references. A separate byte reader compares the other CDC interface and arithmetic grids. |
| Generation | [Corpus](../../../research/assisted/lab/corpus.py) and [inventory](../../../research/assisted/lab/inventory.py) cover raw, wrapped and native media, declared roots, tail prefixes, byte edits, unchanged controls, stream and PNG re-encoding. The full plan counts 2,592 original representations, 70,980 main pairs, 1,632 T interventions and 408 T controls. These are configuration counts. |
| Separation | Membership, source rights, parent digests, exact collisions and near-duplicate flags precede labels. Development and Validation use separate families. The fit and original-only prediction index must be sealed before Test, Large, Mixed or Media scoring. T is separate. The verifier seals its own fit and predictions before reading withheld cases. Public recipes still require real custodial isolation and an access audit. |
| Independent checks | [Second reader](../../../research/assisted/lab/independent.py), [verifier](../../../research/assisted/lab/reviewer.py), [paired inference](../../../research/assisted/lab/recheck.py) and [clock checker](../../../research/assisted/lab/timecheck.py) reconstruct tables, QR refits, decisions, transfers, bootstrap indices, timing schedules and omission gates. Exact verdicts and the frozen numerical tolerance apply. CDC, hashing, host libraries and archive transport are shared dependencies. |
| Durability | The private SQLite ledger has immutable attempts, units, partial work and outcomes. Each launch seals the original plan, signatures and command before releasing the worker. Catalogs, raw cuts, choice locks, edits, clocks and terminal dispositions reference objects by SHA-256 in two stores. The [read-only checker](../../../research/assisted/lab/audit.py) checks the original plan and outcome, authority, checkpoint chain, mirrored bytes, revision deltas, catalog identity and charges. A disconnected human verifier retains the right to dispute a result. |
| Limits | [Windows Job Object](../../../research/assisted/lab/resources.py) monitors one CPU and the process tree. Peak committed bytes and sampled RSS are separate. The supervisor charges elapsed seconds conservatively, keeps 16 MiB of the storage allowance for terminal records and checks cumulative limits. Physical disk quotas and network isolation require a provisioned offline host. The repeat has its own authority and cap. |

The clock checker retains six positive CPU increments and the declared
clock resolutions. It uses the larger of the declared resolutions and
the smallest observed positive increment. A short section retains its
bounds and leaves the gate unresolved. See the documented units for
[Windows process counters](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes)
and the [Job Object limits](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_extended_limit_information).
Setup, loading, reconstruction, decision overhead and process peaks are
distinguished. The Python size diagnostics cover live containers and owned
payloads. They omit allocator overhead. The raw catalog carries trace size
and per-pair coverage, including failures and censoring.

## Software-only integration tests

The [walkthrough](../../../research/assisted/fixtures/walkthrough.py)
creates a fresh excluded ID, an empty ledger and temporary SSH signers.
It drives the actual console handler, queue, child processes, Rust binaries,
artifact writer and verifier. A distinct namespace, non-study roots, sizes,
media, source receipts and control bytes replace registered data. The
fixture supplies two timing scenarios and two roots per test class.
The same-volume copy is a test double for separate backup storage.
Credential inheritance, registered draws and outbound model transport
are prohibited. Live intake rejects the reserved `excluded-` prefix.
No signed fixture can authorize research.

To reproduce the software test on its exact clean revision, provision the
offline Python dependencies from the operator guide. Each invocation
creates a separate directory under `target\excluded-inv0004`. Keep it
local. Do not import its objects into custody or the research index.

```powershell
cargo +1.97.1 build --frozen -p dits-core --no-default-features --release --example adaptive_probe --example research_probe
if ($LASTEXITCODE) { throw 'Missing or mismatched probe build' }
python -B -E -m research.assisted.fixtures.walkthrough
if ($LASTEXITCODE) { throw 'Preserve the failed fixture for review' }
$fixture = Read-Host 'Excluded ID printed on the PASS line'
python -B -E -m research.assisted.fixtures.walkthrough --verify $fixture
```

The last command opens an existing excluded ledger read-only. A new test
has fresh signing keys, timestamps and host measurements. Compare the
validated identities, counts, decisions and numerical tolerances. Whole
run hashes describe a particular retained attempt.

### First integrated check

Commit `5e2a4c653b0075c677914e06b7c212b7f6bf285d` passed eleven phases
in twelve attempts. Excluded ID `15a72cecc3bca01d1ecb884af00254d0` has
`result.json` SHA-256 `a79f4034eb7e184a532acb76ea441487243104855dcb6176264f0073fff06fee`.
The read-only recovery check reopened 11,736 case records and 159 units.
The injected interruption was retained. A new linked attempt recovered
from the first verified inventory unit. Four deliberate corruption failures
survived. The alternate reader checked 830 paired observations. Largest
numerical discrepancy was 6.11 × 10⁻¹⁵. Both timing schedules completed.
The timing gate was inconclusive.

This rehearsal exposed short CPU intervals, asymmetric work in the
fixed reader and unnecessary diagnostics in the timed section. The next
rehearsal checked the resulting engineering changes. Two added
unit tests initially lacked their synthetic parent inventory or boundary
records. Supplying those test inputs retained strict checks. All 57
assisted tests subsequently passed. The isolated Rust check passed 108
tests, Clippy and formatting. The Windows browser checks used loopback,
temporary signers and synthetic evidence only. No variant of this test
is a scientific observation.

### Rechecked implementation

The second walkthrough on `7cca2f9d256d5bc711ae447575a427a42e2b9762`
used excluded ID `5c9850f9943283a28f085ce0bee05a50`.
Its `result.json` digest is
`d12dd1bb7e27e0088fe23bff1dcb6f7026b6c1804db5e1e28ba47ad6ee0cc4b4`.
All 11 phases completed in 12 attempts. The checker reproduced 830 pairs
and 1,776 locked decisions. The maximum discrepancy was 6.11 × 10⁻¹⁵.
The two 192-batch schedules each contained 32 warm-ups. The elapsed
software test took 1,146.062 s. The worker trees used 580.390625 CPU s,
155,234,304 peak committed bytes and 121,581,568 sampled peak resident
bytes. The ledger charged 933 core seconds, 933 wall seconds and
59,944,960 bytes of storage. The timing gate stayed inconclusive.

The two Windows release examples had these SHA-256 digests.

| Example | SHA-256 |
| --- | --- |
| `adaptive_probe` | `f03e3079f921993a727a3998aa48101f672665a37d6815ed09983d7718e3ef80` |
| `research_probe` | `c9c907416df2412465db2494c3fe13a389dbf00800a449e0488a9a0c81ee5f5f` |

The first recovery trial restored all files from the private archive and
then failed at signature validation. The temporary script had discarded
`PROGRAMDATA`. On this Windows host the same disposable signature verified
with normal paths, failed without `PROGRAMDATA` and verified again after
restoration. Removing `SYSTEMDRIVE` alone did not reproduce the failure.
The production verifier already passes both. Use a normal Windows session
for verification. Never bypass the signature check.

With that correction a fresh, disconnected checkout assembled from the
verified source bundle reopened all 12 earlier outcome manifests and the
original summary digest. A read-only fault test rejected stale authority
after emergency shutdown, a changed mirror digest, an incorrect implementer
or verifier identity, an altered terminal charge and a duplicate case.
It then verified the original 16 control rows with no database writes.

Five additional fault tests distinguish a stopped original cut, a partial
revision reply and a disagreement after a completed profile. In each case
the affected family stays outside the verified checkpoints. Retain available
cuts, the offending profile and any bounded reply bytes privately. An
original-only failure has no paired row. A partial group records only the
profiles for which measurement succeeded and the failed profile. Never
assign a score to an unreached arm.

The first in-memory invocation lacked the Python package context. With
that corrected, all five checks exposed missing records or behavior on the
previous revision. The harness now preserves incomplete binary replies,
completed earlier profiles, the failed profile and independent-reader
disagreements before the attempt is quarantined. It checks a declared
record count before accepting any variable-length reply. All 17 custody
tests passed after this change. The operator now uses singular counts for
a single unit or case. The full regression below exercises this revision.

### Final excluded regression

Engineering verification on Windows, 2026-12-27.

**Decision** Ready for independent scientific and implementation review.
Keep execution locked. The repository registration remains a proposal
awaiting those decisions. The software tests supply no scientific finding.

The tested code is `e712df674e6fc12069093edf1efe7ddfd8517837` on
`integration/dits-bounded-research`. A documentation-only follow-up records
these checks. Reviewers must bind later decisions to the exact clean
checkout and its current dossier. Preserve this tested revision for replay.

- Excluded software ID `32b8a8c191604a262be456e46939bc96`
- Summary SHA-256 `2184e9604fcf91f9f4d06e3eac17c9b5de5d6a5efbeea0170f5eadd57ca7fc58`
- 163 verified units, 4,269 work log entries, 11 job checkpoints and
  55 disposable test decisions across 12 sealed attempts
- 11,736 case rows including 4 intentionally failed controls
- No live enrollment, human approval, provider requests, spending,
  automatic next job, publication or product promotion

| Software attempt | Disposition | Rows | Tree CPU (s) | Charged core (s) | Plan SHA-256 prefix | Outcome SHA-256 prefix |
| --- | --- | ---: | ---: | ---: | --- | --- |
| inventory-A1 | interrupted | 0 | 2.125 | 5 | `b1a1e52fb407` | `de3578cc0446` |
| inventory-A2 | complete | 0 | 19.125 | 38 | `72f970ef1a87` | `af60e0db1850` |
| controls-A1 | complete | 16 | 2.656 | 5 | `cbd1abd49c6a` | `4da4219f4c75` |
| development-A1 | complete | 2,676 | 18.688 | 32 | `1b65727b483c` | `70d6d10f36a3` |
| prediction-lock-A1 | complete | 1,776 | 6.484 | 10 | `63879c289665` | `0d9e23cf1626` |
| test-A1 | complete | 4,128 | 42.422 | 79 | `a4ffdf8733aa` | `cead12df2593` |
| transfer-A1 | complete | 2,676 | 22.641 | 40 | `9e5ec6b99147` | `c913282842a5` |
| tail-A1 | complete | 80 | 5.953 | 11 | `37db405b017a` | `505eb554e37d` |
| timing-A1 | complete | 192 | 199.906 | 241 | `459b824d4812` | `4ab44fb2b424` |
| verification-A1 | complete | 0 | 41.641 | 46 | `e1ef8c674e47` | `69f01efa7f8f` |
| replication-A1 | complete | 192 | 139.766 | 160 | `33d757101b3e` | `790b9d014b9c` |
| adjudication-A1 | complete | 0 | 2.375 | 3 | `ce0a0e006a3d` | `ab09217c0350` |

The ID prefix `excluded-` is omitted above. Full, immutable plan and
outcome digests are in `result.json`. Inventory has no scored case.
Verification and adjudication preserve tables and decisions in their
unit records without duplicating primary observations. The interrupted inventory
attempt contains one verified unit and unfinished work on the next input.
Its linked successor reused the complete unit. The four expected control
failures were a changed digest, removed payload, truncated length and
shifted offset. No incomplete measurement entered a successful checkpoint.

The second reader recomputed 830 paired observations and 1,776
pre-outcome decisions. It matched all required discrete choices and
classifications. The largest absolute numerical discrepancy was 6.106e-15
against the frozen tolerance of `1e-9`. A separate inspection verified
the signature order, predecessor chronology, original-only input slots,
the two copies of every inspected timing record, absence of active policy
after emergency stop and a clean SQLite integrity check. No one has
attested to scientific results.

#### Measured resources and interpretation

| Quantity | Excluded run on Windows |
| --- | ---: |
| Elapsed time of the walkthrough including control and audit work | 840.562 s |
| CPU across supervised worker trees | 503.78125 s |
| Conservative charge across all attempts including the repeat | 670 core s and 670 wall s |
| Maximum job committed memory | 153,968,640 bytes |
| Maximum observed tree RSS | 121,405,440 bytes |
| Storage charged by the supervisor | 59,899,904 bytes |

Each of the two fixture schedules used 16 policies on two scenarios
with 32 warm-ups and 160 measured batches. The independent clock
checker validated 192 records per schedule. The measured CPU increment
was 15.625 ms. At least one section fell below ten ticks in 159 of
160 measured batches on the first pass and all 160 on the repeat. Both checks
classified F as **inconclusive**. No unmeasurable duration was counted
as a successful zero-cost decision.

Median batch setup and exit took 0.830 s and 0.526 s respectively.
These are software-test counters on a shared Windows host. The test
used small off-design inputs and same-volume test mirrors. Other
engineering checks ran concurrently. The registered timing schedule
alone would have at most 86,400 / 65,280 ≈ 1.32 charged seconds per
launch if it consumed the entire pass. The full matrix, real storage
growth, physical backup isolation and host capacity have not been tested.
Before authorizing work, assess a quiet isolated host, independent
backup, disk quota, elapsed review windows and timing resolution.
Keep the cap and all scientific thresholds. Stop without a conclusion
when evidence or resources are insufficient.

#### Verification gates

| Check | Outcome |
| --- | --- |
| Offline assisted suite | 62 passed, including 17 custody, 3 resource, 4 allocation, 8 independent numerical and timing, 6 laboratory, 20 runtime and 4 server tests. Provider responses were mocked. |
| Windows controls | A two-process fixture confirmed CPU and memory tracking and no remaining child. The kernel rejected a 96 MiB allocation under a 64 MiB job cap. Clock regression, interruption, accounting, shutdown, expired authority and retry checks passed. |
| Operator in Windows Edge | Two Playwright tests passed at 390 and 1,360 px. Authenticated review and implementation challenges matched the signed bytes. Start remained disabled with the other permissions absent. The read-only fixture view matched the saved timing digest, attempts and resources. Locking cleared the session with no stored browser token. |
| Rust | 737 workspace tests passed, 6 opt-in benchmarks ignored. The focused core and adaptive example run passed 108 tests with overlap. Both examples built with the reviewed serial flags. Workspace formatting, default-feature Clippy and the isolated example Clippy check passed. |
| Known Windows limitation | All-feature Clippy stopped in the existing `fuser 0.16.0` build because the system `fuse.pc` was unavailable. The isolated runner has no FUSE dependency. |
| Website and documentation | TypeScript, ESLint and local Next.js build passed. Five existing console warnings remain outside the operator. CLI checks covered 110 commands. Product truth and relative-link checks passed. |
| Isolation | The public-build scan checked 1,739 generated files and the three separate operator assets. No tested credential pattern or private operator entry point appeared in the public output. This was a targeted scan. |
| Historical integrity | All nine files from archive receipt `a1e6cbb7d45dca0f3d6f4416f525c89c2c13d71a778d3fd75fdaac5450e811e0` matched. Five SQLite quick checks passed with 14 historical jobs and 134 checkpoints. Predecessor evidence and the rejected suffix finding verified. The registration, production chunking, original V1 worker, research index and main checkout are untouched. |

Repeat the software checks on a provisioned test host. The UI tests
require local Playwright 1.57.0 for Python and Edge. The offline suite uses
disposable signers and temporary files. The tested checkout loads that library from
`target/edge-tools`. Use only a trusted, pre-provisioned copy.
Keep the Windows system environment, particularly `PROGRAMDATA`. The read-only verifier needs
the retained fixture archive, its Git objects and the pinned environment.

```powershell
$fixture = '32b8a8c191604a262be456e46939bc96'
python -B -E -m research.assisted.fixtures.walkthrough --verify $fixture
if ($LASTEXITCODE) { throw 'Fixture verification failed' }
python -B -E -m unittest research.assisted.test_custody research.assisted.test_resources `
    research.assisted.test_allocation research.assisted.test_recheck research.assisted.test_lab `
    research.assisted.test_runtime research.assisted.test_server -v
if ($LASTEXITCODE) { throw 'Assisted checks failed' }
npm.cmd --workspace apps/web run operator:build
if ($LASTEXITCODE) { throw 'Operator build failed' }
$previousFixture = $env:DITS_EXCLUDED_FIXTURE_ID
try {
    $env:DITS_EXCLUDED_FIXTURE_ID = $fixture
    @'
import sys
import unittest
sys.path.insert(0, "target/edge-tools")
unittest.main(module="research.assisted.ui_check")
'@ | python -B -E - -v
    if ($LASTEXITCODE) { throw 'Browser checks failed' }
} finally {
    $env:DITS_EXCLUDED_FIXTURE_ID = $previousFixture
}
```

#### Local recovery

The original software fixtures remain under `target/excluded-inv0004`.
Git-ignored recovery copies are stored under
`research/artifacts/excluded-0004` in the integration checkout. The
archive member lists and receipts bind each local copy to its checksum
and size. These are private software records and must never enter a
research intake, public report or publication queue. The Windows
permissions check on the fixture root, recovery directory and tested
source folder found no broad access grants to Everyone, Authenticated
Users or Users.

| Artifact relative to the private recovery directory | SHA-256 |
| --- | --- |
| `e712df67-source/source.bundle` | `10ea0259358664d5bb8ebaa4522d28b6a879a8ad5bc1f52646de98d451761239` |
| `e712df67-32b8a8c191604a262be456e46939bc96/excluded-software.zip` | `25dc5779ecc01a1fb7e7045575881622e3abacffa6d988841efb7b5a33908c99` |
| `e712df67-32b8a8c191604a262be456e46939bc96/receipt.json` | `cb1c87f3f09bafddea09c682a223fbb105848aeb742f709bac1b6b877e991a47` |

For an offline restore, check these digests, initialize a **new empty**
Git directory, unbundle the source, verify its objects and check out the
tested commit detached. Verify the ZIP entries against `members.json`
and extract only under the new checkout's previously absent
`target/excluded-inv0004/32b8a8c191604a262be456e46939bc96`.
Run the `--verify` command above from the new checkout. This restore
was tested with 11,544 validated members, no remotes and no
operational ledger. The original protected copies were left in place.
A same-machine recovery exercise does not certify an independent
physical backup.

A local `review-<short-commit>` directory alongside the recovery folders
holds the unsigned inventory dossier, registration files, read-only
preflight, offline source bundle and test evidence. Check `contents.json`
before reading the packet. It contains no signing keys or authority.
The review snapshot and engineering archives stay out of Git and the
public site.

Before any real work, follow the [first execution checklist](investigation-0004-checklist.md).
An independent human reviewer may reject the study. Implementation
approval, budget authorization, operator permission and post-phase
verification remain distinct. No approval, custody declaration, host
clearance or execution is implied by this record.
