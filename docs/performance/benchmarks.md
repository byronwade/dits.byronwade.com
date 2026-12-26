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

The latest artifact was recorded on 2026-08-04 at commit
`15a8bda241041a1c6a88f35e693404cadbf8dac9` on an Intel Xeon (`x64`, Linux)
with `rustc 1.97.1` and Node `v22.14.0`.

### Component microbenchmarks

| Component microbenchmark | Work per iteration | Result |
|---|---:|---:|
| BLAKE3 hashing | 1 MiB, 200 iterations | 6,713.14 MiB/s |
| FastCDC chunking (in-memory) | 32 MiB, 5 iterations | 1,086.61 MiB/s |
| FastCDC streaming | 32 MiB, 5 iterations | 1,102.98 MiB/s |
| SHA-256 hashing | 1 MiB, 100 iterations | 1,621.87 MiB/s |
| npm platform-key lookup | 250,000 iterations | 7,830,248 ops/s |
| npm binary-path lookup | 150,000 iterations | 1,282,234 ops/s |

### Local repository path (library API)

Deterministic 32 MiB pseudo-random binary staged through streaming FastCDC
ingest (`Repository::add` / `commit` / `checkout`), 3 iterations:

| Operation | Result |
|---|---:|
| add 32 MiB binary (streaming) | 213.21 ms avg |
| commit after 32 MiB add | 3.10 ms avg |
| checkout 32 MiB binary | 22.47 ms avg |
| add+commit+checkout 32 MiB | 238.78 ms avg |
| add 32 MiB binary throughput | 150.09 MiB/s |
| append-ish 33 MiB re-add | 42.09 ms (5 new / 428 dedup chunks) |

These are **single-machine measurements** for disclosed inputs. They do not
establish remote performance, packfile behavior, VFS latency, peak RSS bounds,
real-media fidelity, or suitability for a production workload. Numbers from the
previous Apple M2 Pro run remain in `benchmarks/history.json` for cross-machine
comparison and must not be mixed into one “Dits is X MB/s” claim.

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

Comparative store-growth workloads (requires ffmpeg; optional git-lfs/restic/borg/xdelta3):

```bash
npm run build:cli
benchmarks/comparative/media/gen-media.sh small
npm run bench:comparative
```

The benchmark harness writes machine-readable output beneath `benchmarks/`.
Review the script and raw artifact before citing a result.

## Claims that are not yet supported

Dits does not currently publish validated numbers for:

- peak RSS / bounded-memory proof across text and MP4-specialized ingest paths;
- storage growth over controlled real-media edit histories at production scale;
- real-media MP4/FACR savings or proxy-generation cost beyond comparative fixtures;
- cold versus warm cache behavior;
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
