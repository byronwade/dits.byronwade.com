# DITS-INV-0006 — Receiver Frontier & Sync Overhead

**Maturity:** Design

- **Investigation ID:** `DITS-INV-0006`
- **Round ID:** `DITS-INV-0006-R01`
- **Draft ID:** `DITS-INV-0006-R01-DRAFT-01`
- **Status:** Awaiting independent human review (`approval: null`, `execution: disabled`)
- **Predecessors:** `DITS-HISTORY-MEDIA`, `DITS-V1-READINESS`, [ADR 0007](../../../docs/adr/0007-receiver-driven-sync.md), [ADR 0017](../../../docs/adr/0017-repository-format-v1-and-conformance.md)
- **Canonical roadmap slot:** Question #5 in [investigation-roadmap.md](../../../docs/research/investigation-roadmap.md) (informs remote CAS Gate `#39`)

> This document is a draft preregistration only. No sync benchmark execution,
> remote server exposure, provider request, or product claim promotion is
> authorized until independent human review is recorded under
> [RECORDS.md](../../RECORDS.md).

## Research Question

> When a receiver already holds an arbitrary subset of chunks, recipes, indexes,
> and commits, how close to the missing information can a synchronization
> protocol get before round-trip and index discovery overhead dominates?

## Exact Information Floor and Full Wire Accounting

For a sender object graph $G$ reachable from target tip $t$ and a receiver's
already-verified local holding set $H$, define the whole-object missing-payload
floor:

$$\operatorname{Floor}(G, H) = \sum_{o \in \operatorname{Reach}(G) \setminus H} \operatorname{payload\_bytes}(o)$$

Count **all** loopback bytes in both directions, including request headers,
response headers, discovery messages, and any bytes transferred before an
interruption and retried:

$$W_{\text{total}} = W_{\text{req\_hdr}} + W_{\text{req\_body}} + W_{\text{resp\_hdr}} + W_{\text{resp\_body}} + W_{\text{retry}}$$

Normalized wire overhead is:

$$\eta(G, H) = \frac{W_{\text{total}} - \operatorname{Floor}(G, H)}{\max(1, \operatorname{Floor}(G, H))}$$

Under `100%` overlap ($\operatorname{Floor}(G, H) = 0$), report absolute wire
bytes $W_{\text{total}}$ and round-trip count separately rather than hiding a
large control exchange behind a ratio.

## Experimental Matrix (24 Graphs × 5 Overlaps × 3 Schedules = 360 Cells)

1. **Topologies (4 × 6 scales = 24 graphs, spanning 64 KiB to 16 MiB missing payloads):**
   - `deep_linear_commit_chain` (commit graph discovery dominated)
   - `wide_asset_tree` (many small sibling manifests and chunks)
   - `shared_chunk_multi_cut` (high cross-file deduplication)
   - `recipe_and_residual_dag` (ADR 0005/0009 multi-hop dependency closure)
2. **Receiver holding overlap levels (5):** `0%`, `25%`, `50%`, `90%`, `100%` of
   reachable objects pre-populated and verified locally in $H$.
3. **Interruption schedules (3):**
   - `no_interruption` (single continuous sync)
   - `mid_frontier_abort_50pct` (forced drop after 50% of missing bytes)
   - `three_step_flap` (drops at 20%, 55%, and 85% of missing bytes)

Compare per-object HTTP `v1/<kind>/<id>` (ADR 0007 baseline) against batched
frontier negotiation on the exact same 360 cells and loopback transport.

## Competing Hypotheses

- **H1 (Near-Minimal Receiver Transfer):** Batched receiver-driven frontier
  traversal achieves median $\eta \le 0.10$ (`<= 10%` overhead) across all
  cells where $\operatorname{Floor}(G, H) \ge 1\text{ MiB}$, issues zero
  payload downloads on `100%` overlap (`<= 1` tip-check round-trip), and incurs
  `<= 5%` extra retry overhead under `mid_frontier_abort_50pct` relative to
  `no_interruption`.
- **H0 (Discovery / Round-Trip Dominance):** Header, commit-walk, or retry
  overhead pushes median $\eta > 0.10$ on cells missing `>= 1 MiB`, or
  interrupted runs re-fetch already verified durable objects.

## Falsification & Correctness Gates

1. Reject near-minimal transfer if median $\eta > 0.10$ on cells with
   $\operatorname{Floor}(G, H) \ge 1\text{ MiB}$.
2. Reject resume idempotence if any resumed run re-downloads an object that had
   already been durably installed and verified before the abort.
3. Abort and invalidate the round if any cold checkout from the receiver store
   differs by even 1 byte from the sender tip manifest and payload tree.
4. Keep small-frontier (`< 1 MiB`) and high-overlap (`90%`, `100%`) results
   fully visible alongside large-frontier medians.

## Resource Ceiling & Separation from Product

- **CPU:** `4` local CPU core-hours max
- **RAM:** `4 GiB` max
- **Scratch disk:** `8 GiB` max
- **Network / provider API requests:** `0` external requests (loopback only, `$0.00` spend)
- **Execution status:** `disabled` pending two independent reviews and
  custodian approval.
