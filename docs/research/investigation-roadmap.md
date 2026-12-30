# Ten unresolved DITS research questions

**Maturity:** Design

**Decision on 2026-12-26.** Put the edit-boundary question first. It can
turn a reproduced failure of a universal claim into a prediction that risks
being wrong on unseen files. It also supplies the controls needed for the
larger question of how little new information a reader needs. No proposal
here is approved, queued or executed. V1 accepts only three positions in
the [existing protocol](../../research/protocol.json). None of these ten
questions can be submitted through `start next`.

## How to use this ranking

The [DITS research agenda](../../RESEARCH.md#standing-priorities) owns the
five priorities. This ranking weighs the importance of the unanswered
question, the size of the gap in existing evidence, the cost of a decisive
test and how many later questions depend on it. It is a judgment based on
the repository. Novelty against the wider literature remains to be checked.

| Rank | Question in brief | Main priority |
| --- | --- | --- |
| 1 | Predict the sign of reuse after an edit | Structural reuse |
| 2 | Bound the cost of describing a version given a base | Fundamental representation |
| 3 | Recover structure after a fresh encode | Compression and reuse |
| 4 | Verify changes using a bounded amount of old data | Mathematical identity and verification |
| 5 | Minimize transfer with different receiver holdings | Distributed reconstruction |
| 6 | Find the base that saves the most bytes | Intelligent retrieval |
| 7 | Share state across a history under a replay limit | Fundamental representation |
| 8 | Limit the cost of losing a shared dependency | Distributed storage |
| 9 | Separate reproducible decoded content from container identity | Mathematical identity and verification |
| 10 | Determine when media preparation pays for itself | Structural reuse |

### Rules for any later protocol

- First check primary sources, compare prior methods, verify input rights
  and specify the new claim. Freeze the dataset manifest, code, metrics,
  holdouts, margins and stopping rule before inspecting outcomes. Every
  number below is a **proposed design choice or resource ceiling**. None
  is a performance result, a V1 acceptance change or a spending approval.
- Compute paired effects on the same inputs. Hold out entire source
  families before model selection. Weight source families equally unless
  specified. Show the per-family results, extremes and leave-one-family-out
  sensitivity. If the verdict changes on an omission, treat the empirical
  claim as inconclusive. Retain a failing exactness case regardless of means.
  Make no population claim from a convenience panel.
- Count all new payloads, indexes, references, model parameters, side
  information, retained bases and decoder dependencies under a declared
  starting state. Report logical bytes, disk growth, transfer, CPU and
  random-read costs separately. Compare every required reconstruction with
  the original target bytes using an independent reader. Any incorrect
  reconstruction invalidates the exactness claim. A successful decode of
  similar media cannot rescue it.
- Use local CPU only. Estimates below give upper planning bounds in
  core-hours, peak RAM and scratch disk. Stop at the first applicable cap
  or completed panel. Incomplete panels stay inconclusive. A future
  authorization must also state a wall-clock limit and a reviewer. No GPU,
  external computation, automatic follow-up or API allowance is assumed.

## 1. Can the original chunk boundaries predict when an insertion loses reuse?

**Why this comes first.** A predictive rule could explain when a content-defined
boundary helps and when a simple fixed grid wins. In the [three recorded
conditions](../../research/evidence/README.md), prefix and middle favored
DITS on the synthetic panel. The suffix mean went the other way, while the
photo still favored DITS. The eight generated originals all had the same
length. The effects of length, repeated content and terminal cuts are unresolved.

**Competing predictions.** An append usually replaces only the final incomplete
piece, so the shorter exposed tail should win. Alternatively, forced cuts,
new matching pieces or repeated data dominate even for appends. For a
one-byte append to `n` bytes let `F = n mod 65536` and let `C` be the
last original DITS chunk length, zero for an empty file. If the earlier cuts
survive, the DITS tail is replaced, and neither method gains a new match,
the predicted fractional difference is `(F − C)/(n + 1)`. Record the last
chunk even when a forced cut could survive. That is a test of the predictor.

**Proposed experiment and benchmarks.** Freeze 32 new seeds and two repeated
patterns. Construct lengths one byte below, on and above multiples 1, 2, 4
and 8 of 65,536. Cross them with four edits at the beginning, middle, one
byte before the end and end. That gives 1,632 pairs. Keep the existing
[golden case](../../packages/dits-core/tests/golden.rs) and photo as
calibration only. Compare the [canonical probe](../../packages/dits-core/examples/research_probe.rs)
with fixed blocks, unchanged files and a direct byte-equality recount.
Record the first changed cut, first common shifted cut, novel tail bytes and
duplicate matches. Never exclude exact-boundary cases after observing errors.

**Decision and value.** Reject the conditional identity on one verified
counterexample satisfying its assumptions. Separately reject the predictive
claim if three-way sign agreement on appends falls below 95% in either the
generated or repeated group, counting ties explicitly. Interior edits test
where the explanation stops applying. The result would delimit a class
of predictable edits and identify why others require a different model.
Cap at 2 core-hours, 2 GiB RAM and 4 GiB scratch.

## 2. How close can DITS come to the shortest exact description given a shared base?

**Motivation and gap.** [Verified byte recipes](../adr/0005-verified-byte-recipes.md)
can refer to a pinned source. The [media record](../../benchmarks/media/evidence/Research-record.md)
notes that some targets must require a full payload. The gap between a
practical representation and the optimum for a stated set of operations
remains unknown.

**Competing predictions.** A small grammar of literal runs, copies and
fixed integer transforms captures most available structure. Alternatively,
operation costs and framing erase the advantage over ordinary chunk reuse
and a conventional delta.

**Method and mathematics.** Freeze a finite grammar with additive integer
byte costs, unambiguous framing and an explicit end marker. Include every
offset, length and argument. For one fixed base, initialize `D[0] = 0` and minimize
`D[j] = min(D[i] + cost(e))` over instructions `e` emitting exactly target
bytes `[i,j)`. Keep shared framing outside the recurrence and charge it
once. Check by exhaustive enumeration on tiny strings. The minimum is
restricted to that grammar and base. Compare independent decoding on 128
held-out edits up to 4 KiB, including shifts, fills, incompressible controls
and substitutions, against full literals, fixed blocks, FastCDC, a pinned
delta tool and [recipe cases](../../apps/cli/tests/store/recipe.rs).

**Decision and value.** One cheaper valid enumeration refutes optimality.
Reject the practical advantage if the median reduction against the best
matched baseline is below 10% on structured inputs. Report fallback costs
on the rest. This would separate limitations of the representation from
limitations of the search algorithm. Cap at 8 core-hours, 4 GiB RAM and
4 GiB scratch.

## 3. Which structures survive a fresh encode well enough for exact reconstruction?

**Motivation and gap.** Independent exports can destroy whole-chunk matches.
[Conditional residuals](../adr/0009-conditional-residuals.md) can encode
differences from a same-length prediction. The [comparison with other tools](../../benchmarks/comparative/README.md)
includes an unfavorable full re-export. Whether structural alignment
helps on unseen sources after all costs remains open.

**Competing predictions.** Aligning container records and predicting stable
payload regions concentrates differences into a few compressible residuals.
Alternatively, encoder decisions destroy the alignment and a full new payload wins.

**Method and mathematics.** Use 12 independently licensed clips across
three content classes and four fixed export settings. Hold out one encoder
configuration and entire clips. Include unchanged exports and metadata-only
edits. Compare literal, compressed whole file, FastCDC, conventional delta,
and alignment plus prediction. Count alignment tables, unmatched ranges and
lengths. For equal-length ranges compute `r = (target − prediction) mod 256`.
Measure actual encoded bytes as well as empirical residual entropy. Require
exact archived target bytes without invoking the original encoder on replay.
Use the [residual vectors](../../packages/dits-core/tests/residual.rs) and
`reexport` and `grade-all` controls.

**Decision and value.** Reject a transferable gain if the median total
reduction on held-out re-exports is below 10% versus the best conventional
baseline, or if it requires hidden encoder state. A positive result could
preserve structure across different physical encodings. A negative one would
identify when to retain a whole payload. Cap at 16 core-hours, 8 GiB RAM and
32 GiB scratch.

## 4. Which edit histories remain exactly verifiable with bounded reads?

**Motivation and gap.** [Local verification trees](../adr/0008-local-verification-trees.md)
support certain position-preserving changes to verified immutable inputs.
The existing [indexed cases](../../apps/cli/tests/store/indexed.rs) include
chains and short tails. It is unclear whether overlapping writes force
verification cost to grow with history depth even if the final affected
region is small.

**Competing predictions.** The union of affected logical blocks determines
the old data that must be read. Alternatively, intermediate dependencies
force repeated reads as depth grows.

**Method and mathematics.** Use 64 histories with 1, 4, 8 or 12 indexed edits
on 64–256 MiB files. Match the union to one or two 4 MiB subtrees and vary
overlap. Test a thirteenth overlay separately as a limit control. For the
last edit measure affected blocks `U`, old payload bytes read `B` and the
summed length `L(U)` of those blocks. Compare `B/L(U)` at fixed final-edit
coverage. Meter earlier work, index construction and metadata separately. Compare the
final identity against ordinary full replay and [range vectors](../../packages/dits-core/tests/range_index.rs)
using the established library. Include missing-index and offset-shift controls
that require refusal or full verification. This tests computation of a target
identity from verified inputs. Unread storage still needs separate inspection.

**Decision and value.** A single mismatched accepted result falsifies
exactness. Reject a depth-independent twofold read bound if `B > 2 L(U)`
in any eligible warm-index case. A result would give a usable boundary for
verified incremental work. Cap at 6 core-hours, 4 GiB RAM and 12 GiB scratch.

## 5. How close to the missing information can a receiver get with partial holdings?

**Motivation and gap.** [Receiver-driven transfer](../adr/0007-receiver-driven-sync.md)
traverses a named branch. [Existing tests](../../apps/cli/tests/sync_graph.rs)
exercise missing objects, recovery and relay of residuals. The decisive
quantity when two receivers already hold different subsets is total
communication, including discovering what is missing.

**Competing predictions.** Stating the dependency frontier once can keep
total traffic close to the missing object bodies. Alternatively, metadata,
redundant requests and interrupted exchanges dominate small updates.

**Method and mathematics.** Replay 24 recorded or synthetic object graphs
in a local simulator, five overlap levels and three interruption schedules.
Use an empty receiver, identical holdings and a high-fanout shared base.
For a fixed graph `G`, verified holdings `H` and required whole-object
transfer, the payload floor is the sum of distinct object lengths in
`G \ H`. The floor applies only to this whole-object model.
Compare both directions including discovery, retries and headers against
the current traversal trace. Treat zero missing bytes separately. Require
cold reconstruction and the correct final tip in every feasible case.

**Decision and value.** Reject near-minimal transfer if median overhead
exceeds 10% of the payload floor on cases missing at least 1 MiB or tiny
updates exceed the current median control overhead. Preserve unavailable
cases separately. The result could identify when prior state is worth
communicating. Cap at 4 core-hours, 4 GiB RAM and 8 GiB scratch.

## 6. Can retrieval find the most useful base without comparing every candidate?

**Motivation and gap.** Local [anchor vectors](../../packages/dits-core/tests/anchors.rs)
cover offsets and repeated hints. A matching sample or a similar image does
not say which base minimizes an exact description. An exhaustive comparison
can cost more than the reuse it discovers.

**Competing predictions.** Local structural cues predict net byte savings
well enough to shortlist a useful base. Alternatively, high similarity selects
costly residuals and misses the most economical bases.

**Method and mathematics.** For 128 held-out targets up to 1 MiB against 256
candidate bases, compute a reference cost for every pair with one frozen
exact encoder. Compare a five-candidate shortlist with recent-version,
shared-chunk, random and exhaustive search. Include unrelated, shifted,
near-duplicate and visually similar re-encoded inputs from the
[test definitions of the comparison](../../benchmarks/comparative/corpus/scenarios.mjs).
Use `gain = max(0, literal cost − exact conditional cost)`. Charge the
amortized index against recovered gain. Report the ratio of summed net
gain to exhaustive gain, missed opportunities, candidate reads and lookup
time. Report zero-gain targets separately.

**Decision and value.** Reject the shortlist if it retains less than 90%
of available gain or fails to halve median query work versus exhaustive
search including verification. Check savings against the best cheap
baseline. A favorable answer would decouple search cost from replay trust.
Cap at 8 core-hours, 4 GiB RAM and 8 GiB scratch.

## 7. How much common information should a reader retain across many versions?

**Motivation and gap.** A locally cheap edit may leave every later version
dependent on a long path. The [recipe rules](../adr/0005-verified-byte-recipes.md)
bound replay and allow certain operations to fuse. The
[cumulative benchmark](../../benchmarks/comparative/README.md) measures growth,
but does not settle the tradeoff between shared state and recovery work.

**Competing predictions.** Choosing bases across a history beats choosing the
smallest next delta. Alternatively, forced materialization and dependency
costs consume most long-term savings.

**Method and mathematics.** Compare 16 histories of 32 revisions with
localized changes, reversions, branching and complete replacements. Count
each distinct retained dependency once. Minimize total stored bytes with a
fixed upper bound of twice the logical target size read for a cold restore,
respecting stricter current replay limits. Enumerate choices on short
four-version prefixes to check accounting. Compare a bounded look-back
policy, immediate-parent deltas, periodic snapshots and whole objects.
Restore every version, including the early ones, and record worst-case
bytes read. Use the [composition vectors](../../packages/dits-core/tests/compose.rs)
and [restore cases](../../apps/cli/tests/store/restore.rs).

**Decision and value.** Reject the proposed advantage if the median reduction
is below 15% against the cheapest feasible baseline or one restore exceeds
the limit. This tests whether a version history itself is an exploitable
source of structure. Cap at 8 core-hours, 6 GiB RAM and 16 GiB scratch.

## 8. When does sharing one dependency cost more in repairs than it saves in storage?

**Motivation and gap.** Loss of one shared base can affect many versions.
Existing [receiver tests](../../apps/cli/tests/sync_graph.rs) cover retry
and corruption. They provide no estimate of recovery under correlated loss.
There is no deployed distributed durability claim.

**Competing predictions.** Giving dependencies with many descendants more
placement diversity reduces unrecoverable versions. Alternatively, object
size or correlated placement dominates dependency count.

**Method and mathematics.** Simulate 12 fixed version graphs on six local
logical nodes grouped into three failure domains. Use the same physical
byte budget, at most twice unique input bytes, in each pairing. Compare
uniform replication, size-based placement and descendant-weighted placement.
Enumerate all single-node losses, node pairs and whole-domain outages.
Compute the fraction of versions with every dependency available, the
worst unavailable fraction and bytes needed for repair. Reconstruct feasible
cases on small fixtures and compare predicted feasibility with actual reads.
Use [shared recipe fixtures](../../apps/cli/tests/store/recipe.rs) and a
no-sharing graph as a control.

**Decision and value.** Reject if the worst unavailable fraction fails to
improve by five percentage points versus the best baseline across the
specified failures, or median repair traffic increases by more than 10%.
Report ties, including cases where uniform replication already recovers all
versions. No failure probabilities are inferred from this panel.
A useful result would price the recovery consequences of a shared base.
Cap at 3 core-hours, 4 GiB RAM and 4 GiB scratch.

## 9. Which representation changes preserve a reproducible decoded identity?

**Motivation and gap.** The [identity decision](../adr/0002-exact-cas-semantic-media-graph.md)
separates exact source bytes and media semantics. A matching display on one
decoder does not establish that two readers agree about sample values,
timing or presentation. The [HEVC controls](../../apps/cli/tests/prepare_hevc.rs)
supply exact sample expectations on a restricted family.

**Competing predictions.** An explicit integer sample and timing contract
defines a stable equivalence class across independent decoders. Alternatively,
decoder choices or container semantics change the observed sequence even
for inputs within that contract.

**Method and mathematics.** Freeze bit depth, plane order, chroma location,
color metadata, frame order and rational presentation times. Define equality
as equality of the complete normalized tuples. Test reflexivity, symmetry and
transitivity over finite triples. Cross 12 short sources with remuxes,
metadata-only changes, prepared copies, changed timings and one-sample
negative controls. Compare two independently implemented decoder paths to
a generated reference, using [color vectors](../../packages/dits-core/tests/color.rs)
and the [media record](../../benchmarks/media/evidence/Research-record.md).
Two builds of the same decoder do not constitute independence. Retain raw
source identity separately in every case.

**Decision and value.** One in-scope tuple disagreement or acceptance of a
negative control refutes the proposed class. Missing independent decoder
coverage is inconclusive. A defensible boundary could permit retrieval of
equivalent content without mislabeling it as a byte-exact source.
Cap at 12 core-hours, 8 GiB RAM and 16 GiB scratch.

## 10. Under what workloads does preparing a reusable media representation pay off?

**Motivation and gap.** The [prepared media evidence](../../benchmarks/media/evidence/Research-record.md)
separates tiny subsequent changes from the initial preparation cost. Early
time-based seeks failed. The break-even point across real edit sequences,
cold receivers and compatible players remains unresolved.

**Competing predictions.** A retained prepared copy amortizes its cost over
a small number of edits. Alternatively, preparation, extra reads, seek
behavior and the retained original erase the benefit on mixed workloads.

**Method and mathematics.** Use 12 licensed clips, each with up to 32
predeclared edits. Stratify global controls, local edits and full rewrites.
Compare native versioning, ordinary deltas, independent full copies and
prepared versions under identical required outputs. Only compare methods
meeting the same fidelity contract. Measure the original and preparation
cost `P` plus per-version growth `gᵢ` against the baseline's cumulative
bytes. Define break-even as the first edit after which the prepared total
stays lower through edit 32. Report no crossing explicitly. Separately
meter delivery with and without the base, random seeks and full decoded
frame agreement. Use the [view tests](../../apps/cli/tests/view.rs) and
[relight controls](../../apps/cli/tests/relight.rs).

**Decision and value.** Reject an early break-even claim if fewer than
three quarters of the eligible global-control clips cross by edit eight,
or one required seek returns the wrong frame. Do not pool incompatible
outputs or hide failed seeks. This could identify when a representation
change reduces lifetime cost even if it initially adds bytes.
Cap at 24 core-hours, 8 GiB RAM and 48 GiB scratch.

## Before any investigation

Pick one question only. Record primary-source checks, relevant prior work,
the protocol, subject and holdout identifiers, exact baseline versions,
compute caps, error handling and a stop decision. Obtain explicit approval.
The [readiness report](../operations/research-engine/readiness.md) explains
the current execution limit. Preserve refutations and record which later
questions depend on them. Any product proposal follows the separate
[engineering review](../development/contributing.md#research-to-product)
and applicable ADRs. A result cannot change a production format or start
another experiment.
