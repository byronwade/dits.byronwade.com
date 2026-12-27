# DITS-INV-0004-R01 · Execution authorization checklist

**HOLD · unsigned · no authority.** No enrolled operator, human approval,
custody release or live job. The only first phase eligible for later
consideration is **inventory**. Even inventory generates registered data.
Every later phase requires its own signed dossier and subject. This
worksheet cannot start the engine. Never copy its headings into an approval.

| Required record | Value at preparation |
| --- | --- |
| Study / round / parent | `DITS-INV-0004` / `DITS-INV-0004-R01` / `DITS-INV-0004-R01-DRAFT-01` |
| Scientific question | Can measurable characteristics of digital content predict when FastCDC content-defined chunking will outperform fixed-size block chunking under different modification workloads? |
| Frozen candidate | `24d9113e6a1c5fa54c3564714ce822dafddf474d` |
| Registered method | `9eef2d70628dfb9e20697a27f6422641ff2ac70a` · [six digests](pins.json) · [falsifiers](science.md#design-estimand-and-falsification) |
| People, custody ID, host and key mapping | Unassigned. Require independent identity and conflict checks. |
| Requested phase window, authority expiry, reserved capacity and subject | Unset. No run ID, effective allocation or start time issued. |
| Approval status | A pending, B pending, data custodian pending, finance pending, operator pending, verifier pending |
| Backup location | **Unconfigured.** Proposed protected mirror `<independent-volume>\DitsPrivate\INV0004-R01\mirror`, plus separate versioned snapshots. See the private host sheet for exact proposed paths. No location is accepted. |
| Data state | Catalog and recipes only. Realized inventory, rights, screened lineage, approved inputs and checksums pending. |

## Exact scope

One pre-edit choice for x and its next revision in a fresh two-version
store. Six serial FastCDC profiles C4, C8, C16, C64, C256, C1024 and
the same six fixed widths in KiB. The [configuration table](implementation.md#what-is-actually-exercised)
fixes the limits. Compare all twelve constants, the original-length
`for_size` rule, Forecast, Size and Full. Use the frozen weighting,
decision prices, prediction lock, cases, tolerances and six claim rules.
Never revise the historical suffix rejection. No effect on repository
formats, production chunking, public content or another investigation.

## Planned inventory

Read the [binding dataset specification](../../../../research/experiments/adaptive-chunking/dataset.md)
and [eight catalog entries](media.json). These are expected counts obtained
by arithmetic. No bytes were generated, downloaded or approved for use.

| Panel | Families and lengths | Latent inputs | Stored originals | Pairs incl. U | Forecast examples excluding diagnostics |
| --- | --- | ---: | ---: | ---: | ---: |
| Development | 5 × roots 00–31, three lengths | 480 | 960 | 31,200 | 4,320 |
| Validation | 5 × 32–47, three lengths | 240 | 480 | 15,600 | 2,160 |
| Test | 5 × 48–63, three lengths | 240 | 480 | 15,600 | 2,160 |
| Large | Same Test roots, 12,582,929 | 80 | 160 | 5,200 | 720 |
| Mixed | Sixth class, 00–15, three lengths | 48 | 96 | 3,120 | 432 |
| Media | Eight native originals | — | 8 | 260 | 36 |
| Ordinary total | No added roots for Large | 1,088 | 2,184 | 70,980 | 9,828 |
| T only | 32 random prefix families plus two repeated, twelve lengths | — | 408 | 2,040 | Separate |

- Primary classes are lines, noise, periodic, raster and records. Ordinary
  latent lengths are 32,768, 262,145 and 2,097,151 bytes. Retain raw and
  level-6 wrapped versions. Freeze the CPython 3.12.10 single-draw recipe,
  zlib 1.3.1 and every generator, seed derivation and byte checksum.
  Prior inputs and calibration have no model or outcome weight.
- Native files total 18,624,304 bytes. Use camera, coffee, brick and gravel
  PNGs, rocket and hubble_deep_field JPEGs, and Avocado and WaterBottle
  GLBs only as named and hashed in [media.json](media.json). Verify source,
  attribution, rights, custody and prior exposure. No substitutions.
- For n ≥ 32, k is 1, max(2,ceil(n/1,024)) or max(3,ceil(n/8)).
  Each original has three appends, nine XOR overwrites, nine inserts,
  nine deletions and one unchanged control. Positions are EOF for A,
  0 / floor((n−k)/2) / n−k for O and D, and 0 / floor(n/2) / n−1 for I.
  Three R levels (1, 9, 0) apply to wrapped streams and eligible PNGs.
  Use exact decoded controls only for R and always check stored bytes.
- Forecasts are Append, Local, equal I/D Shift, equal A/O/I/D Balanced
  and eligible Encode. U has zero score. Lock all 744 held-out originals.
  Including pure I and D diagnostics yields (2,160+720+432+36+2×744)
  × 16 = 77,376 planned held-out choice rows.
- T uses 65,536h+d for h in {1,2,4,8}, d in {−1,0,1}, and inserts
  `ff` at 0, floor(n/2), n−1 or n. Score 1,632 paired interventions
  on C64/F64 plus 408 separate U controls. The registered 855,024 arm
  evaluations exclude the 816 T control evaluations, other calibration,
  timing and verification. Document and resolve [Q04](objections.md).
- Before labels, seal all 2,592 originals, parents and edits including
  digests, lengths, rights, versions and access history. Quarantine cross-split
  conflicts and review overlap flags. No reseeding or deletion. Retire a
  disclosed holdout from confirmation. Do not precompute outcomes for intake.

## Maximum request, never a grant

| Item | Registered ceiling or stop condition |
| --- | --- |
| Compute | One local CPU worker, pinned physical core, one numerical thread. No GPU, remote compute or persistent scheduler. |
| Primary pass | 86,400 core seconds (24 hours), 129,600 elapsed seconds (36 hours), 8 GiB RAM (8,589,934,592 bytes), 128 GiB run storage (137,438,953,472 bytes). |
| T sublimit | Within the primary pass, at most 7,200 core seconds, 2 GiB RAM and 4 GiB scratch. The earlier remaining deadline always binds. |
| Replication | One separate timing repeat, own approval and ceilings no higher than the primary pass. No extra retained-space entitlement on the shared vault. Adjudication remains subject to the original clock. |
| Attempts | At most two attempts per eligible early phase if explicitly authorized, one initial plus at most one linked retry. Only transient process or I/O interruption before disclosure qualifies. One attempt from Test onward. No unapproved repeat. |
| Spending | **USD 0.00**, zero API calls, external spend, purchases, overages, model services or provider fallback. |
| Stop | Earliest signed expiry, pass deadline, phase or host cap, cancellation, unresolved custody, failed check, integrity violation, exhausted attempts or last check in the authorized phase. Seal partial work. |

The later authorization must state the **actual** lower or equal phase caps,
residual pass totals, nonzero retention estimate, operator, UTC opening time
and expiry, host ID, power mode, disk and backup reservation, contact for
emergency control, and latest safe shutdown time. Check integer expiry
more than 60 seconds and no more than 36 hours ahead at consent validation.
Opening-time and physical access controls need an independent operator log.
The implementation charges supervised elapsed conservatively. Include idle
time, decision windows and the repeat in the [feasibility check](operations.md).
Do not sign a phase whose complete required record cannot be retained.

## Authorization order

Leave all boxes open here. Collect proof under unique IDs in the protected
record. No step automatically authorizes the next.

- [ ] **People and scope.** Name all six roles and distinct resource authority.
  Bind the review candidate and registered files. Archive independent
  [A and B opinions](decisions.md), conflicts, disclosures, requested
  changes, responses and signed resolution of open material objections.
  Require signed approval of each exact subject. An amendment needs a
  separate scientific record and fresh decisions.
- [ ] **Host.** Provide a witnessed [capacity, isolation and restore record](operations.md).
  Bind the approved offline tools, executable digests, compiler and flags,
  dependency locks, separate private stores, quota and reliable timers.
  Demonstrate emergency revocation and isolated restore with no real inputs.
- [ ] **Custody.** Follow the [intake guide](../assisted.md#protected-intake-after-independent-review)
  only on a separately authorized host. Validate the eight dossier sections,
  source bundle, source copies, prior file coverage, exact media, rights,
  lineage and access log including predecessor. Seal the signed recipe
  for inventory. Require the resulting verified byte inventory and all
  lineage dispositions before downstream access.
- [ ] **Phase decision.** Inspect the immutable phase subject, authority
  epoch, signer mappings, absolute deadlines and bounds. Require scientist
  `review`, implementer `implementation`, finance `budget`, operator
  `execute` in this order. A refusal blocks work. The operator must also
  control the actual launch. No such decisions have been solicited here.
- [ ] **Completion.** Require a valid planned manifest before child release,
  then the outcome manifest, raw and processed evidence, used resources,
  failed and partial records and signed verifier `verify` or `dispute`.
  A dispute or an absent verification blocks every dependent successor.

## Outputs by separately approved phase

| Order | Phase | Mandatory receipt or evidence |
| ---: | --- | --- |
| 1 | inventory | All originals and edit recipes, verified deltas, ownership, split, digest, overlap flags, original-only references and withheld status |
| 2 | controls | Edge-size and empty tests, golden triples, 27 earlier pairs, all four detected corruptions and pristine traces |
| 3 | development | Exact paired costs for development and validation only, candidate losses, scalers, fitted parameters, regularization choice, residuals, serialized sizes and training cost |
| 4 | prediction-lock | Complete immutable choice index including original-only features, sample ranges, scores, forecasts, selected arms and lock digest |
| 5 | test | One fixed test panel, traces, reconstruction, contrasts, intervals, omission decisions, diagnostics and adverse cases |
| 6 | transfer | Separate Large, Mixed and Media tables with losses and family omissions |
| 7 | tail | Controls, applicability, failures, sign tables, omission checks and prior comparison |
| 8 | timing | 680 scenarios × 16 policies × one warm-up plus five measurements, 65,280 raw batch records, clock bounds and gates |
| 9 | verification | Independent fit, pre-disclosure prediction lock, sealed alternate tables, byte, label and numerical comparisons, shared dependencies and disputes |
| 10 | replication | Separately authorized 65,280-batch repeat with raw comparison and host evidence |
| 11 | adjudication | Cross-checked P, S, C, G, F and separate T, limitations, unresolved questions, adverse results and independent disposition |

Every attempt requires a new plan/outcome pair linked by digest and
an immutable attempt ID. Retain the same run ID for a permitted retry.
Validate [registered schema and case definitions](../../../../research/experiments/adaptive-chunking/manifest.schema.json)
and [semantic checks](../../../../research/experiments/adaptive-chunking/review.md#checks-beyond-schema-validation).
Index all retained objects, commands, checksums and signed decisions
privately. No automated disclosure, product promotion or next investigation.

## Emergency and recovery card

**For the future duty operator only, from the exact authorized checkout.**
Use its pinned interpreter. Never create a ledger to test an emergency
command. None of the following state changes was performed in this review.

On a suspected leak, wrong output, resource risk, loss of authority or
uncontrolled work, revoke the whole assisted ledger immediately.

```powershell
python -B -E -m research.assisted emergency
if ($LASTEXITCODE) { throw 'Use the approved host emergency procedure immediately' }
python -B -E -m research.assisted status
```

Confirm disabled policy, changed authority epoch, no working lease
and no remaining worker or helper. The [ledger](../../../../research/ledger.py#L84)
suspends queued and running jobs. The
[supervisor](../../../../research/assisted/adaptive.py#L378) checks the
lease and closes its job on exit. If the control path fails, use the
preapproved host isolation and process-tree shutdown procedure for the
identified job. Never indiscriminately terminate other processes. Preserve
the original state, record UTC, reason, exposure, usage and last verified
unit. No automatic restart. A later signature cannot erase disclosure.

For a single job the existing operator commands are `pause $job` and
`stop $job` after `python -B -E -m research.assisted`. Use a verified
numeric job ID. Interruption is consequential. A stopped phase may be
terminal. Closing a browser is insufficient.

For inspection of an existing incident use only the recorded job and
sealed attempt IDs.

```powershell
python -B -E -m research.assisted status
python -B -E -m research.assisted report $job
python -B -E -m research.assisted verify-attempt $attempt
if ($LASTEXITCODE) { throw 'Quarantine and investigate both copies' }
```

For an open attempt, inspect the supervisor, lease, deadlines and both
stores before any recovery. With still-valid authority the documented
same-job path seals a lost lease first. Inspect its disposition before any
separate retry. A software retry flag alone cannot authorize another try.
Only inventory, controls, development and prediction-lock can be eligible.
Reconcile remaining caps and proofs. Never resume an exposed result.
For expired authority only, confirm no surviving process and wait at least
90 seconds beyond **both** expiries. The authorized custodian can use
`python -B -E -m research.assisted seal-interruption $attempt` on the open
ID to write a terminal failure, then run `verify-attempt`. That closure
is irreversible and grants no retry. See [recovery conditions](../assisted.md#only-after-independent-authorization).

**Disposition remains HOLD.** This packet grants no launch, review vote,
enrollment, release, spending or bypass authority.
