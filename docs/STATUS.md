# Dits Implementation Status

**Maturity:** Current

**Product version:** 0.1.5

**Source checkpoint:** 2026-12-26. The experimental commands below require a matching source build. Published packages may differ.

This file is the authority for public capability claims. Command-level truth is
checked against `dits --help` by `scripts/check-cli-docs.sh`. A design, test,
scaffold, or demo does not make a feature Current.

## Canonical product boundary

The root Cargo workspace builds:

```text
packages/dits-core   shared deterministic chunking/hashing engine
apps/cli             `dits` library and command-line binary
```

`packages/dits-wasm` is a standalone wrapper used by the web playground. The
former hosted/backend crate workspace is quarantined under
`legacy/backend-crates`; it is Historical and does not define current object,
repository, protocol, or product behavior.

## Current — local and offline

### Repository and history

- Initialize, stage, inspect, commit, log, and check out local repositories.
- Branch, switch, tag, diff, merge, show, reflog, bisect, rebase, cherry-pick,
  reset, restore, stash, grep, blame, describe, shortlog, worktree, sparse
  checkout, hooks, archive, maintenance, completions, clean, read-only GC
  reporting, and fsck.
- Hybrid storage routes supported text workflows through libgit2 and large
  binary content through Dits manifests/chunks.
- Fail-closed local filesystem clone, including validated Dits objects, refs,
  local configuration, and the embedded Git object database needed to
  materialize the source HEAD or an explicitly selected branch. Metadata
  symlinks/special files and destinations inside the source are rejected before
  destination creation; checkout failure returns nonzero and leaves the
  incomplete destination available for inspection.

Named limitations:

- Local clone copies committed object/ref/config state, not local indexes,
  working-tree changes, locks, audit records, generated proxy caches, metadata
  caches, lifecycle records, or experimental project side stores.
- Reflog recording covers commit and checkout actions. Other ref-changing
  commands may not yet append entries; when a reflog file is absent, `dits
  reflog` labels and displays a limited view reconstructed from commit history.
- Matching source builds can select one side of an unresolved conflict with
  `restore --ours <path>` or `restore --theirs <path>`. These operations can
  replace working files or honor a deletion. Preserve both versions first.
  See [conflict limits](architecture/merge-conflicts.md).
- Destructive GC is disabled. `dits gc --dry-run` reports candidate unreachable
  objects; it does not delete objects or locks. Reachability and a quarantine
  policy must be complete before deletion is enabled.
- The CLI reads and writes historical UTC timestamp bytes using
  [ADR 0016](adr/0016-utc-timestamp-compatibility.md). Both legacy and v2
  commit verification retain their original timestamp encoding. The Rust
  timestamp type changed to `dits::core::UtcTimestamp`.
- Public repository encoding and cross-version compatibility are not yet a
  stable third-party contract.

### Storage and integrity

- FastCDC chunking and BLAKE3 content IDs.
- Streaming FastCDC ingest for classified binaries, large text (`> 32 MiB`),
  and MP4/MOV `mdat` payloads (peak chunk buffers track the chunker `max_size`,
  not the whole file); text files `<= 32 MiB` stream into the embedded Git
  blob writer using a fixed 64 KiB buffer.
- Recoverable ingest transaction journals under `.dits/transactions/<id>.json`
  removed after atomic index publication; retries reuse already written
  immutable chunks.
- Repository Format v1 marker (`[format] version = 1` in `.dits/config.toml`),
  fail-closed unknown-version and unknown-required-feature checks, `DITSOBJ1`
  binary envelope framing, conformance vectors, and standalone Level 0
  verifier ([ADR 0017](adr/0017-repository-format-v1-and-conformance.md)).
- Deterministic FFmpeg non-faststart MP4 fixture and generated 18-case media
  conformance matrix (`benchmarks/media/support-matrix.json`).
- Source size/mtime mutation checks around ingest; mid-write changes fail closed.
- Atomic index publication via temp file + rename.
- Deduplication of byte-identical chunks.
- Digest verification on object read and byte-exact reconstruction tests.
- Read-only `fsck` verification of commit/manifest identity, ref targets,
  manifest-referenced chunks, Git blobs and MP4 structural blobs, chunk layout,
  and regular-entry aggregate size/content identity.
- Repository, file, and cache inspection commands.
- Local lifecycle (`freeze`/`thaw`), metadata, dependency, ignore, and audit
  facilities.

Named limitations:

- MP4/MOV structural atoms (`ftyp`, `moov`, auxiliary boxes) are capped at
  64 MiB and fall back to opaque chunked storage when non-canonical or
  malformed.
- Loose object storage is not appropriate for very high object counts until
  packfiles and indexes are integrated into `ObjectStore`. An **Experimental**
  standalone `DITSPACK` v1 / `DITSIDX1` container, index rebuilder, and
  crash-truncated tail recovery module exist in `packages/dits-core/src/pack.rs`
  and `apps/cli/src/store/pack.rs` ([ADR 0018](adr/0018-experimental-packfile-v1-and-batch-durability.md),
  [Windows NTFS study](performance/windows-durability-and-packfile-study.md))
  but are not yet the default repository store.
- Exact format support is bounded by the generated conformance matrix; no
  universal MP4/MOV/media support claim is valid.

### Media

- MP4/ISOBMFF inspection and selected parse/deconstruct/reconstruct workflows.
- Local segmentation/assembly, proxy generation, clip tracking, and metadata
  inspection.
- Experimental FACR video and photo commands using FFmpeg, including trim and
  selected EDL/OTIO demonstrations.

FACR is Experimental. It does not replace imported masters, define a universal
decoded-frame identity, or make external re-encodes byte-deduplicable.

### Local security and locks

- Local binary locks.
- Local audit log inspection/export.

The early repository-encryption experiment is disabled. `encrypt-init`,
`login`, and `change-password` fail without changing a keystore;
`encrypt-status` reports legacy state, and `logout` can clear a legacy key
cache. A repository containing the experimental keystore fails closed before
normal repository operations because the experiment did not encrypt the
embedded Git store or every metadata path.

Convergent/message-locked encryption leaks content equality and is not
equivalent to randomized repository-key encryption. Remote authentication,
multi-user authorization, remote lock leases, and hosted audit policy are not
Current.

The source CLI accepts `dits --no-telemetry status` and the same leading
flag for other subcommands. It skips command usage recording for one
invocation and preserves the user's saved preference. Confirm the flag in
`dits --help` before using an older distribution.

`dits show` opens the embedded Git store read-only. The source CLI accepts
`dits status --no-refresh` and `dits diff --no-refresh` to keep file cache
updates in memory. Status with this flag reports index damage without
moving the damaged file. The desktop adapter requires the flag for
status and single-file comparisons. Ordinary CLI caching is unchanged.

## Experimental or feature-gated

- The [local MCP integration](../integrations/dits-mcp/README.md) wraps the
  native CLI over stdio. Explicit grants limit inspection to named repositories.
  A host with interactive elicitation can request creation of one branch or tag
  after operator opt-in and confirmation. The [desktop plugin](../chatgpt-plugin/VALIDATION.md)
  is a local package candidate pending a separate distribution decision.
  The CLI timestamp change cleared the RustSec maintenance warning under
  the existing audit policy.
  No plugin submission or public availability is claimed. See the
  [candidate verification record](testing/release-readiness.md).
- The [research publisher](operations/research-engine/publication.md) projects
  approved DITS records into the TanStack Start website's `/research` section. The initial catalog
  covers three computational investigations, including a rejected hypothesis,
  and a fourth proposed question. The integration branch has local deployment
  receipts only. Public deployment requires a separate signed release.

- [DITS research tooling](operations/research-engine/README.md) is a standalone local
  developer experiment for paired byte-reuse trials. It requires a separately
  built probe, cached source and explicit local budget. The original worker
  retains its fixtures. Its separate provider check succeeded once and is locked.
  The [V1 release criteria](testing/research-engine-v1.md) remain open.
  The [three completed trials](../research/evidence/README.md) measure
  byte reuse on a fixed panel. The product builds and runs independently.
- The experimental [assisted operator](operations/research-engine/assisted.md)
  uses the same ledger machinery in a separate private database. OpenAI
  and Claude roles are wired to signed, bounded reviews of the three
  archived conditions. Verification used mocked provider responses only.
  Its local web console is read-only by default. No live budget is active.
  The [fourth protocol runner](operations/research-engine/0004-execution.md)
  uses eleven signed offline phases. Software verification covers excluded
  fixtures only. The registered matrix remains locked pending independent
  review, implementation approval, local budget and operator authorization.
- [Verified byte recipes](adr/0005-verified-byte-recipes.md) keep an immutable
  source and describe an exact result. Readers validate sizes, limits and the
  full file digest. A small edit is possible only when the output has useful
  structure relative to the source. Re-encoding may require a full new payload.
- The [command reference](user-guide/cli-reference.md) covers seekable
  versions, media controls, separate looks and export receipts, and
  [journaled restore](adr/0006-in-place-recovery.md). A rendered file can still
  require writes to every changed byte. Keep independent backups.
- [One-way receive](adr/0007-receiver-driven-sync.md) supports trusted local
  and HTTP(S) sources. `sync` and `pull` receive one branch by fast-forward.
  `push` accepts local paths only. `fetch-objects` copies objects without
  updating refs. The default checks the graph. An incremental
  transfer relies on a previously verified local tip.
- Source peers advertise recipe generation 10. Older readers can reject
  newer operations. Preserve the original and use a current reader to export
  ordinary files before downgrading. See the [recorded measurements and
  limitations](../benchmarks/media/evidence/Research-record.md).

- FACR video/photo identity and rendition experiments.
- `stream-demo`, including in-process QUIC delta-transfer demonstrations.
- FUSE mount/unmount behind the optional `fuser` Cargo feature; local only.
- Proxy, segmentation, and media-derivation experiments beyond their explicitly
  tested fixtures.

Experimental code must be described with its dependencies, fidelity contract,
and safe fallback.

## Design/scaffolding — not functional product

- Network `push` and the separate `fetch` command remain disabled. They
  return a nonzero error without changing objects, refs, or the working tree.
- Network clone. Local filesystem clone is the only current repository-copy
  workflow.
- A complete remote CAS/ref protocol and remote lock coordination.
- Remote VFS hydration and partial clone.
- P2P rendezvous, NAT traversal, and peer repository transfer. Every parsed
  `dits p2p` operation fails nonzero before creating or changing repository,
  target-directory, cache, socket, or mount state.
- Hosted DitsHub, REST APIs, webhooks, managed storage, and public SDK packages.
- Multi-tenant/cross-customer deduplication.
- Packfiles, multi-pack indexing, public bundle format, and independent readers.
- Full semantic edit/rendition/provenance graph.

The embedded HTTP server can supply objects to a receiving repository.
It cannot publish remote refs. The QUIC demo remains separate.

Security warning: `dits serve` has no authentication or authorization and
exposes repository refs and stored object bytes. It binds to loopback
(`127.0.0.1`) by default, disables CORS, and rejects path-escape / symlink object
reads. Non-loopback `--bind` is for trusted or isolated networks only; do not
expose it to the public Internet.

## Installation status

Available:

- `npm install -g @byronwade/dits` and equivalent bun/pnpm global install for
  the binaries actually present in the artifact; published v0.1.5 contains
  `darwin-arm64` and `win32-x64` only. The release workflow builds the full
  platform matrix (including Linux glibc/musl) and
  `packages/npm/scripts/verify-binaries.js` refuses incomplete packages on
  future publishes;
- build from source.

Not available:

- `cargo install dits` from crates.io;
- a published Homebrew tap;
- a `curl | sh` installer;
- an official Docker image or deployable server distribution;
- official Go, Python, JavaScript, or Rust SDK packages.

## Documentation rules

1. State Current, Experimental, Design, or Historical near the top of a
   capability document.
2. Limit network claims to experimental one-way receive between trusted,
   compatible peers. P2P, remote locks, hosted APIs, SDKs and cloud tiers
   remain unavailable.
3. Do not treat a demo transport as complete repository semantics.
4. Do not treat perceptual similarity as exact identity.
5. Distinguish measured, modeled, projected, and example figures.
6. Link performance claims to raw machine-readable evidence and a commit.
7. Keep originals, decoded identities, and encoded renditions distinct.
8. Update implementation, tests, this file, the roadmap, and public website in
   that order.

## Verification commands

```bash
cargo test --locked --workspace
bash scripts/check-cli-docs.sh
npm --workspace apps/web run test:ci
npm --workspace apps/web run build
```

The [latest engine capture](../benchmarks/latest.json) covers components,
local repository operations and the npm launcher. The [experimental pack
writer](../benchmarks/packfile-durability.json) is measured separately.
The [comparison protocol](../benchmarks/comparative/PROTOCOL.md) covers
version control, backups and archives on the same inputs. CI checks the
rules and exercises real Git and Dits restores without requiring either
product to win. The [December 29 restore preflight](../benchmarks/comparative/archive/2026-12-29-adapter-checks.json)
checked 50 tool entries on two three-version sample folders before timing: 49 passed
(with LayerFS passing after installing its Linux mount bundle), while released
Dits 0.1.7 reported success and left a deleted file behind in both folders;
development build `52c8df5c` restored both folders cleanly. Earlier showcase and CI measurements are preserved in
the [Apple M2 Pro report](../benchmarks/comparative/archive/2026-06-03-apple-m2-pro.json) and
[Windows report](../benchmarks/comparative/archive/2026-12-27-windows.json). Results apply only to
the recorded revision, inputs, machine and workload.
