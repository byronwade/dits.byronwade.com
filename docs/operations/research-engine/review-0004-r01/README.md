# DITS-INV-0004 · Independent review file

**Decision requested** Whether the frozen design can answer its question and whether
the frozen implementation faithfully executes that design. **Hold execution.**
There is no human opinion, signature, test-data release or execution warrant here.

| Identity | Frozen value |
| --- | --- |
| Package | `DITS-INV-0004-R01-REVIEW-PREP-01` · 2026-12-27 · private, AI-prepared |
| Permanent parent | [DITS-INV-0004-R01-DRAFT-01](../../../../research/index.jsonl) · awaiting independent review · approval and result null |
| Design baseline | `d38c869da910331901da0d35c83a00f75813398c` |
| [Registration](../../../../research/experiments/adaptive-chunking/README.md) | `9eef2d70628dfb9e20697a27f6422641ff2ac70a` · [six file digests and policy](pins.json) |
| Review candidate | `24d9113e6a1c5fa54c3564714ce822dafddf474d` on `integration/dits-bounded-research` |
| [Excluded software evidence](../0004-execution.md#final-excluded-regression) | `e712df674e6fc12069093edf1efe7ddfd8517837` · only the execution report changed between this and the candidate |
| Effective authority | None. Zero runs, zero spend, zero provider requests. All eight questions and every signature remain open. |

The registration records the state at drafting. The later laboratory is
available for inspection. The [historical worker](../../../../research/worker.py)
remains a different path. The review documents live on a separate branch.
No review-branch commit, test identity, form or advisory is an execution input.

## Issue two independent assignments

1. The owner verifies named people, expertise, independence, conflicts, time
   available and the ability to refuse without penalty. The custodian records
   recipients and exact file digests privately. Deliver only the relevant
   assignment and frozen evidence to each person. Never share a ledger,
   credentials, signing device or provisional opinion between reviewers.
2. **First reading.** [A · scientific reviewer](assignment-a.md) works from
   primary materials. [B · implementation reviewer](assignment-b.md) works
   from the pinned checkout and recorded tests. Both record a dated first
   assessment before consulting the AI-prepared critiques or one another.
   Record earlier exposure, including exposure to this summary. Do not claim
   blinding where it cannot be established.
3. **Challenge.** Give A the [scientific analysis](science.md) and B the
   [technical analysis](implementation.md). Both inspect the
   [operational evidence](operations.md) and [objection register](objections.md)
   and may add objections. Each returns a new signed disposition in their
   own words using the [decision procedure](decisions.md). Preserve first
   drafts, dissent, changes of view, minority opinions and signatures.
4. **Reconciliation.** Require explicit resolutions with evidence and
   independent acceptance. Hold on a conflict, refusal, unresolved material
   issue or missing decision. Use a new revision and fresh review for changes.
   Only then consider the [authorization checklist](authorization.md).
   A reader can approve scientific merit while declining execution.

All assignments are read-only. Neither reviewer may edit the registration,
the implementation, evidence or review packet. Write responses outside them.
No data generation, download of inputs, fit, timing batch, holdout access,
pilot, enrollment, engine launch, publication or product change is part of review.

## Verify what is being reviewed

Use a clean trusted checkout of **the candidate** for these PowerShell
checks. The host must already have the offline tools for the last three.
Compare hashes on raw Git blob bytes. Windows checkout files can use CRLF.

```powershell
Set-Location -LiteralPath 'C:\Dev\dits\.worktrees\dits-ai-research'
$pin = '24d9113e6a1c5fa54c3564714ce822dafddf474d'
if ((git rev-parse HEAD) -ne $pin -or (git status --porcelain)) { throw 'Unreviewed checkout' }
git diff --exit-code 9eef2d70628dfb9e20697a27f6422641ff2ac70a HEAD -- research/experiments/adaptive-chunking
if ($LASTEXITCODE) { throw 'Registration changed' }
node research/verify-evidence.mjs
if ($LASTEXITCODE) { throw 'Predecessor mismatch' }
python -B -E -m research.assisted preflight
if ($LASTEXITCODE) { throw 'Check failed' }
python -B -E -m research.assisted status
if ($LASTEXITCODE) { throw 'Status unavailable' }
python -B -E -m research.assisted dossier inventory
if ($LASTEXITCODE) { throw 'Cannot inspect pending fields' }
```

Expected here are four registrations, disabled execution, the earlier
rejection, an unenrolled operator, no jobs and a pending inventory dossier.
A different host or ledger requires its own investigation. A missing
binary or dependency is a stop. Keep the [reviewed media list](media.json)
as metadata only. No byte-level study inventory exists.

## Custody

The separate local handoff is under the candidate checkout's ignored
`research/artifacts/excluded-0004/independent-r01-24d9113e/`. Its
`contents.json` identifies every member by SHA-256, size and provenance.
Verify the index against a separately delivered digest, then verify the
members before opening. The custodian retains the complete set. The role
packets separate first readings from challenge material. Open
`START-HERE.txt` for the custody order. Provide `A-first-reading.zip`
to A and `B-first-reading.zip` to B. Keep `challenge.zip` sealed until
both initial assessments and signatures have been verified. Keep
`custodian-host.txt` with the operator and custodian. Retain the
pre-existing `review-24d9113e` packet and the full excluded recovery
archive separately. Preserve all records under the
[permanent record policy](../../../../research/RECORDS.md). A bundle checksum
establishes byte identity. Human provenance and authority require separate
verification.
