# DITS scientific research engine

**Maturity:** Experimental

Standalone local developer tool. The supported DITS product boundary in
[active architecture](active-architecture.md) is unchanged.
See [baseline](../research/baseline.md) and [decisions](../operations/research-engine/decisions.md).

## Data flow

1. Operator runs research/engine.py in the pinned environment. Only literature
   can fetch material. science.py follows the existing FastCDC bibliography
   to fixed USENIX metadata and PDF endpoints. No redirects or supplied URLs.
   The database caches the retrieved bytes under SHA-256. PDF bytes are never executed.
2. An approved start records a protocol, source, prior findings, build inputs,
   due time and priority. A unique fingerprint folds equivalent proposals.
   Explicit reproduction uses a second key derived from the reference traces.
3. worker.py claims one checkpoint inside a SQLite immediate transaction.
   ledger.py reserves the worst-case local units and assigns a 120-second
   lease. Compute runs outside the write transaction. Every publish checks
   the lease token and expiry, then settles usage and appends evidence atomically.
4. The Rust example reads at most 2,097,153 bytes plus one overflow sentinel.
   It calls memory and streaming paths of the same library, checks reconstruction,
   and emits offsets, sizes and identities. Python generates inputs and computes
   paired exact reuse. The probe has no repository operations. Worker children
   receive a restricted environment, never the application API key.
5. review.py regenerates inputs and checks byte losses and sensitivity separately.
   advisory.py uses fixed offline response fixtures only. knowledge.py links
   evidence to the original job and keeps challenged findings visible.
6. Export writes a new checksummed JSON envelope. A replay regenerates the
   inputs, validates immutable scientific fields at every step and stores a separate
   run. The envelope is local research evidence, unrelated to DITS repository formats.

## State machine

Queued → running → queued after each verified checkpoint, then complete.
A typed transient failure permits one additional attempt at that checkpoint.
A failed validation never publishes an accepted checkpoint. Lease loss counts
towards that bound. Pause, stop and emergency revoke publishing rights immediately.
The current bounded local process can finish but its stale result cannot advance
state. Resume requeues from the last verified checkpoint. Budget suspension needs
operator intervention. Failed and completed jobs are terminal. Priority is
descending with oldest job first for equal priorities. A listener polls every
two seconds, never generates an unlimited queue and needs no desktop session.

## Trust and storage

Trust a reviewed checkout, locally built binary, OS clock, account and private
filesystem. The SQLite file, WAL and shared memory belong together. Database
triggers deter accidental edits to evidence. They cannot defend against a
privileged database owner. Keep review documents separately and link digests.
An exported checksum detects accidental changes, without authenticating its author.
Treat exports as data only. Never run commands from a manifest. Use a separate
state directory per operator. No network listener, cloud backend, authentication
change, shared billing pool, dashboard or autonomous code modification.

## Release-only provider boundary

research/release/openai_check.py runs separately under isolated Python.
Its one-shot SQLite slot and emergency stop are independent of research
queue state. The owner approved one scoped Responses generation. The slot
is consumed and halted. A fixed DITS unit question, no tools, no research
inputs and a validated literal answer exercise the transport without granting
a model authority. Only the adapter reads the environment credential. No
credentials enter scientific manifests or normal worker subprocesses.
[Operator procedure](../operations/research-engine/README.md) covers billing reconciliation.
