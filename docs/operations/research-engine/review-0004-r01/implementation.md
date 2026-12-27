# Implementation brief · Candidate 24d9113e

**For B after the first written assessment.** AI-prepared source and evidence
map. No reviewer signature, implementation change or run authority.
[Commit and file pins](pins.json) identify the raw bytes. All line numbers
below are for `24d9113e6a1c5fa54c3564714ce822dafddf474d`. Under
[research/assisted](../../../../research/assisted/__init__.py), file names without
a directory prefix refer to that directory. `lab/` is its offline
laboratory. `test_*.py` locators identify tests and their first lines.
Inspect the actual assertions, including patched dependencies.

## What is actually exercised

The [baseline chunker](../../../../packages/dits-core/src/chunk.rs#L38)
and golden vectors match `d38c869d`. The dependency lock changed between
baseline and candidate. The strided helper changed an oddness expression at
`packages/dits-core/src/strided.rs:70`. This is outside the serial laboratory
route. Verify the actual Cargo graph and flags. Do not infer byte identity of
two builds merely from the name FastCDC. Registration checks are
[lab/registration.py:49–103](../../../../research/assisted/lab/registration.py#L49)
and `177–217`. The review candidate and tested build differ only in
`docs/operations/research-engine/0004-execution.md`.

| Serial CDC and grid | Constructor and source line in `chunk.rs` | Min / target / max KiB | Fixed KiB |
| --- | --- | --- | ---: |
| C4 / F4 | `small` 53 | 1 / 4 / 16 | 4 |
| C8 / F8 | `max_dedup` 89 | 2 / 8 / 32 | 8 |
| C16 / F16 | `project` 77 | 4 / 16 / 64 | 16 |
| C64 / F64 | `default` 38 | 16 / 64 / 256 | 64 |
| C256 / F256 | `media` 65 | 64 / 256 / 1,024 | 256 |
| C1024 / F1024 | `fast` 101 | 256 / 1,024 / 4,096 | 1,024 |

The [Rust example](../../../../packages/dits-core/examples/adaptive_probe.rs#L13)
maps ordered indices at 13–23. Lines 27–81 read the grid from zero with a
final short block, own and hash chunks, maintain full hashes and ordered
references, use the serial CDC stream or the in-memory alternate and emit
ordered triples. Lines 83–98 and `lab/measure.py:25–63` bound the frame at
32 MiB and check counts and partial replies. For fixed, alternate mode still
calls the same Rust grid. `lab/independent.py:126–161` supplies the separate
arithmetic cut check and byte reader. CDC uses `chunk.rs:311` and `192`.
Size routing uses the original stored n, with C16 through 65,536, C64
through 10,485,760 then C256 (`chunk.rs:110` and `lab/model.py:30–31`).
Check that all operations keep one choice for both versions.

## Trace each decision to evidence

| Review area | Candidate path and inspection target | Evidence to reconcile and remaining challenge |
| --- | --- | --- |
| Dispatch and isolation | [adaptive.py:75–164](../../../../research/assisted/adaptive.py#L75), `control.py:216–255,269–355,376–413`, `runtime.py:65–115`, `lab/runner.py:15–73,136–182` | Check signed predecessor, immutable subject, epoch, phase, one lease, single child and zero provider eligibility. `test_runtime.py:85,179,211` exercises synthetic intake, ordered implementation consent and legacy key refusal. Human identity and host isolation are external. |
| Inventory | [lab/corpus.py:13–127](../../../../research/assisted/lab/corpus.py#L13), `232–261`, `lab/independent.py:21–70`, `lab/recheck.py:28–46` | Compare six generators, big-endian seed recipe, sizes, wrapping, family keys and T prefix reuse. `test_allocation.py:13` and `test_recheck.py:61` check enumeration without study draws. The retained fixture substitutes families and dimensions. |
| Workloads | `lab/corpus.py:129–230`, `lab/inventory.py:94–127`, `lab/independent.py:73–119`, `lab/reviewer.py:24–99` | Compare offsets, operation-specific shared payload, seam and length, reversible patches, original and revision digest, PNG order, CRC, filtered stream and pixel checks. `test_custody.py:33` and `test_lab.py:38` cover retained deltas and boundaries. Shared zlib/Pillow remain common dependencies. Exact agreement of one-shot versus streamed compression on all registered inputs is untested. |
| Lineage and disclosure | [lab/inventory.py:13–91](../../../../research/assisted/lab/inventory.py#L13), `129–231`, `adaptive.py:113–127` | Require all expected members, family ownership, exact cross-split collision stop, history and original-block screen. Check ≥16 distinct aligned 1 KiB blocks on both sides and `19 × shared ≥ 9 × (left + right)`. `test_custody.py:68` and `test_allocation.py:35,50,71` exercise masking, incorrect membership, withheld access and lock substitution. Check the calibration overlap separately. |
| Controls and stores | [lab/stages.py:22–121](../../../../research/assisted/lab/stages.py#L22), `124–208`, `lab/measure.py:66–171`, `lab/independent.py:126–209` | Verify each byte and digest before reuse, count matching occurrences separately from distinct payload, check first-plus-increment, map seams and censor lags. Check four golden triples and 27 historical pairs. Rust example tests at 105 and 140 and `test_lab.py:14,38` cover bounded examples. The miniature protocol substitutes controls. |
| Fit and predictions | [lab/model.py:14–209](../../../../research/assisted/lab/model.py#L14), `lab/scoring.py:15–52`, `lab/stages.py:232–336`, `lab/reviewer.py:102–202,242–279` | Compare forecast probabilities, sample windows, allowed columns, equal weights, constant drops, Cholesky residual, charge, λ and preference order. `lab/independent.py:212–294` uses separate features, row weights and augmented GELSY QR. `test_lab.py:58,78,112` covers invented matrices. Verify per-original lookup, I/D diagnostics and full coverage before access. |
| Inference and falsification | [lab/inference.py:12–90](../../../../research/assisted/lab/inference.py#L12), `lab/scoring.py:54–125,197–313`, `lab/measure.py:177–194`, `lab/recheck.py:49–181` | Compare exact rational targets, ternary tie boundaries, variance, stratified rank indices 99 and 63,900 zero-based, shared draw digests and omitted roots. `test_recheck.py:66,87,96,106` covers fabricated signs, instability, 64,000 off-domain draws and exact decision disagreement. No inference on registered data took place. |
| Independent recomputation | [lab/reviewer.py:228–368](../../../../research/assisted/lab/reviewer.py#L228), `lab/timecheck.py:17–182`, `lab/stages.py:338–393` | Coverage, regeneration and alternate fit precede independent lock. Alternate tables are saved before comparison. All discrete decisions must match and absolute float discrepancies must be ≤1e−9. Verify repeat gates and no auto-promotion. Check the subset and common-code limitations below. |
| Limits and timing | [lab/resources.py:31–133](../../../../research/assisted/lab/resources.py#L31), `adaptive.py:239–272,368–447,477–521`, `lab/timing.py:25–327`, `lab/timecheck.py:45–125` | `test_resources.py:43,62,77` covers a second process, kernel allocation denial, close and watchdog limits. `test_recheck.py:21,29,49` covers quantization, order, omissions and peak differences. See [capacity assessment](operations.md) before signing. |
| Manifests and recovery | [lab/archive.py:26–112](../../../../research/assisted/lab/archive.py#L26), `127–218`, `lab/runner.py:40–106`, `adaptive.py:167–231,275–365,449–522`, `lab/audit.py:9–139` | Validate schema and case bindings, plan before child, mirrored bytes, partial records, unit ownership, job checkpoint, lost lease and residual caps. `test_custody.py:58,91,131,175,340,345,375` checks interruption, clock regression, expiry, bundle and signature requirements. A manifest check alone cannot prove scientific validity. |
| Failure retention | `lab/stages.py:35–83,124–208`, `lab/measure.py:18–63`, `lab/runner.py:148–175`, `adaptive.py:303–365` | `test_custody.py:226,260,272,288,305,324` retains failed arms, partial frames and valid earlier profiles, with no invented unreached scores. Review sudden loss between work-log writes. `adaptive.py:383–385` and `lab/measure.py:30–32` discard selected console streams. Require a decision on sanitized structured evidence versus the literal stream requirement. |

## Bounds of the verification

Read the [final excluded regression](../0004-execution.md#final-excluded-regression)
and the preserved software receipts. `fixtures/matrix.py:16–59,154–208`
changes the domain, archive roots, media, training counts, controls,
schedules and other dependencies for the walkthrough. `fixtures/walkthrough.py:126–219`
exercises orchestration using disposable identities and overrides the
manifest. The test cannot vouch for full production-sized inputs, real
signer separation, data rights, physical backup or external approval.

- The prior record reports 62 assisted tests, 2 Edge checks and 737 Rust
  workspace tests passing, 6 Rust benchmarks ignored. The focused 108
  overlap. All-feature Clippy stopped at the Windows FUSE dependency.
  `ui_check.py:17,127` covers authenticated decisions, withheld launch
  and the read-only receipt view. Those counts are historical.
- This preparation reopened the 12 existing outcomes for excluded ID
  `32b8a8c191604a262be456e46939bc96`. Its first inventory attempt was
  interrupted. The second reused one verified unit. Eleven phases completed,
  with 163 units, 11,736 cases and 4 detected corruptions (digest, payload,
  length and offset). All plan/outcome bindings verified. The original
  summary reports 830 paired checks, 1,776 decisions, a maximum absolute
  discrepancy of 6.106×10⁻¹⁵ and inconclusive F. See the [evidence
  register](evidence.md) for reproduction of these checks.
- Independent numerical code shares the probe wrapper, Rust FastCDC,
  BLAKE3, CPython, zlib, Pillow, NumPy, storage and schema. The second
  fit and two resampling implementations reduce several risks but cannot
  exclude common errors. `lab/reviewer.py:188–202,346–365` compares the
  alternate subset via keys present in the alternate results. It does
  not establish an independent reconstruction of every repricing,
  break-even, forecast-misspecification or descriptive table produced by
  `lab/scoring.py:54–238`. Mark these checks pending.
- `lab/stages.py:278–298` checks lock structure and membership. The
  independent replay checks actual predictions **later**. The original
  inventory already contains sealed edit data. The process can resolve
  vault references. A code path that uses original-only inputs does not
  supply OS separation or an access log. Require a credible custodian plan.
- `lab/registration.py:127–162` checks the form, distinct names, keys,
  declarations and time bounds. It cannot establish personal identity or
  physical controls. `control.py:141–143` requires clean Git status. Ignored
  environments, installed binaries and the transfer path still need custody.
- `lab/audit.py:71–139` verifies existing bytes, IDs, counts, resource
  records and signatures. Inspect full expected coverage separately from
  the manifest's own row count. A complete-looking subset is insufficient.

Record disagreement or a missing check in a separate [signed
opinion](decisions.md). No code changes or reruns are authorized.
