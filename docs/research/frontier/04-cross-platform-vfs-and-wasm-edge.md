# Frontier 04: Cross-platform byte-range VFS and browser WebAssembly streaming

**Maturity:** Design

Domain monograph supporting the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md).
Subordinate to [STATUS.md](../../STATUS.md) (FUSE is **Experimental**; remote VFS hydration
is **Design**) and [active architecture](../../architecture/active-architecture.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

## 1. Local VFS fix (`Adopt`) and unified `RangeVfs` trait

**[local]** `DitsFS` (`apps/cli/src/vfs/fuse.rs:64-77,131-133`) caches only **one** resolved map
(`current: Option<(u64, ContentMap)>` at line 73) and uses a FIFO `VecDeque` for `1 MiB`
pages (lines 64, 74–75), returning `reply.opened(0, 0)` (line 262). Multi-track NLE playback
(e.g., interleaved video + audio streams) evicts and rebuilds `ContentMap` on every track
switch.

Proposed shared interface in `apps/cli/src/vfs/core.rs`:

```rust
pub struct HandleId(pub u64);

pub trait RangeVfs: Send + Sync {
    fn tree(&self) -> &VfsTree;
    fn open_ro(&self, ino: u64) -> Result<HandleId, VfsError>;
    fn close(&self, fh: HandleId);
    fn read_at(&self, ino: u64, offset: u64, dst: &mut [u8]) -> Result<usize, VfsError>;
}
```

- **Bounded pinned multi-inode `ContentMap` LRU (`Adopt`):** `max_entries = 128` and `max_meta_bytes = 64 MiB` **[modeled default]**, pinning entries with active open handles (`pins > 0`) so concurrent tracks never thrash while bounding RAM.
- **Weighted true-LRU page cache:** Replace FIFO eviction with weighted LRU keyed by `(ino, page_start)` (retaining hot `moov` / EXR header pages) using the existing `moka` cache pattern (`apps/cli/src/vfs/cache.rs:125-133`).
- **Safety invariants preserved:** `32 MiB` per-read ceiling (`fuse.rs:125`), `offset >= 0` validation, and `validate_repo_relative_path` + `metadata_component` rejection (`fuse.rs:88-91`).

## 2. Cross-platform zero-hydration backends

| Platform / Backend | License / MSRV / Crate | Security & operational trade-offs | Dits verdict |
| --- | --- | --- | --- |
| **Linux `fuser 0.23.0`** | `MIT` · MSRV `1.85` ([docs.rs](https://docs.rs/fuser/0.23.0)) | Upgrades locked `0.16.0` (major API jump; keep behind `fuser` feature flag). Enable **`FOPEN_KEEP_CACHE`** on immutable commit views so kernel page cache survives reopens. | **Prototype** |
| **Linux `FUSE_PASSTHROUGH`** | Kernel `6.9+` ([docs.kernel.org](https://docs.kernel.org/filesystems/fuse-passthrough.html)) | Requires **`CAP_SYS_ADMIN`**; kernel holds hidden `struct file` refs that can deadlock unmount on stacking loops; cannot serve chunks/recipes/encrypted files. | **Reject** (inappropriate privilege ask for user CLI) |
| **Windows unpackaged `CfApi`** | Use lockfile `windows-sys 0.61.2` (`MIT OR Apache-2.0`; avoid adding a 4th `windows-sys` `0.101.0` or `cloud-filter 0.1.0` `MSRV 1.93`) ([MS Learn](https://learn.microsoft.com/en-us/windows/win32/cfapi/cloud-filter-api-portal)) | `CF_HYDRATION_POLICY_PARTIAL` runs non-admin, whereas `ProjFS` requires admin feature enablement and lacks partial-range eviction. **Hazards:** Defender/Search Indexer reads can force full-hydration loops (mark `FILE_ATTRIBUTE_NOT_CONTENT_INDEXED`); `CfDehydratePlaceholder` needs `CfOpenFileWithOplock`; validate paths against `..`, `CON`/`NUL`/`AUX`, trailing dots/spaces, `:stream` ADS, and case collisions; unpackaged roots lack full shell integration. | **Defer** (remote VFS hydration is `Design`) |
| **macOS `macFUSE 5.x` FSKit** | External install (`macOS 15.4+`) | Avoids Recovery Mode Reduced Security kexts; verify redistribution and commercial licensing terms before recommending. | **Defer** |
| **macOS `fuser 0.23.0` `experimental-macos-nfs`** | `MIT` (`cberner/fuser`) | Upstream experimental internal NFSv4.1 over private `AF_UNIX` socket. **Wave-3 caveats:** `sockaddr_un.sun_path` is **`104 B`** on macOS (long `$TMPDIR` overflows), `0700` socket ≠ `0700` mount (`AUTH_SYS` spoofable), and macOS kernel `AF_UNIX` NFS mount support is **unverified**. | **Defer** |
| **macOS raw `127.0.0.1` `nfsserve 0.11.0`** | `BSD-3-Clause` ([crates.io](https://crates.io/crates/nfsserve)) | Loopback TCP is reachable by **every local UID** on macOS, and `AUTH_SYS` carries unauthenticated spoofable UIDs/GIDs. | **Reject** (multi-user exposure) |
| **`zerofs_nfsserve`** | `AGPL-3.0` *(reported in Wave 1–2; unverified in Wave 3)* ([crates.io](https://crates.io/crates/zerofs_nfsserve)) | Strong copyleft incompatible with Dits `Apache-2.0 OR MIT`. | **Reject** |

## 3. Browser WebAssembly `>= 4 GiB` fix and OPFS streaming Worker

### Immediate `Adopt`: widen `u32` offsets/lengths

**[local]** `packages/dits-wasm/src/lib.rs:14,16,53-54` stores `Chunk.offset` and `Chunk.length` as `u32` and casts `r.offset as u32` / `r.size as u32`, silently wrapping any input `>= 4 GiB`. Widen both fields to `u64` (exposed as JS `BigInt`, or validated `<= Number.MAX_SAFE_INTEGER` at the JS boundary).

### `Prototype`: push-based streaming Worker + optional `+simd128`

1. **Shared engine adapter (no second chunker):** `fastcdc::v2020::StreamCDC` (`packages/dits-core/src/chunk.rs:325`) requires blocking `Read`. Add a push-based ring-buffer adapter in `dits-core` sharing identical `fastcdc`/`blake3` parameters, returning packed `48 B` binary records (`u64 LE off | u64 LE len | [u8; 32] blake3`) to avoid per-chunk hex string allocation.
2. **Dual WASM SIMD128 build:** Add `wasm32_simd = ["blake3/wasm32_simd"]` in `packages/dits-core/Cargo.toml` and build with `RUSTFLAGS="-C target-feature=+simd128"`. Upstream `blake3` release notes report **`~20%` speedup** on WASM SIMD targets **[external]** ([BLAKE3](https://github.com/BLAKE3-team/BLAKE3), [Can I Use `wasm-simd`](https://caniuse.com/wasm-simd): Chrome `91+`, Edge `91+`, Firefox `89+`, Safari `16.4+`). `fastcdc` stays scalar (serial Gear hash recurrence). Keep a scalar fallback build for older browsers. *(Note: `wasm32-unknown-unknown` target was not installed on this workstation; WASM compilation remains unverified in CI.)*
3. **Dedicated Web Worker (`< 32 MiB` modeled RAM):** Replace main-thread `await file.arrayBuffer()` (`apps/web/src/components/playground-client.tsx:152`) with `file.slice(pos, pos + 4_194_304).arrayBuffer()` inside a Dedicated Worker, transferring packed `3 MiB` batches (`65,536 × 48 B`) via zero-copy `postMessage(buf, [buf])` and virtualizing the chunk-strip DOM so millions of chunks cannot crash the tab. Recreate `Uint8Array` views after any WASM `memory.grow` (detached-buffer trap).
4. **Optional OPFS scratch compatibility ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemSyncAccessHandle)):**

| Browser | `FileSystemSyncAccessHandle` | `COOP/COEP` required? | Operational guards |
| --- | --- | --- | --- |
| Chrome / Edge | `102+` | No | Default `"readwrite"` takes an exclusive lock; do **not** rely on Chrome-only `"readwrite-unsafe"` |
| Firefox | `111+` | No | Handle `NoModificationAllowedError` and `QuotaExceededError` by falling back to direct `File.slice()` |
| Safari (macOS/iOS) | `15.2+` | No | Stricter evictable quotas unless `navigator.storage.persist()` granted; always `flush()` + `close()` + delete temp file in `finally` on abort / `pagehide` |

### `Reject`: WebGPU for local FastCDC + BLAKE3 ingest

1. **Transfer overhead dominates:** Reading disk/OPFS slices into JS, `queue.writeBuffer()`, shader dispatch, and `mapAsync()` readback introduces extra copies and stalls that defeat streaming latency and push memory past the `< 32 MiB` target.
2. **Algorithmic mismatch:** FastCDC's serial Gear recurrence and data-dependent cut branches cause worst-case GPU warp divergence; BLAKE3 only benefits when bytes are already GPU-resident.
3. **Portability:** Headless, mobile, and VM browsers lack guaranteed WebGPU adapters and still require a CPU fallback. Scale independent files across dedicated CPU WASM Workers instead.
