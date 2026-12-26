# Independent procedure for the three V1 investigations

**Maturity:** Experimental

**Review date** 2026-12-26. **Disposition** Comparable within the prescribed
finite panel. All three archived decisions reproduced. The suffix result
refutes a universal advantage.

A separate AI reviewer wrote and executed this procedure after seeing the
original findings. This is an unblinded computational review. No independent
human or institution has attested to the results. Agreement between AI
responses carries no evidentiary weight. The evidence is the byte-level rerun
and reproducible arithmetic below.

## Scope and material

The archive at 477bf1217e802fec5a2dc526bc865a0924ad3d89 records experiments
at 5c71f67fda951135580bacc6f6517547d6e43352. The original environment is in
each manifest under plan.environment. The three studies share the same data,
model, parameters and acceptance rule. Treat them as related conditions.
The [protocol](../protocol.json), [method](../experiments/byte-insertion.md)
and [golden vector](../../packages/dits-core/tests/golden.rs) define the
scientific comparison.

The [USENIX publisher record for Xia et al. (2016)](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)
confirms the cited work and its scope. It describes the FastCDC method.
The DITS implementation version, workload, fixed control and reported effects
require their own evidence. The checker verifies the recorded citation fields
and pinned PDF digest against the archived reference. It does not download the
paper. The original literature retrieval is documented separately.

## Verification procedure

Run from the repository root with Python 3.12.10, Rust 1.97.1 and the
locked Cargo dependencies already cached. The integration checkout also
needs the original commit in its local Git object database.

```powershell
python -I research/evidence/independent-review.py
```

The [review script](independent-review.py) and [Rust harness](review-cuts.rs)
use a separate frozen release build under target/review-v1. The review ran on
Windows 11 AMD64, AMD Family 25 Model 33, 32 logical processors, with two Rayon
threads. The original probe used Rust 1.91.1 and its memory API. This review
takes the following steps without the engine, its probe, research database,
model fixtures or provider access.

1. Use the core and lockfile from the recorded revision. The original review
   compared the checkout directly. The integration verifier stages the pinned
   files from local Git in a temporary workspace and checks their SHA-256
   values against each manifest. It also checks the working protocol, golden
   data and photo against that revision. Reject missing or different inputs.
   Regenerate eight
   300000-byte LCG vectors and load the separate photo fixture.
2. Reapply 0xff at the start, floor of half the original length and the end.
   Compute fresh cuts using chunk_data_parallel and independently stream each
   input. Check byte coverage, bounds and identity agreement. Run five unchanged
   controls and match the four pre-extraction golden triples.
3. Calculate exact reuse by direct byte comparisons and independently form
   contiguous fixed blocks. Compute results before opening the archived outcome
   envelopes. Verify their checksums, original and edited SHA-256 digests, cut
   offsets, lengths, identities, measured counts and exact ratios.
4. Enumerate the eight possible seven-seed subsets and compare omission
   extrema, range, cumulative means, counterexample indices, photo result
   and verdict. Compare the [saved prefix replay](replay-1.json) to the fresh
   prefix calculation.

The checker passed for 27 pairs across the three conditions and matched the
saved prefix replay. Each linked envelope holds the original configuration,
raw observations in checkpoints 1 through 9, analysis in checkpoint 10 and
the original history. The archived external-review fields describe the state
when recorded. No field was overwritten. Two separate negative checks changed
an in-memory copy of a suffix cut length or the verdict and recomputed the
envelope checksum. The verifier rejected both modified copies.

## Hypotheses and results

For each edit, H1 asserts that the mean of (DITS reused bytes minus fixed
reused bytes) divided by edited length is positive. H0 asserts a nonpositive
mean. Each matched edited block contributes its whole length. The preset rule
accepts H1 if all omission means are positive, rejects H1 if all are nonpositive
and otherwise returns inconclusive. The photo is separate from these decisions.

| Edit and raw evidence | Eight-seed mean | Minimum and maximum omission means | Photo | H1 |
|---|---:|---:|---:|---|
| [Prefix](insertion-1.json) | 1681215/2400008 | 1448730/2100007 to 118632/161539 | 26058/96649 | Accepted |
| [Middle](insertion-2.json) | 110523/600002 | 354415/2100007 to 434165/2100007 | 26058/96649 | Accepted |
| [Suffix](insertion-3.json) | âˆ’66587/2400008 | âˆ’95773/2100007 to âˆ’36301/2100007 | 722/13807 | Rejected |

## Adversarial assessment

The paired design holds source and inserted byte constant across methods.
A prefix edit moves subsequent fixed boundaries, so its positive result is a
poor proxy for an append. Six of eight synthetic suffix cases favored fixed
blocks. The same suffix operation favored DITS on the photo. In these nine
suffix cases the verifier checked that each scheme retained exactly the bytes
before its last original block. The observed difference therefore equals the
fixed tail length minus the DITS tail length, divided by the edited length.
The fixed tail on the 300000-byte panel was 37856 bytes. The photo has a
different length as well as different content. This design cannot isolate the
cause of the sign change to media type or extrapolate to a boundary-aligned file.

Omission stability is a finite-panel sensitivity check. A single deterministic
generator, fixed input length, one edit magnitude and one photo do not establish
sampling uncertainty for a population. The nominal fixed length equals the
DITS target, while realized size distributions can differ. Block metadata,
compression, traffic and physical storage costs are outside the measured
quantity. The alternate build still shares the canonical DITS core, FastCDC
3.2.1, BLAKE3 1.8.5 and the host machine. A common implementation error could
survive both runs. The results support only the three bounded statements.
