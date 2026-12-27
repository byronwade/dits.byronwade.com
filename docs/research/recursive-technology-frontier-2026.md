# Recursive technology frontier synthesis (2026)

**Maturity:** Design

This synthesis consolidates a three-wave, read-only architecture and primary-source
evaluation of `C:\Dev\dits` at commit `339bf449` (`v0.1.5` alpha, local toolchain
`rustc 1.91.1`). It is strictly subordinate to [current status](../STATUS.md),
[active architecture](../architecture/active-architecture.md), [canonical concepts](../concepts.md),
[accepted ADRs](../adr/README.md), and the [product roadmap](../../ROADMAP.md).
Nothing in this document changes product maturity, repository formats, or shipped
capabilities. Every persistent-format change discussed here remains gated by the
six-part compatibility rule in `AGENTS.md`.

## Method and evidence labels

1. **Wave 1 (domain survey):** Four parallel read-only leads audited local Rust/TypeScript
   code alongside primary literature, specifications, and crates.io metadata across
   (A) chunking, Bao, pack indexes, and OS durability; (B) sync, set reconciliation, and
   CAS protocols; (C) media containers, OpenUSD/EXR, C2PA, and encryption; and
   (D) cross-platform VFS and browser WebAssembly.
2. **Wave 2 (recursive deep-dives):** Four follow-up investigations resolved Wave-1
   contradictions, checked exact byte layouts, modeled scaling and crossover regimes,
   and cross-checked source line numbers against the checkout.
3. **Wave 3 (adversarial audit):** An independent cross-model reviewer audited every
   Wave 1–2 proposal against `AGENTS.md`, `docs/STATUS.md`, `ROADMAP.md`, `Cargo.toml`,
   `Cargo.lock`, and `cargo info` for license traps, supply-chain risk, `wasm32`
   boundaries, cryptographic/DoS hazards, internal contradictions, and over-engineering.

Labels used across all five monographs:

- **[local]** — verified by reading repository source or a disposable probe on this checkout (not a published benchmark).
- **[literature]** — published paper, standard, or RFC claim (not reproduced by Dits).
- **[external]** — third-party crate, OS, or cloud-provider documentation (not verified by Dits runtime tests).
- **[modeled]** — arithmetic derived from stated assumptions (not a measurement or product claim).

Source byte identity (BLAKE3-256 over exact bytes), canonical decoded media identity,
derived renditions, and perceptual similarity remain strictly distinct throughout.

## Verified local bottlenecks and defects

| # | Area | Finding at `339bf449` | Exact source |
| --- | --- | --- | --- |
| 1 | Flat JSON manifest ceiling | `Hash` serializes `[u8; 32]` as a 32-number JSON array (`162 B` measured per `ChunkRef` at large offset, `155 B` mean at small offsets **[local]**). A `1 TiB` file at `256 KiB` avg chunk needs `~4.19M` refs ≈ `679 MB` JSON **[modeled]**, tripping the `256 MiB` `MAX_MANIFEST_PAYLOAD` cap at `~0.395 TiB` (`~1.66M` chunks). | `packages/dits-core/src/hash.rs:29-30`, `packages/dits-core/src/chunk.rs:152-160`, `packages/dits-core/src/envelope.rs:38`, `apps/cli/src/store/objects.rs:99` |
| 2 | Unpersisted chunker profile & latent cliff | Live ingest reads the repo-wide `[chunking]` config without recording a profile ID in `ManifestEntry` or `ChunkRef`; editing `.dits/config.toml` silently re-cuts future ingests. `fastcdc` is a caret `"3.1"` in both `dits-core` and `apps/cli` (`3.2.1` locked vs `5.0.0` upstream). Unused public `ChunkerConfig::for_size` drops from `33/34` to `1/34` shared chunks across `10 MiB -> 10 MiB + 1 B` on synthetic input **[local]**. | `packages/dits-core/src/chunk.rs:110-116`, `apps/cli/src/store/ingest.rs:783`, `apps/cli/src/core/manifest.rs:32-61`, `apps/cli/Cargo.toml` |
| 3 | Envelope vs. store limit mismatch | `envelope.rs` caps `Chunk = 16 MiB` and `Commit = 4 MiB`, while `objects.rs` allows `Chunk = 64 MiB` and `Commit = 16 MiB`. A legal local `17–64 MiB` chunk or `4–16 MiB` commit cannot be wrapped as `DITSOBJ1`. | `packages/dits-core/src/envelope.rs:35-40`, `apps/cli/src/store/objects.rs:71,96-99` |
| 4 | Shared bare-BLAKE3 ID namespace | Chunk IDs and v1 JSON manifest IDs are both bare BLAKE3 hashes separated only by directory (`dits-commit-v2\0` and `dits-object-v1\0` are domain-separated). A kind-agnostic pack index would merge identical raw bytes across kinds. | `packages/dits-core/src/hash.rs:143-144`, `apps/cli/src/core/manifest.rs:249-251`, `apps/cli/src/core/commit.rs:176` |
| 5 | Serial receiver & `Advance` replay | Receiver awaits one HTTP GET per missing object (`~655 s` latency vs `~8.6 s` transfer for `1 GiB` of `64 KiB` chunks at `40 ms` RTT **[modeled]**), pops commits serially, re-reads already-present unique objects, rejects `206` in `bounded()`, buffers whole bodies, and in `Advance` mode replays every distinct historical file version in `verify()`. | `apps/cli/src/store/receive.rs:284-388,455-548`, `apps/cli/src/store/peer.rs:170-265` |
| 6 | Pack index RAM, durability & stat cache | `DITSIDX1` is `52 B/entry` with no fanout and heap-allocates `Vec<PackIndexEntry>`. `PackWriter::finish` performs `4× F_FULLFSYNC` on macOS (while hardcoding `fsync_calls: 2`). `objects.rs` retries `libc::syncfs` after error (`errseq_t` / fsyncgate hazard on Linux). `stat_cache.rs` zeroes Windows `inode`/`device`, aliases `changed_ns`, omits `mode`, and only checks `modified_ns` for whole-second margin. | `packages/dits-core/src/pack.rs:54,422`, `apps/cli/src/store/pack.rs:226-245`, `apps/cli/src/store/objects.rs:375-383`, `apps/cli/src/store/stat_cache.rs:51-95` |
| 7 | Keystore cleartext cache | Disabled encryption code retains dead-code `load_cached()` reading `session_key` from the **same** `keys.cache` JSON file as `encrypted_bundle`. | `apps/cli/src/security/keystore.rs:330-356` |
| 8 | VFS single-slot thrashing | `DitsFS` caches one `current: Option<(u64, ContentMap)>` and a FIFO page queue, thrashing under multi-track NLE reads. | `apps/cli/src/vfs/fuse.rs:64-77,131-133` |
| 9 | WASM `>= 4 GiB` truncation | `Chunk.{offset, length}` are `u32` (`r.offset as u32`), silently wrapping files `>= 4 GiB`. Playground reads whole files via main-thread `file.arrayBuffer()`. | `packages/dits-wasm/src/lib.rs:14,16,53-54`, `apps/web/src/components/playground-client.tsx:96,111,152` |
| 10 | OTIO & ADR documentation drift | Two partial OTIO importers silently drop non-first tracks, gaps, and effects and `.round()` `RationalTime.value` ignoring `rate`. [ADR 0005](../adr/0005-verified-byte-recipes.md) enumerates recipe generations 1–7, whereas generations 8–10 live in [ADR 0011](../adr/0011-record-fields.md), [ADR 0013](../adr/0013-escaped-prefix.md), and [ADR 0014](../adr/0014-record-reversal.md), matching `peer.rs:18` and [STATUS.md](../STATUS.md). | `apps/cli/src/facr/otio.rs`, `apps/cli/src/stream/otio.rs`, `apps/cli/src/store/peer.rs:18` |

*Issue traceability note:* Open GitHub issues
[`#38`](https://github.com/byronwade/dits.byronwade.com/issues/38) (packs/MIDX),
[`#39`](https://github.com/byronwade/dits.byronwade.com/issues/39) (remote CAS protocol),
and [`#40`](https://github.com/byronwade/dits.byronwade.com/issues/40) (semantic media graph,
OTIO, C2PA) align directly with `ROADMAP.md` Milestones 2–4. Issues
[`#48`](https://github.com/byronwade/dits.byronwade.com/issues/48) (hierarchical manifests),
[`#49`](https://github.com/byronwade/dits.byronwade.com/issues/49) (stat cache/fsmonitor),
and [`#50`](https://github.com/byronwade/dits.byronwade.com/issues/50) (atomic checkout)
are open GitHub trackers not yet cross-referenced inside `ROADMAP.md`, `STATUS.md`, or
any ADR.

## Wave-3 adversarial gate corrections

Wave 3 concluded that **no proposed persistent-format change can be `Adopt` today**; only
six narrow fixes or rules clear the bar immediately. Key adversarial findings incorporated
across the domain monographs:

- **Persistent-format gate (CRITICAL):** ADRs stop at [ADR 0018](../adr/0018-experimental-packfile-v1-and-batch-durability.md). `TreeNodeV2`, `FileManifestV2`, `LIMITS_V2`, `chunker_profile`, `DITSMIDX*`, outboards, delta lists, `refs.json`, and Encrypted CAS v2 all require accepted ADRs, canonical encoding + limits, positive/malformed/cross-version test vectors, and coordinated docs before shipping.
- **S3/R2 pack-upload vs. GC race (CRITICAL):** ETag leases fence `refs.json`, not pack PUTs. GC must retain packs absent from *all* reachable MIDX generations until past a server-clock grace period exceeding max upload duration, and writers must re-`HEAD` referenced packs after CAS.
- **Unauthenticated `closure/<commit>` markers (CRITICAL):** Freeze/thaw tiers, GC, `fsck` repair, backup restore, or copy leave markers stale. Markers must bind to a monotonic `store_generation`, still check object existence, skip only re-hash, and remain off by default.
- **Prolly boundary grinding & hard depth refusal (CRITICAL):** `be_u32(id[0..4]) & 0xFF == 0` reduces to `id[3] == 0` (`p = 1/256`). If inner levels inspect first-key hashes, grinding collapses fanout to 1 and hits a hard `depth <= 8` write refusal. Level-salted hashing, inner-node testing on `child_id`, a minimum entry count, and a derived depth cap prevent write refusal.
- **Outboard scope & ADR 0008 conflict (HIGH):** A `0.390625%` `16 KiB` Bao outboard on a `1 TiB` file is `~4 GiB` **[modeled]**, exceeding every object cap (max `256 MiB`) and conflicting with [ADR 0008](../adr/0008-local-verification-trees.md)'s disposable `4 MiB`-granule `range_index.rs` (`~0.0015%`).
- **`memmap2` SIGBUS & prefix-index authority (HIGH):** Keep `memmap2` strictly in `apps/cli` (write-once renamed files, `pread` fallback on network FS). Any lossy prefix index must confirm full `32 B` hashes in `DPK1` headers and spill overflows without rejecting valid objects.
- **No declared MSRV (HIGH):** Neither root `Cargo.toml` nor workspace manifests declare `rust-version`. Local `rustc 1.91.1` is today's toolchain, not a repo contract; declare `workspace.package.rust-version` in CI before using MSRV to justify unsafe platform FFI.
- **Other resolved hazards:** Key indexes by `(kind, id)` (shared chunk/manifest namespace); require authenticated `plaintext_len`/`frame_count` in AEAD header for positioned `STREAM` seeks; block redirects and RFC1918/link-local/mapped-IPv6/NAT64 targets on presigned pack tickets; reuse the [ADR 0006](../adr/0006-in-place-recovery.md) journal for Windows rename retries; drop `libc::syncfs` as a durability primitive (pre-5.8 kernels silently return `0`).

## Master decision matrix

| Candidate | Verdict | Roadmap / Issue | Domain Doc | Rationale / Gate |
| --- | --- | --- | --- | --- |
| `dits-wasm` `u32 -> u64` offsets/lengths | **Adopt** | Gate 1 | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Fixes verified silent `>= 4 GiB` wrap (`BigInt` / safe JS check) |
| Remove `keystore.rs` `keys.cache` / `load_cached` | **Adopt** | Gate 1 | [03](frontier/03-media-containers-usd-and-provenance.md) | Verified cleartext session key next to ciphertext; delete rather than rebuild |
| `LIMITS_V2` single-source unification | **Adopt** *(ADR first)* | Gate 2 | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Resolves `envelope.rs` vs `objects.rs` cap mismatch with legacy read compat |
| Domain separation + `(kind, id)` index key rule | **Adopt** *(as rule)* | Gate 2 | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Prevents chunk/manifest namespace collision across new kinds |
| Exact `fastcdc` pin (`=3.2.1`) + golden vectors | **Adopt** | Gate 1–2 | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Removes caret `"3.1"` drift in both manifests and locks chunk IDs |
| Multi-inode `ContentMap` LRU in FUSE | **Adopt** | Experimental VFS | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Fixes verified single-slot thrashing in `fuse.rs:73` |
| Persisted sticky `chunker_profile: u16` | **Prototype** | Gate 2 / `#48` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Needs ADR; deprecate `for_size`; reserve `seqcdc-v1` only |
| `TreeNodeV2` / `FileManifestV2` Prolly tree | **Prototype** | Gate 2 / `#48` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Breaks `0.395 TiB` JSON cap; apply Wave-3 anti-grinding rules first |
| `DITSMIDX-Flat` (`10 B/e`) + non-rejecting `OVFL` | **Prototype** | Gate 2 / `#38` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | `memmap2` in `apps/cli` only; `ObjectStore` pack integration still open |
| `Durability::{Ordered, Durable}` tiering | **Prototype** | Gate 1 / `#38` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Collapses macOS `4× F_FULLFSYNC`; `Durable` required for ref/pack seals |
| Windows rename retry path on ADR 0006 journal | **Prototype** | Gate 1 / `#50` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Bounded retry + pre-image hash check; reuse ADR 0006 journal |
| `DITSCAC2` stat cache (`FILE_ID_INFO` + `ChangeTime` + `mode`) | **Prototype** | Gate 2 / `#49` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Untrusted hint with racy-clean check on both `mtime_ns` and `ctime_ns` |
| `v1/commits` + `4 MiB` framed batch + byte budget + delta lists | **Prototype** | Gate 4 / `#39` | [02](frontier/02-sync-reconciliation-and-remote-cas.md) | Kills serial-GET latency & `2 GiB` count-semaphore hazard; ADR first |
| `closure/<commit>` markers (`store_generation`-bound) | **Prototype** | Gate 4 / `#39` | [02](frontier/02-sync-reconciliation-and-remote-cas.md) | Off by default; still checks existence; skips re-hash only |
| Detached `.c2pa` sidecars (`c2pa 0.90.23`, optional native) | **Prototype** | Gate 3 / `#40` | [03](frontier/03-media-containers-usd-and-provenance.md) | `rust_native_crypto` (no OpenSSL), `MSRV 1.88`, SHA-256 hard binding |
| Multi-track OTIO rational + original `f64` bits | **Prototype** | Gate 3 / `#40` | [03](frontier/03-media-containers-usd-and-provenance.md) | Fixes rounding/truncation in `facr/otio.rs` and `stream/otio.rs` |
| WASM `+simd128` dual build + Worker `File.slice` streaming | **Prototype** | Playground | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Keeps scalar fallback; `< 32 MiB` heap ceiling **[modeled]** |
| `fuser 0.16 -> 0.23` (`FOPEN_KEEP_CACHE`) | **Prototype** | Experimental VFS | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Major API jump gated behind feature flag |
| `DITSMIDX-EF`, `BinaryFuse8`/`xorf`, `RoaringBitmap` GC | **Defer** | Post-`#38` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Optimize only after basic packs integrate with `ObjectStore` |
| RFC 8878 Zstd metadata dictionaries | **Defer** | Post-`#38` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Adds native C FFI & complicates pure-JS/WASM verifiers |
| `16 KiB` persisted Bao outboards | **Defer** | Post-Gate 2 | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | `4 GiB` @ `1 TiB` exceeds caps; conflicts with ADR 0008 disposable tree |
| Clean-room OpenEXR / `PXR-USDC` anchor slicers | **Defer** | Milestone 6 | [03](frontier/03-media-containers-usd-and-provenance.md) | Clean-room designs documented; avoid `openusd` Tomorrow License |
| Whole-file CoW ioctls & `fsmonitor` daemons | **Defer** | Post-`#49`/`#50` | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | No NTFS block clone; avoid premature unsafe ioctls |
| S3/R2 static-pack CAS, `PresignedPackTicket`, leases | **Defer** | Gate 4–5 / `#39` | [02](frontier/02-sync-reconciliation-and-remote-cas.md) | Specify HTTP protocol first; credentials stay outside core |
| Windows `CfApi`, macOS `macFUSE 5` FSKit / `AF_UNIX` NFS | **Defer** | Post-Gate 4 | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Remote VFS hydration remains `Design` in `STATUS.md` |
| Encrypted CAS v2 & removing `.dits/objects/git/` | **Defer** | Post-Gate 2 | [03](frontier/03-media-containers-usd-and-provenance.md) | Encryption experiment disabled; ADR first |
| `RBSR` (`negentropy`) | **Defer** | Post-Gate 4 | [02](frontier/02-sync-reconciliation-and-remote-cas.md) | Relevant only if partial/arbitrary-subset holdings arrive |
| RIBLT (any form) | **Reject** *(current scope)* | `#39` | [02](frontier/02-sync-reconciliation-and-remote-cas.md) | Beaten by `38 B/obj` delta lists on FF sync; unkeyed grind risk; `riblt 0.1.1` license unknown |
| `mp4-atom` / `mp4parse` chunk slicer | **Reject** | `#40` | [03](frontier/03-media-containers-usd-and-provenance.md) | Duplicates `mp4_layout.rs`; `mp4parse` is `MPL-2.0` |
| `FUSE_PASSTHROUGH` (`CAP_SYS_ADMIN`) | **Reject** | VFS | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Privilege requirement inappropriate for unprivileged CLI |
| Raw `127.0.0.1` `nfsserve` & `AGPL-3.0` `zerofs_nfsserve` | **Reject** | VFS | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Spoofable `AUTH_SYS` multi-user loopback leak; copyleft license |
| `libc::syncfs` as durability primitive | **Reject** | Durability | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Silent `0` pre-Linux 5.8; flushes whole filesystem |
| WebGPU for local FastCDC/BLAKE3 ingest | **Reject** | Playground | [04](frontier/04-cross-platform-vfs-and-wasm-edge.md) | Copy/readback stalls, serial Gear warp divergence, portability |
| Stateful `SuperCDC` / `QuickCDC` as canonical CAS | **Reject** | Chunking | [01](frontier/01-chunking-merkle-and-pack-indexes.md) | Boundaries depend on prior stream history, not pure file bytes |

## Domain monographs

- [Frontier 01: Content-defined chunking, Prolly-Merkle manifests, and multi-pack indexes](frontier/01-chunking-merkle-and-pack-indexes.md)
- [Frontier 02: Receiver frontier, set reconciliation, and remote CAS protocols](frontier/02-sync-reconciliation-and-remote-cas.md)
- [Frontier 03: Media containers, OpenUSD/EXR structure, C2PA provenance, and encrypted CAS](frontier/03-media-containers-usd-and-provenance.md)
- [Frontier 04: Cross-platform byte-range VFS and browser WebAssembly streaming](frontier/04-cross-platform-vfs-and-wasm-edge.md)

## Non-negotiable boundary rules

1. `packages/dits-core` stays pure Rust, offline, credential-free, and `wasm32`-compatible: `fastcdc + blake3 + serde + hex` (+ optional native `rayon`). Never add `memmap2`, `zstd`, `xorf`, `roaring`, `aead*`, `c2pa`, `reqwest`, or `windows-sys` to `dits-core`.
2. Cloud credentials, SDKs, presigned URLs, and optional `c2pa` stay behind optional `apps/cli` features.
3. No modeled or literature figure may be promoted as a Dits claim without a retained artifact, commit SHA, hardware profile, dataset, and method per [AGENTS.md](../../AGENTS.md).
4. Existing `docs/STATUS.md` maturity labels change only after implementation, tests, conformance vectors, and an accepted ADR land together.
