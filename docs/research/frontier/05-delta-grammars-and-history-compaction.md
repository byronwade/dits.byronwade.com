# Frontier 05: Delta grammars, residual entropy, base-DAG compaction, and incremental verification

**Maturity:** Design

Domain monograph supporting Part II of the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md)
for [ranked investigation roadmap](../investigation-roadmap.md) Ranks 2, 3, 4, and 7.
Subordinate to [STATUS.md](../../STATUS.md), [ADR 0005](../../adr/0005-verified-byte-recipes.md),
[ADR 0008](../../adr/0008-local-verification-trees.md), and
[ADR 0009](../../adr/0009-conditional-residuals.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

Source byte identity (unkeyed BLAKE3 over exact archived bytes), canonical decoded identity,
derived renditions, and perceptual similarity remain strictly distinct throughout.

## 1. Local baseline and corrected defects

- **[local]** *Module clarification:* the [ADR 0009](../../adr/0009-conditional-residuals.md) rANS coder lives in `packages/dits-core/src/residual.rs`, not `packages/dits-core/src/entropy.rs` (which implements [ADR 0013](../../adr/0013-escaped-prefix.md) FF/00-escaped bit `Prefix` splicing).
- **[local]** *ADR 0005 drift (**Done-at-HEAD `1744023d`**):* [ADR 0005](../../adr/0005-verified-byte-recipes.md) Kind 3 table now includes assembly Piece tags `4` (`Column`, [ADR 0011](../../adr/0011-record-fields.md)), `5` (`Prefix`, [ADR 0013](../../adr/0013-escaped-prefix.md)), and `6` (`Reverse`, [ADR 0014](../../adr/0014-record-reversal.md)), matching `recipe.rs` and `peer.rs` reader generations 8–10.
- **[local]** *Depth/compaction asymmetry:* `apps/cli/src/store/delta.rs:55` stops chaining at `map.depth() + 1 < MAX_DEPTH` (11) and compacts via `shorten()` at `depth >= 3` (`:108-109`), whereas `apps/cli/src/store/recipe.rs:978` compacts at `depth >= 4`, `:112` checks `steps.len() >= MAX_DEPTH` for `Blocks` vs `:200` `steps.len() > MAX_DEPTH` for ordinary chunks.
- **[local]** *`residual.rs` Wave-3 correction (**Done-at-HEAD `1744023d`**):*
  - `apps/cli/src/store/residual.rs` now reads `residual::SAMPLE_WINDOW` (`24 KiB`) matching `packages/dits-core/src/residual.rs` (`SAMPLE_SLICE = 8192`, `select()` sampling **3 non-overlapping `8 KiB` slices (`[0..8K]`, `[12K..20K]`, `[24K..32K]`) = `24 KiB` used (`75%` used, `25%` skipped)** — not "75% ignored," avoiding scanning `[0..8K]` three identical times).
  - `apps/cli/src/store/residual.rs` keeps returning `directory` so `apps/cli/src/store/delta.rs` adds only the recipe root size (returning total `cost` would double-count all residual payload bytes in `AddResult.new_bytes`).
  - `decode_with_scratch` reuses a caller-owned `64 KiB` `lookup` buffer inside `Residuals` with zero wire change (standalone `decode()` still allocates a one-shot `64 KiB` LUT outside `Residuals`).

## 2. Rank 2 — Optimal exact delta parsing (`RecipeV1` Kind 3 vs. VCDIFF)

`RecipeV1` Kind 3 (`Assembly`) charges `55 + |path|` B header (`Kind 2` `Edit`: `72 + |path|` B), `Copy{at,len}` = `1 + leb(at) + leb(len)` B, `Literal(d)` = `1 + leb(|d|) + |d|` B, and `Fill{v,len}` = `2 + leb(len)` B (`packages/dits-core/src/recipe.rs:486-565`). Unlike Zopfli (iterative LZ77+Huffman), `RecipeV1` has **strictly additive LEB128 token costs** with no outer entropy layer, so a single forward DAG shortest-path DP (`D[0]=0`, state split across `{Copy, Literal, Fill}` for mandatory adjacency merges) is exact when `MAX_PIECES = 65,536` and `MAX_LITERAL = 8 MiB` do not bind — **with zero ADR or wire change**.

Three encoder limits weaken `assemble::infer` (`packages/dits-core/src/assemble.rs:13-16,268-405`): `MATCH = 24`, `stride = base.len().div_ceil(1<<20).max(16)`, and 2-way bucket overwrites. On structured `4,096 B` edits (`|path| = 5`, Kind 3 header `60 B` vs. RFC 3284 VCDIFF `17 B` base framing **[literature]**, exact LEB128 accounting after Wave-3 correction):

| Structured `<= 4 KiB` edit (`base = 4,096 B`) | Greedy `infer` / `Edit` **[modeled]** | Exact DP Kind 3 **[modeled]** | VCDIFF raw / cached **[modeled]** | Zero-ADR DP gap closure |
| --- | ---: | ---: | ---: | ---: |
| **S1.** Header patch (`16 B` at offset `0`) | `82 B` (`K2: 96`) | `82 B` | `37 B` / `37 B` | `0.0%` (`60 B` header dominates) |
| **S2.** Shifted table (`+16 B` insert at `200`) | `87 B` (`K2: 97`) | `87 B` | `41 B` / `41 B` | `0.0%` (single match `>= 39 B`) |
| **S3.** Scatter (`16×4 B` edits, `252 B` gaps) | `235 B` (`K2: 204`) | `235 B` | `177 B` / `161 B` | `0.0%` (all gaps hit anchors) |
| **S3b.** Dense scatter (`146×(4B + 24B gap)`, phase 0) | `3,481 B` (`37` hits via `gcd(28,16)=4`; `K2: 1,099`) | `1,515 B` | `1,342 B` / `1,196 B` | **`91.9%` / `86.0%`** |
| **S3c.** Sub-24 B scatter (`170×(4B + 20B gap)`) | `4,096 B` (raw; `0` hits; `K2: ~1,267`) | `1,754 B` | `1,566 B` / `1,396 B` | **`92.6%` / `86.7%`** *(vs. K3 raw)* |
| **S4.** Run insertion (`+512 B` `0xAA` at `2048`) | `73 B` (`K2: 594`) | `73 B` | `28 B` / `28 B` | `0.0%` (`Fill` already optimal) |
| **S5.** Repeated target motif (`8×256 B` new motif) | `2,115 B` | `2,115 B` | `286 B` / `286 B` | `0.0%` (no target self-copy) |

*Wave-3 baseline correction (`min(K2, K3)`):* Both `S3b` and `S3c` are **same-size** edits that production (`delta.rs`) already routes to Kind 2 (`aligned_delta`), where Kind 2 (`1,099 B` on `S3b`; `~1,267 B` **[modeled]** on `S3c`) **beats** both Kind 3 DP (`1,515 B` / `1,754 B`) and VCDIFF (`1,196 B` / `1,396 B`). Gap closure against `min(K2, K3)` is therefore negative on those two rows. Genuine Kind 3 DP value exists only on *length-changing* dense scatter edits — verified empirically by `dense_scatter_same_size_vs_length_changing_baselines` in `packages/dits-core/tests/assemble.rs`.

*Note on phase sensitivity:* A `+1 B` phase shift on `S3b` drops greedy `infer` from `37` anchor hits to `0` (`4,096 B` raw), while exact Kind 3 DP remains `1,515 B`. Exact `D[j, k]` cardinality expansion is infeasible on large inputs; use **Lagrangian relaxation** over `cost(e) + λ·1_piece + μ·lit(e)` (bounded binary search; Ferragina, Nitto & Venturini [`arXiv:0906.4692`](https://arxiv.org/abs/0906.4692)) and fall back to greedy `infer` if constraints remain unsatisfied. Cap DP on `wasm32` at `N <= 1 MiB` (`48 B/byte` = `48 MiB` peak) or sliding `64 KiB` windows.

- **Verdicts:** Encoder-only Kind 3 DP = **`Prototype`** (narrow win on `16–38 B` dense scatter edits; benchmark RAM/speed first). New RFC 3284 VCDIFF ([RFC 3284](https://datatracker.ietf.org/doc/html/rfc3284)) or Zstd `--patch-from` ([RFC 8878](https://datatracker.ietf.org/doc/html/rfc8878)) `Recipe` kind = **`Defer`** (`oxidelta 0.1.4` requires `MSRV 1.90 > 1.89` **[external]**; Zstd needs full `Window_Size` RAM and hurts `4 MiB` cold seeking; `bsdiff` requires `max(17n, 9n+m)` encode RAM **[literature]**).

## 3. Rank 3 — Re-encode structural survival and entropy coding

- **rANS vs. tANS/FSE:** At `M = 2^16`, `packages/dits-core/src/residual.rs` operates within `< 0.001` bits/symbol of order-0 entropy **[modeled]**. Replacing rANS with `tANS`/FSE (`tableLog = 10..12`, [Duda `arXiv:1311.2540`](https://arxiv.org/abs/1311.2540)) degrades tail precision on `99.99%`-zero residuals (`1/4096` minimum probability **[modeled]**). **`fse-rs 0.1.0` is hard-rejected** (`AGPL-3.0-or-later`, `MSRV 1.100` **[external]**).
- **Where residual entropy actually sits (`DITSERR` v2, `Prototype`):** Byte-order-0 + 1D lag `k ∈ {0..32}` misses 10/12/16-bit LE sample carries and 2D row strides. A candidate ADR-gated `DITSERR\x02` (`prefilter`, `row_stride`, optional 4-way interleaved rANS per [`ryg_rans`](https://github.com/rygorous/ryg_rans)) must first demonstrate net wins on a 12-clip fresh re-encode holdout, because fresh lossy re-encodes collapse byte survival rapidly across quantizer shifts (`ΔQP >= 1`), GOP restructures, chroma subsampling changes, and rate-control drift **[literature]**.
- **Coefficient-domain JPEG repacking (`Defer`):** Dropbox `Lepton` (`~22%` **[external]**), Google `Brunsli`, and JPEG XL `jbrd` (`~20%` **[external]**) preserve exact JPEG bytes **only within a single encode lineage** — never across two independent lossy re-encodes. Crate traps verified live via `cargo info`:
  - `lepton_jpeg 0.5.8` (`Apache-2.0`-only, `MSRV 1.89`) fits MSRV — **not dual `Apache-2.0 OR MIT`**, so shipping it in `apps/cli` requires a license-policy decision / `cargo deny` allow-list — whereas **`lepton_jpeg 0.5.9` jumped to `MSRV 1.99.1`** (fails workspace `1.89` and `rustc 1.91.1`).
  - `jxl-oxide 0.12.6` + `jxl-jbr 0.2.1` (`MIT OR Apache-2.0`, `MSRV unknown`, disable default `rayon` for `wasm32`) require parity checks against `libjxl` on progressive/custom DHT/DQT JPEGs.

## 4. Ranks 4 & 7 — Single-pass incremental verification and base-DAG compaction

### Fixing `Check::Indexed` (**Done-at-HEAD `1744023d`**) and `DTSB3DL` roll-up behavior (`Prototype`)

- **[local]** *Single-pass `Proof::open_and_eval` (**Done-at-HEAD `1744023d`**):* `apps/cli/src/store/recipe.rs:960-996` replaced the redundant `Proof::open` + `index.compute` calls with `Proof::open_and_eval(self, source, edit)` so each old leaf is authenticated once and updated in RAM before `verify_and_cache`, structurally reducing payload reads from `3.0 L(U)` toward **`2.0 L(U)`** **[modeled]** (not yet microbenchmarked).
- **[local]** *`Strided` split-word handling (**Done-at-HEAD `1744023d`**):* `Strided::apply` (`packages/dits-core/src/strided.rs:91-97`) was already fail-closed (`Err("partial strided lighting sample")`), not an integrity leak. `Plan::new` (`packages/dits-core/src/range_index.rs:183`) intentionally keeps unaligned `Strided` to preserve the odd-start 10-bit Y4M `--indexed` contract (`apps/cli/tests/lighting.rs:197`), while `1744023d` added `±1 B` `Strided::cover` widening inside `Proof::open_and_eval` plus the 4 MiB split-word regression test `indexed_open_and_eval_handles_split_strided_word_across_leaf_boundary` in `apps/cli/tests/store/indexed.rs`.
- **[local]** *Wave-3 correction on the `256 MiB` roll-up cliff:* `apps/cli/src/store/range_index.rs:196,236-241` checks the **parent's** `cache.overlays.len() >= MAX_NODES (98,304)` *before* inserting the new edit. At `16 TiB` (`h = 22`), each disjoint `u = 4,096` edit touches `<= 49,150` slots: Edit 1 (`0 -> 49,150`), Edit 2 (`49,150 -> 98,300`), Edit 3 (`98,300 < 98,304` — writes overlay #3), and **Edit 4** (`147,450 >= 98,304`) triggers the `256 MiB` `DTSB3IX` rewrite (**4th edit, not 3rd**). Replacing the 12-overlay linear chain with a persistent path-copying Merkle cache (`verification-v2`, local [ADR 0008](../../adr/0008-local-verification-trees.md) update, **`Prototype`**) bounds metadata to `O(|U| log n)` (`~808 B` for `u = 1` at `16 TiB` **[modeled]**) with no roll-up cliff. Track metadata bytes separately from `B_payload <= 2 L(U)`.

### Base-DAG compaction under real replay semantics (`Prototype`)

Unconstrained optimal single-parent selection (Tarjan 1977 [`10.1002/net.3230070103`](https://doi.org/10.1002/net.3230070103)) ignores hop limits (`depth <= 12`) and cold-restore budgets (`<= 2 S(v)`). Hop-constrained MST is NP-hard for `H >= 2` (Gouveia 1995 [`10.1016/0305-0548(94)00074-I`](https://doi.org/10.1016/0305-0548(94)00074-I)). Model Dits's **bimodal** replay cost directly: consecutive fusable `History` edits (`apps/cli/src/store/recipe.rs:178-193,453-478`) read `1× S(root)` + recipe bytes, while unfused hops (`Assembly`, `Residual`, length-changing `Edit`, unaligned `bits > 8` `Strided`) add predecessor reads. On small histories (`R <= 32`, `<= 992` edges), a layered-graph ILP enforces `depth <= 12` and `r_v <= 2 S(v)` exactly **[modeled]**; Subversion-style [`skip-deltas`](https://svn.apache.org/repos/asf/subversion/trunk/notes/skip-deltas) (`~2×` overhead, `ceil(log2 32) = 5 <= 12` **[literature]**) offer an online polynomial approximation emitting only existing `RecipeV1` edges (zero Persistent-Format Gate), **but keep `<= 2×` cold restore only inside the fusable aligned-`Edit` subset** (unfused hops read up to `ceil(log2 R) * S(v) > 2 S(v)`) and pin skip-bases against future destructive GC (`#38`), keeping them **`Prototype`**.

## 5. Summary verdicts (Frontier 05)

| Item | ADR gate | Crate / license / MSRV | Verdict |
| --- | --- | --- | --- |
| `residual.rs` scratch LUT reuse + `24 KiB` pre-screen (keep `directory` return!) | None | Native `dits-core` / CLI | **Done-at-HEAD (`1744023d`)** |
| `Check::Indexed` `Proof::open_and_eval` + `±1 B` `Strided::cover` boundary test | None | Native `dits-core` / CLI | **Done-at-HEAD (`1744023d`)** |
| Encoder-only Kind 3 DP (Lagrangian caps, `<= 1 MiB` WASM cap; length-changing vs `min(K2, K3)`) | None | Native `dits-core` | **Prototype** |
| `DITSERR` v2 (2D/signed prediction or 4-way rANS) | Required | Native `dits-core` | **Prototype** |
| Persistent path-copying Merkle cache (`verification-v2`) | Local ADR 0008 | Native `blake3 1.8.5` | **Prototype** |
| Layered-graph ILP (`R=32`) / `History`-aware skip-deltas | None | Native CLI | **Prototype** |
| VCDIFF RFC 3284 (`oxidelta 0.1.4`, MSRV `1.90`) / Zstd `--patch-from` (`ruzstd 0.9.1`) | Required | `MIT` | **Defer** |
| `lepton_jpeg` (`0.5.8` pinned; `0.5.9`=`1.99.1`) / `jxl-oxide` (`jbrd`) sidecar | Required | `Apache-2.0` / `MIT OR Apache-2.0` | **Defer** |
| `fse-rs 0.1.0` / FSE replacing `M=2^16` rANS | Required | `AGPL-3.0-or-later`, MSRV `1.100` | **Reject** |

## Primary sources

- [RFC 3284 (VCDIFF)](https://datatracker.ietf.org/doc/html/rfc3284) · [RFC 8878 (Zstd)](https://datatracker.ietf.org/doc/html/rfc8878) · [Ferragina, Nitto & Venturini (`arXiv:0906.4692`)](https://arxiv.org/abs/0906.4692)
- [Duda (`arXiv:1311.2540`)](https://arxiv.org/abs/1311.2540) · [`ryg_rans`](https://github.com/rygorous/ryg_rans) · [`microsoft/lepton_jpeg_rust`](https://github.com/microsoft/lepton_jpeg_rust) · [`tirr-c/jxl-oxide`](https://github.com/tirr-c/jxl-oxide)
- [Tarjan (1977)](https://doi.org/10.1002/net.3230070103) · [Gouveia (1995)](https://doi.org/10.1016/0305-0548(94)00074-I) · [Subversion `skip-deltas`](https://svn.apache.org/repos/asf/subversion/trunk/notes/skip-deltas) · [BLAKE3 specification](https://github.com/BLAKE3-team/BLAKE3-specs/blob/master/blake3.pdf)
- Crates (`cargo info`): [`oxidelta`](https://crates.io/crates/oxidelta/0.1.4) · [`ruzstd`](https://crates.io/crates/ruzstd/0.9.1) · [`lepton_jpeg 0.5.8`](https://crates.io/crates/lepton_jpeg/0.5.8) · [`lepton_jpeg 0.5.9`](https://crates.io/crates/lepton_jpeg/0.5.9) · [`jxl-oxide`](https://crates.io/crates/jxl-oxide/0.12.6) · [`jxl-jbr`](https://crates.io/crates/jxl-jbr/0.2.1)
