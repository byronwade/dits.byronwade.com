# Benchmarks

This repo logs lightweight performance benchmarks as test-like runners so we can:

- Track performance changes over time
- Give the website a commit, machine, method and raw results for each measured value

## Run

From the repo root:

```bash
npm run bench
```

This runs:

- Rust ignored benchmark tests in `apps/cli/tests/benchmarks.rs`
  (in-memory FastCDC, streaming FastCDC, BLAKE3/SHA-256, and local
  add/commit/checkout timings, sparse restores and 1,000-file status scans)
- Node benchmark tests (`packages/npm`)

On Windows NTFS, `node scripts/bench/run-pack-study.mjs` measures the
experimental pack writer separately. Its [method and scope](../docs/performance/windows-durability-and-packfile-study.md)
differ from the default repository operations.

The [comparison with other tools](comparative/README.md) is separate. It needs Docker
and many hours:

```bash
npm run bench:comparative
```

## Outputs

- `benchmarks/log.jsonl` — append-only JSONL log (one benchmark result per line)
- `benchmarks/latest.json` — latest run (metadata + all results)
- `benchmarks/history.json` — rolling history used by the website
- `apps/web/public/benchmarks/latest.json` — website-consumable copy of latest run
- `apps/web/public/benchmarks/history.json` — website-consumable history copy

## Adding a benchmark

Benchmarks should print a single line in this format so the collector can find it:

```
DITS_BENCH: {"suite":"...","name":"...","metric":"...","unit":"...","value":123}
```

See the [benchmark policy](../docs/performance/benchmarks.md) for revision
and machine scope, units and interpretation of recipe-based growth. Use a
separate checkout for captures. The historical evidence in
[the insertion study](../research/evidence/README.md) has its own protocol
and must never be refreshed by a product benchmark run.
