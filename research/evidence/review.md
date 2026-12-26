# Internal challenge to the insertion findings

**Maturity:** Experimental

This is a methodological challenge by the implementing assistant. Independent
review is outstanding. No reviewer attestation is implied.

## Can the observed direction be an accounting error?

The primary computation sums matching chunks using full byte equality and
checks the stream identifiers. The second Python path sums missed chunks.
The Node audit regenerates all control blocks, compares buffers and verifies
integer equalities for the mean and omission range. The prefix replay agrees.
These checks can expose denominator errors, inconsistent input generation
and dropped tails. They all rely on observed DITS cuts. A common boundary
defect could survive. The pre-extraction golden vector covers only one input.

## Could the design favor DITS?

A one-byte shift disrupts every subsequent fixed boundary. A one-byte prefix
insertion is therefore a favorable treatment for content-defined chunking.
A nominal 64 KiB target does not equal realized average length. The fixed
control also has different indexing cost. A benefit in this estimand does
not imply a lower stored byte count, wall time or bandwidth requirement.

The synthetic generator is deterministic. Eight seeds from one recurrence
do not constitute eight independent media populations. Omission robustness
tests leverage within this panel only. The additional photo is a single
tracked fixture with a different length, so it cannot separate length effects
from file type. Do not pool it with the seeded cases.

## Does a counterexample invalidate the study?

Suffix edits leave the start of every preceding full block unchanged. For
each recorded suffix case, both schemes lost exactly the last old chunk.
Writing n for original bytes, f for the fixed tail length and c for the DITS
tail length, the observed difference reduces to (f − c)/(n + 1). This identity
is conditional on the observed tail behavior. It need not hold for an aligned
EOF or a new boundary. The Node audit checks the condition on all nine original
pairs. Different tail lengths explain a negative synthetic mean and positive
fixture difference without a contradiction in the arithmetic.

Reject a universal advantage. Keep the three panel-specific verdicts and
the fixture disagreement. Do not modify the product configuration. An
independent reviewer should reproduce traces in another build, inspect
the selection of inputs, and challenge the fixed control and denominator
before considering any broader scientific inference.
