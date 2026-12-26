# DITS investigation methodology

**Maturity:** Experimental

## Question and evidence

[Baseline](RESEARCH_BASELINE.md) identifies the prefix-insertion intuition in
packages/dits-core/src/chunk.rs. [Xia et al., USENIX ATC 2016](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)
identifies the FastCDC method. It establishes neither this implementation's
equivalence to the paper nor a savings percentage. The local protocol is
[preregistered in Git](../research/protocol.json). The first bounded study asks
whether DITS reuses more exact bytes on average than fixed blocks when one byte
is inserted. Evaluate prefix, middle and suffix separately. No pooling after
looking at the data.

## Design

1. Review existing findings and disputes. Select an untried edit. Verify title,
   first author, year, paper URL and PDF digest before admitting the study.
2. Generate eight deterministic arrays of 300000 bytes, each from the specified
   32-bit seed. Update x to (1664525 x + 1013904223) modulo 2^32 before emitting
   each high byte. The first array is the repository golden case. Separately
   test the tracked photo fixture as an out-of-panel check.
3. Insert 0xff before index 0, floor(n/2), or n. Keep all other bytes unchanged.
   Run default DITS chunking and fixed non-overlapping blocks of 65536 bytes,
   retaining the tail. Reuse counts each edited chunk in full iff an identical
   original chunk exists. Repeated identical edited chunks each contribute.
4. For each pair compute D = (reused DITS bytes − reused fixed bytes)/(n+1).
   This dimensionless ratio lies in [−1,1]. The primary estimand is the
   arithmetic mean across the eight synthetic pairs. H1 is positive mean,
   H0 is nonpositive mean. Report full range, means after 2, 4 and 8 pairs and
   all single-omission mean extrema. These quantify finite-panel sensitivity.
   Seeds are deliberately chosen, with no population confidence level or
   independence assumption. The photo is reported separately.
5. Accept H1 within this panel if every leave-one-out mean is positive. Reject
   if every one is nonpositive. Otherwise classify inconclusive. This rule
   implies the same sign class for the complete mean. A zero or negative pair
   separately falsifies strict per-case dominance.

## Validation and stopping

Require exact integer conservation and reconstruction, contiguous coverage,
the final-short-chunk exception, matching memory and streaming traces, agreement
of direct byte equality with identity accounting and all four golden triples.
Probe unchanged lengths 0, 1, 16384, 16385 and 262144. No floating tolerances.
An independent calculation regenerates bytes, counts unmatched blocks and
checks the decision using extrema. It shares the underlying chunker and cannot
establish external replication. Seek an independent reviewer for assumptions,
selection bias, correlated inputs, the fixed-size control and reproducibility.

Terminate after controls, nine pairs and review, or on a terminal validation
failure. Missing or failed samples never become evidence for H0. Preserve
original failures and repeat eligible failures once with unchanged inputs.
A discrepancy quarantines linked conclusions for reassessment. Keep the
original classification in the immutable checkpoint. Fresh claims require
reviewed changes and evidence. The simulation says nothing about physical
experiments, decoded identities, storage metadata, network transfer, throughput
or savings on arbitrary media.
