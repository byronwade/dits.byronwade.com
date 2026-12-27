//! Frame codec abstraction.
//!
//! `FrameCodec` is the seam between FACR and a concrete intra-frame encoding.
//! Every frame must be *independently decodable* (no inter-frame prediction) so
//! it can be content-addressed and shared across versions. The shipped v1 codec
//! is a deflate-backed raw codec — fully testable without external tools;
//! production codecs (ProRes/DNxHR via ffmpeg, intra-AV1, JPEG-XL) implement
//! the same trait.

use std::io::{Read, Write};

use anyhow::{Context, Result};
use flate2::{read::ZlibDecoder, write::ZlibEncoder, Compression};

/// An uncompressed frame: raw interleaved pixel bytes plus dimensions.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RawFrame {
    pub width:  u32,
    pub height: u32,
    /// Interleaved pixel data (e.g. RGBA8); length should be
    /// `width*height*channels`.
    pub data:   Vec<u8>,
}

/// A codec that encodes/decodes individual frames independently.
pub trait FrameCodec {
    /// Stable codec name, recorded in the clip manifest.
    fn name(&self) -> &'static str;

    /// Encode a frame to its stored representation. MUST be deterministic: the
    /// same `RawFrame` must always produce identical bytes, or content
    /// addressing breaks.
    fn encode_frame(&self, frame: &RawFrame) -> Result<Vec<u8>>;

    /// Decode a stored frame back to pixels.
    fn decode_frame(&self, bytes: &[u8]) -> Result<RawFrame>;
}

/// Maximum uncompressed pixel buffer allowed for a single `RawFrame` (256 MiB).
/// Covers up to 8K RGBA16 (~253 MiB) while preventing memory DoS from hostile
/// compressed payloads.
pub const MAX_RAW_FRAME_BYTES: usize = 256 * 1024 * 1024;
/// Upper bound on interleaved bytes per pixel (e.g. 4-channel 32-bit float).
const MAX_BYTES_PER_PIXEL: u64 = 16;

fn frame_byte_bounds(width: u32, height: u32) -> Result<(u64, u64)> {
    anyhow::ensure!(width > 0 && height > 0, "frame dimensions must be non-zero");
    let pixels = u64::from(width) * u64::from(height);
    anyhow::ensure!(
        pixels <= MAX_RAW_FRAME_BYTES as u64,
        "frame dimensions {width}x{height} exceed maximum supported frame size"
    );
    let max_bytes = pixels
        .saturating_mul(MAX_BYTES_PER_PIXEL)
        .min(MAX_RAW_FRAME_BYTES as u64);
    Ok((pixels, max_bytes))
}

fn validate_frame_len(
    width: u32,
    height: u32,
    len: usize,
    pixels: u64,
    max_bytes: u64,
) -> Result<()> {
    let len = len as u64;
    anyhow::ensure!(
        len <= max_bytes,
        "frame pixel data ({len} bytes) exceeds maximum allowed size ({max_bytes} bytes)"
    );
    anyhow::ensure!(
        len > 0 && len.is_multiple_of(pixels),
        "frame pixel length {len} is not a positive multiple of {width}x{height}"
    );
    Ok(())
}

/// Deflate-backed raw frame codec (v1, dependency-light, lossless).
///
/// Layout: `width: u32 LE | height: u32 LE | zlib(data)`.
pub struct DeflateRawCodec;

impl FrameCodec for DeflateRawCodec {
    fn name(&self) -> &'static str {
        "deflate_raw_v1"
    }

    fn encode_frame(&self, frame: &RawFrame) -> Result<Vec<u8>> {
        let (pixels, max_bytes) = frame_byte_bounds(frame.width, frame.height)?;
        validate_frame_len(frame.width, frame.height, frame.data.len(), pixels, max_bytes)?;

        let mut out = Vec::with_capacity(8 + frame.data.len() / 2);
        out.extend_from_slice(&frame.width.to_le_bytes());
        out.extend_from_slice(&frame.height.to_le_bytes());
        // Fixed compression level keeps the output deterministic for content
        // addressing.
        let mut enc = ZlibEncoder::new(Vec::new(), Compression::new(6));
        enc.write_all(&frame.data).context("zlib write")?;
        let compressed = enc.finish().context("zlib finish")?;
        out.extend_from_slice(&compressed);
        Ok(out)
    }

    fn decode_frame(&self, bytes: &[u8]) -> Result<RawFrame> {
        anyhow::ensure!(bytes.len() >= 8, "frame too short to contain a header");
        let width = u32::from_le_bytes(bytes[0..4].try_into().unwrap());
        let height = u32::from_le_bytes(bytes[4..8].try_into().unwrap());
        let (pixels, max_bytes) = frame_byte_bounds(width, height)?;

        let mut data = Vec::new();
        ZlibDecoder::new(&bytes[8..])
            .take(max_bytes + 1)
            .read_to_end(&mut data)
            .context("zlib decode")?;
        validate_frame_len(width, height, data.len(), pixels, max_bytes)?;
        Ok(RawFrame { width, height, data })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_frame() -> RawFrame {
        // 2x2 RGBA gradient.
        RawFrame {
            width:  2,
            height: 2,
            data:   vec![0, 0, 0, 255, 64, 64, 64, 255, 128, 128, 128, 255, 255, 255, 255, 255],
        }
    }

    fn raw_zlib_frame(width: u32, height: u32, payload: &[u8]) -> Vec<u8> {
        let mut out = Vec::new();
        out.extend_from_slice(&width.to_le_bytes());
        out.extend_from_slice(&height.to_le_bytes());
        let mut enc = ZlibEncoder::new(Vec::new(), Compression::new(6));
        enc.write_all(payload).unwrap();
        out.extend_from_slice(&enc.finish().unwrap());
        out
    }

    #[test]
    fn encodes_deterministically_and_round_trips() {
        let codec = DeflateRawCodec;
        let frame = sample_frame();

        let e1 = codec.encode_frame(&frame).unwrap();
        let e2 = codec.encode_frame(&frame).unwrap();

        // Deterministic: identical pixels -> identical bytes (required for
        // addressing).
        assert_eq!(e1, e2);

        // Independently decodable back to the exact pixels (lossless).
        let decoded = codec.decode_frame(&e1).unwrap();
        assert_eq!(decoded, frame);
    }

    #[test]
    fn rejects_oversized_zlib_payload_before_unbounded_expansion() {
        let codec = DeflateRawCodec;
        // Highly compressible 1 MiB zero payload claiming to be a 2x2 frame.
        let bomb = raw_zlib_frame(2, 2, &vec![0u8; 1024 * 1024]);
        let err = codec.decode_frame(&bomb).unwrap_err();
        assert!(
            err.to_string().contains("exceeds maximum allowed size"),
            "unexpected error: {err}"
        );
    }

    #[test]
    fn rejects_invalid_dimensions_and_mismatched_pixel_length() {
        let codec = DeflateRawCodec;

        // Zero dimensions.
        assert!(codec.decode_frame(&raw_zlib_frame(0, 2, &[0; 8])).is_err());
        assert!(codec.decode_frame(&raw_zlib_frame(2, 0, &[0; 8])).is_err());

        // Dimensions whose pixel count alone exceeds MAX_RAW_FRAME_BYTES.
        assert!(codec
            .decode_frame(&raw_zlib_frame(65_536, 65_536, &[0; 4]))
            .is_err());

        // Pixel byte length not a positive multiple of width * height.
        assert!(codec.decode_frame(&raw_zlib_frame(2, 2, &[0; 15])).is_err());
        assert!(codec.decode_frame(&raw_zlib_frame(2, 2, &[])).is_err());

        // Encoding refuses mismatched frames as well.
        let bad = RawFrame { width: 2, height: 2, data: vec![0; 15] };
        assert!(codec.encode_frame(&bad).is_err());
    }
}
