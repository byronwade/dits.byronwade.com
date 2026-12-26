# Reproducibility and independent review

**Investigation** `DITS-INV-0004` · **Round** `DITS-INV-0004-R01`

**Disposition** Proposed design. Reviewer unassigned. Approval absent.
No implementation, experimental observation, independent attestation or
budget has been recorded for this study.

## Independent review checklist

Complete this review **before any experiment, including a pilot**. Record
reviewer identity, role, independence, conflicts, materials, dated verdict,
objections, required changes and resolution under a new record ID. The
reviewer must be able to reject the design. An automated document check or
agreement between models carries no scientific approval.

- [ ] Verify the exact registered question and predecessor links, including
  the [negative suffix evidence](../../evidence/insertion-3.json). Explain
  why the forecast, length and content comparisons add a new test.
- [ ] Check the locally retained primary paper and attribution. Document
  prior work on predictive profile selection, storage costs and edit
  sensitivity with citations and competing mechanisms. Record any gaps
  before making a novelty claim.
- [ ] Verify the six core constructors, size rule, matched fixed controls,
  serial implementation, tail conditions and source revision against the
  [protocol](README.md). Check whether the laboratory scope is justified.
- [ ] Recalculate the [sampling plan](dataset.md), validate generator
  definitions, ownership, transfer limitations and invariants. Challenge
  dependence, panel size, exact and near duplicates and forecast realism.
- [ ] Examine [selector inputs and inference](analysis.md). Check forecast
  availability, target timing, family separation, validation use, controls,
  cost model, margins, multiplicity, label support, precision constraints,
  missing observations, falsification and omission rules. Record whether
  the design has useful resolving power for each proposed effect.
- [ ] Recalculate [measurement and resource bounds](benchmark.md). Challenge
  metadata prices, timing bias, timer resolution, memory accounting,
  compression, worst-case storage and retention of failures. Validate the
  two independent byte readers and planned disconfirmation tests on paper.
- [ ] Inspect the [manifest schema](manifest.schema.json), case records,
  local backup plan and limits. Confirm product isolation, no API use,
  no automatic continuation and an independent verifier with access to
  the required material.
- [ ] Name the test-data custodian, implementation reviewer and independent
  verifier. Record **approve**, **revise** or **reject** against the exact
  Git commit and six file digests. Archive signed disposition and dissent.
  Approval of the design alone grants no implementation or execution rights.

## Freeze order

1. Reserve a draft in the [permanent index](../../index.jsonl). Record the
   immutable question, round, predecessors, hypotheses, prior sources,
   code baseline and registration files. A revised draft gets a new record
   with its diff, reason, author and superseded digest. No in-place verdict.
2. After protocol approval and separate authority to build, freeze the
   reviewed harness, independent reader and analysis, locked toolchains,
   exact local reproduction commands and approved inputs. Document every
   variance from the baseline. Re-review any changed scientific condition.
3. Before **any** generation or measurement obtain explicit operator, scope,
   machine, deadlines, budgets, checkpoint policy and stop authority.
   Seal a planned manifest. For the inventory phase use the signed recipe
   and available source inventory. For every downstream phase require its
   resolved byte-level inventory, lineage, split, rights and digests.
4. Seal the approved raw inventory before labels. Seal fitting records,
   policy files and complete predictions for untouched panels before label
   access. Keep blind predictions separate from realized case logs. On
   interruption append a terminal record for the attempt. A permitted retry
   links to the original, its last verified checkpoint and residual budget.
5. Publish a new result manifest for each attempt, then append independent
   checks, challenges, corrections, claim decisions and remaining questions.
   Preserve original calculations and every superseded interpretation.
   Follow the [permanent record policy](../../RECORDS.md) at every step.

## Manifest specification

[JSON Schema 2020-12](manifest.schema.json) specifies a future research
run or bounded phase. Validate locally with format checking. Each outcome
must reference its immutable plan. Use a fresh manifest ID on every seal,
one stable run ID across attempts and a distinct attempt ID for each try.
Store reviewed manifests in Git. Keep bulk case catalogs and full bytes in
protected local storage, indexed by their manifests. This companion file
has no role in the DITS object store or V1 worker.

| Group | Required meaning |
| --- | --- |
| Identity and science | Study and round, predecessor record IDs, exact question, objective, all hypotheses, nulls, competing explanations, assumptions, equations, initial and boundary conditions, scope and limits. Pin the approved files, review and authorization. |
| Sources and data | Full citations, local publisher and paper copies, verification records, rights, exact input and output lengths, hashes, parent edits, classes, splits, provenance, seed encoding and exclusions. Include failed screens. |
| Execution | Full clean repository commit, Git bundle, dependency locks and offline tools, software and solver versions, library builds, flags, hardware, OS, timers, thread count, numeric precision, all configurations, start and end UTC, monotonic duration, actual resource use and hard ceilings. |
| Replay | Every stage's ordered executable and arguments, working directory relative to a verified checkout, sanitized environment, expected outputs and verification command. Require one offline replay entry point per executable experiment or an ordered sequence with its technical justification. |
| Observations | Sealed case catalogs, checkpoints, stdout and stderr without secrets, raw traces, bytes, validation, processed tables, split and fitting records, rejected candidates, decisions, uncertainties, reviews, corrections, unresolved questions and limitations. Record pending reviews explicitly. |
| Failure | Preserve the last complete checkpoint or the initial state, partial outputs, observed fault, cause or explicit unknown, proposed and applied correction, verification method and outcome. Preserve failed attempts even if no cases completed. |

Each artifact has `id = sha256:<64 lowercase hex>`, matching `sha256` of
the exact file bytes, nonnegative byte size, stable relative locator,
provenance, access class and media type. Use a pinned commit and path for
Git objects and a protected archive-relative path for external objects.
Record custody, version and license in provenance. No absolute private
paths, credentials, active access links or mutable aliases. A slice of a
shared file needs its own digest, size, parent digest and exact offsets.
Verify parent and slice independently. A manifest's digest belongs in its
next index event to avoid self-reference.

### Per-case preservation

Use one UTF-8 JSON object per line in immutable, ordered catalog shards.
Validate each row against `#/$defs/case` within the same schema. Use
`(run_id, attempt_id, case_id)` as a unique key. Include the command ID,
panel, lineage, split, original and revision artifacts, representation,
operation, position, magnitude, edit and seed recipes, forecast, policy,
chosen profile, parameters, control flag, repeat number, status and time.
Use distinct rows for each pair/arm, policy decision and timed repeat.
For a pre-outcome decision use the original in both input slots with the
explicit operation `decision-only` and no edit. No future revision metadata
enters that row. Only include row types applicable to that phase.

- Raw outputs include input references, byte coverage, ordered cuts and
  hashes, matches, payload map, boundary correspondence, re-encode checks,
  decision inputs and outputs, timer readings, memory and counters.
- Processed outputs include numerator and denominator for each ratio,
  missingness reason, fitted weights and scaling, conditioning, selection
  scores, resampling recipe, per-root vectors, intervals, sensitivity and
  threshold decisions. Share common artifacts by digest.
- Record negative, stopped, interrupted and invalid cases. A failure before
  a valid pair exists belongs to the attempt log. Never fabricate a case,
  measurement, identity or command. A phase without paired cases carries
  an explicit empty catalog and its actual stage records.

### Checks beyond schema validation

Verify the index ancestry, signed approvals, file bytes, pure local paths,
exact catalog membership and absence of duplicates, command references,
timestamps, counts, full ordering, accumulated resource use and approved
caps. Check that an outcome references its own plan with the same frozen
settings and an earlier lock, and no future data entered a fit. Reconcile
raw and processed digests through the derivation log. Confirm every expected
row exists before treating a phase as complete. A syntactically valid record
alone cannot authorize work or support a conclusion.

## Independent verification after a future authorized run

1. A separate verifier starts from the sealed plan, inputs and locked code
   on an offline clean checkout. Record shared dependencies and any prior
   knowledge. Withhold the original conclusions and derived scores until
   the independent tables are sealed. Log early disclosures.
2. Rebuild the inventory, byte edits, membership and forecasts using
   independent code. Check every digest. Separately parse each ordered
   trace, recut the fixed grid arithmetically and recompute the CDC cuts
   with the canonical pinned implementation through its other interface.
   Verify the golden case. Use an independent byte-range reader and
   byte-string equality accounting without trusting the original hash map,
   loader, verifier or summary. Reconstruct both versions for every arm.
   Shared FastCDC code limits independence of the cut algorithm itself.
3. Independently implement all cost, boundary, predictor and tail formulas.
   Recreate training weights, solve ridge via augmented QR, regenerate
   paired draws and reproduce classifications, omissions and negative
   cases. Require identical bytes, integer counts, exact rational targets,
   labels, selected arms and verdicts. Require absolute difference ≤ 1e−9
   for floating costs, predictions, contrasts and interval endpoints.
   A decision difference fails even within tolerance. Inspect tie handling
   and publish the largest discrepancy.
4. Repeat the timed schedule separately under its own caps. Compare raw
   counters and gate outcomes on the recorded host configuration. Timing
   need not be bitwise identical. Disagreement on any gate leaves practical
   feasibility unresolved. A different host is a separate transfer check.
5. Challenge the strongest alternative explanation for each claim, including
   length effects, common code, favorable forecasts and hidden metadata.
   Link all reviews and discrepancies to the exact result. Stop on a
   violation, quarantine dependent claims and append a disposition. Do
   not erase a failed reproduction. External human attestation must be
   recorded separately if it occurs.

## Readiness recommendation

**Send the draft for independent review. Keep execution disabled.** The
current deliverable contains no executable adaptive experiment, so no
valid replay command for this study exists yet. Before any run the exact
commands, local inputs, offline toolchain, approvals and budgets above
must be recorded and independently checked. Existing V1 replay instructions
are [separate](../../RECORDS.md#historical-reproduction).
