# Objections and requested actions

`DITS-INV-0004-R01-REVIEW-PREP-01` · 2026-12-27 UTC

**Origin** AI-assisted preparation · **State** All open · **Human decisions** None

Use this after the independent first readings. The objections below are
questions for the reviewers and custodian. They do not preassign a
verdict. For each item, record agreement, disagreement or uncertainty,
evidence, a requested action, impact on claims, and a signed resolution
or reason to keep the hold. A reviewer can add issues or require revision.

| ID | Affected decision and evidence | Response needed from |
| --- | --- | --- |
| Q01 | **Scope and novelty.** Sampling-based chunk selection predates this proposal. Earlier appends on one photo and the generated panel differ in both length and structure. [Source scope](science.md#prior-research-to-challenge-a-novelty-claim) | A should state the incremental question, verify source coverage and restrict any novelty language. No priority claim on abstract evidence. |
| Q02 | **Resolution.** Rare P labels, 16 families per class, discrete ties, 16 margins and omission instability can leave valid tests unresolved. T thresholds can pass in the aggregate while failing an omission. [Boundary examples](science.md#where-the-design-could-mislead) | A should assess whether the conditional question is worth its cost and give an interpretation for low support and unstable decisions. B checks exact support, ranks and omission rules. |
| Q03 | **Representativeness.** Public deterministic roots, modular motifs, wrapper length, shared test families, familiar media and optimistic forecasts confound transfer. [Dataset](../../../../research/experiments/adaptive-chunking/dataset.md#panels-and-units) | A and custodian should document the target population, prior exposure, lineage and rights of all eight files. Keep all three transfer panels separate. |
| Q04 | **Calibration overlap.** Zero-filled control cases around 65,536 and 262,144 bytes are byte-identical by specification to six T repeated originals (root 32, h=1 or 4, d=−1,0,1). This is an analytic intersection of definitions. `lab/corpus.py:245–261`, `lab/stages.py:86–100` and `lab/inventory.py:129–158` | A, B and custodian should explicitly disposition shared calibration inputs and unchanged controls. The built-in history screen covers V1 and supplied prior sources. It does not itself enumerate the later threshold controls. No implication that append results have been seen. If the required separation cannot be demonstrated, withhold T and request review. No silent deletion. |
| Q05 | **Leakage.** A prediction-only interface is useful, but the complete inventory and subsequent views share storage. Public recipes allow reconstruction. `lab/inventory.py:155–231` and `lab/stages.py:246–298` | B and custodian must map who can read which bytes, including backup and logs, and demonstrate embargo until each lock. A assesses prior knowledge. A confirmed leak retires the panel for confirmation. |
| Q06 | **Mechanism and price.** Nominal matching may conceal actual granularity. Fixed metadata prices and 1,024-use sharing may decide the sign. [Byte model](../../../../research/experiments/adaptive-chunking/benchmark.md#byte-accounting) | A should justify the estimand and thresholds or request revision. B checks frozen choices under repricing, realized lengths, serialization costs and lifetime. Retain losses and headroom. |
| Q07 | **Independent coverage.** Common probe, loaders, compression, numerical libraries and unequal coverage of secondary tables leave room for shared defects. `lab/reviewer.py:188–202,281–368` and [technical limits](implementation.md#bounds-of-the-verification) | B should list every value independently derived, shared or unchecked, including raw and repriced outputs, timing, T and classifier diagnostics. Obtain an independent check plan or request revision before any reliance on uncovered calculations. |
| Q08 | **Timing validity.** Full and C64 both need measurable selectors. C64 registered no measurable selector CPU in either excluded pass. Host timing also uses a sum of separate process peaks and reads susceptible to caching. [Timing evidence](operations.md#clock-resolution) | A and B should assess whether F is answerable as specified. B should assess peak semantics, prefaulting and separate cold read and load evidence. No substitute clock, dropped cell or changed iteration count. |
| Q09 | **Feasibility.** Separate replication is on the critical path to primary adjudication. Idle review time consumes the primary deadline. Full-scale CPU, resident peaks, trace growth and retention have no measured upper bound. [Resource assessment](operations.md#resource-ledger-and-feasibility) | B, finance and operator must show a viable worst-case budget including approvals, process creation, review, shutdown and recovery headroom. Require lower signed limits where appropriate. Stop on insufficient evidence. |
| Q10 | **Host and archive.** No offline certification or independent physical restore. The current checkout lacks free space for the maximum. Mirroring objects omits the live ledger. [Host report](operations.md#host-evidence-and-unresolved-controls) | Custodian and operator need device and quota evidence, signed isolation checks, tested restore without primary access and an independent witness. |
| Q11 | **Failure evidence.** Structured records and truncated binary replies are retained. Some child streams are discarded, while [review.md lines 83–90](../../../../research/experiments/adaptive-chunking/review.md#manifest-specification) call for sanitized stdout and stderr. A lost supervisor can leave partial work and uncertain exact charges. | B must reconcile stream retention, identify gaps and decide whether a separate reviewed correction is required. Account for work between checkpoints and preserve every lost attempt. No acceptance by silence. |
| Q12 | **Authority and chronology.** The registration envisages design approval before building. A candidate and excluded tests already exist. No signed human approvals are in the permanent record. See [freeze order](../../../../research/experiments/adaptive-chunking/review.md#freeze-order). | Both reviewers should disclose exposure to the existing code and fixtures. The owner must document chronology and resolve any independence concern. No backdated approvals. Require named separate signers and linked decisions. |

## Disposition ledger

There are no human responses or signed decisions to record. Each new entry
uses a fresh private record. Retain the previous record and signature, the
issue ID, reviewer, requested action, new evidence, signed response and
disposition. The [forms and procedure](decisions.md) cover refusals and
supersession. Never mark these questions resolved by editing this document.
The custodian cross-references the ledger from a later signed record.
An issue concerning the scope of a scientific claim can be closed by an
explicitly justified limitation the original registration allows. Any change
to registered methods, inputs or thresholds requires a linked amendment and
new review before data access.
