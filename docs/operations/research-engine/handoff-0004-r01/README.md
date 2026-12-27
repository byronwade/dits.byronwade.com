# DITS-INV-0004 R01 · operational assessment and human handoff

**Ready for separate first readings. Execution remains on hold.**
Custodian copy for preparation on 2026-12-27 UTC. Withhold this assessment,
its technical appendices, the review checkouts and both challenge files
from first readers. These are AI-assisted engineering observations.
No reviewer has been designated or contacted. No human opinion, signature
or approval has been received.

| Immutable reference | Identity |
| --- | --- |
| Review preparation event | `DITS-INV-0004-R01-HANDOFF-01`, successor to [DITS-INV-0004-R01-REVIEW-PREP-01](../review-0004-r01/README.md) |
| Earlier review snapshot | `ab15d96cb9617d3d4c113b60cc31225f66c6860d` |
| Scientific registration | `9eef2d70628dfb9e20697a27f6422641ff2ac70a`, [six files and source pins](../review-0004-r01/pins.json) |
| Implementation before review | `24d9113e6a1c5fa54c3564714ce822dafddf474d` |
| Earlier excluded software evidence | `e712df674e6fc12069093edf1efe7ddfd8517837`, [archive identities](../review-0004-r01/evidence.md#originals) |
| Diagnostic plan and instrument | `050d8c0bba22d663424e638755ae30c3ff46b048`, [criteria](verification-plan.md) |
| Portable checks | `63204ff21695f14d4a49f35bb175f0dc505dd19b`, [software evidence](evidence.md) |

## Six decisions still required

| Concern | Finding and required disposition |
| --- | --- |
| [1. Calibration lineage](lineage.md) | Six literal zero originals match 24 control uses, including nine same-arm unchanged comparisons. All twelve zero originals share prefix ancestry. No altered label is supplied by those controls. A and the custodian must resolve split validity for the repeated sign claim. B must demonstrate the embargo. Hold T and the dependent chain. |
| [2. Windows clock](timing.md) | Twenty measured C64 selector zeros fit coarse 15.625 ms CPU charging. Higher-resolution cycles distinguished known work from waits. Synthetic scheduler traces passed. No qualified replacement for the registered CPU seconds or proof of F feasibility exists yet. |
| [3. Capacity](schedule.md) | Two complete schedules and the other nine phases give a stress case of 43 h 38 min 08 s before outside time. Primary charged time and the 36 h deadline both fail this scenario. Preserve all 130,560 launches. Require measured phase headroom, independent review time and recovery allowance. |
| [4. Independent arithmetic](calculations.md) | Added checks cover repricing, diagnostics, fits, strata and accounting on the excluded example. All examined choices agreed. Three condition estimates exceeded the additional numerical screen. Require B's disposition and independent full-scale evidence before relying on any result. |
| [5. Backup](recovery.md) | Restored and checked a closed excluded ledger and its object archive with portable tools. A fresh machine with the original media physically unavailable and a witnessed recovery of all operational state are still required. |
| [6. Offline isolation](recovery.md) | The current host returned HOLD. A separate machine, independent observation, enforced isolation and a witnessed shutdown exercise are required. No physical control changed. |

Read the full [Q01–Q12 register](../review-0004-r01/objections.md) after
both first readings. The findings above do not close earlier questions
about scope, precision, media rights, omitted streams, prior exposure or
approval chronology. Preserve the earlier [negative suffix finding](../../../../research/evidence/insertion-3.json)
and every objection. No authority window, data access, spending or public
release is requested. The [unsigned authorization sheet](../review-0004-r01/authorization.md)
remains the ceiling for any later independent decision.

## Distribution under custody

The candidate's protected directory is
`research/artifacts/excluded-0004/operations-r01-ab15d96c/`. Its
`START-HERE.txt` is for the custodian only. Match `contents.json` against
the independent Git receipt in [implementation progress](../implementation-progress.md)
and verify every file before transfer. Reuse the prior byte-identical ZIPs
to keep each signed opinion's `source_packet_sha256` unambiguous.

1. Verify distinct human expertise, conflicts, independence, prior access,
   trusted identities, public keys and a private return channel per person.
   Check [role separation and detached signature procedure](../review-0004-r01/decisions.md).
   Do not give either reviewer access to the custody directory or another
   person's return channel. Do not use shared folders, an open issue,
   a repository link or a joint conversation to collect opinions.
2. Give **only** `A/ISSUE-A.txt` and `A/A-first-reading.zip` to the
   scientific reviewer. Give **only** `B/ISSUE-B.txt` and
   `B/B-first-reading.zip` to the implementation reviewer. Confirm the
   respective ZIP digest out of band. Log recipient, UTC, exact hashes,
   permitted source access and prior exposure. Under custody supply the
   original paper and needed clean source views according to rights.
   Exclude comments, prior review memos and other assessments from those
   views. Record unavailable material and any accidental disclosure.
3. On separate protected stores preserve each original opinion, detached
   signature, verification result, trust record, packet identity, UTC and
   attachments under new immutable IDs. The supplied pending form is a
   template. Never edit an archived file or backdate a record. Recheck
   each signature on the exact received bytes. Retain dissent, recusals,
   invalid submissions and replacements separately. Neither reviewer
   sees the other's assessment, verdict, hints, partial responses or
   drafts. A receipt, timeout or empty submission clears nothing.
4. Require **both** independent, complete, signed first submissions
   preserved and verified by the custodian before opening the second
   stage. A recusal requires a qualified replacement. An independence
   breach requires a signed incident and fresh uncontaminated review.
   Default to keeping both opinions private even after this gate.
   Share only the same `after-both/challenge.zip` and
   `after-both/operational-addendum.zip` with both humans. Each archive
   has its own manifest. Read them separately. Resolve relative links by
   repository path under the pinned revisions.
5. Obtain new, signed dispositions linked to each original signed file,
   both challenge digests and issue events. Retain the first ZIP and
   original challenge hashes in their designated fields. Bind the new
   addendum by digest in a signed issue attachment or response. Each
   person addresses all earlier questions and these six concerns within
   competence. Keep signed copies, refusals and unresolved disagreements.
   Only the custodian can record actual receipt. No opinion file is an
   engine authorization.

**Stop here.** The only next action is controlled delivery to the two
independent humans. No study data, live provider, policy, production
algorithm, enrollment, ledger, approval or research job was changed.
