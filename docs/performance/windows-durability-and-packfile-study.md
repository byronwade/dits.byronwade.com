# Windows NTFS Durability & Experimental Packfile v1 Study

**Maturity:** Experimental

- **Date:** 2026-12-27 (`git_sha: 5c019e5efecac966568e6840c74e30ff07f2a425`)
- **Design contract:** [ADR 0018](../adr/0018-experimental-packfile-v1-and-batch-durability.md)
- **Original artifact** [December 27 measurements](https://github.com/byronwade/dits.byronwade.com/blob/52c8df5cc7451a5fc9b47c38069bc5cf6769e616/benchmarks/packfile-durability.json)
- **Latest artifact** [December 29 measurements](../../benchmarks/packfile-durability.json)
- **Harness:** [`apps/cli/tests/packfile_bench.rs`](../../apps/cli/tests/packfile_bench.rs)
  and [`scripts/bench/run-pack-study.mjs`](../../scripts/bench/run-pack-study.mjs)
- **Related issues:** `#38` (Packfiles & rebuildable indexes, still open) and `#51` (longitudinal benchmark CI)

> **Scope & non-claim:** Loose objects under `.dits/objects/` remain the
> **Current** default repository store. The numbers below measure the
> standalone **Experimental** `DITSPACK` v1 / `DITSIDX1` module against loose
> fanout files on a single local Windows NTFS workstation. They do not measure
> multi-pack GC, `dits add` end-to-end overhead, network transfer, or Linux/macOS
> packfile performance.

## December 29 repeat

The same standalone test ran at [revision 52c8df5c](https://github.com/byronwade/dits.byronwade.com/commit/52c8df5cc7451a5fc9b47c38069bc5cf6769e616)
on a shared Windows NTFS workstation with an AMD Ryzen 9 5950X, Rust 1.91.1
and Node 25.9.0. Container builds were active. Each write time is the
median of three repetitions, in milliseconds. The packed variant makes
one sync call for the pack and another for the index.

| Input | Loose, sync per file | Loose, no sync | Pack and index | Read 64 and verify | Rebuild index |
| --- | ---: | ---: | ---: | ---: | ---: |
| 512 pieces, 32 MiB | 4,538.13 | 2,271.72 | 309.41 | 11.61 | 61.40 |
| 2,000 pieces, 15.625 MiB | 13,259.82 | 6,969.51 | 152.70 | 10.08 | 59.34 |

The pack writer took less time on both inputs and used more space. The
test isolates the experimental writer. The default repository still uses
loose objects. The original December 27 measurements follow for context.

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
| `media_32mib_512_chunks` | `loose_per_chunk_fsync` | `512` | `3,903.84` | `8.20 MiB/s` | `33,554,432` | `0.00%` |
| `media_32mib_512_chunks` | `loose_no_fsync` | `0` | `950.02` | `33.68 MiB/s` | `33,554,432` | `0.00%` |
| `media_32mib_512_chunks` | `ditspack_v1_single_fsync` | `2` | **`478.76`** | **`66.84 MiB/s`** | `33,605,760` | `+0.15%` |
| `many_small_2000_chunks` | `loose_per_chunk_fsync` | `2,000` | `10,726.25` | `1.46 MiB/s` | `16,384,000` | `0.00%` |
| `many_small_2000_chunks` | `loose_no_fsync` | `0` | `3,257.12` | `4.80 MiB/s` | `16,384,000` | `0.00%` |
| `many_small_2000_chunks` | `ditspack_v1_single_fsync` | `2` | **`140.56`** | **`111.16 MiB/s`** | `16,584,128` | `+1.22%` |

Note the key architectural finding: even **removing `sync_all()` completely** on
loose files (`loose_no_fsync`) still leaves Windows NTFS **`1.98×` slower** on
32 MiB and **`23.17×` slower** on 2,000 small objects than a durable
`DITSPACK` v1 container with `sync_all()` enabled. Eliminating per-chunk
`CreateFile`/`Rename` directory churn matters as much as batching
`FlushFileBuffers`. Run-to-run host variance on NTFS is non-negligible
(an earlier pre-commit run measured `6,329.47 ms` vs `334.63 ms` on 32 MiB);
report raw JSON artifacts and host state rather than single-point claims.

### Verification, Random Reads, and Index Rebuild

| Workload | Speedup vs. `loose_per_chunk_fsync` | 64 random BLAKE3-verified reads | Full `.idx` rebuild from `.pack` |
| --- | ---: | ---: | ---: |
| `media_32mib_512_chunks` | **`8.15×`** | `5.87 ms` | `35.02 ms` |
| `many_small_2000_chunks` | **`76.31×`** | `6.26 ms` | `30.37 ms` |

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
