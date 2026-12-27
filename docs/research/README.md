# DITS research references

**Maturity:** Design

The [research agenda](../../RESEARCH.md) sets the five permanent priorities.
The [ranked investigation roadmap](investigation-roadmap.md) gives ten
proposed questions and their falsification criteria. Check [operational
readiness](../operations/research-engine/readiness.md) before planning a run.
The [technical foundations](technical-foundations.md) preserve the original
audit, literature, architecture options, risks and performance program.
The [pre-engine baseline](baseline.md) records the state before V1. Read
both in their historical context. Neither overrides [current status](../STATUS.md).

The [permanent record policy](../../research/RECORDS.md) governs all rounds.
Search the [index](../../research/index.jsonl) for predecessors and findings.
The [adaptive chunking protocol](../../research/experiments/adaptive-chunking/README.md)
is a design awaiting independent review. No experiment has begun.

For the runnable experiment see the [research application](../../research/README.md),
[method](../../research/experiments/byte-insertion.md) and
[evidence](../../research/evidence/README.md). The [product roadmap](../../ROADMAP.md)
sets product gates. A scientific result enters engineering through
[proposal review](../development/contributing.md#research-to-product).

A proposal must describe the current limitation, invariants, primary sources,
alternatives and rejected options, format and protocol impact, threat and
failure model, measurable acceptance criteria and a safe exit if the trial fails.

## Technology frontier evaluations (2026)

Two three-wave, read-only architecture and adversarial evaluations (Part I:
Milestones 1–4, Frontiers 01–04; Part II: Ranks 2–10 and Milestones 2–6,
Frontiers 05–08) recorded design-maturity options. None of these documents
change [current status](../STATUS.md), repository formats, or shipped
capabilities:

- [Recursive technology frontier synthesis (2026)](recursive-technology-frontier-2026.md)
  — local defects uncovered, Wave-3 adversarial gate corrections, and the Part I
  & Part II Adopt / Prototype / Defer / Reject matrices.
- [Frontier 01: Content-defined chunking, Prolly-Merkle manifests, and multi-pack indexes](frontier/01-chunking-merkle-and-pack-indexes.md)
  — `chunker_profile`, `TreeNodeV2`, `LIMITS_V2`, `(kind, id)` `DITSMIDX-Flat`,
  OS durability, and `DITSCAC2`.
- [Frontier 02: Receiver frontier, set reconciliation, and remote CAS protocols](frontier/02-sync-reconciliation-and-remote-cas.md)
  — batched HTTP framing, commit-delta lists, `store_generation`-bound closure
  markers, why RIBLT is rejected for fast-forward scope, and S3/R2 pack CAS.
- [Frontier 03: Media containers, OpenUSD/EXR structure, C2PA provenance, and encrypted CAS](frontier/03-media-containers-usd-and-provenance.md)
  — container anchors, OTIO rational precision, detached `.c2pa` sidecars,
  keystore cache removal, and deferred Encrypted CAS v2 design.
- [Frontier 04: Cross-platform byte-range VFS and browser WebAssembly streaming](frontier/04-cross-platform-vfs-and-wasm-edge.md)
  — pinned multi-inode `ContentMap` LRU, platform mount trade-offs, `u64`
  `dits-wasm` fix, and dedicated-worker OPFS streaming.
- [Frontier 05: Delta grammars, residual entropy, base-DAG compaction, and incremental verification](frontier/05-delta-grammars-and-history-compaction.md)
  — encoder-only Kind 3 DP bounds, `residual.rs` fixes, `DITSERR` v2,
  `Check::Indexed` single-pass read, and `History`-aware compaction.
- [Frontier 06: Base retrieval, canonical decoded identity, and prepared-media break-even](frontier/06-base-retrieval-and-decoded-identity.md)
  — keyed Odess + CDF sketch, `ClipManifest` v2 and `Jxl` tag split, codec
  determinism matrix, and per-GOP prepared HEVC display banks.
- [Frontier 07: Erasure coding, correlated base failure, and fault-tolerant CAS](frontier/07-erasure-coding-and-fault-tolerant-cas.md)
  — `lifecycle`/`gc`/`pack.rs` safety fixes, `RS`/`Clay` Pareto frontier,
  `DITSEC1` authentication, and archive Container Capping.
- [Frontier 08: Creative pipeline DCC integration, Git LFS migration, and `gitoxide` evaluation](frontier/08-creative-pipeline-dcc-and-git-lfs-migration.md)
  — NLE parser/lock security fixes, `Hybrid` side-index, `gix` `1.95` MSRV
  cliff, reversible Git LFS interop, and Python-free OpenAssetIO seam.
