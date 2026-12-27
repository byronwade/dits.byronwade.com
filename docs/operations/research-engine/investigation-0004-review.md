# DITS-INV-0004-R01 engineering response for independent review

**Maturity:** Experimental

**Disposition remains pending.** This is an implementation supplement to
[the draft](../../../research/experiments/adaptive-chunking/README.md)
and its [eight independent review items](../../../research/experiments/adaptive-chunking/review.md).
The original registration remains byte-for-byte intact. The current
assignment authorized writing a runner and verifier. It granted no
scientific verdict, release of data, generation, measurements or spending.
The review package has no favorable default.

## 1. Question, ancestry and falsifier

The prediction is made from an original and a workload forecast before the
edit, using one choice for both versions. In 0001 and 0002 a single prefix
or interior insertion favored the registered CDC comparison on the bounded
panel. In [0003](../../../research/evidence/insertion-3.json) the suffix
criterion was rejected. The held-out photo is outside the eight-root mean.
The [computational review](../../../research/evidence/independent-review.md)
shares the core. None of these results supports a blanket claim about
content selection. No archived observation is a fitting row.

This comparison asks whether content contributes after controlling for
length, alignment and a known workload distribution. Prediction accuracy
and net storage are distinct. Even perfect label prediction can pick a
poor profile among twelve or consume its gross saving in decision bytes.
A refuted conjunction or adverse transfer stays adverse.

## 2. Source and prior methods

* The retained [Xia et al. FastCDC source](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)
  identifies the method and its CPU motivation. The archived page and PDF
  were read locally and matched the recorded digests in the
  [source index](../../../research/index.jsonl). The paper does not supply
  the selection outcome for these paired workloads.
* [Kruus and Ungureanu, FAST 2010](https://www.usenix.org/conference/fast-10/bimodal-content-defined-chunking-backup-streams)
  address different granularities within backup streams. Dynamic choices
  informed by duplicate behavior are an alternative to a single pre-edit
  decision.
* [Wallace et al., FAST 2012, section 5.1](https://www.usenix.org/legacy/events/fast12/tech/full_papers/Wallace2-9-12.pdf)
  examine workload differences, chunk size and metadata charges. Increased
  matches can coexist with higher overall cost.
* The [SmartChunker paper, CCGrid 2018](https://ieeexplore.ieee.org/document/8411025/)
  describes estimating a configuration by sampling. The publisher abstract
  alone establishes relevant prior selection work. It cannot establish
  equivalence to this exact predictor or superiority over it.

The added citations are review leads checked on 2026-12-27, outside the
frozen training data and V1 evidence. Full-text comparison, prior publication
coverage, rights and novelty review remain open. Claim no novelty. The
independent reviewer must include source custody and disclose gaps.

## 3. Profiles and reproducible code

The registered six Git objects belong to
`9eef2d70628dfb9e20697a27f6422641ff2ac70a`. The pinned design baseline is
`d38c869da910331901da0d35c83a00f75813398c`. The runner verifies the
unchanged core chunk source and media catalog. The workspace dependency lock
has since changed. Record the actual commit, Cargo lock, interpreter,
machine, release binaries and build tools for each approved run. Re-review
any condition that differs from the agreed one.

| CDC | Constructor | Minimum, target, maximum in KiB | Matched grid |
| --- | --- | --- | --- |
| C4 | small | 1, 4, 16 | F4 |
| C8 | max_dedup | 2, 8, 32 | F8 |
| C16 | project | 4, 16, 64 | F16 |
| C64 | default | 16, 64, 256 | F64 |
| C256 | media | 64, 256, 1024 | F256 |
| C1024 | fast | 256, 1024, 4096 | F1024 |

The size rule uses stored length, through 65,536 bytes for C16, through
10,485,760 for C64 and C256 above it. The
[serial probe](../../../packages/dits-core/examples/adaptive_probe.rs)
writes no product object. The two readers share the FastCDC library and
BLAKE3. Fixed recuts are also checked by direct offset arithmetic.
T predicts the sign of `f − c` from the grid remainder and last actual
CDC chunk. The identity requires survival of the earlier cuts, replacement
of the last CDC cut, surviving whole fixed blocks and no unexpected
remainder matches. Repeats and maximum-size cuts can invalidate it.

## 4. Allocation, forecasts and lineage

The [inventory implementation](../../../research/assisted/lab/inventory.py)
reserves five classes with 32, 16 and 16 roots per class for development,
validation and test. Three sizes yield 960 latent originals. Large adds 80
on the same test roots. Mixed adds 48. Each latent original has two
representations. Eight cataloged media files add eight originals. The
result is 2,184 ordinary originals with 70,980 pairs including controls.
T adds 408 originals, 1,632 insertions and 408 unchanged controls. The
855,024 headline arm evaluations exclude T controls, timing and verification.
These are counts from the design only.

The generator and verifier use separate implementations of the byte
recipes. Exact cross-split collisions quarantine the run. For aligned
1 KiB block sets with at least 16 distinct members, the exact Jaccard
threshold compares `19 × shared` against `9 × (left + right)`. Other flags
require signed lineage adjudication. Low diversity, a public recipe and
shared family structure can hide dependence even without a collision.
The custodian must withhold held-out labels through prediction lock,
check licenses and parent provenance, record prior access and retire
exposed panels. File hashes alone cannot prove blinding.

## 5. Estimands, inference and power

[Selectors](../../../research/assisted/lab/model.py) use stored length,
forecast and at most 65,536 original bytes. The two ridge designs have
83 and 155 columns. Keep all four validation candidates and the exact tie
rule. The alternate reader uses a separate feature calculation and an
augmented QR solver. A different chosen arm fails verification even if
the floating scores differ by less than 1e-9.

| Claim | Required decision |
| --- | --- |
| P | Lower endpoint above 0.03 for Full minus Size label accuracy, three labels in at least five held-out roots each |
| S | Every one of 13 lower endpoints above 0.005 after charges |
| C | Both incremental effects above 0.001 |
| G | Positive savings against all 15 alternatives in each of Large, Mixed and Media, stable under omissions |
| T | No applicable identity exception, at least 365 of 384 and 23 of 24 correct signs respectively, with omission sensitivity |
| F | Exact reconstruction, CPU ratio at most 1.10, throughput ratio at least 0.90, selector CPU at most 0.10 of C64, peak increase at most 16 MiB |

The [resampling code](../../../research/assisted/lab/inference.py) uses
64,000 synchronized stratified draws for 16 contrasts, ranks 100 and
63,901, then 80 full-root omissions. A reversed classification is
inconclusive. At 80 roots, the worst-case standard-error bound for P is
about 0.112, substantially larger than the 0.03 margin. S and C can also
be unresolved if root variation dominates their margins. The transfer
panels have finite descriptive scope, especially eight media files.
T is a finite sign test. F applies only to the recorded host. No extra
looks or sample extensions are allowed to improve precision.

## 6. Measurements and limits

[Exact costs](../../../research/assisted/lab/measure.py) distinguish
occurrence reuse from unique new payload. Metadata is 40 bytes per
unique chunk, 48 per occurrence and two 64-byte headers. These are model
prices. [Sensitivity](../../../research/assisted/lab/scoring.py) varies them
and the lifetime and serialized size of the learned policy. No physical
storage or network measurement follows from those prices.

The controls include four original golden triples, 27 archived pairs,
profile-size exceptions, alternate recuts and separate damaged copies.
A valid unmodified control must survive. A changed digest, missing payload,
truncated piece and shifted offset must each be detected. Preserve the
corruptions. The verifier checks byte strings independently of the
primary hash table. Printed hashes are insufficient.

The timing schedule is 680 scenarios × 16 policies × 6 fresh batches.
Five measured batches follow a warm-up. The conservative envelope is one
worker, 86,400 core seconds, 129,600 elapsed seconds, 8 GiB resident and
128 GiB storage per pass. T stays within 7,200 core seconds, 2 GiB
resident and 4 GiB scratch. A timing repeat needs independent authority.
Even if all 24 core-hours went to timing, the allowance would be about
1.32 seconds per launch including work. Python startup, backup latency
and 65,280 fresh processes may exhaust it. The [software-only rehearsal](0004-execution.md)
records actual fixture consumption. The registered matrix is unmeasured.
The supervisor charges at least the full supervised elapsed duration
against the CPU allowance. The pass deadline also counts idle time.
Windows enforces aggregate committed memory, affinity, job lifetime
and user CPU with a Job Object. A watchdog samples resident memory,
kernel and user CPU, authority and deadlines. Reserve separate storage
and enforce host limits for disk and transient resident usage. No approval
can rely on sampling alone. Unresolved measurements leave F inconclusive.
Do not change thresholds or discard slow runs.

## 7. Retention, authority and independent checks

Validate [the original schema](../../../research/experiments/adaptive-chunking/manifest.schema.json)
and each case definition as well as the final summary. See the
[operator instructions](assisted.md) for the explicit sequence. Every
manifest belongs to one attempt and a fixed checkout. Seal the plan before
the child can read data. Reference input bytes and literal edit deltas by
SHA-256. Mirror them before the verified-unit checkpoint. No provider,
automatic continuation or public catalog path exists for this phase.
A second supervisor must not relaunch a disclosed test. The reviewing
custodian must independently test restore from the protected backup.

The [verifier](../../../research/assisted/lab/reviewer.py) writes its own
tables before opening the comparison summaries. It regenerates source
bytes, edits, fixed grids, costs, predictions, resampling indices,
omissions, classifications, timing aggregates and repetition gates.
It shares the schema, Rust core, hash, Python runtime, libraries and
archive transport. The shared FastCDC implementation limits the
independence of the cuts. A clean, isolated verifier run and independent
human disposition are required before any real conclusion.

## 8. Independent disposition

No reviewer, test-data custodian or verifier has been designated by the
owner. No identity has been invented. Assign separate individuals with
separate signing custody. The author and operator must also be named.
The custodian binds all eight responses, dissent, access log, source
materials, limits, phase and exact code to the custody signature. The
scientist independently reviews the exact plan. The implementation reviewer
signs a separate `implementation` decision. Finance approves the
resource limits and the operator authorizes the invocation. The verifier
can dispute the result. Document refusal or revision as a new linked record,
preserving this draft. No agent receives any signing key.

**Recommendation** Send for independent review. Keep DITS-INV-0004 locked.
No pilot, measurement, provider budget, disclosure of results or product
change is authorized.
