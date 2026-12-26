# Comparative Benchmarks

Compare Dits with Git LFS, restic, borg and xdelta3 on declared workloads.
The [showcase capture](latest.json) records commit `d022ba3f` on an Apple
M2 Pro. [CI runs](ci-latest.json) have separate metadata and scope.
Interpret each value with its profile, fixture, tool, method and exclusions.

## What it measures

**Store growth** measures additional logical file bytes when a tool stores
the edited version on top of the first. Directory-based runners sum file
lengths before and after. The inputs match within each workload. The
stream and frame demos report their own byte or reuse accounting.

The generic Dits runner records both snapshots in `metrics.store_sizes`.
Each contains `repository_bytes` for the entire `.dits` directory and
`index_bytes` for its mutable staging index. Subtract the repository totals
to recover the raw signed change. An index rewrite can free more space
than the new history consumes. The runner charges growth outside the index
plus any increase in index length. A decrease outside the index fails the
measurement. For example, adding 4,547 bytes while the index shrinks by
110,195 bytes costs 4,547 additional bytes and changes the total by
−105,648 bytes. Treat `wire_bytes` here as a storage proxy. No network
transfer is measured. Earlier captures without `store_sizes` used the net
directory change. Preserve those captures and identify the method before
comparing results.

Workloads (`workloads.mjs`):

| Workload | Edit | What to check |
| --- | --- | --- |
| `reexport` | Full NLE-style re-export after a small edit | A new encode can change most bytes. |
| `metadata` | Rename or container tag | Compare stored overhead and reusable regions. |
| `facr-regrade` | Recolor a few frames | Account for the prepared frame representation. |
| `stream` | Edit two seconds of HLS | Count changed segments separately from transport overhead. |
| `trim` | Non-destructive trim | A reference can avoid a new media payload. Metadata still matters. |
| `photo` | Non-destructive photo edit | An edit log differs from a fully encoded file. |
| `grade-all` | Whole-clip grade | Retain unfavorable full rewrites as controls. |

Two extra series are produced by the **showcase** profile only:

- `cumulative` — 15 localized edits to one lossless clip; per-tool store growth over time.
- `scaling` — the same localized edit on clips of growing size; dedup % vs file size.

## Run it

From the repo root:

```bash
# 1. Build the dits binary (the comparative runners shell out to it)
npm run build:cli

# 2. Generate the deterministic test media (cached after first run)
benchmarks/comparative/media/gen-media.sh small     # CI-sized fixtures
# benchmarks/comparative/media/gen-media.sh full     # larger, for showcase

# 3a. CI profile — fast regression guard, checks the declared FACR thresholds
npm run bench:comparative

# 3b. Showcase profile — CI matrix PLUS the cumulative + scaling sweeps (slow, manual)
npm run bench:comparative:showcase

# Unit tests for the harness itself (schema / metrics / cost / runner contract)
npm run bench:comparative:test
```

## Profiles, and the footgun

| Profile | Produces | When to run |
|---------|----------|-------------|
| `ci` (`bench:comparative`) | matrix `records` only; empty `cumulative`/`scaling`; asserts FACR dedup thresholds | CI, quick local checks |
| `showcase` (`bench:comparative:showcase`) | matrix `records` **+** measured `cumulative` **+** measured `scaling` | on a reference machine; its output is what gets committed |

Both profiles write `latest.json` to **two** locations:

- `benchmarks/comparative/latest.json`
- `apps/web/public/benchmarks/comparative/latest.json` (what the website reads)

> **Footgun:** the published `latest.json` must come from a **showcase** run, because
> only showcase fills in `cumulative` and `scaling`. Running the **ci** profile and
> committing its output will blank the project-over-time (ch08) and scaling (ch09)
> charts. If you re-run benchmarks for a release, use `:showcase` and commit that.
>
> CI matrix refreshes on non-reference machines should write
> `benchmarks/comparative/ci-latest.json` (and the matching
> `apps/web/public/benchmarks/comparative/ci-latest.json` copy) and leave the
> showcase `latest.json` untouched.

## Tool requirements & graceful degradation

Needs: `ffmpeg`, the built `dits` binary, and `node`. Optional comparators: `git-lfs`,
`restic`, `borg`, `xdelta3`. A missing comparator is recorded as `available: false` and
skipped — the run never fails because a tool isn't installed, and the dits-only FACR
asserts still run. On macOS: `brew install restic borgbackup xdelta git-lfs`.

CI (`.github/workflows/ci.yml`, `benchmark` job) installs only ffmpeg + git-lfs, so the
CDC comparators are skipped there; the job still guards the harness unit tests, the
engine micro-benchmarks, and the dits FACR dedup asserts.

## Data contract

`schema.mjs` defines and validates each record (`validateRecord`). Shape:

```jsonc
{
  "workload": "facr-regrade", "workload_label": "Re-color a few frames",
  "tier": "dits", "tool": "dits-facr",
  "dataset": { "bytes": 0, "codec": "synthetic", "label": "FACR demo clip" },
  "metrics": { "stored_bytes": 0, "wire_bytes": 0, "wall_ms": 0,
               "peak_rss_bytes": null, "restore_ms": null, "dedup_pct": 98.3 },
  "derived": { "cost_storage_usd_yr": 0, "cost_egress_usd_per_1k": 0, "upload_seconds_at_line": 0 },
  "tool_version": "...", "run_timestamp": "...", "git_sha": "...",
  "machine": "...", "available": true
}
```

Cost assumptions live in `cost.mjs` (mirrored for display in
`apps/web/src/lib/bench-cost.ts`) and are shown inline on the page — no hidden math.

## Engine micro-benchmarks (separate)

The "engine throughput" section of the page is fed by a **different** harness:
`npm run bench` → `scripts/bench/run.mjs`, which runs `apps/cli/tests/benchmarks.rs`
(FastCDC / BLAKE3 / SHA-256 against the canonical engine) and writes
`benchmarks/latest.json` + `apps/web/public/benchmarks/latest.json`.

## Media

Generated once by `gen-media.sh` with deterministic ffmpeg sources, then sha256-pinned
in `media/manifest.json`. The shared `photo.png` is tracked for replay. Other generated media are ignored. Regenerate
them with the script. ffmpeg is not bit-reproducible across versions, so content-defined
chunking is sensitive to byte-identical input — hence "generate once and cache."

## Honesty guardrails

- Same machine, same inputs, same metric; tool versions + machine recorded in `meta`.
- The workloads where dits **loses** (`reexport`, `grade-all`) are shown as first-class
  content, not buried — see chapter 02 and the methodology section on the page.
- The `append` workload was deliberately dropped: at small sizes per-tool store overhead
  made CDC tools look artificially bad, and the gap was fixture-fragile (a CDC-vs-CDC
  difference is noise, not a capability). Don't re-add it without realistic media.
