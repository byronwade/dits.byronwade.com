# DITS-INV-0004 execution and verification record

**Maturity:** Experimental

**Disposition** Independent approval pending. No generation, measurement,
pilot, spending, automatic continuation or publication is authorized.
The [registration](../../../research/experiments/adaptive-chunking/README.md)
and its five companions are preserved at
`9eef2d70628dfb9e20697a27f6422641ff2ac70a`. This engineering record adds
no scientific observation and supersedes no historical finding.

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
fixed reader and unnecessary diagnostics in the timed section. Those
engineering changes require another complete excluded run. Two added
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
a single unit or case. A final full regression is required on this revision.
