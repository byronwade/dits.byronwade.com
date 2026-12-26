# DITS scientific research engine V1 acceptance

**Maturity:** Experimental

**Release blocked.** Every row must pass. Local evidence cannot clear a
provider or independent-review gate. Test commands are in
[operations](../operations/research-engine/README.md). Run with no preexisting approval,
then use a fresh private directory for the live public literature exercise.
Results below concern the isolated engineering branch, never a product release.

| # | Required observable result | Evidence and disposition |
|---|---|---|
| 1 | Authenticate the approved organization and DITS-Research project, verify permissions, rates and credits and reconcile a permitted request | Partial. Scoped authentication, owner-confirmed mini eligibility and rate check passed. Project administration and Costs returned HTTP 403. Owner reconciliation pending. |
| 2 | Select eligible economical and capable routes and reject unknown or incompatible models | Partial. Both snapshots visible and both routes tested offline. Mini verified live. Credit eligibility for the capable route remains unconfirmed. |
| 3 | Prove reservations, settlement and all ceilings with concurrent attempts and actual API usage | Partial. Transactions, limits, contention, real usage and computed cost verified. Independent provider settlement outstanding. |
| 4 | Reopen SQLite and recover the same verified step and history | Pass. Reopen and crash tests. |
| 5 | Retrieve the cited publisher record and PDF, validate metadata and digest, reject changed material | Pass. Live USENIX retrieval and altered source tests. |
| 6 | Resolve a finding to a job, raw cases, procedure and cited source | Pass. Export supports links, knowledge and review challenge tests. |
| 7 | Execute the real canonical chunker on matched original and edited bytes | Pass. Three recorded insertion trials. |
| 8 | Match all four published-in-repository golden offsets, lengths and IDs | Pass. Four golden triples agreed in both builds. Both existing 32 MiB release benchmarks also passed. |
| 9 | Inject a wrong edited checksum and prohibit checkpoint advancement | Pass. test_corrupt_then_correct_and_replicate. |
| 10 | Regenerate once, revalidate and stop after a second persistent error | Pass. Corruption and repeated timeout tests. |
| 11 | Reproduce exported trials in fresh state with identical scientific outputs and reject altered results | Pass. Three fresh replays, Node audit and mismatch test. |
| 12 | Recover original failed evidence and prevent its deletion through normal writes | Pass. Failed payload, immutable events and terminal timeout tests. |
| 13 | Exit a worker process after reservation, expire its lease, recover the next step exactly once and fence stale output | Pass. Process exit 23 with simulated clock advance and stale-token tests. |
| 14 | Obtain independent scientific review covering design, data, counterexamples, uncertainty and replication | Pass. Separate AI reviewer implemented a fresh release-build procedure and examined design, data, uncertainty, replication and counterexamples. No human attestation. |
| 15 | Stop unaffordable work before dispatch and retain state under each ceiling | Pass. Each limit suspended before dispatch in fault tests. A replay with the observed input count and a cap one nanodollar short blocked generation. No paid failure was induced. |
| 16 | Finish after 11 verified steps, never retry success, refuse duplicate investigations | Pass. Three terminal jobs, recorded replay, deduplication tests. |
| 17 | Run a standalone worker using persisted state without Codex IPC or credentials | Pass. Separate interpreter processes and CLI worker test. |
| 18 | Start, pause, resume, stop and recover while protecting stale checkpoints | Pass. CLI exercise in insertion-1 and transition tests. |
| 19 | Document and exercise setup, operation, recovery, review, billing and shutdown | Partial. Setup, operation, recovery, review, scoped usage capture and stop exercised. Live provider reconciliation still pending. |
| 20 | Resolve critical defects and all mandatory gaps with reproducible checks | Blocked. Provider settlement and capable-route eligibility remain open. See [limitations](../operations/research-engine/known-limitations.md). |

## Rerun on 2026-12-26

This table records the preserved V1 assessment. The [integration checks](../development/repository-integration.md)
are an offline regression run and leave the original acceptance criteria
and dispositions intact.

15 passed, 4 partial and 1 blocked. Acceptance requirements are unchanged.
The approved generation has already run. Use the saved usage record for
offline verification. Do not repeat the provider call.

- [Independent scientific review](../../research/evidence/independent-review.md)
  and [verification code](../../research/evidence/independent-review.py).
- [Redacted provider result](../../research/evidence/provider-check.json),
  [financial control tests](../../research/release/test_openai_check.py) and
  [reconciliation instructions](../operations/research-engine/README.md).

## Evidence

- [Study and replay artifacts](../../research/evidence/README.md), including
  the measured negative finding. Run node research/verify-evidence.mjs.
- [Tests](../../research/test_engine.py) run with the real Rust probe and
  synthetic publisher fixtures. Live publisher retrieval is a separate step.
- [Progress record](../operations/research-engine/implementation-progress.md) records platform check outcomes.

No freeze, version tag, publication, merge or automatic research launch is
authorized by a partial result. Reopen the blocked rows only with verified
project evidence, cost approval and independent review.
