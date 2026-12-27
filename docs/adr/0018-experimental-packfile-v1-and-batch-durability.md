# ADR 0018: Experimental Packfile v1 (`DITSPACK`) and Batch Durability

**Maturity:** Experimental

Accepted ADRs govern new work, but they do not by themselves prove that every consequence
is implemented; implementation status remains authoritative.

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

Dits's current loose object store writes one file per chunk, manifest, or commit
under `.dits/objects/`. On Linux, `atomic::write_out` defers durability to a
later `syncfs` barrier. On Windows, `atomic::write_out` calls `file.sync_all()`
(`FlushFileBuffers`) per loose file, dominating ingest latency (measured at
`6,256.44 ms` / `5.11 MiB/s` for a 32 MiB binary asset in
`benchmarks/latest.json`). High object counts also amplify NTFS directory
metadata overhead.

Before replacing or migrating the loose object store (Milestone 2 / Issue
`#38`), Dits needs an independently verifiable, append-only pack container and
rebuildable index format with bounded pre-allocation checks, single-barrier
durability, and crash-truncated tail recovery.

## Decision

Introduce **Experimental** Packfile v1 (`DITSPACK`) and Pack Index v1
(`DITSIDX1`) as a standalone pure format module in `packages/dits-core/src/pack.rs`
and a file-backed writer/reader/recovery module in `apps/cli/src/store/pack.rs`.
The loose object store remains the **Current** default repository store until
multi-pack lookup, GC, and repack integration close Issue `#38`.

### Canonical binary layouts (big-endian)

#### Pack file (`.pack` — `DITSPACK` v1)

- Header (16 bytes): `magic = "DITSPACK"` (8 B), `version = 1` (`u32`),
  `entry_count` (`u32`; `0` permitted only while unsealed during streaming,
  capped at `MAX_PACK_ENTRIES = 16,777,216`).
- Zero or more contiguous records:
  - `record_magic = "DPK1"` (4 B)
  - `kind` (`u8`, ADR 0017 `ObjectKind` `1..=6`)
  - `encoding` (`u8`, ADR 0017 `ObjectEncoding` `0..=2`)
  - `flags` (`u16`, high byte `0xFF00` reserved for required flags; unknown
    set bits MUST be rejected)
  - `payload_len` (`u64`, checked against `kind.max_payload_bytes()` BEFORE
    allocation)
  - `content_hash` (32 B raw BLAKE3 of `payload`, matching loose object IDs)
  - `payload` (`payload_len` B)
- Footer (32 bytes): `BLAKE3("dits-pack-v1\0" || bytes_before_footer)`.

#### Pack index (`.idx` — `DITSIDX1` v1)

- Header (16 bytes): `magic = "DITSIDX1"` (8 B), `version = 1` (`u32`),
  `entry_count` (`u32`).
- `pack_checksum` (32 B): must match the `.pack` footer checksum.
- Strictly sorted entry table (`entry_count * 52` B, sorted ascending by
  `content_hash` with duplicates rejected):
  - `content_hash` (32 B)
  - `offset` (`u64`, byte offset of the record's `DPK1` header in `.pack`)
  - `payload_len` (`u64`)
  - `kind` (`u8`), `encoding` (`u8`), `flags` (`u16`)
- Footer (32 bytes): `BLAKE3("dits-pack-idx-v1\0" || bytes_before_footer)`.

### Durability, verification, and crash recovery

1. **Single durability barrier per pack:** `PackWriter` streams records to a
   temporary file, seeks back to seal `entry_count` in the header, appends the
   footer digest, calls **one** `sync_all()` on `.pack`, atomically renames it
   into place, and then writes/syncs/renames `.idx`.
2. **Verified random reads:** `PackReader` validates `.idx` once, locates
   entries via binary search (`O(log N)`), seeks directly to `offset`, checks
   magic, flags, and payload limits before allocation, and verifies
   `BLAKE3(payload) == content_hash` on every read.
3. **Rebuildable index:** If `.idx` is missing or corrupt,
   `rebuild_index_from_pack` scans `.pack`, verifies footer and every record's
   BLAKE3 digest, and regenerates the canonical `.idx`.
4. **Truncated-tail recovery:** If a crash truncates an unsealed `.pack`
   mid-record, `scan_recoverable_prefix` / `recover_truncated_pack_file` retains
   every complete BLAKE3-verified `DPK1` prefix record, emits a fresh sealed
   `.pack` + `.idx`, and reports the recovered offset.

## Consequences

- No existing repository layout or loose object ID changes.
- Windows NTFS durability experiments can measure single-barrier pack ingest
  directly against per-chunk `sync_all()` loose ingest using real byte-exact
  verification.
- Full repository promotion still requires multi-pack lookup in `ObjectStore`,
  GC/reachability integration, `dits repack`, and cross-platform benchmarks
  (Issue `#38`).

## Alternatives considered

- **Remove `sync_all()` on Windows loose writes:** rejected as unsafe against
  power loss without an atomic pack/journal durability barrier.
- **Embed packfiles immediately as default format:** rejected until GC,
  multi-pack reachability, and cross-version migration vectors are complete.

## Enforcement

- `packages/dits-core/src/pack.rs` (pure WASM-safe format, index, rebuild, and
  prefix-recovery logic with unit tests).
- `apps/cli/src/store/pack.rs` (streaming writer, random-access reader, rebuild
  and truncated-tail recovery).
- `apps/cli/tests/packfile_durability.rs` (1,000-chunk round-trip, corrupt
  `.idx` rebuild, bit-flip detection, and simulated crash truncation).
- `apps/cli/tests/packfile_bench.rs` and `benchmarks/packfile-durability.json`
  (real Windows NTFS measurements).
