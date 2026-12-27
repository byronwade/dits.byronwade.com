# Frontier 03: Media containers, OpenUSD/EXR structure, C2PA provenance, and encrypted CAS

**Maturity:** Design

Domain monograph supporting the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md)
for GitHub issue [`#40`](https://github.com/byronwade/dits.byronwade.com/issues/40)
(Milestone 3 semantic media graph, OTIO, and C2PA bindings) and security hygiene.
Subordinate to [STATUS.md](../../STATUS.md), [ADR 0002](../../adr/0002-exact-cas-semantic-media-graph.md),
and [ADR 0005](../../adr/0005-verified-byte-recipes.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

## 1. Strict four-layer identity boundary

Per `AGENTS.md` and `ROADMAP.md` Milestone 3, Dits keeps four concepts distinct:

1. **Exact byte identity:** `BLAKE3-256` over imported master bytes or exported rendition bytes.
2. **Container structural anchors:** deterministic cut-point hints inside ISOBMFF, OpenEXR, or USDC headers (zero pixel decode; exact byte reconstruction).
3. **Canonical decoded identity:** versioned decoder/profile, pixel/audio layout, bit depth, color space, orientation, alpha, and timing.
4. **Perceptual candidate index:** advisory similarity proposals only; false matches may never alter reconstruction correctness.

**ADR drift note **[local]**:** `peer.rs:18` and [STATUS.md](../../STATUS.md) report recipe generation `10`, while [ADR 0005](../../adr/0005-verified-byte-recipes.md) enumerates generations `1–7`. Generations `8–10` are documented in [ADR 0011](../../adr/0011-record-fields.md), [ADR 0013](../../adr/0013-escaped-prefix.md), and [ADR 0014](../../adr/0014-record-reversal.md); cross-link them in ADR 0005.

## 2. Container structural anchors and license/supply-chain audit

All structural-anchor parsers must live in pure Rust (`#![forbid(unsafe_code)]`, checked `u64` math, `MAX_STRUCTURE_BYTES = 64 MiB` matching `apps/cli/src/store/mp4_layout.rs:26`), falling back silently to the inner CDC profile on parse failure or limit breach.

| Container / Crate | Version / License / MSRV (`cargo info`) | Findings | Dits verdict |
| --- | --- | --- | --- |
| **ISOBMFF in-house** (`apps/cli/src/mp4/`) | Apache-2.0 (repo-owned) | Today `parser.rs:35` rejects fragmented `moof` and ignores `stss`/`stsc`/`stsz`. Extend in-house for IDR `stss`, all-intra `stsz`, and fragmented `moof`/`trun` sync-flag anchors. | **Prototype** (single MP4 parser per `AGENTS.md`) |
| `mp4-atom` | `0.18.0` · `MIT OR Apache-2.0` · MSRV `1.88` ([docs.rs](https://docs.rs/mp4-atom/0.18.0/mp4_atom/)) | Supports `stss`/`moof`/`trun`, but duplicates Dits's existing `mp4_layout.rs` parser. | **Reject** |
| `mp4parse` | `0.17.0` · **`MPL-2.0`** ([docs.rs](https://docs.rs/mp4parse/0.17.0/mp4parse/)) | File-level copyleft unsuitable for Apache-2.0 core. | **Reject** |
| **OpenEXR** (`exr` oracle only) | `1.74.3` · `BSD-3-Clause` · MSRV `1.83` ([docs.rs](https://docs.rs/exr/1.74.3/exr/), [layout](https://openexr.com/en/latest/OpenEXRFileLayout.html)) | Header + `u64` scanline/tile chunk-offset table (`magic 0x76 0x2f 0x31 0x01`) yields spatial/block cut points without decoding pixels; avoid `exr` runtime dep (`rayon-core`). | **Defer** (Milestone 6; ~120-line clean-room reader, `exr` test oracle) |
| **OpenUSD Crate** (`PXR-USDC`) | `openusd 0.9.0` · MIT + **Tomorrow OSTL 1.0** in `core_schemas.rs` · MSRV `1.96` ([docs.rs](https://docs.rs/openusd/0.9.0/openusd/)) | Upstream [`crateFile.h`](https://raw.githubusercontent.com/PixarAnimationStudios/OpenUSD/0b18ad3f840c24eb25e16b795a5b0821cf05126e/pxr/usd/usd/crateFile.h) defines an **`88 B`** bootstrap (`8 ident + 8 version + 8 tocOffset + 64 reserved`) and `n × 32 B` TOC for 6 sections (`TOKENS`, `STRINGS`, `FIELDS`, `FIELDSETS`, `PATHS`, `SPECS`); `openusd 0.9.0` declares only `8` reserved bytes (`32 B` struct). Cut points require **zero LZ4 decode**. | **Defer** (Milestone 6; ~150-line clean-room slicer; **verify endianness on a real `.usdc` fixture** before shipping) |
| `smpte-mxf` / `smpte-klv` | `0.6.0` · `MIT` · MSRV `1.89` ([docs.rs](https://docs.rs/smpte-mxf/0.6.0/smpte_mxf/)) | KLV partition packs isolate header/timecode edits; **supply-chain risk:** listed GitHub URL returned `404` on 2026-12-27. | **Defer** (keep out of core) |

Lossless mezzanine formats noted for future monitoring only: `oxideav-ffv1` (IETF [RFC 9043](https://datatracker.ietf.org/doc/html/rfc9043)) and `jxl-oxide` (decoder-only JPEG XL).

## 3. OpenTimelineIO round-trip mapping (`Prototype`, `#40`)

**[local]** Two partial OTIO importers already exist (`apps/cli/src/facr/otio.rs`, `apps/cli/src/stream/otio.rs`), both silently dropping non-first tracks, gaps, transitions, and effects while rounding `RationalTime.value` without preserving `rate`. `ROADMAP.md` Milestone 3 requires faithful round-trip of supported constructs and explicit reporting of unsupported ones ([OTIO spec](https://opentimelineio.readthedocs.io/en/latest/tutorials/otio-file-format-specification.html)).

| OTIO schema | Canonical Dits mapping | Wave-3 precision & diagnostic rule |
| --- | --- | --- |
| `Timeline.1` / `Stack.1` / `Track.1` | Preserve ordered multi-track hierarchy and opaque `metadata` extensions | Never silently drop non-Video/Audio tracks, nested stacks, `enabled: false`, or unknown metadata; emit `Diagnostic::Unsupported` |
| `Clip.1` (`ExternalReference.1`) | `trim` slices `[start, start+dur)` from immutable source asset ID; `reorder` re-references clips with zero copied sample bytes | Flag `MissingReference`, `GeneratorReference`, and `ImageSequenceReference` explicitly |
| `RationalTime.1` / `TimeRange.1` | Store **both** exact rational `{ num: i128, den: u64 }` **and** original `f64` IEEE-754 bits | Wave-3 fix: snapping `29.97` to `30000/1001` does not round-trip to original `f64` bits; reject `rate <= 0` and negative spans; report LCM rounding residuals |
| `Gap.1` / `Transition.1` / `Effect.1` / `Marker.1` | Retain verbatim in round-trip envelope with `reason: "passthrough_only"` | Rendered outputs remain separate derived **Rendition** objects, never claimed byte-identical to source frames |

## 4. C2PA v2.1 detached sidecars (`Prototype`, `#40`)

- **Reconciling `c2pa.hash.bmff.v3` with `mp4_layout.rs`:** Under [C2PA v2.1](https://spec.c2pa.org/specifications/specifications/2.1/), `c2pa.hash.bmff.v3` hashes non-excluded root boxes with absolute file offsets (`offset_be64 || box_bytes`) plus optional Merkle-tree `/mdat` exclusions. Any `moov` move, `MdatHeader` encoding change, or `uuid` box rewrite silently invalidates embedded signatures. **Rule:** retain embedded `uuid` boxes and exact `MdatHeader` forms verbatim, store Dits-authored manifests as **detached `.c2pa` CAS sidecars**, and re-validate signatures after every reconstruction.
- **Hard binding vs. custom assertion (Wave-3 M1):** C2PA v2.1 hard bindings permit SHA-256 / SHA-384 / SHA-512 only — third-party validators **ignore** unknown custom assertions. Pair standard SHA-256 `c2pa.hash.data`/`bmff.v3` hard bindings with informational CBOR `com.dits.digest` (`{ content_blake3, manifest_blake3, commit_blake3, format_gen }`).
- **Independent 3-tuple status** (never collapse signature trust into byte identity):
  `(cas_integrity: VerifiedBlake3 | Mismatch | Missing | Unchecked, c2pa_sig_status: Absent | Invalid | SelfSignedUntrusted | PrivatePinned | TrustListAnchored, c2pa_ingredient_status: None | Valid | DetachedMissing | HashMismatch | ChainBroken)`.
- **Crate & build audit:** `c2pa 0.90.23` (already in `Cargo.lock`, `MIT OR Apache-2.0`, `MSRV 1.88`) builds on local `rustc 1.91.1`; latest `0.92.10` lists `MSRV 1.96.0` (unverified locally). Defaults `[openssl, default_http]` fail `wasm32` and pull C OpenSSL; use `default-features = false, features = ["rust_native_crypto"]` behind an optional **native-only** Cargo feature in `apps/cli` (never in `dits-core` or `dits-wasm`).

## 5. Security hygiene (`Adopt`) and Encrypted CAS v2 blueprint (`Defer`)

### Immediate `Adopt`: delete cleartext `keys.cache`

**[local]** In the disabled encryption experiment (`apps/cli/src/security/keystore.rs:330-356`), dead-code `load_cached()` calls `decrypt_with_key(&cache.encrypted_bundle, &cache.session_key, ...)` where the `session_key` sits in the **same** `keys.cache` JSON file as the ciphertext it unlocks. Fix by removing `load_cached()` and clearing legacy `keys.cache` — do not rebuild disabled Argon2id paths prematurely. Note also `apps/cli/src/stream/crypto.rs` is a separate deterministic AES-128-CBC HLS demo, not repository encryption.

### `Defer` blueprint: Encrypted CAS v2 (ADR-gated)

Only to be implemented under an accepted encryption-envelope ADR (Milestone 1 lists envelope versioning only; encryption remains disabled in [STATUS.md](../../STATUS.md)):

- **Key hierarchy:** `Argon2id` ([RFC 9106](https://datatracker.ietf.org/doc/html/rfc9106), capped `m_cost`/`t_cost`/`p_cost` on untrusted parse) → `KEK` → `AES-256-GCM-SIV` ([RFC 8452](https://datatracker.ietf.org/doc/html/rfc8452), AAD-bound) → random 256-bit `RMK` (`O(1)` passphrase rotation) → `blake3::derive_key` domain subkeys (`chunk-id`, `chunk-aead`, `pack-meta`, `git-odb`, `recipe`), all `ZeroizeOnDrop`.
- **Intra-repo dedup disclosure:** `opaque_id = blake3::keyed_hash(chunk_id_key, plaintext)` prevents cross-repo confirmation leaks, while still revealing intra-repo chunk equality and ciphertext length unless padding buckets are negotiated.
- **Wave-3 truncation-safe `64 KiB` `STREAM` framing:** `XChaCha20-Poly1305` ([HRRV15](https://eprint.iacr.org/2015/189)) with `64 KiB` frames (`0.0244%` tag overhead vs `0.0061%` at `256 KiB`, `4×` lower seek amplification **[modeled]**). Because `aead-stream`'s `DecryptorBE32` is **sequential and cannot seek**, positioned decryption requires `StreamPrimitive::decrypt_in_place(pos, last, ...)`, authenticating total `plaintext_len` and `frame_count` in the header AAD so frame `N - 1` checks `last = true` and truncation is detected. Align RustCrypto trait generations before adoption (`aead-stream 0.6` targets `aead 0.6`, whereas `Cargo.lock` currently pins `aes-gcm 0.10.3` on `aead 0.5`).
- **Git metadata protection:** Prefer storing encrypted text blobs, trees, commits, refs, and journals directly in Dits's encrypted CAS (passing plaintext strictly in-memory to `git2::merge_file`, `apps/cli/src/store/git_engine.rs:397-405`) rather than maintaining unsafe C `git_odb_backend` FFI ([libgit2 docs](https://libgit2.org/docs/reference/main/odb_backend/)) which still leaves `refs/`, `HEAD`, `config`, and reflogs plaintext.
