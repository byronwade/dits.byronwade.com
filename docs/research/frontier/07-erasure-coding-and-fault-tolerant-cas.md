# Frontier 07: Erasure coding, correlated base failure, and fault-tolerant CAS

**Maturity:** Design

Domain monograph supporting Part II of the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md)
for [ranked investigation roadmap](../investigation-roadmap.md) Rank 8 and GitHub issue
[`#38`](https://github.com/byronwade/dits.byronwade.com/issues/38).
Subordinate to [STATUS.md](../../STATUS.md) (loose objects and read-only `gc --dry-run` are **Current**;
`DITSPACK`/`DITSIDX1` per [ADR 0018](../../adr/0018-experimental-packfile-v1-and-batch-durability.md) is
**Experimental**; erasure coding, remote placement, and destructive GC are **Design**), and
[garbage collection](../../architecture/garbage-collection.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

Erasure repair and scrubbing operate strictly on Layer 1 exact byte identity (`BLAKE3`). A decoded-equivalent
or perceptually similar rendition never substitutes for a missing or corrupt object.

## 1. Local safety defects (**Done-at-HEAD `1744023d`**)

| Location | Verified local defect at `36953a3a` | Status at `1744023d` |
| --- | --- | --- |
| `apps/cli/src/lifecycle/manager.rs:515-544` | `compress_chunk`/`decompress_chunk` use non-atomic `File::create`, zero `fsync`, zero BLAKE3 verification, and unbounded `read_to_end` (gzip-bomb OOM vs. `objects.rs:537`). | **Done-at-HEAD (`1744023d`):** streams `64 KiB` buffers into `atomic::temporary_path_in`, wraps `GzDecoder::take(MAX_CHUNK_DATA_SIZE + 1)`, verifies BLAKE3 before `sync_all` + rename + dir `fsync`, removes source only after verified publish. |
| `apps/cli/src/lifecycle/manager.rs:125-156,183-214,425-429` | `freeze()` reads only hot chunks (breaks `warm -> cold/archive`); `thaw()` skips atomic publish/hash check; `ThawQueue::save` uses `File::create`. | **Done-at-HEAD (`1744023d`):** resolves source from current tracked tier, uses `atomic::replace_file` for `ThawQueue`, quarantines corrupt `thaw-queue.json`. |
| `apps/cli/src/commands/repo/gc.rs:24-31,40-57` | Blind to `.dits/warm/`, `.dits/cold/`, `.dits/archive/`, and `reachable.texts`; prints partial totals before bailing on `reachable.problems`. | **Done-at-HEAD (`1744023d`):** scans hot + frozen tiers via `list_all_chunks_with_tier()`, reports `reachable.texts.len()`, bails before totals on problems; destructive GC stays disabled until `#38`. |
| `apps/cli/src/store/objects.rs:354-356,606-611,869-878` | `has()`, `chunk_size()`, and `total_size()` inspect hot dir only (asymmetric with `has_chunk()` `:596` and `load_chunk_bounded()` `:490`). | **Done-at-HEAD (`1744023d`):** `has(Chunk, h)` delegates to `has_chunk(h)` without following symlinks, `chunk_size()` checks frozen paths, added `total_size_all_tiers()`. |
| `apps/cli/src/commands/advanced/lifecycle.rs:198-200,382-399` | `thaw --all` skips `Warm`; `get_file_chunks()` reads `HEAD` only and ignores `RecipeV1` dependencies and `mp4_metadata`. | **Done-at-HEAD (`1744023d` + follow-up):** `Warm` included in `thaw --all`; `entry_chunk_hashes` covers all 5 `RecipeV1` variants; `freeze` skips shared chunks across other files, branches, tags, stashes, and worktrees via `chunks_shared_outside_head_paths`, and `thaw` uses `file_chunks_for_paths` across refs. |
| `apps/cli/src/lifecycle/tracker.rs:93,133,343` | `.unwrap_or_default()` silently wipes corrupt `access.json`; `mark_as_manifest()` has zero callers; `Drop` ignores `save()` error. | **Done-at-HEAD (`1744023d` + follow-up):** quarantines corrupt `access.json`, atomic `save()`, dead `mark_as_manifest()` removed (`#[serde(default)]` kept on `is_manifest`). |
| `apps/cli/src/store/pack.rs:265,365,382,391` | `rebuild_pack_index_file` (`:365`) and `recover_truncated_pack_file` (`:382`) call whole-file `fs::read` (OOM on multi-GiB packs); `PackReader::open` (`:265`) reads `.idx` without pre-read stat cap. | **Done-at-HEAD (`1744023d` + follow-up):** pre-checks `.idx` length + symlinks; streams scrub/recovery with `64 KiB` buffers and zero `fs::read`; `< 1 MiB` peak-heap test added in `apps/cli/tests/packfile_streaming_ram.rs`. |

## 2. Rank 8 — Correlated base failure and Pareto frontier (`Prototype`, ADR-gated)

On 6 nodes across 3 failure domains (`D0={0,1}`, `D1={2,3}`, `D2={4,5}`) under physical cap `B_phys <= 2.0 × B_uniq`:

- **Pure-replication conservation theorem [modeled]:** With byte fractions `ψ` at `R=1`, `1-φ-ψ` at `R=2`, and `φ` at `R=3`, `3φ + 2(1-φ-ψ) + ψ <= 2 <=> φ <= ψ`. Promoting shared bases (`φ > 0`) to `R=3` forces demoting equal or greater leaf bytes (`ψ >= φ`) to `R=1`, introducing single-node loss. Worse, size-based placement anti-correlates with Dits's recipe graph (`< 128 B` recipes vs. `256 KiB–4 MiB` shared bases).
- **Local-group `LRC` impossibility on `n = 6` [literature]:** Azure-style `LRC(k, l>=2, r>=2)` ([Huang et al., USENIX ATC '12](https://www.usenix.org/conference/atc12/technical-sessions/presentation/huang)) needs `n >= 8 > 6` (only unlocks at `n >= 10–16`).
- **12-version `RecipeV1` panel (`B_uniq = 2.16 MiB`, 21 `<= 2`-failure outages + 20 triples) [modeled]:**

| Scheme (budget) | Worst unavail. (1-node / cross-pair / 3-node) | Median 1-node repair read | Degraded read fan-in | Pareto note |
| --- | :---: | :---: | :---: | --- |
| Uniform `R=2` cross-domain (`2.00×`) | `0%` / **`91.67%`** / `100%` | `0.333×` | `1` RTT | Fails on shared-base pair outage |
| Desc.-weighted `R=3/2/1` (`2.00×`, `φ=ψ`) | **`8.33%`** / `50.00%` / `100%` | `0.333×` | `1` RTT | Eliminated by `φ <= ψ` |
| **`RS(4,2)`** `GF(2^8)` (`1.50×`) | **`0%` / `0%`** / lossy | `1.000×` | `4` RTTs | Min storage, lowest EC fan-in at `1.50×` |
| Hybrid **`RS(3,3)` + `RS(4,2)`** (`1.753×`) | **`0%` / `0%`** / leaf-lossy | `1.000×` | `3–4` RTTs | Shared bases survive all 20 triples |
| **`RS(3,3)`** `GF(2^8)` (`2.00×`) | **`0%` / `0%` / `0%`** | `1.000×` | `3` RTTs | Fewest helpers for 3-node survival |
| **`Clay(6,4,d=5)`** MSR (`1.50×`, `α=8`) | **`0%` / `0%`** / lossy | **`0.625×` (`-37.5%`)** | `5` RTTs | Optimal repair bytes at `1.50×` |
| **`Clay(6,3,d=5)`** MSR (`2.00×`, `α=9`) | **`0%` / `0%` / `0%`** | **`0.556×` (`-44.4%`)** | `5` RTTs | Optimal repair bytes at `2.00×` |

- **Clay stripe-size threshold [modeled] & crate absence:** Wire metadata alone cancels [Clay](https://www.usenix.org/conference/fast18/presentation/vajha)'s savings below `1.7–42.7 KiB` (`m = 32–1,024 B`), but `4 KiB` page padding (`121.5–170.7 KiB`) and `16 KiB` `bao-tree` alignment (`432–512 KiB`) dictate **sealed `16–64 MiB` `DITSPACK` stripes** (`512 KiB–2.4 MiB` sub-packets), never loose chunks. Note: `Clay(6,3,d=5)` (`k=3, α=9`) on `16 MiB` needs explicit `432 KiB` padding alignment. **No Rust Clay crate exists on crates.io**, so Clay codes stay **`Defer` / research-only** while `RS(4,2)`/`RS(3,3)` stay **`Prototype`**.

## 3. Integrity-preserving `DITSEC1` stripe descriptor and crate audit

Erasure-only RS/Clay tolerates `m` *known erasures*, zero unknown errors. Without per-shard hashes, one Byzantine shard halves tolerance (Berlekamp–Welch) or forces `C(n, k)` trial decodes (`15` for `(6,4)`, `1,820` for `(16,12)`). Authenticating every shard/sub-packet prior to decoding converts silent corruption into authenticated erasures in **`O(n)` hashes and max 1 decode call/stripe**, honoring [Bairavasundaram et al. (FAST '08)](https://www.usenix.org/conference/fast-08/analysis-data-corruption-storage-stack) silent-corruption evidence.

- **Wave-3 descriptor size & authenticity correction:** Summing all fields of `DITSEC1` (`8B magic + 4B ver + 1B scheme + 1B k + 1B m + 1B d + 2B alpha + 1B g_log + 2B flags + 1B rsv + 8B shard_len + 8B orig_len + 32B payload_blake3 + 32n shard_root + 32B footer`) yields **`102 + 32n` B (`294 B` for `n = 6`)**, not `68 + 32n = 260 B`. Because an unkeyed footer detects corruption rather than forgery, a Byzantine peer could forge a self-consistent descriptor + shards — **`DITSEC1` descriptors must be bound by an already-authenticated manifest or commit ID (never self-attesting)** and guard `alpha * sub_len` against integer overflow. Flat sub-packet BLAKE3 costs `1,536–1,728 B/stripe` (`0.0013–0.0052%` **[modeled]**); [`bao-tree 0.17.0`](https://crates.io/crates/bao-tree/0.17.0) (`MIT OR Apache-2.0`, `MSRV 1.85`, `--no-default-features`) at `g_log = 4` (`16 KiB`, `0.39%` **[modeled]**) defers to Milestone 4 network streaming; `bao 0.13.1` (`1 KiB` leaf = `6.25%`) is rejected for stripes.
- **Crate audit (`cargo info`):** Prefer pure-Rust default [`reed-solomon-erasure 6.0.0`](https://crates.io/crates/reed-solomon-erasure/6.0.0) (`MIT`, avoid C `simd-accel`, verify `MSRV 1.89`) or [`reed-solomon-novelpoly 2.0.0`](https://crates.io/crates/reed-solomon-novelpoly/2.0.0) (`Apache-2.0 AND MIT`, avoid `with-alt-cxx-impl`, verify `MSRV 1.89`). [`reed-solomon-simd 3.1.0`](https://crates.io/crates/reed-solomon-simd/3.1.0) (`MSRV 1.82`) carries **`MIT AND BSD-3-Clause`** (both licenses bind, requiring a license-policy decision / `cargo deny` allow-list).

## 4. Cold-archive Container Capping and materialization (`Defer`)

Packing `100 GiB` of `256 KiB` chunks into `1,600` `64 MiB` packs shrinks AWS Glacier's `40 KiB`/object metadata overhead **`256×`** (`15.625 GiB -> 62.5 MiB` **[modeled]**), but random packing inflates a `25 MiB` (`100`-chunk) thaw to **`6.06–6.25 GiB` (`248–256×`)** vs. `64 MiB` (`2.56×`) when lineage-grouped. Under modeled 3-year Zipf(`s = 1.0`) skew (`64 MiB` packs, single-version analysis, regional vendor rates **[external]**):

- Optimal Container Capping ([Lillibridge et al., FAST '13](https://www.usenix.org/conference/fast13/technical-sessions/presentation/lillibridge)) sits at `C_max* = 4` for AWS Glacier Deep Archive Standard (`R = 1, 3`), `24` for GDA Bulk (`R = 1`), `64`/`32`/`12` for Cloudflare R2 IA (`R = 1/3/10`), and `<= 8` for LTO-9 (`~45 s` locate = `17.58 GiB` linear read **[external]**), with HAR-style rewriting ([Fu et al., ATC '14](https://www.usenix.org/conference/atc14/technical-sessions/presentation/fu)) triggered when live pack ratio falls below `1 / A_crit` **[modeled]**.
- **Wave-3 caveats & `A_crit` double-count fix:** Because `c_r^eff` already includes `c_q / B_p`, the un-doubled formula is `A_crit = 36 c_s / (R · c_r^eff)`, correcting modeled `R = 1` values by `7–10%` (`1.60 -> 1.50` GDA Std, `9.79 -> 8.87` GDA Bulk **[modeled]**). Single-version Zipf TCO also omits (a) multi-version rewrite multiplication across versions sharing cold tails and (b) Glacier Deep Archive's `180`-day minimum storage / early-delete penalty during repacks. Recalibrate on real Dits histories once cold cloud/tape tiers exist.

## 5. Summary verdicts (Frontier 07)

| Item | ADR gate | Crate / license / MSRV | Verdict |
| --- | --- | --- | --- |
| `lifecycle/manager.rs`, `gc.rs`, `objects.rs`, `advanced/lifecycle.rs`, `tracker.rs` safety fixes | None | Zero new crates | **Done-at-HEAD (`1744023d` + follow-up)** |
| Streaming `< 1 MiB` pack scrub/recovery (`pack.rs`) + `.idx` stat cap | None (within ADR 0018) | Zero new crates (`blake3 1.8.5`) | **Done-at-HEAD (`1744023d` + follow-up)** |
| `DITSEC1` (`102 + 32n` B) `RS(4,2)`/`RS(3,3)` over `16–64 MiB` stripes | Required | `reed-solomon-erasure 6.0.0` (`MIT`) / `novelpoly 2.0.0` | **Prototype** *(bind to manifest/commit ID)* |
| `Clay(6,4)`/`Clay(6,3)` MSR erasure codes | Required | No Rust Clay crate on crates.io | **Defer** *(research-only)* |
| `bao-tree 0.17.0` `g_log = 4` (`16 KiB`, `0.39%`) network shard range verification | Required (if persisted) | `MIT OR Apache-2.0`, `MSRV 1.85` | **Defer** (M4) |
| Archive Container Capping `C_max` & co-pack base materialization | None (policy knob) | Zero new crates | **Defer** |

## Primary sources

- [Huang et al., *Erasure Coding in Windows Azure Storage*, USENIX ATC '12](https://www.usenix.org/conference/atc12/technical-sessions/presentation/huang) · [Vajha et al., *Clay Codes*, USENIX FAST '18](https://www.usenix.org/conference/fast18/presentation/vajha) · [Bairavasundaram et al., USENIX FAST '08](https://www.usenix.org/conference/fast-08/analysis-data-corruption-storage-stack)
- [Lillibridge et al., USENIX FAST '13](https://www.usenix.org/conference/fast13/technical-sessions/presentation/lillibridge) · [Fu et al., USENIX ATC '14](https://www.usenix.org/conference/atc14/technical-sessions/presentation/fu) · [BLAKE3 specs](https://github.com/BLAKE3-team/BLAKE3-specs) · [`n0-computer/bao-tree`](https://github.com/n0-computer/bao-tree)
- [AWS S3 Pricing](https://aws.amazon.com/s3/pricing/) · [AWS `RestoreObject`](https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects.html) · [Cloudflare R2 Pricing](https://developers.cloudflare.com/r2/pricing/) · [IBM TS4500 Docs](https://www.ibm.com/docs/en/ts4500-tape-library)
- Crates (`cargo info`): [`reed-solomon-erasure`](https://crates.io/crates/reed-solomon-erasure/6.0.0) · [`reed-solomon-novelpoly`](https://crates.io/crates/reed-solomon-novelpoly/2.0.0) · [`reed-solomon-simd`](https://crates.io/crates/reed-solomon-simd/3.1.0) · [`bao-tree`](https://crates.io/crates/bao-tree/0.17.0) · [`bao`](https://crates.io/crates/bao/0.13.1)
