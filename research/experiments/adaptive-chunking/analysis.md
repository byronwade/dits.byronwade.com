# Prediction and inference for DITS-INV-0004-R01

**Maturity** Design. This is the statistical registration for the
[questions and margins](README.md#predeclared-questions-and-decisions).
All thresholds are prospective. No model or effect size has been estimated.

## Decision and estimand

An example is one original x and one declared [forecast](dataset.md#forecasts-available-at-selection)
p. The target is the complete vector of expected normalized storage costs
for the twelve [arms](README.md#candidate-strategies). For case j let m_j
be the revised length, n the original length, w_j the forecast weight,
and A_sj the [payload and metadata](benchmark.md#byte-accounting) for arm s.

$$
L_s(x,p)=\sum_j w_j \frac{A_{sj}}{n+m_j}, \qquad
L_\pi(x,p)=L_{\pi(x,p)}(x,p)+\sum_j w_j \frac{D_\pi}{n+m_j}.
$$

A policy picks an arm **once**. D is the decision charge below. Average the ratios at the case level. Report pooled absolute
bytes separately. The primary benefit against policy b is the paired mean of
`L_b − L_full`. Positive favors the full selector. Relative reduction is that
mean divided by mean `L_b`. Never use relative percent as percentage points.

Within each split give equal weight successively to class, family within
class, size within family, representation within size and forecast within
representation. Thus a raw file has four equally weighted forecasts, a
wrapped one five. Within forecast use w_j, excluding U. Each primary test
class has 16 roots, giving 80 root summaries and 2,160 decision examples.
Use the same hierarchy for fitting, validation, accuracy and all paired
comparisons. For Media replace the hierarchy above forecast by equal
file weights. Publish the full tables, including ties, extremes and losses.

The best attainable single choice for the stated forecast costs
`min_s L_s` before decision charges. Its gap below each comparator bounds
the possible saving. Report this headroom, the net regret
`L_full − min_s L_s`, and how much of the headroom over C64 is recovered
when the denominator is positive. Give the share of decisions selecting an
exact minimum and within 0.005 of it, before charges. Never select the best
profile *per realized revision*. A winning static profile chosen on Test
is a descriptive bound only.

## Input contract

All selectors may use the five probabilities p. Length n counts stored
bytes, including a wrapper. The bounded sample of x is fixed before any
labels are formed.

1. If n ≤ 65,536, use one window containing all bytes. Otherwise use sixteen
   disjoint windows of 4,096 bytes starting at `floor(i*(n−4096)/15)`
   for i=0…15. Count every byte read and every seek. No adaptive sampling.
2. The size vector consists of `log2(n)`, then `(n mod b)/b` and
   `1[n ≤ b]` for each fixed width b in increasing order. This lets the
   reduced model exploit boundary alignment without reading content.
3. Add twelve content values to the full model. With empirical frequencies
   f over all sampled bytes, use Shannon entropy `−sum(f*log2(f))/8`
   over positive frequencies, zero fraction, maximum frequency and distinct
   byte count divided by 256. Use `1−distinct/count` for complete,
   non-overlapping 16-byte words starting at each window origin, pooling
   words across windows by exact equality. For lags 1, 4, 16, 64 and 256
   use the equal-byte fraction over all valid within-window pairs for
   that lag. Add the minimum and maximum per-window normalized entropy.
   Use zero for an unavailable word or lag statistic. Never create pairs
   across a window break.
4. Form design columns in order p, vector v, then all `p_i * v_j` in
   forecast-major order. Use the size vector for Size and its concatenation
   with content for Full. Each gets an unpenalized intercept. Forbid class, root,
   rank, file name, format label, extension, split, seed, previous outcomes,
   measured compression ratio, actual cuts, modified bytes, future timings
   and actual edit parameters. No trial chunking as a feature. T uses its
   own boundary information and cannot feed these predictors.

## Baselines and fitting

- Evaluate all twelve constants including **C64** and **F64**, plus the
  unaltered `for_size(n)` choice. Also identify the single constant with
  lowest development-plus-validation mean before test disclosure.
- **Forecast** stores five conditional mean vectors of L by forecast,
  computed by renormalizing the training row weights within that forecast.
  Choose the lowest component. For the separate pure I and D diagnostics,
  use the Shift vector for this table.
- **Size** and **Full** fit a multi-output linear ridge regression to the
  twelve costs. Use weighted means and population standard deviations from
  the fitting rows only. Drop exactly constant columns. Normalize weights
  to sum to one. With standardized row z, intercept a and coefficient
  matrix B, minimize

$$
\sum_i w_i \left\|L_i-a-z_iB\right\|_2^2+\lambda\left\|B\right\|_F^2.
$$

Use binary64 with deterministic row order (class name, numeric root,
length, raw before wrapped, listed forecast order), one thread, unpenalized
intercept, and Cholesky solution of the centered regularized system.
Record conditioning, residuals and finite-value checks. Reject a non-finite
quantity, a failed factorization or infinity-norm relative residual over
`1e-9` (divide by the maximum of 1 and right-hand-side norm). Compare an
independent augmented least-squares solve during verification.

For each ridge model fit exactly λ in {0.001, 0.01, 0.1, 1} on Development.
Select the smallest weighted **net realized storage loss** on Validation.
Round validation means and predicted arm costs to nearest 1e−9, ties to
even, for decisions only. On a validation tie use larger λ. On an arm tie
use C64, F64, C4, F4, C8, F8, C16, F16, C256, F256, C1024, F1024 in that
order for every policy. No added interactions, custom class thresholds,
random searches, early stopping, second tuning pass or test-based choices.
Refit once including Validation with the selected λ, recomputing scalers.
Refit the forecast table on the same union. Freeze model bytes, transforms,
constants, order, software and all holdout predictions before unsealing any
holdout labels. Retain all candidate scores and unsuccessful fits.

### Decision cost

For a constant or `for_size`, D=0. Their profile ID already fits in the
common header. Charge each learned policy 48 bytes for a decision record
(32-byte model reference and 16 bytes of policy and forecast information)
plus `ceil(M/1024)` bytes per pair for a frozen model shared over 1,024
decisions. M is a **modeled** size in bytes, 16 bytes of header plus
8 × 60 for Forecast or `8*(12*(d+1)+2*d)` for ridge with d original design
columns. Keep slots for dropped columns, zero weights and unit scale.
Also disclose actual serialized size and repeat accounting with actual M,
a one-decision lifetime and the limit of infinite reuse. Keep the 48-byte
charge in each case. Report the first positive integer lifetime at which
net saving becomes positive versus C64, or state that none exists.
Measure sample acquisition, extraction, inference, serialization and
training [separately](benchmark.md#operational-gates).

## Predicting which family wins

For P the true gap is `g=L_F64−L_C64`, positive for a CDC advantage.
Classify as CDC for g > 0.005, fixed for g < −0.005, otherwise a practical
tie. Use exact target comparisons. Predict with the difference of the two
rounded scores for each model. This common outcome separates the ability
to predict a meaningful win from the twelve-way cost of acting on it.

Report weighted three-way accuracy, confusion matrix, per-class recall,
balanced accuracy over all three labels, mean absolute gap error, signed
bias and error by true-gap magnitude. Include constant CDC, fixed, tie and
the development-plus-validation majority label as naive predictions
(majority ties prefer tie, CDC, fixed in order). Report all six matched
width comparisons descriptively, including the forecast-weighted difference
in exact reused fraction. Show instances in which the byte-reuse winner
loses on total cost. Undefined conditional metrics stay unavailable.
P cannot pass or be refuted unless each true label occurs in at least five
distinct held-out roots. Do not collapse rare labels after inspection.

## Confirmatory decisions

Use unrounded test means and predeclared absolute margins.

| Contrast | Statistic per example, averaged as above | Null | Support requires |
| --- | --- | --- | --- |
| P (1) | Correct Full label minus correct Size label | ≤ 0.03 | Lower endpoint > 0.03 |
| S (13) | Cost of each constant and the size rule minus Full cost | At least one ≤ 0.005 | Every lower endpoint > 0.005 |
| C (2) | Cost of each of Size and Forecast minus Full cost | At least one ≤ 0.001 | Both lower endpoints > 0.001 |

1. Collapse each paired contrast within root, retaining all descendants.
   Make 64,000 stratified paired bootstrap replicates. In each of the five
   classes draw 16 test roots with replacement and average class means
   equally. Share indices across all 16 contrasts. Use CPython 3.12.10
   `random.Random` seeded as in the [generator](dataset.md#deterministic-generation)
   with class `analysis`, root `00`, L=0 and tag `bootstrap/all`.
   Reuse only the integer seeding step, without a `randbytes` call.
   Use `randrange` once per draw in replicate, alphabetical class, draw
   order over roots sorted numerically. Save exact resampling indices or
   their archived deterministic recipe and verified digest.
2. Report means, between-root dispersion, bootstrap standard errors and
   simultaneous nominal 95% percentile intervals. Bonferroni allocates
   0.05/16 across contrasts and splits it across tails. Use sorted ranks
   100 and 63,901 (one-based, no interpolation). These intervals assess
   sensitivity to resampling roots **within the chosen generators**,
   conditional on this fit. Discrete outcomes, repeated structures and
   16 families per class can make them unstable or degenerate. For P, a paired root score lies in [−1,1]. Even with
   independent draws the worst-case standard error bound for an equal
   mean of 80 roots is `1/sqrt(80)`, about 0.112. Precision may be poor
   relative to the 0.03 margin. There is no power guarantee, population
   coverage claim or estimate of retraining variability. Report the interval widths against the margins. No added
   roots or extra looks in response to poor precision.
3. Support each contrast only as in the table. Refute the required effect
   if its upper endpoint is ≤ its margin. Otherwise classify inconclusive.
   Repeat the decision omitting each whole root in turn, retaining equal
   class weights, drawing 15 in its class and using tag
   `bootstrap/omit/class/root` with the omitted name and two-digit ID.
   Recheck minimum label support. A classification change makes that
   contrast inconclusive. Flag any resampling interval of zero width and
   limit its interpretation to the observed panel.
4. Support a claim only if all its contrasts pass. One stable refutation
   suffices to refute a required conjunction. Otherwise leave it open.
   A failed validation, leak, missing required data, near-threshold numerical
   disagreement or incomplete check prevents a favorable conclusion.
   A refuted margin does not prove equality. Report negative and contrary
   cases explicitly. Do not turn an exploratory subgroup into confirmation.

## Transfer and sensitivity

For G, apply the frozen selector separately to Large, Mixed and Media.
Require strictly positive mean net savings against **all 13** static or size
policies and both reduced selectors in **each** panel, including after each
single family omission. Give equal weight to the remaining families within
the affected class. A stable nonpositive contrast on any one panel refutes
this transfer requirement. A sign reversal on omission or an incomplete
panel leaves that contrast inconclusive. No pooled rescue or population
inference. Report P accuracy, label support, per-file regret, worst loss
and C64 comparisons on each panel even when transfer fails.

Use the following diagnostics without changing fits, decisions or thresholds.

- Report class, representation, actual size, operation, position and
  magnitude tables. Report macro and byte-weighted effects, match rates,
  observed block sizes and shifts in the C64/F64 win label. Compare clean
  alignment, unaligned ends, low diversity and incompressible inputs.
- Challenge the forecast. Evaluate pure I and pure D with the frozen
  transforms. Separately **hold the originally selected arm fixed** and
  score it against realized mixtures `(p+e_j)/2` for every eligible
  operation j, where e_j is the pure operation. Include forecast-only
  and size controls and report the worst loss over misspecifications.
- Reprice metadata and model lifetime under the [declared scenarios](benchmark.md#byte-accounting).
  Compare with the reuse-only metric in the older investigation. Show
  break-even points and rank reversals. No refitting under revised prices.

T has its own [exact falsifier](benchmark.md#tail-prediction).
A claim of useful, transferable content selection requires P, S, C, G
and [F](benchmark.md#operational-gates) plus independent verification.
Report T separately whether or not the predictor succeeds. Even a clean
pass justifies at most a reviewed engineering proposal. Negative findings
close failed claims within scope. Preserve unresolved mechanisms and
dependencies in the [research record](../../RECORDS.md).
