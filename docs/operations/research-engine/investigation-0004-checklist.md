# DITS-INV-0004 first execution checklist

**Maturity:** Design

**Decision** Hold. The local record
[DITS-INV-0004-R01-DRAFT-01](../../../research/index.jsonl) is awaiting
independent review. Approval and result are empty. Execution is disabled.
The portal may show the proposed question only. A release of the website,
MCP server or plugin cannot authorize a scientific run.

## Check the registered inputs

These read-only checks use the local checkout. Run them from its root in
PowerShell. A matching digest establishes file identity only.

```powershell
$ref = '9eef2d70628dfb9e20697a27f6422641ff2ac70a'
git show --no-patch --format="%H" $ref
if ($LASTEXITCODE) { throw 'Protocol revision missing' }
git diff --exit-code $ref -- research/experiments/adaptive-chunking
if ($LASTEXITCODE) { throw 'Protocol differs from its registration' }
git grep -n -e 'DITS-INV-0004' -- research/index.jsonl
if ($LASTEXITCODE) { throw 'Investigation registration missing' }
```

- [ ] Identify the reviewed round and follow every predecessor in the
  [permanent record](../../../research/RECORDS.md). Pin the code baseline
  `d38c869da910331901da0d35c83a00f75813398c`. Verify sizes and SHA-256
  for all six registered protocol files and the separately pinned record
  policy using the raw bytes of their Git blobs. Inspect later events for
  objections, supersession or revocation.
- [ ] Keep the [suffix rejection](../../../research/evidence/insertion-3.json),
  contrary photo observation and
  [independent reproduction limits](../../../research/evidence/independent-review.md)
  visible. Do not extrapolate the insertion panel to other workloads.

## Before any data generation, including a pilot

- [ ] **Scientific review.** A named independent reviewer must complete the
  [review checklist](../../../research/experiments/adaptive-chunking/review.md),
  document conflicts, objections and resolution, and sign a disposition
  bound to the exact [protocol](../../../research/experiments/adaptive-chunking/README.md)
  and digests. Record a rejection or revision as a new linked event. Never
  edit the draft to show approval.
- [ ] **Implementation authority.** Independently inspect the
  [excluded workflow results](0004-execution.md), offline runner,
  independent reader and analysis. Obtain the distinct `implementation`
  decision from the named implementation reviewer. Freeze
  a clean commit, locked tools, executable hashes, inputs, data rights,
  reproduction commands, offline Git bundle and tested recovery procedure.
  Record the data custodian, implementation reviewer and verifier.
- [ ] **Operator authority.** Sign the specific phase, host, owner,
  UTC window, deadlines, effective resource ceilings, cancellation method,
  retry allowance and checkpoint policy. Check storage and backup capacity
  before reserving an attempt. The signed budget may be smaller than the
  proposed maximum. Never infer it from an available credit balance.
- [ ] **Seal a plan.** Validate a new planned manifest against the
  [registered schema](../../../research/experiments/adaptive-chunking/manifest.schema.json)
  with format checks. Include predecessor IDs, plan digest, run and unique
  attempt IDs, seeds, timers, environment, tool versions, hardware, exact
  argument arrays and expected files. Test resource enforcement and stop
  handling on isolated engineering fixtures before the first authorized run.

## Bounds and order for a future authorized pass

| Control | Proposed ceiling from the registration |
| --- | --- |
| Resources | One local CPU worker, 24 core-hours, 36 elapsed hours, 8 GiB RAM, 128 GiB run storage. Reserve backup capacity separately. |
| Tail study | At most 2 core-hours, 2 GiB RAM and 4 GiB scratch inside the pass budget. |
| Attempts | One or two as explicitly approved. Preserve the residual budget across interruptions. A separate replication needs its own authorization. |
| External resources | Zero API requests, zero spend, no external compute, GPU or continuous queue. |

1. Execute only the reviewed command from the approved plan. Begin with the
   [inventory](../../../research/experiments/adaptive-chunking/dataset.md).
   Seal exact bytes, lineage, rights, deduplication screens and family splits
   before any labels. Stop if the records cannot be retained.
2. Validate the [controls](../../../research/experiments/adaptive-chunking/benchmark.md)
   before scoring. Permit fitting on development families only. Freeze the
   analysis, fit, policy and all blind predictions before held-out access.
3. Follow the [registered analysis](../../../research/experiments/adaptive-chunking/analysis.md)
   for the single fixed test panel, transfer, tail and timing checks. Keep
   prediction, all 13 storage contrasts, added content value, append
   identity, transfer and operational feasibility distinct. Preserve the
   original thresholds, unsupported labels and inconclusive cases.
4. Stop at the first cap, cancellation, integrity violation, exhausted
   attempts or last planned check. Seal an outcome even on a crash or an
   empty run. Retain raw, partial and processed records, failure cause or
   unknown, resource use and last verified checkpoint. Any allowed retry
   requires a fresh linked attempt and the remaining budget.
5. Verify local recovery and seek independent reconstruction and adversarial
   review before adjudication. Append disagreements, decisions, limitations
   and unresolved questions. Index protected bytes with immutable IDs, size,
   SHA-256 and provenance. Keep disclosure, product proposals and any
   successor round subject to separate decisions.

**The matrix is locked.** The original [worker](../../../research/worker.py)
handles only the three earlier insertion positions. Do not substitute
`start next` or launch a scheduler. See the [eight technical responses](investigation-0004-review.md)
and [offline operator procedure](assisted.md#dits-inv-0004-offline-preparation).
Use `python -B -E -m research.assisted preflight` and
`python -B -E -m research.assisted dossier inventory` for read-only checks.
The new `run-phase` path requires separate signed custody, scientific
review, implementation approval, resource authority and operator permission. Neither an inspection
nor the implementation of this command clears a review item for a signer.
