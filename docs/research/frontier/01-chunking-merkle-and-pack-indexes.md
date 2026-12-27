# Frontier 01: Content-defined chunking, Prolly-Merkle manifests, and multi-pack indexes

**Maturity:** Design

Domain monograph supporting the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md)
for GitHub issues [`#38`](https://github.com/byronwade/dits.byronwade.com/issues/38) (packs/MIDX),
[`#48`](https://github.com/byronwade/dits.byronwade.com/issues/48) (hierarchical manifests),
[`#49`](https://github.com/byronwade/dits.byronwade.com/issues/49) (stat cache/monitor), and
[`#50`](https://github.com/byronwade/dits.byronwade.com/issues/50) (atomic checkout).
Subordinate to [STATUS.md](../../STATUS.md), [ADR 0008](../../adr/0008-local-verification-trees.md),
[ADR 0017](../../adr/0017-repository-format-v1-and-conformance.md), and
[ADR 0018](../../adr/0018-experimental-packfile-v1-and-batch-durability.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

## 1. Content-defined chunking and profile stability

### Literature reality check

| Algorithm | Primary source | Deterministic from file bytes alone? | Dits verdict |
| --- | --- | --- | --- |
| `FastCDC-v2020` | Xia et al., USENIX ATC '16 ([presentation](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)); [`fastcdc-rs`](https://github.com/nlfiedler/fastcdc-rs) | Yes | **Adopt pin `=3.2.1`** + freeze golden vectors (upstream `5.0.0` may shift cuts; remove direct `apps/cli` dep bypass) |
| `VectorCDC` | Udayashankar et al., USENIX FAST '25 | Accelerates **hashless** local-extrema chunkers (RAM, AE, MAXP), **not** Gear-based FastCDC **[literature]** | Informative only; Gear recurrence `h = (h << 1) + G[b]` stays serial |
| `SeqCDC` | Udayashankar, Baba & Al-Kiswany, ACM Middleware '24, pp. 292–298 ([DOI](https://doi.org/10.1145/3652892.3700766)); no arXiv preprint confirmed | Yes (hashless, byte-sequence boundary skipping **[literature]**) | Reserve profile ID `0x0100` (`seqcdc-v1`) pending dedup/throughput benchmark on Dits corpora |
| `SuperCDC` / `QuickCDC` | Stateful prior-stream-history chunkers | **No** — cut positions depend on prior history | **Reject** as canonical CAS profiles (usable only as non-authoritative hint caches) |

### Fixing the unpersisted profile and latent `for_size` cliff

- **[local]** `ChunkerConfig::for_size` (`packages/dits-core/src/chunk.rs:110-116`) currently has **zero callers** in `packages/`, `apps/`, `research/`, or `tests/`, but on a disposable synthetic xorshift64 probe it shared `1/34` chunks across `10 MiB -> 10 MiB + 1 B` (`avg 64 KiB -> 256 KiB`), versus `33/34` when held fixed.
- **[local]** Live ingest reads repo-wide `[chunking]` from `.dits/config.toml` (`apps/cli/src/store/ingest.rs:783`, `apps/cli/src/store/repository.rs:511`) and records **no profile ID** in `ManifestEntry` (`apps/cli/src/core/manifest.rs:32-61`) or `ChunkRef`. Editing config silently re-cuts future ingests.
- **Proposed `chunker_profile: u16` registry (`Prototype`, ADR-gated):** assign once at first ingest (category + repo default; file length never inputs into selection), store in `FileManifestV2` and `FileLeaf`, and keep sticky per path across re-ingests unless the user explicitly runs a rechunk command. Mark `for_size` `#[deprecated]`.

| ID | Name | `(min / avg / max)` | Status |
| --- | --- | --- | --- |
| `0x0001` | `fastcdc-v2020/project` | `4 / 16 / 64 KiB` | Current v1 `project()` |
| `0x0002` | `fastcdc-v2020/default` | `16 / 64 / 256 KiB` | Current v1 `default()` |
| `0x0003` | `fastcdc-v2020/media` | `64 / 256 / 1024 KiB` | Current v1 `media()` |
| `0x0004` | `fastcdc-v2020/fast` | `256 / 1024 / 4096 KiB` | Current v1 `fast()` |
| `0x0005–0x0006` | `small`, `max_dedup` | `1/4/16 KiB`; `2/8/32 KiB` | Current v1 presets |
| `0x0100` | `seqcdc-v1` | TBD | Reserved candidate |
| `0x1001–0x1003` | `isobmff-v1`, `openexr-v1`, `usdc-v1` | Anchor + inner CDC ID | Future structural anchors ([Frontier 03](03-media-containers-usd-and-provenance.md)) |

## 2. Prolly-Merkle `TreeNodeV2` and `FileManifestV2` (`Prototype`, `#48`)

### Why flat JSON fails before `0.4 TiB`

**[local]** `Hash` derives `Serialize` over `[u8; 32]` (`packages/dits-core/src/hash.rs:29-30`), emitting a 32-integer JSON array rather than hex. One `ChunkRef` measured **`162 B`** at offset `~1.1e12` (`155 B` mean at small offsets). At `256 KiB` avg chunk, a `1 TiB` file holds `4,194,304` refs ≈ **`679 MB` (`648 MiB`) JSON [modeled]**, hitting the `256 MiB` `MAX_MANIFEST_PAYLOAD` cap (`packages/dits-core/src/envelope.rs:38`, `apps/cli/src/store/objects.rs:99`) at **`~1.66M` chunks (`~0.395 TiB`)**.

### Canonical fixed-record binary layout (big-endian, ADR-gated)

Fixed-record binary beats DAG-CBOR ([IPLD DAG-CBOR](https://ipld.io/specs/codecs/dag-cbor/spec/), [RFC 8949](https://datatracker.ietf.org/doc/html/rfc8949)) for bounded parsing, zero map-key canonicalization ambiguity, and compact size alongside existing big-endian `DITSOBJ1` / `DITSPACK` headers. Prior art: [DoltHub Prolly Trees](https://www.dolthub.com/blog/2024-03-03-prolly-trees/) and [size-aware chunker](https://www.dolthub.com/blog/2022-06-27-prolly-chunker/); [IPFS UnixFS HAMT](https://specs.ipfs.tech/unixfs/) was rejected because unordered sharding loses cheap sorted range scans.

- **`TreeNodeV2` header (`16 B`, max payload `65,536 B`):** `node_kind: u8` (`0 FileLeaf`, `1 FileInner`, `2 DirLeaf`, `3 DirInner`), `level: u8`, `chunker_profile: u16`, `entry_count: u32` (`1..=1024`, `0` only for empty file), `span_bytes: u64` (checked sum of child spans).
- **`FileLeaf` entry (`36 B`):** `chunk_id[32]` (bare BLAKE3 of chunk bytes) + `chunk_len: u32`. Offsets are **implicit prefix sums** (edits shift downstream chunks without invalidating untouched subtrees).
- **`FileInner` entry (`40 B`):** `child_id[32]` + `child_span: u64`.
- **`DirLeaf` / `DirInner`:** length-prefixed UTF-8 `name` (`1..=255 B`, bytewise strictly sorted, no `/` or NUL), `kind`, `mode`, `size`, `target_id[32]` / `last_name` + `child_id[32]` + `child_entries: u64`.
- **`FileManifestV2` (`168 B` fixed):** magic `"DFM2"`, `version = 2`, `flags`, `chunker_profile`, `size: u64`, `content_hash[32]` (bare BLAKE3 of full file, unchanged from v1), `root_id[32]`, `root_level: u8`, optional outboard reference fields (deferred; see §3), `chunk_count: u64`, zeroed reserved bytes (rejected if non-zero).

### Wave-3 anti-grinding and depth-safety rules

In Wave 2, the naive boundary rule `be_u32(entry_id[0..4]) & 0xFF == 0` reduced to `entry_id[3] == 0` (`p = 1/256`). If inner levels tested a descendant key's hash, adversarial names or bytes (`~256` tries/entry) could collapse every level to fanout `1`, triggering a hard `depth <= 8` **write refusal**. Required hardening before prototyping:

1. **Level-salted boundary hash:** split after entry `i` only when `i + 1 >= k_min` (minimum fanout, e.g., `16`) and `BLAKE3("dits-prolly-v2\0" || level || key_or_child_id)[0..4]` matches the target mask (avg fanout `~256`, hard cap `1,024`).
2. **Inner levels hash `child_id`, never first-child key:** grinding cost compounds multiplicatively per level rather than collapsing the whole tree simultaneously.
3. **Derived depth ceiling:** never refuse a canonical tree with an arbitrary low depth cap; validate `checked_add` span sums, strictly sorted directory names, non-zero entry counts, `trailing_bytes == 0`, and `payload <= 65,536 B` before allocation.

### Modeled scaling (`256 KiB` avg chunk, expected fanout `256` **[modeled]**)

| File size | Chunks | v1 JSON (`~162 B/ref`) | v2 total (leaves / inner) | Tree depth | Range-lookup read |
| --- | ---: | ---: | ---: | ---: | ---: |
| `100 MiB` | `400` | `~0.1 MB` | `~14.2 KiB` | `2` | `~20 KiB` |
| `100 GiB` | `409,600` | `~65 MB` | `~14.15 MiB` | `3` | `~30 KiB` |
| `1 TiB` | `4,194,304` | `~679 MB` *(> `256 MiB` cap)* | `~144.9 MiB` | `3` | `~30 KiB` |
| `10 TiB` | `41,943,040` | `~6.8 GB` | `~1,448.8 MiB` | `4` | `~40 KiB` |

For a `1M`-file directory (`~48–96 B/DirLeaf`), leaves total `~46–92 MiB` across depth `3`, so single-path traversal reads only a handful of nodes per path segment **[modeled]**. Geometric tails have variance; measure real node-size histograms before freezing `k_min`, target fanout, and hard cap.

### Unified `LIMITS_V2` (`Adopt`, ADR-first) and namespace separation

Define one authoritative table in `packages/dits-core/src/envelope.rs` imported by `apps/cli/src/store/objects.rs` (`store.byte_limit(kind) >= envelope.max_payload_bytes(kind)` for legacy v1 reads, `==` for v2 writes): `Chunk = 16 MiB` (writer presets `<= 4 MiB`), `TreeNodeV2 = 64 KiB`, `FileManifestV2 = 4 KiB`, `Commit = 16 MiB`, `Blob = 64 MiB`, legacy JSON `Manifest = 256 MiB` (read-only). Provide a documented export path for existing `17–64 MiB` local v1 chunks. Required migration sequence extends [ADR 0017](../../adr/0017-repository-format-v1-and-conformance.md): explicit `required_features` opt-in so v1 readers fail closed, zero rewrite of v1 IDs, and conformance vectors at `limit ± 1`, `span_mismatch`, `span_overflow`, `trailing_bytes`, `dir-unsorted`, `dir-dup`, `profile-unknown`, and `manifest-reserved`.

## 3. BLAKE3 alignment, `DITSOBJ1`, and Bao outboard decision (`Defer`)

- **Why chunk IDs cannot compose `content_hash`:** BLAKE3's Merkle tree splits at `1,024 B` boundaries and merges full power-of-two subtrees ([BLAKE3 spec](https://github.com/BLAKE3-team/BLAKE3-specs/blob/master/blake3.pdf), [Bao spec](https://github.com/oconnor663/bao/blob/master/docs/spec.md)). Variable-offset FastCDC chunks misalign those boundaries, so chunk trust and whole-file trust are two separate trees.
- **`DITSOBJ1` 27-byte preimage prefix:** **[local]** The `DITSOBJ1` wire header is `20 B`, while `envelope_id` hashes a `27 B` preimage prefix (`"dits-object-v1\0"` `15 B` + `12 B` header fields). Existing chunk IDs, v1 manifest IDs, and `DITSPACK` `DPK1` `content_hash` fields are already **bare BLAKE3**. In v2, keep `Chunk`/`Blob` bare-BLAKE3 (demoting `envelope_id` to transport checksum) and domain-separate every new structured kind (`TreeNodeV2`, `FileManifestV2`, commits, indexes) with `"dits-<kind>-v2\0"`.
- **Why persisted `16 KiB` Bao outboards are `Deferred`:** `bao-tree 0.17.0` (`MIT OR Apache-2.0`, [docs.rs](https://docs.rs/bao-tree/0.17.0/bao_tree/)) uses `64 B` per parent node = **`0.390625%`** outboard at `16 KiB` groups **[modeled]**. On a `1 TiB` file that outboard is **`~4 GiB`**, exceeding every Dits object cap (`<= 256 MiB`) and contradicting [ADR 0008](../../adr/0008-local-verification-trees.md)'s disposable `4 MiB`-granule `range_index.rs` (`~0.0015%`, `~16 MiB` per `TiB` **[modeled]**). Revisit only as a separate chunked outboard object kind with an ADR if remote streaming verification of `>= 1 MiB` objects requires sub-chunk abort ([Frontier 02](02-sync-reconciliation-and-remote-cas.md)).

## 4. Multi-pack indexing, GC bitmaps, and metadata compression (`#38`)

### `DITSMIDX-Flat` (`Prototype`) vs. `DITSMIDX-EF` (`Defer`)

Current `DITSIDX1` (`packages/dits-core/src/pack.rs:54,422`) stores `52 B/entry` with no fanout and heap-allocates `Vec<PackIndexEntry>`. Because `DITSPACK` `DPK1` headers (`48 B`) already carry the full `32 B` `content_hash` (`rebuild_index_from_pack`, `pack.rs:586`), multi-pack indexes can be lossy hints **if** every lookup verifies `(kind, full 32 B id)` against the pack record header (plus payload BLAKE3 on read).

| Layout (per entry) | `N = 10^6` | `N = 10^7` | `N = 10^8` | Status & Notes **[modeled]** |
| --- | ---: | ---: | ---: | --- |
| `DITSIDX1` current (`52 B/e`, single pack) | `52.0 MB` | `520.0 MB` | `5.20 GB` | Experimental baseline (no fanout, heap `Vec`) |
| `DITSMIDX-Flat` (`10 B/e`: `4 B` prefix + `u16` pack + `u32` off) | `10.0 MB` | `100.0 MB` | `1.00 GB` | **Prototype** (no EF dep; key by `(kind, id)`) |
| `DITSMIDX-EF` byte-addressed (`EF40 + EF256K + perm`) | `7.80 MB` | `78.8 MB` | `784.1 MB` | **Defer** (saves `~2.2 B/e` before packs integrate) |
| `DITSMIDX-EF` (`16 B`-padded `DPK1` records) | `7.30 MB` | `73.8 MB` | `734.1 MB` | **Defer** (saves offset bits *in the index* only by adding up to `15 B` padding *per pack record*; net disk cost increases unless records are already aligned) |
| Optional `BinaryFuse8` (`xorf 0.13.0`, [arXiv:2201.01174](https://arxiv.org/abs/2201.01174)) | `+1.13 MB` | `+11.3 MB` | `+113.0 MB` | **Defer** (`~0.391%` FPR negative-lookup prefilter **[literature]**) |
| `RoaringBitmap` GC (`roaring 0.12.0`, [crates.io](https://crates.io/crates/roaring/0.12.0)) | `0.13 MB` | `1.25 MB` | `12.51 MB` | **Defer** (dense ordinal mark set worst-case **[modeled]**) |

- **Wave-3 collision & overflow rules:** With `10^8` entries and no implied fanout bits, `40`-bit prefixes expect `~4,547` pairs (and `48`-bit prefixes `~17.8` pairs **[modeled]**). Prefix buckets above `64` entries must spill into a secondary sorted full-32-byte `OVFL` table — **never refuse to index a valid object**.
- **`memmap2` safety:** Keep `memmap2` (`0.9.11` locked in `apps/cli/Cargo.toml:54`) strictly outside `dits-core`. Map only immutable write-once content-named files renamed into place (validating header + footer trailer on open) to prevent Unix `SIGBUS` crashes on concurrent truncation and `&[u8]` aliasing UB; fall back to `pread` on network filesystems (`SMB`/`NFS`).
- **Namespace rule:** Key `DITSMIDX` by `(kind, id)` (not bare `id`) so identical raw bytes stored as both a `Chunk` and a v1 JSON `Manifest` never merge GC reachability or size ceilings.
- **RFC 8878 Zstd dictionaries (`Defer`):** [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html) dictionaries help small repetitive metadata only (never pre-compressed media chunks), with BLAKE3-pinned dict IDs, `window_size <= 8 MiB`, and strict output-byte caps. Deferred because `zstd-sys` adds C FFI complexity and breaks pure-JS/WASM verifiers.

## 5. OS durability tiering, checkout recovery, CoW, and stat cache (`#49`, `#50`)

- **macOS double/quadruple `F_FULLFSYNC` fix (`Prototype`):** Rust's `File::sync_all()` and `sync_data()` both issue `F_FULLFSYNC` on macOS ([Apple docs](https://developer.apple.com/documentation/xcode/reducing-disk-writes)). `atomic::replace_file` pays `2×` and `PackWriter::finish` (`apps/cli/src/store/pack.rs:226-245`) pays `4×` (including a redundant `sync_directory(&self.staging_dir)` while hardcoding `fsync_calls: 2`). Introduce `Durability::{Ordered (F_BARRIERFSYNC = 85), Durable (F_FULLFSYNC)}` ([XNU `fcntl.h`](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/fcntl.h)): barriers order intermediate temp writes, while `Durable` remains mandatory for commit/ref/pack publication seals.
- **Linux durability (`Reject` `syncfs`):** `libc::syncfs` only reports writeback errors reliably on Linux `5.8+` (pre-5.8 kernels return `0`) and flushes the whole filesystem ([man7 `sync(2)`](https://man7.org/linux/man-pages/man2/sync.2.html)). Also fix `apps/cli/src/store/objects.rs:375-383`, which clears failure state and retries after error (`errseq_t` / [PostgreSQL `data_sync_retry`](https://www.postgresql.org/docs/current/runtime-config-wal.html#GUC-DATA-SYNC-RETRY)). Use per-file `fsync` + parent-dir `fsync`, latch errors, and rewrite from CAS on failure.
- **Windows checkout & journal (`Prototype`):** `MoveFileExW(..., MOVEFILE_WRITE_THROUGH)` ([MS Learn](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw)) does not guarantee same-volume NTFS directory durability, and AV/indexer/NLE open handles raise `ERROR_SHARING_VIOLATION` / `ACCESS_DENIED`. Use bounded retry + backoff, report conflicts without forcing, verify current file hash equals expected pre-image or post-image before replacing, and **reuse the [ADR 0006](../../adr/0006-in-place-recovery.md) journal** rather than inventing a second `checkout-tx.journal`.
- **Whole-file CoW checkout (`Defer`):** Extent-level reflinks (`FICLONERANGE` [man7](https://man7.org/linux/man-pages/man2/ioctl_ficlonerange.2.html), ReFS `FSCTL_DUPLICATE_EXTENTS_TO_FILE` [MS Learn](https://learn.microsoft.com/en-us/windows/win32/api/winioctl/ni-winioctl-fsctl_duplicate_extents_to_file)) require `4 KiB`/`64 KiB` alignment, which variable FastCDC chunks miss; APFS `clonefile(2)` is whole-file only and preserves `0o444`. NTFS lacks block cloning entirely (ReFS/Dev Drive only). `reflink-copy 0.1.35` declares `rust-version = 1.95.0` (above local `1.91.1`, though no workspace MSRV is declared yet — declare `workspace.package.rust-version` before choosing unsafe ioctls over crates).
- **`DITSCAC2` stat cache (`Prototype`, `#49`):** Replace zeroed Windows `inode`/`device` and omitted `mode` in `apps/cli/src/store/stat_cache.rs:51-95` with `volume_id` + 128-bit `FILE_ID_INFO` ([MS Learn](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_id_info)), `size`, `mtime_ns`, `ChangeTime`/`ctime_ns`, `mode`, `observed_ns`, and `content_hash`. Apply the [racy-git](https://git-scm.com/docs/racy-git) guard against *both* `mtime_ns` and `ctime_ns` (re-hash when coarse or `>=` cache write tick; note NTFS tunneling preserves creation time only, so `FileId + ChangeTime` catches recreation). Treat `FAT`/`exFAT`/`SMB` file IDs as unstable. Defer `fsmonitor` daemons (USN `ERROR_JOURNAL_ENTRY_DELETED` [MS Learn](https://learn.microsoft.com/en-us/windows/win32/api/winioctl/ni-winioctl-fsctl_read_usn_journal), `FSEvents`, `inotify` per [`git-fsmonitor--daemon`](https://git-scm.com/docs/git-fsmonitor--daemon)).
