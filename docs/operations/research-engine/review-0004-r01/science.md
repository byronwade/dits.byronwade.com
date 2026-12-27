# Scientific brief · What could disprove the proposal?

**For A after the first written assessment.** AI-prepared prompts for critique.
No experiment, estimate of effect or human attestation. Reference line numbers
are in the [registered files](../../../../research/experiments/adaptive-chunking/README.md)
at `9eef2d70628dfb9e20697a27f6422641ff2ac70a`. Those files control any
difference in wording. Record challenges as new decisions.

> Can measurable characteristics of digital content predict when FastCDC content-defined chunking will outperform fixed-size block chunking under different modification workloads?

The scientific premise is that the distribution of original bytes might add
information about future reusable boundaries beyond length and an edit forecast.
The important counterclaim is that the apparent benefit is entirely explained
by length, shift, repetition, forecast knowledge or how the store is priced.

At original ingest, choose one profile for both `x` and its next revision `y`.
Each pair and arm starts from an empty store. Conditioning on a declared
future distribution is allowed. Conditioning on the realized future is a
failure. Even favorable results have no direct implication for a long history,
a global store, physical space, semantic identity or production performance.

## Prior evidence and scope

The [original computational review](../../../../research/evidence/independent-review.md)
at lines 69–111 compares reused **occurrences** divided by edited length.
The three cases share eight 300,000-byte generated originals, plus one
separately held photo, one inserted `ff` byte, C64 and F64. Omission signs
decide the finite comparison. These are related conditions.

| Predecessor | Mean CDC minus fixed | Decision | Separate photo |
| --- | ---: | --- | ---: |
| [0001 · prefix](../../../../research/evidence/insertion-1.json) | 1681215/2400008 | Positive mean accepted | 26058/96649 |
| [0002 · middle](../../../../research/evidence/insertion-2.json) | 110523/600002 | Positive mean accepted | 26058/96649 |
| [0003 · suffix](../../../../research/evidence/insertion-3.json) | −66587/2400008 | Positive mean rejected | 722/13807 |

Six of eight synthetic suffix cases favored fixed blocks. All seven-seed
omission means were negative. The photo differed in length as well as bytes.
Final chunk lengths explained those nine appends. The sign reversal cannot
identify an effect of file type. Preserve both signs, keep every historical
case out of model selection and scoring, and retain the original rejection
whatever happens to the new hypotheses. The new contrast changes the target
to modeled cost and tests the incremental information in the sample.

## Prior research to challenge a novelty claim

Source check dated 2026-12-27 UTC. The registered evidence includes only
the first publication. The remaining sources are review leads. Do not
import their data or performance estimates into this experiment.

| Primary source and passage | Relevance and unresolved comparison |
| --- | --- |
| W. Xia, Y. Zhou, H. Jiang, D. Feng, Y. Hua, Y. Hu, Y. Zhang and Q. Liu, [FastCDC](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia), USENIX ATC 2016, [paper](https://files.usenix.org/s3fs-public/cdn/atc16-paper-xia.pdf), abstract and section 1, opening discussion of boundary shifts | Supports the mechanism and motivation for CPU measurement. The local Rust implementation, two-version objective and pre-edit learner need their own evidence. |
| E. Kruus, C. Ungureanu and C. Dubnicki, [Bimodal Content Defined Chunking for Backup Streams](https://www.usenix.org/legacy/events/fast10/tech/full_papers/kruus.pdf), FAST 2010, abstract and discussion of a short insertion on PDF p. 3 | Changing granularity near a novel region can reduce metadata costs. It uses information about stored data. This is an alternative to both fixed grids and one pre-ingest choice. |
| G. Wallace, F. Douglis, H. Qian, P. Shilane, S. Smaldone, M. Chamness and W. Hsu, [Characteristics of Backup Workloads in Production Systems](https://www.usenix.org/legacy/events/fast12/tech/full_papers/Wallace2-9-12.pdf), FAST 2012, section 5.1.1, PDF p. 10 | Tracking unique chunks and repeated references has different costs. More matches need not mean lower storage. Their workload cannot validate DITS's chosen byte prices. |
| H. Wu, C. Wang, K. Lu, Y. Fu and L. Zhu, [One Size Does Not Fit All](https://ieeexplore.ieee.org/document/8411025/), CCGrid 2018, pp. 213–222, DOI 10.1109/CCGRID.2018.00036, publisher abstract | SmartChunker estimates configurations from samples. A broad claim of inventing sample-based selection is untenable. A full comparison would need its information set, sampling charge, prediction unit, baselines and objective. |
| L. Schultz, O. Randall and P. Lu, [Common Pitfalls with Data Deduplication Parameters and Metrics](https://ieeexplore.ieee.org/abstract/document/10825314), IEEE Big Data 2024, pp. 312–321, DOI 10.1109/BigData62323.2024.10825314, abstract | Nominal and observed chunk lengths can diverge across files. Demand realized distributions before attributing a cost difference to the boundary rule. |
| M. Gregoriadis, L. Balduf, B. Scheuermann and J. Pouwelse, [Benchmarking Content-Defined Chunking Algorithms for Data Deduplication](https://arxiv.org/abs/2610.13704v1), preprint v1, 2026-10-09, abstract | Thresholds and normalization can confound the base algorithm. Treat each tested profile as a complete configuration. This preprint supplies no evidence about the DITS predictor. |

The local [source record](../../../../research/index.jsonl) `DITS-V1-SOURCE-XIA`
identifies the retained USENIX page and PDF. Their bytes were checked in the
protected acceptance archive. The custodian should provide only the permitted
source material to A. Retain license and retrieval evidence separately.
The other entries were checked at the specified passages or abstract only.
They have no sealed local copy in the registration. No exhaustive priority
search, replication or claim of novelty is warranted. A reviewer requiring
additional primary material should request it before endorsing such a claim.

## Design, estimand and falsification

See [dataset](../../../../research/experiments/adaptive-chunking/dataset.md)
lines 10–29 and 81–171, [measurement](../../../../research/experiments/adaptive-chunking/benchmark.md)
lines 6–107, and [analysis](../../../../research/experiments/adaptive-chunking/analysis.md)
lines 7–41, 112–145 and 147–227. The [inventory](authorization.md#planned-inventory)
gives all counts, widths, edits and forecasts.

For lengths n and m, charge the bytes in the union of distinct payloads
once, 40 bytes per distinct entry, 48 per **occurrence** and 128 header
bytes. Call this A. Repeated matches can raise reuse without lowering
A. For one profile s and forecast p take the within-case expectation

$$
L_s = \sum_j w_j A_{sj}/(n+m_j), \qquad
L_\pi = L_{\pi(x,p)} + D_\pi \sum_j w_j/(n+m_j).
$$

The expectation uses uniform cases within each forecast operation. Choose
before observing j. Compute the oracle by minimizing the expected cost of
one arm. Averaging the minimum after every edit would inflate attainable
savings. Compare oracle headroom with each margin including the selector
charge. Report pooled bytes separately. A positive contrast uses
comparator cost minus Full cost in units of combined logical length.

Constants and the original-length rule have zero incremental charge.
The learned charge is 48 + ceil(M/1,024) bytes. Forecast, Size and Full
have modeled M of 496, 9,408 and 17,472 bytes, giving 49, 58 and 66 bytes
respectively. A short or highly compressed file can make that charge
dominant. Reprice metadata at 0, ½ and 2 times baseline. Check actual
serialization, one-use and infinite model life, break-even lifetime and
rank reversals with choices held fixed.

| Claim | Null or adverse alternative | Registered support and decisive contrary evidence |
| --- | --- | --- |
| P · winner prediction | Full improves three-way accuracy over Size by at most 0.03 | True gap `L_F64 − L_C64` above 0.005 favors CDC, below −0.005 favors fixed, otherwise tie. Use rounded predictions and exact true gaps. Require lower endpoint > 0.03. Upper ≤ 0.03 refutes the required gain when eligible. |
| S · net selection | At least one of twelve constants or `for_size` is within 0.005 or better | All thirteen lower endpoints must exceed 0.005. Any stable upper endpoint ≤ 0.005 refutes the conjunction. Report C64 explicitly. |
| C · content contribution | Size or Forecast is within 0.001 or better | Both lower endpoints must exceed 0.001. One stable upper ≤ 0.001 suffices to refute. Superior P alone cannot establish C. |
| T · append mechanism | A conditional counterexample exists, or either sign panel falls short of 95% | In an applicable append, CDC reuse is n−c and fixed reuse n−f, so the normalized difference is (f−c)/(n+1). Here c is the last actual C64 length and f is n mod 65,536. One applicable discrepancy refutes the identity. Zero applicable cases leaves it untested. Score **all** appends, including ties, failed premises and repeats. Require ≥365/384 generated and ≥23/24 repeated, with omission sensitivity. |
| G · transfer | Some comparator has no positive saving on at least one panel | Large, Mixed and Media each need positive means against all fifteen alternatives including every family omission. A stable nonpositive cell refutes. A reversal leaves the affected contrast unresolved. No pooled rescue. |
| F · feasibility | Any exactness failure, excessive CPU, memory or throughput cost | Require exact reconstruction and controls, Full/C64 CPU ≤1.10, throughput ≥0.90, selector/C64 CPU ≤0.10 and each matched peak increase ≤16 MiB. Wrong bytes fail. Stable measured resource failure refutes on this host. Missing precision, omission instability or repeat disagreement prevents a favorable verdict. |

T requires preservation of earlier CDC chunks and all complete fixed blocks,
replacement of the final CDC chunk and absence of any additional remainder
matches. A forced surviving cut or repeated payload may defeat those premises.
The identity largely follows from its conditions. Its coverage and the
unconditional sign test carry different information. Preserve diagnostics
for the 1,224 other offsets. Do not route tail information into the learner.

Practical transfer requires **P, S, C, G, F and independent verification**.
T stands alone. Separate failure to clear a margin from proof of equality.
A missing required panel, invalid control, leak or unresolved discrepancy
blocks a positive conclusion. There is no optional extension or second look.

## Model and inference audit

1. The model sees p, log length and residue and threshold indicators for
   the six widths. Sample all bytes through 65,536, otherwise sixteen
   disjoint 4,096-byte windows starting at floor(i(n−4096)/15), i=0…15.
   Full adds normalized entropy, zero and maximum frequency, distinct-byte
   fraction, 16-byte word repetition, equality at five lags (1, 4, 16, 64,
   256), minimum and maximum window entropy. Check within-window pairing.
   No realized edit, label, cut, class, seed, timing or compression statistic
   may enter prediction. Audit whether the operating forecast could be known.
2. Fit twelve cost outputs by weighted ridge with a free intercept, columns
   p, v and all p-by-v interactions (83 Size, 155 Full). Use binary64, fixed
   row order, fit-only weighted scaling, drop exactly constant columns.
   Check conditioning and relative residual ≤1e−9. Select λ from 0.001,
   0.01, 0.1, 1 by Validation net loss once. Round to nearest 1e−9, ties
   to even, for decisions only. Prefer larger λ on ties, then the registered
   arm order C64, F64, C4, F4, C8, F8, C16, F16, C256, F256, C1024, F1024.
   Refit once on Development plus Validation. Compare the separate QR fit.
3. Freeze the forecast lookup, best training constant, scalers, fits and
   original-only predictions before unlocking any holdout. Require exact
   discrete agreement even inside the absolute 1e−9 numerical tolerance.
   Report confusion, recall, balanced accuracy, biases, absolute gap errors,
   naive labels and the six matched-width comparisons alongside net regret.
4. Average successively with equal weight for classes, families, sizes,
   representations and eligible forecasts. Only 80 primary test families
   support inference. Pair methods on the same cases. Reuse identical
   resampling indices across all 16 contrasts. Draw 16 roots with replacement
   within each class, 64,000 times, with the registered stream. For nominal
   simultaneous 95% intervals use one-based ranks 100 and 63,901 without
   interpolation. The single-tail fraction is 0.05/(2×16). Flag degeneracy.
5. Recompute all 80 omissions using 15 draws in the affected stratum,
   equal class weights, fresh specified tags and the same label checks.
   Require each P label in at least five distinct retained roots. A
   classification change yields inconclusive for that contrast. Stable
   refutation of one required contrast defeats a conjunction. Otherwise
   all must pass for support. No added data, retuning or label merging.

## Where the design could mislead

These are implications and open objections. No observed frequency or power
has been inferred. See the [action register](objections.md) for assigned
responses.

- **Precision.** With root differences in [−1,1], even an independent-root
  worst-case standard-error bound 1/√80 ≈ 0.112 is large beside 0.03.
  Five roots supporting a rare label suffice initially, but deleting any
  one of those five makes P ineligible for that omission. Repeated draws
  do not create families. A fixed fit omits uncertainty from retraining.
  Discrete or repeated structures can yield degenerate intervals. Report
  interval widths relative to 0.03, 0.005 and 0.001. No power guarantee.
- **T is unusually sensitive.** One error among the 24 repeated appends
  passes the pooled count. Omitting the other root leaves 11/12, below
  95%. At 365/384, at least one root is perfect because only 19 mistakes
  are spread across 32 roots. Omitting it leaves 353/372, below 95%.
  Preserve both raw thresholds and the resulting instability. These are
  arithmetic examples only.
- **Coverage.** Synthetic classes carry equal weight by design. Their
  frequencies in actual repositories are unknown. Periodic root modulo
  four determines motif length, families at different sizes use separate
  streams and raw/wrapped siblings are dependent. Large reuses Test
  roots. Mixed is one synthetic class. Eight familiar files clustered by
  source, codec and asset pipeline cannot support a population claim.
- **Structural confounding.** Grid-adjacent lengths, content-dependent
  wrapper sizes, file truncation and forced cuts can explain differences.
  Nominal targets need not yield equal realized widths. Compare alignment,
  length, low diversity, actual counts, compressed and raw strata and the
  size-only interaction model. Even an incremental C result is predictive
  evidence conditional on this representation and model class.
- **Forecast advantage.** A pure operation forecast is optimistic. Encode
  eligibility itself signals representation. Fixed templates may let the
  learner infer the generator. Shift and Balanced reuse interventions.
  Compare pure I and D diagnostics and score the original choices under
  each eligible (p+eⱼ)/2 mixture. Report worst regret, losses and minority
  misses even if average accuracy rises.
- **External validity.** XOR and direct container edits can produce invalid
  files. Only the declared lossless R operations test decoded equivalence.
  Warm-resident two-version costs exclude repository history, global sharing,
  cold device latency, physical packing, maintenance and migrations. Neither
  projected savings nor a software rehearsal establish a delivered feature.
