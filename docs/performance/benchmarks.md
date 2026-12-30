# Performance evidence

**Maturity:** Current

Evidence index for named artifacts and commits; values do not generalize beyond their
recorded method and environment.

The following capture predates the later source improvements. The historical
Rust harness labels throughput `mb_per_s` but divides by 1,048,576 bytes.
The tables use MiB/s and preserve the recorded values.

Performance claims are useful only when their workload, environment, code
version, and limitations are visible. The committed source of recorded numbers
is [`benchmarks/latest.json`](../../benchmarks/latest.json).

## Latest committed measurements

The [December 29, 2026 run](../../benchmarks/latest.json) measures
[`52c8df5c`](https://github.com/byronwade/dits.byronwade.com/commit/52c8df5cc7451a5fc9b47c38069bc5cf6769e616)
on an AMD Ryzen 9 5950X (Windows x64, Rust 1.91.1 and Node 25.9.0).
The host also ran other work, including container builds. Use these readings
for the disclosed inputs and load only. The [append-only log](../../benchmarks/log.jsonl)
keeps all 26 readings alongside earlier captures. Results across machines
or operating systems cannot establish a speedup or regression.

### Component microbenchmarks

| Component | Work per iteration | Result |
|---|---:|---:|
| BLAKE3 hashing | 1 MiB, 200 iterations | 2,830.66 MiB/s |
| FastCDC chunking in memory | 32 MiB, 5 iterations | 451.15 MiB/s |
| FastCDC streaming | 32 MiB, 5 iterations | 540.99 MiB/s |
| SHA-256 hashing | 1 MiB, 100 iterations | 1,562.58 MiB/s |
| npm platform-key lookup | 250,000 iterations | 4,879,629 ops/s |
| npm binary-path lookup | 150,000 iterations | 144,009 ops/s |

### Local repository operations

The library saves a deterministic 32 MiB pseudo-random file, commits it
and checks it out. Values below are means across three iterations.

| Operation | Result |
|---|---:|
| Add the file | 3,766.64 ms |
| Commit | 228.05 ms |
| Check out | 814.43 ms |
| All three operations | 4,809.12 ms |
| Throughput while adding | 8.50 MiB/s |
| Check out 200 files, unchanged | 148.00 ms |
| Check out 200 files, one changed | 201.12 ms |
| Check out 200 files, all changed | 7,350.53 ms |

For 1,000 files, single status checks took 977.60 ms cold, 607.79 ms warm
with no changes, 615.89 ms scanning after one edit, 252.41 ms with a
one-file hint and 707.57 ms after hint overflow. One observation per case
cannot establish the typical difference.

### Storage after an edit

In one trial per input the 33 MiB append-like edit took 2,243.76 ms
to add again and grew the object store by 2,468 bytes. The 16 MiB MP4
metadata edit took 981.81 ms and added 2,532 bytes. The extra data in
the append-like fixture repeats earlier content. These results do not
predict growth for unrelated bytes, re-encoded movies or a remote repository.

The [current Rust benchmark](../../apps/cli/tests/benchmarks.rs) also permits
a verified byte recipe for the second revision. In that case both ordinary
chunk counters can be zero. It checks growth across commits and reconstructs
both versions. Use the reported object-store growth for that workload. Do
not interpret the 2026-08-04 chunk counts as the current representation.

## Reproduce

To reproduce a capture, use its recorded Git revision, locked dependencies
and a separate checkout. The harness writes new public output and can replace
`latest.json`. Keep the original artifact. From the repository root run

```bash
npm run bench
```

To repeat the offline comparison, follow the
[Docker setup](../../benchmarks/comparative/README.md) and the
[measurement protocol](../../benchmarks/comparative/PROTOCOL.md).
The initial build downloads pinned software and source files. Tools run
without network access during measurement. The full run can take many hours.

```bash
npm run bench:comparative:test
npm run bench:comparative
```

The benchmark harness writes machine-readable output beneath `benchmarks/`.
Review the script and raw artifact before citing a result.

## Claims that are not yet supported

Dits does not currently publish validated numbers for:

- peak RSS / bounded-memory proof across text and MP4-specialized ingest paths;
- storage growth over controlled real-media edit histories at production scale;
- real-media MP4/FACR savings or proxy-generation cost beyond comparative fixtures;
- general cold versus warm cache behavior outside the 1,000-file status fixture;
- CPU time, disk amplification, or energy use;
- VFS first-byte or seek latency;
- general network throughput, resumability, multi-peer speed or hosted scale,
- comparisons with Git LFS, Xet, Perforce, Unity Version Control, or DVC as a
  complete substitute for the comparative harness’s disclosed workloads.

The [media research record](../../benchmarks/media/evidence/Research-record.md)
describes specific experimental receiver measurements. Its fixtures and byte
counts do not establish general network performance. The [insertion trials](../../research/evidence/README.md)
measure exact bytes reused within each edited file. This is a different
quantity from repository growth or bytes sent.

## Required end-to-end suite

The next benchmark suite should publish:

1. **Corpus** — generated and redistributable fixtures plus documented real-file
   characteristics.
2. **Edit matrix** — append, middle insertion, metadata-only change, local binary
   mutation, trim/reorder, transparent rewrap, and opaque re-encode.
3. **Operations** — add, commit, status, diff, checkout, branch switch, integrity
   verification, and recovery.
4. **Resources** — wall time, CPU time, peak memory, bytes read/written, and final
   object-store size.
5. **Conditions** — hardware, filesystem, OS, Dits commit, release builds, cache
   state, compression, encryption, and repetition count.
6. **Correctness** — byte hashes of every reconstructed exact asset and explicit
   fidelity criteria for derived media.
7. **Baselines** — equivalent documented workloads for relevant alternatives.

## Publication standard

Every number shown on the website or in a release must link to an artifact that
contains:

- the exact Dits commit and dependency versions;
- the command or harness revision;
- input sizes and content-generation method;
- sample count and summary statistic;
- hardware and operating system;
- known exclusions and failure cases.

Targets must be labeled **target**, simulations **simulation**, and design
estimates **estimate**. None should be rendered as a measured result.

## Performance priorities

Correctness precedes speed. Near-term engineering priorities are:

1. deterministic object identity and byte-exact recovery;
2. finish bounded-memory ingest for remaining text/MP4 paths and publish
   peak-memory evidence (large classified binary streaming is already Current);
3. useful progress and cancellation behavior;
4. representative end-to-end benchmarks with peak RSS and store-growth series;
5. competitive comparative showcase runs on a disclosed reference machine.
