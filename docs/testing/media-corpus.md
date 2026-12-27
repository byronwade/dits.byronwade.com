# Golden Media Corpus and Conformance Matrix

**Maturity:** Current

This document records the deterministic media fixtures, identity contracts, and
generated support matrix covering Dits's ISOBMFF/MP4 parser, split storage, and
safe opaque fallback (Issues `#36` and `#44`).

Dits does **not** claim universal MP4/MOV support. Every fixture declares one
explicit contract:

- **`byte-exact`**: checkout output hash MUST equal the input file hash.
- **`unsupported/fallback`**: unsupported or malformed layouts MUST NOT panic
  and are stored opaquely with `byte-exact` preservation of source bytes.
- **`fidelity-equivalent`**: decoded pixel buffers match under a named codec
  profile (`deflate_raw_v1`), keeping source-encoded identity distinct from
  decoded pixel identity.

## Deterministic FFmpeg fixture (`#44`)

`tests/corpus/media/non_faststart_1s.mp4` is a synthetic, metadata-stripped
1-second `64×64` `10 fps` H.264 clip generated from FFmpeg's built-in
`testsrc2` pattern with `mdat` placed before `moov` (non-faststart). See
[`tests/corpus/media/PROVENANCE.json`](../../tests/corpus/media/PROVENANCE.json)
for the exact FFmpeg version, command, byte count, SHA-256, BLAKE3, license
(`CC0-1.0 / Public Domain`), and box layout (`ftyp`, `free`, `mdat`, `moov`).

## Matrix regeneration and verification

```bash
# Verify committed matrix matches current implementation
cargo test --locked -p dits --test media_conformance

# Regenerate benchmarks/media/support-matrix.json and public web copy
DITS_UPDATE_MATRIX=1 cargo test --locked -p dits --test media_conformance
```

## Decoded-frame identity profile rules (`deflate_raw_v1`)

- Layout: `width (u32 LE) || height (u32 LE) || zlib(interleaved_pixels, level 6)`.
- Bounds enforced before allocation: non-zero dimensions, `width * height <= 256M`,
  `len <= min(width * height * 16, 256 MiB)`, and `len % (width * height) == 0`.
- Encoded-frame digest (`BLAKE3(encoded_bytes)`) MUST remain distinct from
  decoded raw-pixel digest (`BLAKE3(raw_pixels)`) and any perceptual sketch.
- Color space, bit depth, range, orientation, timing, and alpha semantics are
  external metadata owned by the caller/manifest, never inferred from raw bytes.
