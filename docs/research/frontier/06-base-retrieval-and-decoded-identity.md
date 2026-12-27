# Frontier 06: Base retrieval, canonical decoded identity, and prepared-media break-even

**Maturity:** Design

Domain monograph supporting Part II of the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md)
for [ranked investigation roadmap](../investigation-roadmap.md) Ranks 6, 9, and 10.
Subordinate to [STATUS.md](../../STATUS.md), [ADR 0002](../../adr/0002-exact-cas-semantic-media-graph.md),
[ADR 0005](../../adr/0005-verified-byte-recipes.md), and [ADR 0010](../../adr/0010-prores-dc.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

## 1. Strict four-layer identity boundary

| Layer ([ADR 0002](../../adr/0002-exact-cas-semantic-media-graph.md)) | Canonical identifier | Contract | Allowed role |
| --- | --- | --- | --- |
| **1. Source byte identity** | `BLAKE3(raw_container_bytes)` | Bit-exact equality | Immutable CAS ID (`DITSOBJ1`), `fsck`, commit truth |
| **2. Canonical decoded identity** | Profile-pinned integer planar tuple + rational `(pts, dur)` | `0 ULP` across `>= 2` independent decoders | Equivalence check; never overwrites Layer 1 |
| **3. Derived rendition** | Separate rendition `BLAKE3` + recipe/lineage edge | Lossy/prepared/proxy output | Preview/delivery cache; never source or decoded identity |
| **4. Perceptual / resemblance sketch** | Keyed Odess / CDF vector | Approximate similarity | Untrusted shortlist hint only; verified by exact replay |

## 2. Rank 6 — Keyed Odess + length-bucket + 16 B CDF hybrid (`Prototype`)

**[local]** `packages/dits-core/src/anchors.rs:17-98` indexes one base per probe (`O(M|T|)` across `M` bases). In literature, **Finesse** ([Zhang et al., USENIX FAST '19](https://www.usenix.org/conference/fast19/presentation/zhang)) loses `~18%` delta ratio under byte insertions because fixed subchunk boundaries shift **[literature]**, while `gaoya 0.2.4` unconditionally pulls `rayon` (breaking `wasm32`) and `xxhash-rust` uses `BSL-1.0` **[external]**. **Odess** ([Zou et al., IEEE ICDE '21](https://doi.org/10.1109/ICDE51399.2021.00048)) samples content-defined Gear proxies (`ρ = 1/128`, `12` affine min-hashes, `3` super-features, `48 B/object` **[modeled]**) at `5.4×` Finesse / `26.9–31.4×` N-Transform feature throughput **[literature]**.

Because uniform grades and dithered re-exports drive rolling shingle Jaccard `J -> 0` even when `RecipeV1` Kind 5 (`Residual`, requiring `target.len() == base.len()`) stays tiny, Wave 2 pairs keyed Odess with an exact-length bucket and a 16-byte quantized byte-CDF sketch (`OdessCdfSketch`, `72 B/object` in disposable local `.dits/resemblance-v1` **[modeled]**):

- **Anti-poisoning bounds:** Key proxy hashes with a local unshared 128-bit repo secret `κ` (`blake3::Hasher::new_keyed`, already in `dits-core`, reducing adversarial bucket collisions to `2^-64` per super-feature **[modeled]**), cap bucket depth at `DEPTH_CAP = 8`, and reserve metadata priors `C_0 = {path_parent, max_shared_cdc}`. **Wave-3 admission requirement:** newest-wins eviction under `DEPTH_CAP = 8` lets any authorized writer flood buckets and evict legitimate bases, so require frequency/gain-aware admission and probe rate limiting. False positives waste at most `k = 5` bounded probes and never affect integrity (`BLAKE3(replay(B*, recipe)) == BLAKE3(T)`). Zero Persistent-Format Gate applies to a local writer heuristic.
- **Wave-3 downgrade (`Adopt -> Prototype`), corrected `W_1` bound & SNR gap:** By [Vallender (1974)](https://doi.org/10.1137/1118101), subtracting two independently `u8`-rounded 16-bin CDFs doubles the rounding term: the tight error bound is **`15 + 16×15/255 = 15.9412`** byte units (not `15.47`), and shifting `c_B` by `delta/16` clips mass at `[0, 255]` boundaries. That error band is **`~4×` larger than the `W_1 <= 4` dithered residual signal** it must rank (and equal-length permutations also have `W_1 = 0`). Moreover, `fastcdc = "=3.2.1"` keeps its Gear table private (requiring a local 256-entry `u64` LUT inside `dits-core`), and `>= 90%` net gain recall on real dithered corpora remains **[modeled]**, not yet measured.

## 3. Rank 9 — Canonical decoded identity and `ADR 0002` promotion

### Verified local bugs and authority drifts (**Done-at-HEAD `1744023d`**)

- **[local] Lossy/lossless tag collision (**Done-at-HEAD `1744023d`**):** `apps/cli/src/facr/video.rs:138-150` now splits `"jxl"` into `"jxl-d1"` (Layer 3 lossy rendition, `-distance 1`) and `"jxl-lossless"` (Layer 2/3 lossless, `-distance 0`), rejecting ambiguous `"jxl"` while keeping the `.jxl` file extension; `apps/cli/src/commands/facr.rs:60` and `apps/cli/src/main.rs` list `png, webp, webp-vl, jxl-d1, jxl-lossless`.
- **[local] Timing, determinism, and master-byte gaps (`facr/video.rs:219-251`, `facr/photo.rs:24-39,134-190`):** *Still open:* `ingest_video` omits `-threads 1`, `-fps_mode passthrough`, `-pix_fmt`, and `+bitexact`, hardcodes `timescale = 1, pts = i`, and discards raw master container bytes; `PhotoEdit` serializes `f32` and runs host `ffmpeg -vf` float filters with no cross-CPU bit-exact contract; `facr/mod.rs:10-11` cites a missing spec file.
- **[local] `ADR 0002` header drift (**Done-at-HEAD `1744023d`**):** `docs/adr/0002-exact-cas-semantic-media-graph.md:3-7` now reports `**Maturity:** Design` matching `- **Status:** Proposed`.

### Codec determinism boundary and `ClipManifest` v2 (`Prototype`, ADR-gated)

| Format / pipeline | Standard | Cross-decoder drift **[literature]** | Eligible for `0 ULP` decoded tuple? | Required Dits boundary |
| --- | --- | --- | --- | --- |
| **H.264 / AVC** | [ITU-T H.264 §8.5](https://www.itu.int/rec/T-REC-H.264) | `0 ULP` in native planar YCbCr | **Yes** (no implicit `swscale`) | `FFmpeg` vs. independent `openh264`/`JM` harness |
| **H.265 / HEVC** | [ITU-T H.265 §8.5–8.6](https://www.itu.int/rec/T-REC-H.265) | `0 ULP` in native planar YCbCr | **Yes** (subset tested locally) | External `libde265` (**`LGPL-3.0-or-later`** C++!) — harness only |
| **AV1** | [AOMedia AV1 v1.0.0](https://aomediacodec.github.io/av1-spec/av1-spec.pdf) | `0 ULP` if `apply_grain` pinned | **Yes** (`0` vs. `1` distinct profiles) | External `rav1d 1.1.0` (`BSD-2-Clause`, `MSRV 1.79`) — harness only |
| **Lossless image/audio** | PNG, WebP-L, JXL `d=0`, FLAC, PCM | `0 ULP` | **Yes** | Split `"jxl-lossless"` from `"jxl-d1"` |
| **Apple ProRes** | [SMPTE RDD 36:2015](https://doi.org/10.5594/SMPTE.RDD36.2015) | `±1–3` LSB (10/12-bit IDCT) | **No** | Layer 1 exact CAS + [ADR 0010](../../adr/0010-prores-dc.md) DC recipes |
| **Baseline JPEG** | [ITU-T T.81](https://www.itu.int/rec/T-REC-T.81) / [T.83](https://www.itu.int/rec/T-REC-T.83) | `±1–4` LSB IDCT/chroma | **No** (RGB) | Layer 1 CAS or pre-IDCT quantized DCT grid |
| **Opus / resamplers** | [RFC 6716](https://www.rfc-editor.org/rfc/rfc6716) | SNR tolerance (`opus_compare`) | **No** | Stream-copy compressed `AudioTrack` |
| **OCIO v2 / ACES 2.0 / MaterialX** | [OCIO](https://opencolorio.readthedocs.io/en/latest/guides/developers/processors.html) / [ST 2136](https://doi.org/10.5594/SMPTE.ST2136.2023) / [OpenPBR](https://academysoftwarefoundation.github.io/OpenPBR/) | CPU vs. GPU `10^-5..10^-3` | **No** (rendered pixels) | Layer 4 semantic DAG: null-context `getCacheID(None)`, ACES URN, LUT `BLAKE3` |

*License warning caught in Wave 3:* `libde265 0.2.0` carries `MIT OR Apache-2.0` on its Rust wrapper, but the linked native C++ `libde265` library (`strukturag/libde265`) is **`LGPL-3.0-or-later`** **[external]**. Never link `libde265` or `rav1d` (`BSD-2-Clause`) into product binaries.

Candidate `ClipManifest` v2 adopts [SMPTE ST 2067-2](https://doi.org/10.5594/SMPTE.ST2067-2.2020) / [ST 2067-3](https://doi.org/10.5594/SMPTE.ST2067-3.2020) parity: immutable `master.blake3` (`PKL`), reduced rational `(edit_rate_num, edit_rate_den, intrinsic_duration, entry_point, source_duration)` (`CPL`), pinned `decode_profile` (`pix_fmt`, colorimetry, `apply_grain`), and deterministic integer `dits-core` `PhotoEdit` ops (`Crop`, `Rotate`, Q16 `Exposure`/`Contrast`/`Saturation`, keeping Kelvin WB as Layer 4 hint unless explicit RGB gains are pinned). Promotion requires all six `AGENTS.md` persistent-format gates.

## 4. Rank 10 — Prepared-media amortization and per-GOP display banks (`Prototype`)

Under an equal-fidelity lossless contract (`P_asset = η · S_out`, local index `I_idx`, baseline growth `b_i`, prepared growth `g_i`), break-even is `k* = floor((η·S_out + I_idx) / (b - g)) + 1` **[modeled]**:

- **Global controls (lossless HEVC, `GOP = 12`):** `k* = 2` (interleaved/GOP-shared, `η ≈ 1.05–1.15`) and `k* = 3` (intra-shared, `η ≈ 1.95`); mixed stream with `75%` full rewrites crosses at `E[k*] = 5 <= 8` **[modeled]**.
- **Never breaks even (`k* = ∞`):** 1-shot cold pulls (`η > 1`), pure full rewrites (`Δs = 0`), and FACR WebP re-encoding of already-intra ProRes/DNxHR masters (**`1.43×` cumulative loss at 32 edits** **[modeled]**).
- **Per-GOP (`K`-GOP) tail display bank (`Prototype`, ADR-gated):** `packages/dits-core/src/quantize/shared.rs:48-150` places one global `12`-slot display bank at EOF (`2.4 KiB` on 10 min 4K10b), causing `2F - 1` full-file seeks without `--linear-hevc` and refusing keyframes (`prepare_hevc.rs:233`). Placing a `12`-slot bank after each closed GOP (`K = 1`) stores `F · w` display bytes (`2.88 MB` on 10 min 4K10b, **`1,200×` larger bank** but still `0.576%` of `500 MB`, keeping `k* = 2` **[modeled]**), bounds seek distance to `<= 12` frames, and enables per-GOP temporal grades or single-GOP `Assembly` splices.
- **Wave-3 frame-cap & seek corrections:** `packages/dits-core/src/quantize/shared.rs:143` hard-caps `hidden.len() <= MAX_BLOCKS / 2 = 524,288` frames (**`6.07 h` @ 24 fps**) — **`5.26×` lower** than `MAX_MOOV`'s `~2.76M` (`31.9 h`) estimate. Intra-GOP `co64` offsets remain non-monotonic (`2F - 1` seeks total, only distance-bounded), so strict forward-only demuxers still need `--linear-hevc` or a `<= 1`-GOP ring buffer.

## 5. Summary verdicts (Frontier 06)

| Item | ADR gate | Crate / license / MSRV | Verdict |
| --- | --- | --- | --- |
| Split `facr/video.rs` `"jxl"` -> `"jxl-d1"` / `"jxl-lossless"` + `commands/facr.rs` + `ADR 0002` header | Bugfix / docs | Native CLI | **Done-at-HEAD (`1744023d`)** |
| Keyed Odess + `len` + `16 B` CDF hybrid (`W_1 <= 15.9412`, `DEPTH_CAP = 8`, gain-aware admission) | None (local heuristic) | Zero new deps (`fastcdc =3.2.1`, `blake3 1.8.5`) | **Prototype** *(downgraded; `W_1` band `~4×` signal)* |
| `ClipManifest` v2 (`ST 2067` rational PTS + `master.blake3` + integer `PhotoEdit`) | Required (ADR 0002) | External test only: `rav1d` (`BSD-2`), `libde265` (`LGPL-3.0` C++) | **Prototype** |
| Per-GOP (`K`-GOP) tail display bank (`shared.rs` mode) | Required | Native `dits-core` (`weighted.rs`) | **Prototype** |

## Primary sources

- [Zhang et al., *Finesse*, USENIX FAST '19](https://www.usenix.org/conference/fast19/presentation/zhang) · [Zou et al., *Odess*, IEEE ICDE '21](https://doi.org/10.1109/ICDE51399.2021.00048) · [Vallender (1974)](https://doi.org/10.1137/1118101)
- [ITU-T H.264](https://www.itu.int/rec/T-REC-H.264) · [ITU-T H.265](https://www.itu.int/rec/T-REC-H.265) · [AOMedia AV1 v1.0.0](https://aomediacodec.github.io/av1-spec/av1-spec.pdf) · [SMPTE RDD 36:2015](https://doi.org/10.5594/SMPTE.RDD36.2015) · [ITU-T T.81](https://www.itu.int/rec/T-REC-T.81) · [RFC 6716](https://www.rfc-editor.org/rfc/rfc6716)
- [SMPTE ST 2067-2:2020](https://doi.org/10.5594/SMPTE.ST2067-2.2020) · [ST 2067-3:2020](https://doi.org/10.5594/SMPTE.ST2067-3.2020) · [OpenColorIO v2](https://opencolorio.readthedocs.io/en/latest/guides/developers/processors.html) · [SMPTE ST 2136:2023](https://doi.org/10.5594/SMPTE.ST2136.2023) · [OpenPBR](https://academysoftwarefoundation.github.io/OpenPBR/)
- External harnesses & crates: [`strukturag/libde265`](https://github.com/strukturag/libde265) · [`memorysafety/rav1d`](https://github.com/memorysafety/rav1d) · [`rav1d`](https://crates.io/crates/rav1d/1.1.0) · [`libde265`](https://crates.io/crates/libde265/0.2.0) · [`gaoya`](https://crates.io/crates/gaoya/0.2.4) · [`xxhash-rust`](https://crates.io/crates/xxhash-rust/0.8.21)
