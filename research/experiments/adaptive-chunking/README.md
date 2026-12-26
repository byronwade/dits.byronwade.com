# Predicting when content-defined chunking is worth its cost

**Maturity** Design

**Investigation** `DITS-INV-0004` · **Round** `DITS-INV-0004-R01`

**State** Proposed preregistration for independent review. No approval, data
collection, fitting, experimental execution or result. Prepared 2026-12-26
against `d38c869da910331901da0d35c83a00f75813398c`.

> Can measurable characteristics of digital content predict when FastCDC content-defined chunking will outperform fixed-size block chunking under different modification workloads?

## Decision being tested

A writer has an original byte string `x` and a forecast of the next kind of
edit. Can it choose **one** chunking profile before storing `x` that reduces
the total cost of keeping `x` and its next revision `y`? The writer must
use the same profile for both versions. It cannot inspect `y`, learn the
realized edit, try all profiles for free, or re-chunk an already stored base.
Each pair starts with an empty, isolated store. This is a two-version
experiment. Histories, global deduplication and changing a deployed profile
would require different studies.

There are three distinct claims. Predicting which of two methods wins is
useful scientific information. Choosing among twelve methods must also
save bytes against strong static alternatives. The content measurements
must justify their cost above simply knowing length and the forecast.
The primary quantity is a modeled, fully specified byte count. Independent
resource and reconstruction checks determine whether a storage result
merits a later engineering proposal.

## Evidence carried forward

This is the first follow-up to the [boundary question](../../../docs/research/investigation-roadmap.md#1-can-the-original-chunk-boundaries-predict-when-an-insertion-loses-reuse).
Its predecessors are `DITS-INV-0001`, `DITS-INV-0002` and `DITS-INV-0003`,
the [prefix, middle and suffix investigations](../byte-insertion.md).
These IDs are catalog aliases for existing evidence. The earlier protocol,
experiment bytes and verdicts stay frozen.

On the eight-seed panel the [suffix investigation](../../evidence/insertion-3.json)
**rejected** a positive mean difference in reused bytes. Its exact mean
was −66587/2400008 of edited length. Six synthetic cases favored fixed
blocks. The separately held photo favored FastCDC by 722/13807. The
[separate review](../../evidence/independent-review.md) found that final
chunk lengths explained those nine traces. One file length and a single
photo cannot distinguish content effects from length effects. The new
append analysis retains both signs and tests this explanation separately.
Neither a new predictor nor a larger panel can revise that original verdict.

- [Xia et al., *FastCDC: A Fast and Efficient Content-Defined Chunking Approach for Data Deduplication*, USENIX ATC 2016](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)
  supplies method provenance. The [local record](../../index.jsonl) identifies
  the cached publisher page and PDF. No adaptive advantage is attributed to
  that paper. Broader prior-art review remains a precondition to a novelty claim.
- [Canonical source](../../../packages/dits-core/src/chunk.rs), the
  [dependency lock](../../../Cargo.lock), [golden vectors](../../../packages/dits-core/tests/golden.rs)
  and [existing comparative workloads](../../../benchmarks/comparative/README.md)
  define implementation context and adverse cases. Earlier measurements are
  excluded from training, validation, selection and prospective scores.

## Predeclared questions and decisions

The [dataset specification](dataset.md), [benchmark method](benchmark.md),
[prediction and inference plan](analysis.md), [manifest specification and
review checklist](review.md) and [run schema](manifest.schema.json) together
constitute this draft. Freeze all six files at one reviewed Git revision.
Record approval by a new index event. A revision after review requires a
linked amendment and a new decision before work can begin.

| Claim | Null or competing explanation | Required alternative |
| --- | --- | --- |
| P · Can content predict a win? | Original bytes add at most 3 percentage points to three-way accuracy over size and forecast. | Accuracy gain exceeds 3 points for default FastCDC versus fixed 64 KiB on the held-out families. |
| S · Does selection improve storage? | At least one constant profile or the existing size rule is within 0.5 percentage points of the selector or beats it. | The selector saves more than 0.5 points of the combined logical length against **each** of the 13 comparators, after decision metadata. |
| C · Is the content responsible? | A forecast lookup or the same model without content is within 0.1 points of the full selector or beats it. | The full selector saves more than 0.1 points against **both**. |
| T · Do final boundaries explain appends? | The proposed tail identity has a counterexample under its conditions, or the predictor misses the 95% sign threshold in either panel. | The identity holds on all applicable cases and the separate tail predictor reaches 95% in each group, including ties. |
| G · Does the choice transfer? | Advantage disappears on unseen lengths, a withheld generator or real files. | A separate positive result in each transfer panel under the [transfer rule](analysis.md#transfer-and-sensitivity). |
| F · Is implementation feasible? | Wrong bytes, excessive decision work, throughput loss, or memory pressure erase the practical value. | All exactness gates and [resource limits](benchmark.md#operational-gates) hold. |

P, S and C are confirmatory. T is a finite mechanistic challenge. G and F
are independent requirements for claiming practical transfer. The margins
are proposed engineering minima, chosen before measurement. A gain of 0.005
means 5 bytes per 1,000 logical bytes across both versions. It is possible
that even an oracle cannot clear this bar. No positive effect is assumed.

## Candidate strategies

Use the existing serial FastCDC v2020 path in `dits-core` 0.1.5,
`fastcdc` 3.2.1 and `blake3` 1.8.5. The table is in binary KiB (1,024 bytes).
Each row contributes two candidates. The target is nominal, so record
realized chunk count and length distributions.

| FastCDC ID | Existing `ChunkerConfig` constructor | Minimum | Target | Maximum | Matched fixed ID and width |
| --- | --- | ---: | ---: | ---: | --- |
| C4 | `small()` | 1 | 4 | 16 | F4 · 4 |
| C8 | `max_dedup()` | 2 | 8 | 32 | F8 · 8 |
| C16 | `project()` | 4 | 16 | 64 | F16 · 16 |
| C64 | `default()` | 16 | 64 | 256 | F64 · 64 |
| C256 | `media()` | 64 | 256 | 1024 | F256 · 256 |
| C1024 | `fast()` | 256 | 1024 | 4096 | F1024 · 1024 |

For fixed blocks, start at zero, cut every stated width and retain a final
short block without padding. Empty input has no chunks. Use identical byte
matching, hashing, accounting and reconstruction for both families.
Compare the existing `for_size(n)` rule on the **original** length as well.
It chooses C16 through 65,536 bytes, C64 through 10,485,760 bytes, then
C256. Do not reevaluate it after edits. C64 is the designated operational
reference even when another profile wins. These are laboratory comparisons
of existing configurations. They do not change the product's ingest rules.

## Order and stopping conditions

1. Reserve the investigation and round IDs in the [permanent record](../../RECORDS.md).
   Independent reviewers inspect the registration, sources, panel, cost
   model, methods, risks and limits. Preserve objections. No pilot before
   protocol approval.
2. Only after separate implementation approval, prepare an isolated offline
   harness, exact commands, local dependencies and an independent checker.
   Verify these against the reviewed design. Obtain explicit bounded
   execution approval before generating data, extracting features or timing.
3. Freeze the source inventory and splits before labels. Perform the
   [integrity controls](benchmark.md#integrity-controls) before scoring.
   Fit and validate on development families only. Seal code, coefficients,
   decision rule and predictions before exposing held-out outcomes.
4. Score the complete fixed panel once. Preserve every attempt, disagreement
   and omission. Stop on an integrity violation, a reached limit, exhausted
   retries or completion. Never extend the panel because of a near miss.
5. Obtain independent reconstruction and adversarial review. Record
   supported, refuted and unresolved claims separately. The result cannot
   open another investigation, approve spending or alter production code.

## Readiness recommendation

**Ready for independent protocol review. Execution is blocked.** There is no
approved protocol, frozen new corpus, fitted model, measurement harness or
authorized run. The [current worker](../../worker.py) accepts only the earlier
three insertion positions. Its [probe](../../../packages/dits-core/examples/research_probe.rs)
uses C64 and accepts at most 2,097,153 input bytes. Neither can execute the
proposed matrix. Do not dispatch `start next`, change the existing protocol
or repurpose the provider verification slot. The [review gates](review.md#independent-review-checklist)
must close in order. Any engineering proposal remains subject to the
[existing ADR process](../../../docs/development/contributing.md#research-to-product).
