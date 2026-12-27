//! Canonical Level 0 binary object envelope (`DITSOBJ1`) for Format v1.
//!
//! This framing provides a deterministic, domain-separated, size-bounded
//! container for cross-implementation verification, bundles, and future
//! pack/wire interchange (ADR 0017).
//!
//! Wire layout (all integers big-endian):
//! - `magic`:       8 bytes, ASCII `"DITSOBJ1"`
//! - `kind`:        1 byte ([`ObjectKind`])
//! - `encoding`:    1 byte ([`ObjectEncoding`])
//! - `flags`:       2 bytes (high byte `0xFF00` is reserved for required flags)
//! - `payload_len`: 8 bytes (`u64`), bounded per kind before allocation
//! - `payload`:     `payload_len` bytes
//!
//! Envelope identity:
//! `BLAKE3("dits-object-v1\0" || header_after_magic[12] || payload)`.

use std::fmt;

use crate::hash::{Hash, Hasher};

/// Eight-byte envelope magic for Dits Format v1 objects.
pub const ENVELOPE_MAGIC: &[u8; 8] = b"DITSOBJ1";

/// Fixed envelope header length in bytes (`8 + 1 + 1 + 2 + 8`).
pub const ENVELOPE_HEADER_LEN: usize = 20;

/// Domain separation prefix hashed before `kind..` and `payload`.
pub const ENVELOPE_ID_DOMAIN: &[u8] = b"dits-object-v1\0";

/// Mask for required flag bits; unknown set bits MUST be rejected.
pub const REQUIRED_FLAGS_MASK: u16 = 0xFF00;

/// Maximum payload sizes enforced before allocation, in bytes.
pub const MAX_CHUNK_PAYLOAD: u64 = 16 * 1024 * 1024;
pub const MAX_BLOB_PAYLOAD: u64 = 64 * 1024 * 1024;
pub const MAX_COMMIT_PAYLOAD: u64 = 4 * 1024 * 1024;
pub const MAX_MANIFEST_PAYLOAD: u64 = 256 * 1024 * 1024;
pub const MAX_INDEX_PAYLOAD: u64 = 256 * 1024 * 1024;
pub const MAX_RECIPE_PAYLOAD: u64 = 64 * 1024 * 1024;

/// Legacy v1 loose-object read ceilings preserved for backwards compatibility
/// with pre-ADR-0019 local stores (ADR 0019). New writes enforce the stricter
/// `MAX_*_PAYLOAD` limits above.
pub const MAX_LEGACY_CHUNK_PAYLOAD: u64 = 64 * 1024 * 1024;
pub const MAX_LEGACY_COMMIT_PAYLOAD: u64 = 16 * 1024 * 1024;

/// Normative object kinds carried in a `DITSOBJ1` envelope.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum ObjectKind {
    Chunk = 1,
    Blob = 2,
    Manifest = 3,
    Commit = 4,
    Index = 5,
    Recipe = 6,
}

impl ObjectKind {
    pub fn from_byte(byte: u8) -> Result<Self, EnvelopeError> {
        match byte {
            1 => Ok(Self::Chunk),
            2 => Ok(Self::Blob),
            3 => Ok(Self::Manifest),
            4 => Ok(Self::Commit),
            5 => Ok(Self::Index),
            6 => Ok(Self::Recipe),
            other => Err(EnvelopeError::UnknownKind(other)),
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Chunk => "chunk",
            Self::Blob => "blob",
            Self::Manifest => "manifest",
            Self::Commit => "commit",
            Self::Index => "index",
            Self::Recipe => "recipe",
        }
    }

    pub fn max_payload_bytes(self) -> u64 {
        match self {
            Self::Chunk => MAX_CHUNK_PAYLOAD,
            Self::Blob => MAX_BLOB_PAYLOAD,
            Self::Manifest => MAX_MANIFEST_PAYLOAD,
            Self::Commit => MAX_COMMIT_PAYLOAD,
            Self::Index => MAX_INDEX_PAYLOAD,
            Self::Recipe => MAX_RECIPE_PAYLOAD,
        }
    }

    /// Maximum payload bytes accepted when reading legacy v1 loose objects.
    pub fn legacy_read_limit(self) -> u64 {
        match self {
            Self::Chunk => MAX_LEGACY_CHUNK_PAYLOAD,
            Self::Commit => MAX_LEGACY_COMMIT_PAYLOAD,
            other => other.max_payload_bytes(),
        }
    }
}

/// Normative payload encodings carried in a `DITSOBJ1` envelope.
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum ObjectEncoding {
    Raw = 0,
    Json = 1,
    Binary = 2,
}

impl ObjectEncoding {
    pub fn from_byte(byte: u8) -> Result<Self, EnvelopeError> {
        match byte {
            0 => Ok(Self::Raw),
            1 => Ok(Self::Json),
            2 => Ok(Self::Binary),
            other => Err(EnvelopeError::UnknownEncoding(other)),
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Raw => "raw",
            Self::Json => "json",
            Self::Binary => "binary",
        }
    }
}

/// Stable error classes for Level 0 envelope validation.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EnvelopeError {
    BadMagic,
    UnknownKind(u8),
    UnknownEncoding(u8),
    UnsupportedRequiredFlags(u16),
    PayloadTooLarge {
        kind: ObjectKind,
        len: u64,
        max: u64,
    },
    Truncated,
    TrailingBytes,
    DigestMismatch,
}

impl EnvelopeError {
    /// Stable wire-independent identifier used in conformance vectors.
    pub fn code(self) -> &'static str {
        match self {
            Self::BadMagic => "bad_magic",
            Self::UnknownKind(_) => "unknown_kind",
            Self::UnknownEncoding(_) => "unknown_encoding",
            Self::UnsupportedRequiredFlags(_) => "unsupported_required_flags",
            Self::PayloadTooLarge { .. } => "payload_too_large",
            Self::Truncated => "truncated",
            Self::TrailingBytes => "trailing_bytes",
            Self::DigestMismatch => "digest_mismatch",
        }
    }
}

impl fmt::Display for EnvelopeError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::BadMagic => write!(f, "invalid envelope magic (expected DITSOBJ1)"),
            Self::UnknownKind(k) => write!(f, "unknown object kind: {k}"),
            Self::UnknownEncoding(e) => write!(f, "unknown object encoding: {e}"),
            Self::UnsupportedRequiredFlags(flags) => {
                write!(f, "unsupported required envelope flags: 0x{flags:04x}")
            }
            Self::PayloadTooLarge { kind, len, max } => write!(
                f,
                "{} payload length {len} exceeds maximum {max} bytes",
                kind.as_str()
            ),
            Self::Truncated => write!(f, "truncated envelope bytes"),
            Self::TrailingBytes => write!(f, "unexpected trailing bytes after envelope payload"),
            Self::DigestMismatch => write!(f, "envelope digest does not match expected identity"),
        }
    }
}

impl std::error::Error for EnvelopeError {}

/// Decoded fixed 20-byte header of a `DITSOBJ1` object envelope.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct EnvelopeHeader {
    pub kind: ObjectKind,
    pub encoding: ObjectEncoding,
    pub flags: u16,
    pub payload_len: u64,
}

impl EnvelopeHeader {
    /// Validate header invariants without reading any payload bytes.
    pub fn validate(&self) -> Result<(), EnvelopeError> {
        if self.flags & REQUIRED_FLAGS_MASK != 0 {
            return Err(EnvelopeError::UnsupportedRequiredFlags(self.flags));
        }
        let max = self.kind.max_payload_bytes();
        if self.payload_len > max {
            return Err(EnvelopeError::PayloadTooLarge {
                kind: self.kind,
                len: self.payload_len,
                max,
            });
        }
        Ok(())
    }

    /// Encode the 12 header bytes following `magic`.
    pub fn encode_body(&self) -> [u8; 12] {
        let mut body = [0u8; 12];
        body[0] = self.kind as u8;
        body[1] = self.encoding as u8;
        body[2..4].copy_from_slice(&self.flags.to_be_bytes());
        body[4..12].copy_from_slice(&self.payload_len.to_be_bytes());
        body
    }

    /// Parse a 20-byte header and enforce required flags and per-kind size limits.
    pub fn decode(bytes: &[u8]) -> Result<Self, EnvelopeError> {
        if bytes.len() < ENVELOPE_HEADER_LEN {
            return Err(EnvelopeError::Truncated);
        }
        if &bytes[0..8] != ENVELOPE_MAGIC {
            return Err(EnvelopeError::BadMagic);
        }
        let kind = ObjectKind::from_byte(bytes[8])?;
        let encoding = ObjectEncoding::from_byte(bytes[9])?;
        let flags = u16::from_be_bytes([bytes[10], bytes[11]]);
        let payload_len = u64::from_be_bytes(bytes[12..20].try_into().expect("8-byte length"));
        let header = Self {
            kind,
            encoding,
            flags,
            payload_len,
        };
        header.validate()?;
        Ok(header)
    }
}

/// A borrowed or owned canonical `DITSOBJ1` envelope.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ObjectEnvelope {
    pub header: EnvelopeHeader,
    pub payload: Vec<u8>,
}

impl ObjectEnvelope {
    /// Construct a validated envelope for `payload`.
    pub fn new(
        kind: ObjectKind,
        encoding: ObjectEncoding,
        flags: u16,
        payload: Vec<u8>,
    ) -> Result<Self, EnvelopeError> {
        let header = EnvelopeHeader {
            kind,
            encoding,
            flags,
            payload_len: payload.len() as u64,
        };
        header.validate()?;
        Ok(Self { header, payload })
    }

    /// Encode this envelope deterministically into bytes.
    pub fn encode(&self) -> Result<Vec<u8>, EnvelopeError> {
        if self.header.payload_len != self.payload.len() as u64 {
            return Err(EnvelopeError::Truncated);
        }
        self.header.validate()?;
        let mut out = Vec::with_capacity(ENVELOPE_HEADER_LEN + self.payload.len());
        out.extend_from_slice(ENVELOPE_MAGIC);
        out.extend_from_slice(&self.header.encode_body());
        out.extend_from_slice(&self.payload);
        Ok(out)
    }

    /// Decode and validate a complete envelope, checking payload limits before
    /// copying bytes.
    pub fn decode(bytes: &[u8]) -> Result<Self, EnvelopeError> {
        let header = EnvelopeHeader::decode(bytes)?;
        let expected_total = (ENVELOPE_HEADER_LEN as u64)
            .checked_add(header.payload_len)
            .ok_or(EnvelopeError::PayloadTooLarge {
                kind: header.kind,
                len: header.payload_len,
                max: header.kind.max_payload_bytes(),
            })?;
        let actual_total = bytes.len() as u64;
        if actual_total < expected_total {
            return Err(EnvelopeError::Truncated);
        }
        if actual_total > expected_total {
            return Err(EnvelopeError::TrailingBytes);
        }
        let payload = bytes[ENVELOPE_HEADER_LEN..expected_total as usize].to_vec();
        Ok(Self { header, payload })
    }

    /// Compute the domain-separated Format v1 envelope ID.
    pub fn envelope_id(&self) -> Hash {
        let mut hasher = Hasher::new();
        hasher.update(ENVELOPE_ID_DOMAIN);
        hasher.update(&self.header.encode_body());
        hasher.update(&self.payload);
        hasher.finalize()
    }

    /// Decode and verify the envelope ID against `expected`.
    pub fn decode_and_verify(bytes: &[u8], expected: &Hash) -> Result<Self, EnvelopeError> {
        let env = Self::decode(bytes)?;
        if env.envelope_id() != *expected {
            return Err(EnvelopeError::DigestMismatch);
        }
        Ok(env)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_and_identity_are_deterministic() {
        let env = ObjectEnvelope::new(
            ObjectKind::Chunk,
            ObjectEncoding::Raw,
            0,
            b"hello dits".to_vec(),
        )
        .unwrap();
        let wire = env.encode().unwrap();
        let id = env.envelope_id();
        assert_eq!(&wire[..8], ENVELOPE_MAGIC);
        let decoded = ObjectEnvelope::decode_and_verify(&wire, &id).unwrap();
        assert_eq!(decoded, env);
    }

    #[test]
    fn rejects_invalid_headers_and_bounds_before_allocation() {
        assert_eq!(
            ObjectEnvelope::decode(b"short"),
            Err(EnvelopeError::Truncated)
        );

        let mut bad_magic = [0u8; 20];
        bad_magic[..8].copy_from_slice(b"NOPEOBJ1");
        assert_eq!(
            ObjectEnvelope::decode(&bad_magic),
            Err(EnvelopeError::BadMagic)
        );

        let mut bad_kind = [0u8; 20];
        bad_kind[..8].copy_from_slice(ENVELOPE_MAGIC);
        bad_kind[8] = 99;
        assert_eq!(
            ObjectEnvelope::decode(&bad_kind),
            Err(EnvelopeError::UnknownKind(99))
        );

        let mut bad_enc = [0u8; 20];
        bad_enc[..8].copy_from_slice(ENVELOPE_MAGIC);
        bad_enc[8] = ObjectKind::Chunk as u8;
        bad_enc[9] = 42;
        assert_eq!(
            ObjectEnvelope::decode(&bad_enc),
            Err(EnvelopeError::UnknownEncoding(42))
        );

        let mut bad_flags = [0u8; 20];
        bad_flags[..8].copy_from_slice(ENVELOPE_MAGIC);
        bad_flags[8] = ObjectKind::Chunk as u8;
        bad_flags[10..12].copy_from_slice(&0x0100u16.to_be_bytes());
        assert_eq!(
            ObjectEnvelope::decode(&bad_flags),
            Err(EnvelopeError::UnsupportedRequiredFlags(0x0100))
        );

        // Optional low-byte flags are permitted for forward compatibility.
        let mut opt_flag = [0u8; 20];
        opt_flag[..8].copy_from_slice(ENVELOPE_MAGIC);
        opt_flag[8] = ObjectKind::Chunk as u8;
        opt_flag[10..12].copy_from_slice(&0x0001u16.to_be_bytes());
        assert!(ObjectEnvelope::decode(&opt_flag).is_ok());

        // Oversized declaration fails before attempting to read/allocate payload.
        let mut huge = [0u8; 20];
        huge[..8].copy_from_slice(ENVELOPE_MAGIC);
        huge[8] = ObjectKind::Chunk as u8;
        huge[12..20].copy_from_slice(&(MAX_CHUNK_PAYLOAD + 1).to_be_bytes());
        assert!(matches!(
            ObjectEnvelope::decode(&huge),
            Err(EnvelopeError::PayloadTooLarge {
                kind: ObjectKind::Chunk,
                ..
            })
        ));

        let mut truncated = [0u8; 21];
        truncated[..8].copy_from_slice(ENVELOPE_MAGIC);
        truncated[8] = ObjectKind::Chunk as u8;
        truncated[12..20].copy_from_slice(&4u64.to_be_bytes());
        assert_eq!(
            ObjectEnvelope::decode(&truncated),
            Err(EnvelopeError::Truncated)
        );

        let mut trailing = [0u8; 22];
        trailing[..8].copy_from_slice(ENVELOPE_MAGIC);
        trailing[8] = ObjectKind::Chunk as u8;
        trailing[12..20].copy_from_slice(&1u64.to_be_bytes());
        assert_eq!(
            ObjectEnvelope::decode(&trailing),
            Err(EnvelopeError::TrailingBytes)
        );
    }
}
