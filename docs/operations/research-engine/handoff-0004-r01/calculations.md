# Independent calculation register

**Q06 and Q07 remain open.** This is software review of one previously
sealed, explicitly excluded example. There are no new observations of
study subjects. The candidate has a second calculation path. It compares
some records only over the keys returned by that path. An independent
test of a primary contrast therefore need not check its diagnostic table.
See [reviewer.py lines 188–202 and 346–365](../../../../research/assisted/lab/reviewer.py#L188).

The [new readback](../../../../scripts/review_0004/readback.py) imports no
DITS worker, producer, fixture generator or primary scorer. It accepts only
the archived software case and its exact restored ledger. It consumes the
previously checked component measurements, alternate feature vectors,
targets and locks. It rebuilds the derived views before comparing them.
This adds computational independence downstream of those inputs. It
cannot establish their truth, independent human review or full-scale
coverage. No study inputs were generated, additional random draws taken, or
study models fitted.

## Coverage and remaining dependencies

`lab/` here means `research/assisted/lab/` at `24d9113e`.
The new checks refer to `scripts/review_0004/` at `63204ff2`. The first
column identifies the quantity at issue. The second distinguishes a
new computation from existing protection or an analytical check.

| Quantity and source | Independent route, scope and remaining exposure |
| --- | --- |
| Original and revision bytes, screening, diversity, compressibility and inventory volume, [inventory.py](../../../../research/assisted/lab/inventory.py#L47) | [observations.py 12–71](../../../../scripts/review_0004/observations.py#L12) reconstructs the excluded edits by splicing the referenced patch, compares digest and length, recomputes 1,024-byte distinct blocks, set overlap, level-6 length, ratio and ≥0.99 classification, panel counts and profile traffic. zlib is shared. Only one cross-family comparison clears the minimum diversity in this reduced example. The [literal overlap analysis](lineage.md) is separate. |
| Chunk extents, identity, stores, reconstruction, reused bytes and occurrences, metadata, boundary precision/recall and lag | Existing [independent.py 126–294](../../../../research/assisted/lab/independent.py#L126) and [reviewer.py 24–121](../../../../research/assisted/lab/reviewer.py#L24) re-evaluate the paired records. Shared Rust CDC and transport remain. [secondary.py 480–514](../../../../scripts/review_0004/secondary.py#L480) additionally binds every ordinary edit and all 12 arms to their case, raw and processed references, trace length and measurement scope. No third re-chunking. |
| Per-operation and forecast tables, [scoring.py 15–52](../../../../research/assisted/lab/scoring.py#L15) | [secondary.py 122–154](../../../../scripts/review_0004/secondary.py#L122) checks pair cost both ways, then derives seven moments as exact fractions. Loss, metadata share, reused fraction, match, absolute bytes, inverse joint length and logical bytes use their own denominators. U gets no score. Average within operation before averaging prescribed operations. Check all fields against the stored operation tables and the alternate losses. |
| Feature transforms, grid, static winner, majority, naive guesses and model charges, [model.py](../../../../research/assisted/lab/model.py#L80) | Existing [alternate fit and reference](../../../../research/assisted/lab/reviewer.py#L141) cover the static winner, feature and QR path. [secondary.py 63–121](../../../../scripts/review_0004/secondary.py#L63) splits unit mass by group → root → size → representation → forecast, checks uniqueness, nearest-even integer nanounits, class boundaries, tie order, decision charges and lifetime. [Lines 438–477](../../../../scripts/review_0004/secondary.py#L438) check majority, all eight validation losses, rounded tie preference, the two selected penalties and forecast-only renormalization with Shift for pure I/D. |
| Scaling, dropped columns, intercepts, coefficients, residuals, condition, validation and held scores | [secondary.py 332–436](../../../../scripts/review_0004/secondary.py#L332) reconstructs interactions and solves the centered weighted design by SVD on archived alternate inputs. Measure the saved coefficients' scaled infinity-norm residual by applying the design twice. Recompute conditioning using the spectrum, retain a second diagnostic with archived vectors and replay the original explicit Gram formula. Three alerts below. NumPy and binary64 remain shared. |
| Every decision field, [scoring.py 60–125](../../../../research/assisted/lab/scoring.py#L60) | [secondary.py 155–220](../../../../scripts/review_0004/secondary.py#L155) rebuilds six matched width gaps, reused-fraction gaps, winner conflicts, labels, guesses, signed errors, all choices, costs, contrasts including P, overhead, absolute and net savings, match, oracle, regret, headroom, optimal and near-optimal flags. Names and design descriptors come from the alternate rows. Pure I/D choices are rescored separately. |
| Repricing, break-even, rank reversal and misspecification | Same route. Freeze each choice. Price 4 metadata multipliers × 3 lifetimes × modeled or encoded size = 24 settings. Verify sign reversals, nonnegative roots of the affine price difference, every eligible half-forecast plus half-realized-operation mixture, and all controls. Strict first profitable integer lifetime uses a monotone search and tests the preceding integer. No tuning under another price. |
| Classifier and economic summaries | [secondary.py 221–264](../../../../scripts/review_0004/secondary.py#L221) reconstructs weighted confusion cells, accuracy, per-label recall, balanced accuracy including absent labels, signed bias, MAE, ordered absolute-gap errors, distinct family support, macro/relative/absolute/pooled effects, logical total, oracle, regret, optimal/near shares, headroom recovery, worst loss, worst regret and panel break-even. A missing denominator stays undefined. No label precision statistic is inferred. |
| Descriptive strata and boundary tables | [secondary.py 267–329](../../../../scripts/review_0004/secondary.py#L267) checks class, representation, actual bytes, operation, position, magnitude, 64 KiB alignment, block diversity and incompressibility. Recompute weights, macro and byte-weighted effects, match, mean block size, label shift and reuse difference. Count each physical pair's lags once per arm, with denominators, censoring, unmappable re-encodes and sorted observed lags. |
| P, S, C, G and T decisions, omission stability and uncertainty | Existing [recheck.py 49–181](../../../../research/assisted/lab/recheck.py#L49) and [tail_record](../../../../research/assisted/lab/reviewer.py#L205) supply a second root reduction, multiplicity draws, fingerprints, endpoint ranks, means, dispersion, standard errors, degenerate widths, margins, label support, transfer omissions and tail conditions/signs. No full bootstrap was run. The reduced fixture substitutes its panel and inference behavior. Verify full ranks, all omissions and applicability separately under any later authority. |
| F and performance calculations | Existing [timecheck.py 45–182](../../../../research/assisted/lab/timecheck.py#L45) recalculates schedule, iteration count, choice, ranges, seeks, byte rate, clock bounds, resolution, medians/ranges, timed peak, means, throughput, slowdown, CPU, selector, memory, static comparison, root/omission gates and F. New [observations.py 74–106](../../../../scripts/review_0004/observations.py#L74) checks stride-prefault sums and counter shapes. [planning.py 84 onward](../../../../scripts/review_0004/planning.py#L84) reconciles both clocks and the [stress schedule](schedule.md). Check training time divided by 1,024 in both phases. |
| Resources, failure state, final decision | Recompute 12 round-ups of max(tree CPU, wall), elapsed ceilings, max(RSS sample, committed peak), active-process and unit closure. [Recovery](recovery.md) checks the attempt chain. [secondary.py 515–614](../../../../scripts/review_0004/secondary.py#L515) compares complete decision/table keys and recombines P/S/C, separate T, conjunctive transfer and repeat F including gate agreement. It checks the original discrepancy aggregation and absence of publication and product promotion. No new permission follows. |

### Accounting checks a reviewer can do without software

For each verified arm compare `P + 40 U + 48 N + 128` with first plus
incremental bytes. Normalize by `n + m` before weighting. Compare C64 and
F64 reuse using revised length `m` instead. The sign of either comparison
need not determine the other. Keep the earlier [negative suffix evidence](../../../../research/evidence/insertion-3.json).

For Forecast, Size and Full, modeled `M` is 496, 9,408 and 17,472 bytes.
At 1,024 uses the charge `48 + ceil(M/1024)` gives 49, 58 and 66 bytes.
The excluded serialized models were 1,194, 25,225 and 47,663 bytes.
These are separate price scenarios. For unpriced advantage `g` and
weighted inverse length `b > 0`, a finite lifetime `t` wins exactly when
`b (48 + ceil(M/t)) < g`. If `49 b ≥ g` no finite lifetime works, even
if infinite reuse at 48 bytes would win. For a nonzero metadata slope
`s` and difference `d` at multiplier one the zero is `1 − d/s`. Check
its sign and the two sides. Parallel lines have no unique crossing.

## Excluded readback results and retained objections

The portable readback returned **2, HOLD** with a complete JSON result.
A parser exit alone is insufficient evidence. The independent view digest
was `beea8fa9ae32d8f6a03380ff17c231f1912cc7bd931576a0701bd3145c88da6b`.
Counts below are software coverage. They carry no scientific sampling weight.

- 33 originals, 830 revisions including the small tail, 27 raw compression
  checks, 249,374,088 logical profile bytes and 790 ordinary 12-arm pairs.
  The 18 excluded held originals produced 45 Test, 8 Large, 13 Mixed and
  9 Media forecasts plus 36 pure shifts. All 111 decision rows were checked.
- 92,679 exact comparisons and 27,274 floating comparisons. The largest
  difference among the values inside the check limit was 6.366462912410498e−10.
  Only three condition diagnostics exceeded it.
- 1,248 validation and 3,996 held scores, with largest absolute difference
  3.4198199827528697e−12. All 104 validation choices, 333 held learned
  choices and 333 held labels agreed. Maximum scaled residual was
  8.773709437290936e−16. No changed discrete decision was observed.

| Validation fit | Penalty | Archived explicit Gram | Alternate design SVD | Absolute difference |
| --- | ---: | ---: | ---: | ---: |
| Size | 0.001 | 27387.184354593694 | 27387.184354534256 | 5.9437297750264406e−8 |
| Full | 0.001 | 42942.2585874151 | 42942.25858673602 | 6.790796760469675e−7 |
| Full | 0.01 | 4295.1258586830045 | 4295.125858673601 | 9.403265721630305e−9 |

With 17 rows and 79 or 148 retained columns the weighted design has a
null direction. In exact arithmetic the regularized Gram has minimum
eigenvalue λ and condition `1 + σ_max²/λ`. In the largest discrepancy the
formed matrix's computed smallest singular value was about
1.58e−14 below λ. That small displacement in the denominator is consistent
with the observed change. The unformed estimates from both vector sources
agree to about 1.5e−11 there. Replaying the same explicit matrix formula on
the stored inputs matches all ten stored condition numbers exactly.
This is a diagnostic for rounding sensitivity. A replay using the same
formula cannot clear the independent discrepancy.

The [registration](../../../../research/experiments/adaptive-chunking/review.md#L153)
names floating costs, predictions, contrasts and interval endpoints at
absolute 1e−9 and forbids any decision difference. [The fit](../../../../research/experiments/adaptive-chunking/analysis.md#L89)
also requires finite quantities and residual ≤ 1e−9. The extra screen on
conditioning is conservative. It does not redefine a registered endpoint.
Retain all three differences for B. Ask B to bound matrix formation and
solver rounding independently, identify which object is being compared,
and disposition any possible near-tie effect. No relative tolerance was
substituted. No prior software result was amended.

### What still needs direct observation

A stored counter cannot independently measure itself. The value checks
above cannot establish real cold-cache behavior, exclusive CPU residency,
page-fault absence, thermal or background interference, process overlap,
time spent per selector substep, timer call costs, true simultaneous RSS,
per-object Python allocation, storage high-water mark or terminal output
lost between checkpoints. A sum of separate peaks is not a simultaneous
measurement. For B, require independently synchronized counters and
witnessed activity, per-attempt process boundaries, resource and file
inventories, trace completeness, outcome bytes, sanitized stream custody
and interrupted-task closeout. Reconcile unexpected differences before
relying on any affected quantity. No field that exists only in the full
schedule is certified by the smaller fixture.
