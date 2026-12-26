# Measurement plan for DITS-INV-0004-R01

**Maturity** Design. These are [prospective conditions](README.md), with
no measured performance or authorization to run.

## Paired benchmark

1. Verify the approved [input inventory](dataset.md), edit scripts and
   digests. Work locally on one isolated machine. Pin an optimized serial
   build and the [locked core](../../../packages/dits-core/src/chunk.rs).
   Disable parallel features, network access and any shared chunk cache.
   Record the exact compiler, flags, target, library digests and host.
2. For each pair (x,y), evaluate the twelve [candidates](README.md#candidate-strategies)
   on the identical stored bytes. Start a new in-memory store per arm and
   pair. Process x before y. Use `stream_chunk_reader` for CDC. Fixed
   blocks use the same reader, hash, reference accounting and reconstruction
   pipeline with only the stated grid replacing the cut rule. Never tune
   a fixed width to an observed CDC mean.
3. Record every cut, length, offset, full BLAKE3, chunk digest, duplicate
   match including multiplicity and target reference in order. Confirm a
   match by comparing full bytes. Save the distinct payloads or a verified
   lossless map to retained byte ranges. Preserve raw traces before deriving
   any totals. Compute the selection policies from the same paired traces.
   Time actual one-choice execution separately.
4. Rebuild x and y independently from each store and its ordered references.
   Check both byte arrays, lengths and full hashes against sealed inputs.
   Decode R only as an additional control. Equality of rendered content
   cannot establish equality of stored bytes.

## Byte accounting

Let n and m be the byte lengths of x and y. Let X and Y here denote **sets**
of distinct original and revised chunk byte strings, N the sum of reference
counts including repeats, and U the size of their union. Record counts,
minimum, median, 95th percentile, maximum and mean chunk lengths by version.
Use nearest-rank quantiles. Preserve exact integers and rational quantities
before any floating display.

| Quantity | Definition and interpretation |
| --- | --- |
| Reuse | R is the sum of lengths over **occurrences** in y with an equal chunk anywhere in x. Report R/m and matching reference fraction. A duplicate within y alone earns no reuse. |
| New payload | Q is the sum of lengths of distinct chunks in Y absent from X. Report Q, m−R and m−R−Q to distinguish reuse from duplicates within novel material. |
| Total payload | P is the sum of lengths in the union. Payload deduplication efficiency is `1−P/(n+m)`. Also give `(n+m)/P` when defined. |
| Storage overhead | `H=40U+48N+128` bytes. Each unique entry budgets a 32-byte digest and an 8-byte length. Each occurrence budgets a 32-byte digest, 8-byte offset and 8-byte length. Two 64-byte headers include the common profile ID and content hash. |
| Pair cost | `A=P+H`. Add the [decision charge](analysis.md#decision-cost) D for a policy. Report `(H+D)/(n+m)` overhead, `1−(A+D)/(n+m)` net efficiency and total bytes. Allow negative efficiency. |
| Second-version increment | `Q + 40*count(Y minus X) + 48*refs(y) + 64`. D was charged at original selection. Report the first-version cost as well and require exact reconciliation. |

Zero denominators give unavailable ratios, including empty controls.
Check `0 ≤ Q ≤ m−R ≤ m` and `P ≤ n+m`. Show costs for identical, shifted
and wholly new bytes separately. Storage units are bytes throughout.
The coefficients are explicit research assumptions. Preserve D and
recompute costs with H and the corresponding version metadata multiplied
together by 0, 1/2 and 2. Vary D's amortization independently as specified
in the analysis. Report actual in-memory allocation and serialized trace
size separately. There is no product storage format, pack, network or
compression layer in the lab store. Report scratch-disk growth, requested
byte ranges, logical seeks and transfer as separate fields. Mark physical
product growth and network performance unmeasured.

## Boundary stability

For direct edits write the removed and inserted lengths as (u,v). These
are (0,k) for A/I, (k,k) for O and (k,0) for D. An original internal cut c
strictly before a maps to c. One strictly after a+u maps to c+v−u. Exclude
the seam(s), changed interior and both file endpoints in each version.
Keep the complete unfiltered traces as well. Map every internal cut for U.
For R there is no asserted byte correspondence. Report it as unmappable.

Let B be the mapped set of eligible original cuts, E the eligible revised
cuts and h the intersection size. Report h, recall h/|B|, precision h/|E|,
`2h/(|B|+|E|)` and Jaccard `h/|B union E|` with unavailable zero denominators.
Report first differing cut or none, first shared shifted internal cut in
the suffix and its byte distance from a+v. When no shared cut exists in a
nonempty suffix, right-censor at the available suffix length. Report censored
count and denominator alongside lag distributions. For appends and other
edits with no unchanged suffix, lag is inapplicable. A matching position
alone never establishes a chunk match.

## Tail prediction

For the separate [one-byte challenge](dataset.md#boundary-challenge-t)
freeze the following predictor from x alone. Let `f = n mod 65536` and
`c` be the **last actual C64 length**, zero only for empty x. Keep even
a maximum-sized final chunk. Predict the sign, with zero a third class,
of the exact reuse difference on append by the sign of f−c.

If earlier CDC chunks survive, the last CDC chunk is replaced, all complete
fixed blocks survive and **no** revised remainder chunk in either method
matches any original chunk, the reused totals are n−c and n−f respectively.
Thus

$$
\frac{R_{C64}-R_{F64}}{n+1}=\frac{f-c}{n+1}.
$$

Check the conditions from byte ranges and matches before testing equality.
A surviving final CDC cut or extra repeated match can invalidate the
conditions. Record which condition failed, the exposed lengths, novel
tails, forced cuts and unmatched remainder. A verified applicable exception
refutes the identity. With no applicable cases it is untested. Separately
score the predictor on **all** appends including failed assumptions,
exact-grid cases, repeats and ties. Require at least 365/384 generated
and 23/24 repeated correct signs (≥95% separately). Below either threshold
fails the finite prediction requirement. Report omission sensitivity by
root and the sign table on the other offsets as diagnostics. An omission
reversal rules out a robust empirical interpretation. Never revise the
prior [suffix result](../../evidence/insertion-3.json).

## Integrity controls

- Before scoring, match all four [golden triples](../../../packages/dits-core/tests/golden.rs)
  and the archived [photo and insertion calibration](../../experiments/byte-insertion.md)
  at C64/F64. Compare T with the [existing probe](../../../packages/dits-core/examples/research_probe.rs)
  within its input bound. Historical results and smoke controls carry
  zero fitting and scoring weight.
- For each arm test empty, one byte, and one below, at and one above each
  relevant minimum, target, maximum or fixed width. Use unchanged zero
  fills and increasing bytes modulo 256. Check no empty chunk, no gaps or
  overlaps, exact coverage and final-short exception. Require all nonfinal
  fixed lengths equal to width and all CDC lengths within limits except
  a possible short final piece. A nonempty unchanged input must have R=m
  and Q=0. T also has a separate unchanged control at each original.
- Require serial stream and `chunk_data_with_refs` traces to agree exactly
  for CDC. Cross-check fixed offsets by independent arithmetic. Verify all
  matched bytes, counts and rational metrics with a separate reader.
  Deliberately corrupt one digest, remove a referenced payload, truncate
  one chunk and perturb one offset in separate copies of the golden store.
  Each must be detected. Retain injected failures and the pristine original.
- Stop and quarantine on checksum mismatch, wrong reconstruction, unexpected
  acceptance of an invalid control, invalid statistic, ambiguous identity
  or missing trace. Preserve the failure and dependent conclusions. Only a
  transient process or I/O interruption before disclosure may be retried,
  **once** from the last verified checkpoint with a new attempt ID, same
  inputs, limits and configuration. Resume only within remaining budget.
  Do not replace a slow or unfavorable completed observation.

## Timing panel

Use primary roots 48 and 63 of every class, all three Test lengths and
the Large length. At each of the 40 root-length combinations use raw
and wrapped x. Select the middle magnitude and the central position
where applicable. For Encode use level 9. Time the following cases.

| Forecast | Timed realized operations |
| --- | --- |
| Append | A |
| Local | O |
| Shift | I, D |
| Balanced | A, O, I, D |
| Encode (wrapped only) | R |

There are 40 × (8+9) = 680 timed scenarios. Time twelve constants, the
size rule, Forecast, Size and Full. Each policy gets one untimed warm-up
batch and five measured batches per scenario. Use 65,280 fresh process
launches including warm-ups. In each process load and prefault the sealed
inputs and model before the measured section. This measures warm-resident
one-choice work. Report load, startup and cold file-read times separately.
Use a fresh store and compute the choice anew on **every** iteration.

Use one pinned physical core, one thread, constant power mode and a quiet
host. Log competing load, clock source, resolution, OS, temperature and
frequency where available. Sort by scenario ID, then shuffle scenarios
and initial policy order per scenario with the generator's integer seeding
rule (class `timing`, root `00`, L=0, tag `order`, one CPython Random stream).
Rotate that order left by the batch number 0…5. Retain the full schedule.
Each batch runs `min(256,max(1,ceil(8388608/(n+m))))` iterations.
Measure process user plus system CPU, monotonic elapsed time and process
peak resident bytes (peak working set on Windows). Measure the selector
in a separate matched repeated section with identical access and choice
logic, preserving the end-to-end measurement including it. Record timer
resolution and empty-section overhead. Never subtract an unvalidated cost.
If accumulated CPU for a section lacks ten clock ticks, report bounds and
leave the affected gate unresolved. Never silently set the cost to zero.

Include choosing, decision recording, chunking, hashing, index construction
and lookup, payload/reference retention and byte reconstruction of both
versions in end-to-end measurements. Exclude generation, edit preparation,
independent rescoring and audit logging. Capture selector bytes read,
range requests, CPU, wall time, allocations and peak memory, as well as
fitting CPU, model load and amortized training cost per 1,024 decisions.
Report bytes/s as logical n+m per iteration divided by elapsed seconds per
iteration. Report all repeats, median and range. No outlier deletion.

## Operational gates

Use each scenario's median per-iteration CPU and wall seconds over the
five batches. Take the maximum peak memory across measured batches.
Use equal weights for class, root, length, representation, forecast and
then timed operations within forecast. For Full and C64 compute weighted
CPU and wall time, and aggregate throughput as weighted bytes divided by
weighted wall time. F requires **all** of the following.

- Zero reconstruction, trace, control or identity failures.
- Full CPU including selection ≤ 1.10 times C64 CPU and throughput ≥ 0.90
  times C64 throughput. Selector CPU alone ≤ 0.10 times C64 CPU.
- Every matched peak resident increase over C64 ≤ 16 MiB. All runs must
  respect the total host budget.

These are proposed engineering margins. Report each measured ratio, each
per-root change, median and worst slowdown and the cost versus the best
static arm. Recompute aggregate gates omitting each whole root. A reversal
or unresolved time measurement is inconclusive. A stable failed resource
gate refutes practical feasibility on this host even if storage improves.
A wrong byte always fails exactness. Never infer physical storage savings
or production throughput from this benchmark.

## Resource estimate and stop rule

These planning estimates use binary units. The synthetic latent
lengths total 1,810,367,824 bytes, with 18,624,304 cataloged media bytes.
If each pair is bounded by 2.5 times its source length L and media is
charged 34 pairs each, one pass over all twelve arms is at most 3.23 TiB
before T. A 30 MiB allowance per timing batch gives about 1.87 TiB. Check
actual frozen lengths and batch sizes before execution. Three passes over
5.1 TiB at an assumed effective 250–500 MiB/s would take about 9–18
core-hours. This excludes process overhead, fitting, resampling, controls
and archiving. Throughput and required disk space remain unmeasured.

Propose one local CPU worker, **24 core-hours, 36 hours elapsed, 8 GiB RAM
and 128 GiB of run storage** per authorized full pass. T also stops at
2 core-hours, 2 GiB RAM or 4 GiB scratch within that budget. An independent
repeat requires its own authorization with at most the same ceilings.
Reserve separate protected backup capacity before starting. Preflight a
lossless storage estimate including inputs, edit recipes, encoded outputs,
cut tables, measurements, failures and working space. Share identical
payloads by verified reference. If the budget cannot retain all records,
pause before generating them. No deletion to fit, GPU, provider requests,
persistent queue, external compute or financial allowance. Stop at the
first applicable cap or the last scheduled check. Preserve partial work
and leave missing claims inconclusive.
