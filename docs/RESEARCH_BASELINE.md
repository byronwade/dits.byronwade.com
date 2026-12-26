# DITS research baseline

**Maturity:** Experimental

Audit of 8b7ea8f4bead53a0ca7bdbda1ec1196aadc790b9 before implementation.
The working tree already reported packages/npm/bin/dits modified. Exclude it.

## Evidence inventory

The tracked tree groups product work in apps and packages, scientific history in docs,
benchmarks and CLI tests, and inactive server work in legacy. Reviewed the repository
inventory and relevant sources selectively. This is not a line-by-line certification.
STATUS (0.1.5), active-architecture, concepts and ADRs 0001/0003/0004 govern.
Local Rust CLI and libgit2 text history coexist with byte-exact binary CAS.
dits-core exposes FastCDC, streaming and BLAKE3. WASM shares the engine.
Golden test captures pre-extraction boundaries and identities for 300000 LCG bytes.
Default min/target/max are 16/64/256 KiB. Reconstruction and mutation tests
support local integrity. Neither those tests nor the browser demo prove remote
durability or perceptual equivalence. ADR 0002 is proposed. ROADMAP gates format,
scale, media and remote work. Marketing claims remain subordinate to evidence.

docs/research/technical-foundations.md surveys source identity, FACR, indexes,
failure modes (including historical failed parses) and cites Xia et al.
Git 15a8bda2 expanded local benchmarks, 973395cf refreshed artifacts, dfc46627
added a stream demo. See apps/cli/tests/benchmarks.rs, benchmarks/history.json,
log.jsonl, latest.json, comparative/{workloads,metrics,runners,test}, media fixture
and manifest. Comparative latest records d022ba3f on M2 Pro. Its method measures
store growth after edits, includes tool-dependent skips and macOS timing.
The comparative README records poor generic reuse for re-export and poor reuse
under full grading. Keep these negative results. No complete failed-run registry
or tracked notebook, external publication of DITS results or autonomous research
queue was identified. Historical measurements are not replicated by this audit.

GitHub CI/release/verify-binaries, OpenNext/Cloudflare config at HEAD, Helm and
Terraform files do not establish an operating research service. Leave them and
legacy/backend-crates alone. No changes to DITS persistent formats.

## Research gap

Test the prefix-insertion intuition in packages/dits-core/src/chunk.rs.
Count bytes in edited chunks exactly present before edit, divided by edited
length. Compare paired fixed 65536-byte blocks. This differs from store growth,
transfer cost and decoded similarity. Probe finite size and offset sensitivity,
reproduce the golden vector, then assess generalization to independently
sourced bytes. Do not assume a universal percentage. Reuse the locked Rust
engine and add only an experiment adapter, evidence ledger and bounded local
worker. Preserve prior artifacts in place.

## Supplementary index

- docs/performance/benchmarks.md ties benchmarks/latest.json to Linux Xeon
  and commit 15a8bda2. Its 32 MiB memory and streaming FastCDC cases use
  the media profile. They are distinct from the default-profile golden test.
- docs/performance/engineering-plan.md is Design. docs/reference/comparison.md
  is Historical. Neither establishes a current capacity or competitor ranking.
- Legacy dits-chunker and dits-core benchmark tests are historical paths.
  The active runner in scripts/bench/run.mjs consumes ignored tests in
  apps/cli/tests/benchmarks.rs and writes public benchmark history. Invoke
  selected tests directly to preserve those files.
- Git 5e9f0570 introduced researched foundations. Changes 54b18ee4 and
  124ca7b7 aligned subsequent documentation with implementation and ingest.
