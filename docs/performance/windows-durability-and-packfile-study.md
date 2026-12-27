# Windows NTFS Durability & Experimental Packfile v1 Study

**Maturity:** Experimental

- **Date:** 2026-12-27
- **Design contract:** [ADR 0018](../adr/0018-experimental-packfile-v1-and-batch-durability.md)
- **Machine-readable artifact:** [`benchmarks/packfile-durability.json`](../../benchmarks/packfile-durability.json)
- **Harness:** [`apps/cli/tests/packfile_bench.rs`](../../apps/cli/tests/packfile_bench.rs)
  and [`scripts/bench/run-pack-study.mjs`](../../scripts/bench/run-pack-study.mjs)
- **Related issues:** `#38` (Packfiles & rebuildable indexes, still open) and `#51` (longitudinal benchmark CI)

> **Scope & non-claim:** Loose objects under `.dits/objects/` remain the
> **Current** default repository store. The numbers below measure the
> standalone **Experimental** `DITSPACK` v1 / `DITSIDX1` module against loose
> fanout files on a single local Windows NTFS workstation. They do not measure
> multi-pack GC, `dits add` end-to-end overhead, network transfer, or Linux/macOS
> packfile performance.

## Environment & Method

- **CPU / Arch / OS:** `AMD Ryzen 9 5950X 16-Core Processor`, `x64`, `win32` (`10.0.26220`)
- **Toolchain:** `rustc 1.91.1 (ed61e7d7e 2025-11-07)`, Node `v25.9.0`
- **Build profile:** `--release --locked`
- **Iterations:** 3 measured iterations per mode/workload (median reported)
- **Workloads:**
  - `media_32mib_512_chunks`: `512 × 64 KiB` deterministic unique chunks (`33,554,432` payload bytes)
  - `many_small_2000_chunks`: `2,000 × 8 KiB` deterministic unique chunks (`16,384,000` payload bytes)
- **Modes compared:**
  1. `loose_per_chunk_fsync` — mirrors Windows `atomic::write_out()` calling
     `file.sync_all()` (`FlushFileBuffers`) on every loose chunk file.
  2. `loose_no_fsync` — omits per-file `sync_all()` solely to isolate NTFS
     file-create/rename metadata cost (unsafe against power loss).
  3. `ditspack_v1_single_fsync` — `PackWriter` streaming append + 1
     `sync_all()` on `.pack` + 1 `sync_all()` for atomic `.idx` publication
     (`2` total fsync barriers per pack).

## Measured Results (Median of 3 Runs)

| Workload | Mode | `sync_all()` calls | Wall ms | Throughput | Disk bytes | Overhead |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `media_32mib_512_chunks` | `loose_per_chunk_fsync` | `512` | `6,329.47` | `5.06 MiB/s` | `33,554,432` | `0.00%` |
| `media_32mib_512_chunks` | `loose_no_fsync` | `0` | `2,442.77` | `13.10 MiB/s` | `33,554,432` | `0.00%` |
| `media_32mib_512_chunks` | `ditspack_v1_single_fsync` | `2` | **`334.63`** | **`95.63 MiB/s`** | `33,605,760` | `+0.15%` |
| `many_small_2000_chunks` | `loose_per_chunk_fsync` | `2,000` | `16,108.78` | `0.97 MiB/s` | `16,384,000` | `0.00%` |
| `many_small_2000_chunks` | `loose_no_fsync` | `0` | `5,146.69` | `3.04 MiB/s` | `16,384,000` | `0.00%` |
| `many_small_2000_chunks` | `ditspack_v1_single_fsync` | `2` | **`211.32`** | **`73.94 MiB/s`** | `16,584,128` | `+1.22%` |

Note the key architectural finding: even **removing `sync_all()` completely** on
loose files (`loose_no_fsync`) still leaves Windows NTFS **7.3× slower** on
32 MiB and **24.4× slower** on 2,000 small objects than a durable
`DITSPACK` v1 container with `sync_all()` enabled. Eliminating per-chunk
`CreateFile`/`Rename` directory churn matters as much as batching
`FlushFileBuffers`.

### Verification, Random Reads, and Index Rebuild

| Workload | Speedup vs. `loose_per_chunk_fsync` | 64 random BLAKE3-verified reads | Full `.idx` rebuild from `.pack` |
| --- | ---: | ---: | ---: |
| `media_32mib_512_chunks` | **`18.91×`** | `9.60 ms` | `70.96 ms` |
| `many_small_2000_chunks` | **`76.23×`** | `5.11 ms` | `38.30 ms` |

## Correctness & Fault-Injection Coverage

[`apps/cli/tests/packfile_durability.rs`](../../apps/cli/tests/packfile_durability.rs)
verifies:

1. `1,000`-chunk streaming write and coprime-order random `PackReader::read_verified`
   round-trip.
2. Corrupted `.idx` rejection (`PackReader::open` fails closed) and
   byte-identical `.idx` regeneration via `rebuild_pack_index_file` after
   deletion.
3. Single-bit payload corruption detection (`PackStoreError::DigestMismatch`).
4. Simulated mid-write crash truncation (cut halfway through record 73 of 100):
   `recover_truncated_pack_file` recovers all 72 complete BLAKE3-verified
   records and emits a clean sealed `.pack` + `.idx`.

## Remaining Gates Before Promoting Packfile v1 (Issue `#38`)

- Multi-pack lookup integration behind `ObjectStore`.
- Safe reachability mark/sweep and `dits gc` / `dits repack` coordination.
- Cross-platform Linux/macOS/Windows benchmarks including `1,000,000` small
  objects, cold/warm cache measurements, and peak RSS.
