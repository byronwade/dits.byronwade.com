# Six calibration collisions and their descendants

**Review state** Q04 and Q05 require a human disposition. Hold T and do
not authorize the R01 chain. This determination uses equality of definitions.
There is no realized study inventory, test-data exposure finding or measured
prediction here. No file of the registered corpus was constructed, read or hashed.

## Origin of each identity

The registered [T recipe and separation rules](../../../../research/experiments/adaptive-chunking/dataset.md#boundary-challenge-t)
require 32 seeded prefix families and two literal families. One family is a
single source unit even though it yields twelve lengths. In
[corpus.py lines 245–261](../../../../research/assisted/lab/corpus.py#L245)
the literal root `32` is the zero prefix of a 524,289-byte zero source.
Root `33` repeats ASCII DITS. Neither literal depends on a random seed.
The canonical original name is `tail-tail-32-<n>-raw`, family `tail/32`
and split `tail`. The meaning of root 32 in another class is different.

The [threshold controls](../../../../research/assisted/lab/stages.py#L86)
use the three neighbors including the threshold itself around every CDC
minimum, target and maximum, and around the fixed width. Each uses zero
and ramp patterns plus the empty and one-byte controls. That gives
6 × 11 × 2 + 6 × 5 × 2 = 192 unchanged arm cases before V1 calibration.
A control ID is `control-<arm>-<n>-zero-clean`. The [case constructor](../../../../research/assisted/lab/stages.py#L35)
stores the same bytes as both versions, computes cuts, checks reconstruction,
and records metrics for that arm. The recipe tag and case ID differ from T
even when an object is content-addressed to the same bytes.

| h | d | n | Zero controls with identical x and U | Identical T unchanged arms | Positions of the four prospective edits |
| ---: | ---: | ---: | --- | --- | --- |
| 1 | −1 | 65,535 | C16, C64, C256, F64 | C64, F64 | 0, 32,767, 65,534, 65,535 |
| 1 | 0 | 65,536 | C16, C64, C256, F64 | C64, F64 | 0, 32,768, 65,535, 65,536 |
| 1 | +1 | 65,537 | C16, C64, C256, F64 | C64, F64 | 0, 32,768, 65,536, 65,537 |
| 4 | −1 | 262,143 | C64, C256, C1024, F256 | C64 | 0, 131,071, 262,142, 262,143 |
| 4 | 0 | 262,144 | C64, C256, C1024, F256 | C64 | 0, 131,072, 262,143, 262,144 |
| 4 | +1 | 262,145 | C64, C256, C1024, F256 | C64 | 0, 131,072, 262,144, 262,145 |

At 64 KiB the CDC maximum, target and minimum belong to C16, C64 and
C256. At 256 KiB they belong to C64, C256 and C1024. No threshold at
128 or 512 KiB occurs in the registered list. A ramp has nonzero bytes
at these lengths. Root 33 starts with a different first byte. These facts
prove **six distinct equal originals, 24 matching control uses and nine
identical same-arm U comparisons** among the specified literal families.
`planning.lineage` in [the independent enumeration](../../../../scripts/review_0004/planning.py#L17)
outputs all IDs without a call to DITS. It cannot rule out other accidental
collisions with generated, native, previous, or externally held files.

## Descendants and information transfer

1. **Source ancestry.** The longest zero control has length 4,194,305.
   All twelve zero T originals, including the other six, are prefixes of it.
   A full zero block has one distinct aligned 1,024-byte digest. The
   near-duplicate rule begins at 16 distinct digests per side. This
   low-diversity family needs manual lineage review irrespective of flags.
2. **Inventory.** [Inventory lines 47–91 and 129–209](../../../../research/assisted/lab/inventory.py#L47)
   screen V1 and the supplied earlier inventory, then registered originals
   and revisions. The in-round edge controls are subsequently constructed
   by another phase. They have no automatically enumerated row in that
   earlier screen. A prior digest can generate a flag even when it does
   not activate the different-split rejection. A clean flag list alone
   cannot clear this issue.
3. **Paired cases.** Each of the six parents yields three insertions and
   one append with one literal `ff`, plus U. [Inventory lines 94–126](../../../../research/assisted/lab/inventory.py#L94)
   bind the literal, seam, parent, edit and revision digest. The altered
   versions contain one nonzero byte and cannot equal these zero controls
   or a full ramp. The six parents contribute 24 altered pairs (48 arm
   rows), six U pairs (12 arm rows), 18 nonappend diagnostics and six of
   the 24 repeated appends. Index 0…3 in `<original>-<index>-<arm>` denotes
   an edit in table order. Index 4 denotes U.
4. **Exposure.** [The T predictor](../../../../research/experiments/adaptive-chunking/benchmark.md#tail-prediction)
   uses the last C64 length and n modulo 65,536. The control trace reveals
   that **predictor input** for all six, and n already supplies the other
   input. U reveals unchanged boundaries and store statistics. The control
   supplies no altered revision or observed reuse delta for that edit.
   A reviewer who saw a pristine control could still infer outcomes or
   change implementations, exclusions or interpretations. The predeclared
   formula and the absence of a human alteration or access log must be
   considered separately.
5. **Analysis.** [Inventory lines 13–18 and 212–231](../../../../research/assisted/lab/inventory.py#L13)
   exclude T and calibration from the fitting and prediction panels.
   [Controls](../../../../research/assisted/lab/stages.py#L119) get zero
   score. The [tail path](../../../../research/assisted/lab/stages.py#L338)
   reads originals, cuts, observations and edited matches. Its in-memory
   sign construction occurs with observed results available. The ordinary
   pre-outcome prediction lock does not supply a sealed T sign table.
   Custody must prevent prior access and document whether a separately
   witnessed original-only sign commitment is required before T labels.
   Such a change needs review. A shared object store and public recipes
   are not an access boundary.

## Claim-specific consequences

| Claim | What is established and what remains open |
| --- | --- |
| T conditional identity | The algebra is conditional on the stated survival and novelty premises. Identical U bytes are no counterexample and establish none of those premises for the append. One verified applicable failure still refutes the identity. |
| T repeated sign claim | Direct material concern. Six scored appends share exact original bytes with edge controls. All twelve of that root share lineage. The two families are the relevant units. Do not call exposed material an independent confirmation. No dropping six, changing 23/24, or reclassifying after inspection. |
| T generated signs | A different namespace with its own 365/384 gate. Literal overlap alone proves no leak here. Verify actual independence, prior exposure and cross-family hashes later under authority. Neither T panel substitutes for the other. |
| P, S, C, G | The traced path contributes no T or edge-control training or score weight. The six identities alone do not invalidate those estimands. Check shared archive access, tuning history, all realized collisions and release order before relying on this separation. |
| F | Controls are mandatory correctness evidence. Reuse of a control cannot create another independent correctness replication. F still needs valid timing and all matched resource gates. |

### Required disposition before release

- The custodian records an immutable lineage objection with both source
  namespaces, the complete original/control crosswalk, shared prefix root,
  U mapping and prospective descendants. Obtain prior-access declarations
  from the author, reviewers, operator, custodian and verifier, including
  archived logs, object readers and backup readers. Separate method access,
  x or original cut access, y access, and derived label access in the log.
- A must determine whether the calibration panel is a separate split under
  the [registered separation rule](../../../../research/experiments/adaptive-chunking/dataset.md#separation-and-lock).
  B must evaluate the missing automatic crosswalk, predictor visibility
  and enforceability of the embargo. Require a recorded independent
  decision before generating any inventory. Future byte-level comparisons
  must cover prior, calibration, ordinary and T originals **and** edits,
  exact and near matches, low diversity and attribution. Stop before
  labels on a discrepancy. The present code alone cannot evidence this.
- **If** calibration is a disqualifying cross-split lineage, resolution
  is impossible, or the embargo was broken, hold the affected study.
  Retire a leaked panel for confirmation. A new independently held panel
  needs a linked, reviewed amendment and fresh approval. The same zero
  length has only one all-zero byte string. Generating it again independently
  or changing its seed cannot remove the collision. Changing the controls,
  patterns, lengths, holdout or admissible inference is a design decision.
- **If** reviewers explicitly establish that zero-weight calibration is
  permitted, the trace exposure is controlled and no split or leakage
  prohibition is triggered, retain the registered panel intact with its
  dependence disclosed. No evidence currently requires replacing every
  ordinary dataset. Keep the prior [negative suffix finding](../../../../research/evidence/insertion-3.json)
  unchanged under either outcome.
