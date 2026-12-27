//! Pure canonical Packfile v1 (`DITSPACK`) and index (`DITSIDX1`) formats.
//!
//! Experimental (ADR 0018). Pure compute with zero filesystem I/O so the
//! exact same validation logic runs natively and under `wasm32`.
//!
//! Pack layout (big-endian):
//! - header (16 B): magic `"DITSPACK"`, version `1u32`, `entry_count: u32`
//! - records: `magic "DPK1"` (4 B), `kind: u8`, `encoding: u8`,
//!   `flags: u16`, `payload_len: u64`, `content_hash: [u8; 32]`, `payload`
//! - footer (32 B): `BLAKE3("dits-pack-v1\0" || bytes_before_footer)`
//!
//! Index layout (big-endian):
//! - header (16 B): magic `"DITSIDX1"`, version `1u32`, `entry_count: u32`
//! - `pack_checksum: [u8; 32]` (binds index to pack footer digest)
//! - sorted entries (`52 B` each): `hash[32]`, `offset: u64`, `len: u64`,
//!   `kind: u8`, `encoding: u8`, `flags: u16`
//! - footer (32 B): `BLAKE3("dits-pack-idx-v1\0" || bytes_before_footer)`

use std::fmt;

use crate::{
    envelope::{ObjectEncoding, ObjectKind, REQUIRED_FLAGS_MASK},
    hash::{Hash, Hasher},
};

/// Eight-byte magic header for `.pack` files.
pub const PACK_MAGIC: &[u8; 8] = b"DITSPACK";

/// Eight-byte magic header for `.idx` files.
pub const PACK_INDEX_MAGIC: &[u8; 8] = b"DITSIDX1";

/// Four-byte magic prefix for each record inside a `.pack` file.
pub const PACK_RECORD_MAGIC: &[u8; 4] = b"DPK1";

/// Format version for both `.pack` and `.idx`.
pub const PACK_VERSION: u32 = 1;

/// Fixed pack header length in bytes (`8 + 4 + 4`).
pub const PACK_HEADER_LEN: usize = 16;

/// Fixed record header length (`4 + 1 + 1 + 2 + 8 + 32`).
pub const PACK_RECORD_HEADER_LEN: usize = 48;

/// Fixed pack footer digest length in bytes.
pub const PACK_FOOTER_LEN: usize = 32;

/// Fixed index header length (`8 + 4 + 4`).
pub const PACK_INDEX_HEADER_LEN: usize = 16;

/// Fixed index prefix length including `pack_checksum` (`16 + 32`).
pub const PACK_INDEX_PREFIX_LEN: usize = 48;

/// Fixed serialized size of each index entry (`32 + 8 + 8 + 1 + 1 + 2`).
pub const PACK_INDEX_ENTRY_LEN: usize = 52;

/// Fixed index footer digest length in bytes.
pub const PACK_INDEX_FOOTER_LEN: usize = 32;

/// Hard upper bound on entries per pack to prevent runaway allocations.
pub const MAX_PACK_ENTRIES: u32 = 16_777_216;

/// Domain separation prefix for `.pack` footer checksums.
pub const PACK_CHECKSUM_DOMAIN: &[u8] = b"dits-pack-v1\0";

/// Domain separation prefix for `.idx` footer checksums.
pub const PACK_INDEX_CHECKSUM_DOMAIN: &[u8] = b"dits-pack-idx-v1\0";

/// Stable error classes for Packfile v1 and Index v1 validation.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PackError {
    BadMagic,
    UnsupportedVersion(u32),
    BadRecordMagic,
    UnknownKind(u8),
    UnknownEncoding(u8),
    UnsupportedRequiredFlags(u16),
    TooManyEntries(u32),
    PayloadTooLarge {
        kind: ObjectKind,
        len: u64,
        max: u64,
    },
    Truncated,
    TrailingBytes,
    EntryCountMismatch {
        header: u32,
        actual: u32,
    },
    DigestMismatch,
    PackChecksumMismatch,
    UnsortedIndex,
    DuplicateEntry,
    InvalidOffset,
}

impl PackError {
    /// Stable identifier for machine-readable reports and test vectors.
    pub fn code(self) -> &'static str {
        match self {
            Self::BadMagic => "bad_magic",
            Self::UnsupportedVersion(_) => "unsupported_version",
            Self::BadRecordMagic => "bad_record_magic",
            Self::UnknownKind(_) => "unknown_kind",
            Self::UnknownEncoding(_) => "unknown_encoding",
            Self::UnsupportedRequiredFlags(_) => "unsupported_required_flags",
            Self::TooManyEntries(_) => "too_many_entries",
            Self::PayloadTooLarge { .. } => "payload_too_large",
            Self::Truncated => "truncated",
            Self::TrailingBytes => "trailing_bytes",
            Self::EntryCountMismatch { .. } => "entry_count_mismatch",
            Self::DigestMismatch => "digest_mismatch",
            Self::PackChecksumMismatch => "pack_checksum_mismatch",
            Self::UnsortedIndex => "unsorted_index",
            Self::DuplicateEntry => "duplicate_entry",
            Self::InvalidOffset => "invalid_offset",
        }
    }
}

impl fmt::Display for PackError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::BadMagic => write!(f, "invalid pack or index magic"),
            Self::UnsupportedVersion(v) => {
                write!(f, "unsupported pack format version: {v}")
            }
            Self::BadRecordMagic => write!(f, "invalid DPK1 record magic"),
            Self::UnknownKind(k) => write!(f, "unknown object kind: {k}"),
            Self::UnknownEncoding(e) => {
                write!(f, "unknown object encoding: {e}")
            }
            Self::UnsupportedRequiredFlags(flags) => {
                write!(f, "unsupported required flags: 0x{flags:04x}")
            }
            Self::TooManyEntries(n) => {
                write!(f, "pack entry count {n} exceeds {MAX_PACK_ENTRIES}")
            }
            Self::PayloadTooLarge { kind, len, max } => write!(
                f,
                "{} payload length {len} exceeds maximum {max}",
                kind.as_str()
            ),
            Self::Truncated => write!(f, "truncated pack or index bytes"),
            Self::TrailingBytes => write!(f, "unexpected trailing bytes"),
            Self::EntryCountMismatch { header, actual } => {
                write!(f, "pack header entry_count {header} != decoded {actual}")
            }
            Self::DigestMismatch => write!(f, "BLAKE3 digest mismatch"),
            Self::PackChecksumMismatch => {
                write!(f, "index pack_checksum does not match pack footer")
            }
            Self::UnsortedIndex => write!(f, "pack index entries not sorted"),
            Self::DuplicateEntry => write!(f, "duplicate hash in pack index"),
            Self::InvalidOffset => write!(f, "invalid record byte offset"),
        }
    }
}

impl std::error::Error for PackError {}

/// Validated metadata header of a single `DPK1` pack record.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PackRecordHeader {
    pub kind: ObjectKind,
    pub encoding: ObjectEncoding,
    pub flags: u16,
    pub payload_len: u64,
    pub hash: Hash,
}

impl PackRecordHeader {
    /// Validate flags and per-kind payload size before allocation.
    pub fn validate(&self) -> Result<(), PackError> {
        if self.flags & REQUIRED_FLAGS_MASK != 0 {
            return Err(PackError::UnsupportedRequiredFlags(self.flags));
        }
        let max = self.kind.max_payload_bytes();
        if self.payload_len > max {
            return Err(PackError::PayloadTooLarge {
                kind: self.kind,
                len: self.payload_len,
                max,
            });
        }
        Ok(())
    }

    /// Encode the 48-byte `DPK1` record header.
    pub fn encode(&self) -> [u8; PACK_RECORD_HEADER_LEN] {
        let mut out = [0u8; PACK_RECORD_HEADER_LEN];
        out[0..4].copy_from_slice(PACK_RECORD_MAGIC);
        out[4] = self.kind as u8;
        out[5] = self.encoding as u8;
        out[6..8].copy_from_slice(&self.flags.to_be_bytes());
        out[8..16].copy_from_slice(&self.payload_len.to_be_bytes());
        out[16..48].copy_from_slice(self.hash.as_bytes());
        out
    }

    /// Decode and validate a 48-byte `DPK1` record header.
    pub fn decode(bytes: &[u8]) -> Result<Self, PackError> {
        if bytes.len() < PACK_RECORD_HEADER_LEN {
            return Err(PackError::Truncated);
        }
        if &bytes[0..4] != PACK_RECORD_MAGIC {
            return Err(PackError::BadRecordMagic);
        }
        let kind = ObjectKind::from_byte(bytes[4]).map_err(|_| PackError::UnknownKind(bytes[4]))?;
        let encoding = ObjectEncoding::from_byte(bytes[5])
            .map_err(|_| PackError::UnknownEncoding(bytes[5]))?;
        let flags = u16::from_be_bytes([bytes[6], bytes[7]]);
        let payload_len = u64::from_be_bytes(bytes[8..16].try_into().expect("8-byte length"));
        let mut hash_bytes = [0u8; 32];
        hash_bytes.copy_from_slice(&bytes[16..48]);
        let header = Self {
            kind,
            encoding,
            flags,
            payload_len,
            hash: Hash::from_bytes(hash_bytes),
        };
        header.validate()?;
        Ok(header)
    }
}

/// Decoded and BLAKE3-verified record from a `DITSPACK` v1 pack.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PackRecord {
    pub offset: u64,
    pub header: PackRecordHeader,
    pub payload: Vec<u8>,
}

/// One sorted lookup entry inside a `DITSIDX1` v1 pack index.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PackIndexEntry {
    pub hash: Hash,
    pub offset: u64,
    pub payload_len: u64,
    pub kind: ObjectKind,
    pub encoding: ObjectEncoding,
    pub flags: u16,
}

/// Canonical, checksum-protected `DITSIDX1` index for one `.pack` file.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PackIndex {
    pub pack_checksum: Hash,
    entries: Vec<PackIndexEntry>,
}

/// Encode the 16-byte `DITSPACK` v1 header.
pub fn encode_pack_header(entry_count: u32) -> Result<[u8; PACK_HEADER_LEN], PackError> {
    if entry_count > MAX_PACK_ENTRIES {
        return Err(PackError::TooManyEntries(entry_count));
    }
    let mut out = [0u8; PACK_HEADER_LEN];
    out[0..8].copy_from_slice(PACK_MAGIC);
    out[8..12].copy_from_slice(&PACK_VERSION.to_be_bytes());
    out[12..16].copy_from_slice(&entry_count.to_be_bytes());
    Ok(out)
}

/// Decode and validate a 16-byte `DITSPACK` v1 header.
pub fn decode_pack_header(bytes: &[u8]) -> Result<u32, PackError> {
    if bytes.len() < PACK_HEADER_LEN {
        return Err(PackError::Truncated);
    }
    if &bytes[0..8] != PACK_MAGIC {
        return Err(PackError::BadMagic);
    }
    let version = u32::from_be_bytes(bytes[8..12].try_into().expect("4-byte version"));
    if version != PACK_VERSION {
        return Err(PackError::UnsupportedVersion(version));
    }
    let entry_count = u32::from_be_bytes(bytes[12..16].try_into().expect("4-byte entry count"));
    if entry_count > MAX_PACK_ENTRIES {
        return Err(PackError::TooManyEntries(entry_count));
    }
    Ok(entry_count)
}

/// Compute the domain-separated footer digest for a `.pack` byte body.
pub fn compute_pack_checksum(body_before_footer: &[u8]) -> Hash {
    let mut hasher = Hasher::new();
    hasher.update(PACK_CHECKSUM_DOMAIN);
    hasher.update(body_before_footer);
    hasher.finalize()
}

/// Compute the domain-separated footer digest for an `.idx` byte body.
pub fn compute_index_checksum(body_before_footer: &[u8]) -> Hash {
    let mut hasher = Hasher::new();
    hasher.update(PACK_INDEX_CHECKSUM_DOMAIN);
    hasher.update(body_before_footer);
    hasher.finalize()
}

impl PackIndex {
    /// Build a canonical sorted index, rejecting duplicate object hashes.
    pub fn from_entries(
        pack_checksum: Hash,
        mut entries: Vec<PackIndexEntry>,
    ) -> Result<Self, PackError> {
        if entries.len() > MAX_PACK_ENTRIES as usize {
            return Err(PackError::TooManyEntries(
                entries.len().min(u32::MAX as usize) as u32,
            ));
        }
        entries.sort_by(|a, b| a.hash.as_bytes().cmp(b.hash.as_bytes()));
        for pair in entries.windows(2) {
            if pair[0].hash == pair[1].hash {
                return Err(PackError::DuplicateEntry);
            }
        }
        Ok(Self {
            pack_checksum,
            entries,
        })
    }

    /// Return the sorted entries slice.
    pub fn entries(&self) -> &[PackIndexEntry] {
        &self.entries
    }

    /// Number of indexed records.
    pub fn len(&self) -> usize {
        self.entries.len()
    }

    /// Whether the index has zero entries.
    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    /// Binary-search for `hash` in `O(log N)` time.
    pub fn lookup(&self, hash: &Hash) -> Option<PackIndexEntry> {
        self.entries
            .binary_search_by(|entry| entry.hash.as_bytes().cmp(hash.as_bytes()))
            .ok()
            .map(|idx| self.entries[idx])
    }

    /// Binary-search for `(kind, hash)` so identical raw bytes cannot collide
    /// across object kinds (e.g., raw chunk vs. v1 JSON manifest).
    pub fn lookup_typed(&self, kind: ObjectKind, hash: &Hash) -> Option<PackIndexEntry> {
        self.lookup(hash).filter(|entry| entry.kind == kind)
    }

    /// Serialize this index into canonical `DITSIDX1` bytes.
    pub fn encode(&self) -> Result<Vec<u8>, PackError> {
        let count: u32 = self
            .entries
            .len()
            .try_into()
            .map_err(|_| PackError::TooManyEntries(u32::MAX))?;
        if count > MAX_PACK_ENTRIES {
            return Err(PackError::TooManyEntries(count));
        }
        let body_len = PACK_INDEX_PREFIX_LEN
            .checked_add(
                self.entries
                    .len()
                    .checked_mul(PACK_INDEX_ENTRY_LEN)
                    .ok_or(PackError::TooManyEntries(count))?,
            )
            .ok_or(PackError::TooManyEntries(count))?;
        let mut out = Vec::with_capacity(body_len + PACK_INDEX_FOOTER_LEN);
        out.extend_from_slice(PACK_INDEX_MAGIC);
        out.extend_from_slice(&PACK_VERSION.to_be_bytes());
        out.extend_from_slice(&count.to_be_bytes());
        out.extend_from_slice(self.pack_checksum.as_bytes());
        for entry in &self.entries {
            out.extend_from_slice(entry.hash.as_bytes());
            out.extend_from_slice(&entry.offset.to_be_bytes());
            out.extend_from_slice(&entry.payload_len.to_be_bytes());
            out.push(entry.kind as u8);
            out.push(entry.encoding as u8);
            out.extend_from_slice(&entry.flags.to_be_bytes());
        }
        let checksum = compute_index_checksum(&out);
        out.extend_from_slice(checksum.as_bytes());
        Ok(out)
    }

    /// Decode, sort-check, and verify trailing checksum of `DITSIDX1` bytes.
    pub fn decode(bytes: &[u8]) -> Result<Self, PackError> {
        let min_len = PACK_INDEX_PREFIX_LEN + PACK_INDEX_FOOTER_LEN;
        if bytes.len() < min_len {
            return Err(PackError::Truncated);
        }
        if &bytes[0..8] != PACK_INDEX_MAGIC {
            return Err(PackError::BadMagic);
        }
        let version = u32::from_be_bytes(bytes[8..12].try_into().expect("4-byte version"));
        if version != PACK_VERSION {
            return Err(PackError::UnsupportedVersion(version));
        }
        let count = u32::from_be_bytes(bytes[12..16].try_into().expect("4-byte count"));
        if count > MAX_PACK_ENTRIES {
            return Err(PackError::TooManyEntries(count));
        }
        let table_bytes = (count as u64)
            .checked_mul(PACK_INDEX_ENTRY_LEN as u64)
            .ok_or(PackError::TooManyEntries(count))?;
        let expected_total = (PACK_INDEX_PREFIX_LEN as u64)
            .checked_add(table_bytes)
            .and_then(|v| v.checked_add(PACK_INDEX_FOOTER_LEN as u64))
            .ok_or(PackError::TooManyEntries(count))?;
        let actual_total = bytes.len() as u64;
        if actual_total < expected_total {
            return Err(PackError::Truncated);
        }
        if actual_total > expected_total {
            return Err(PackError::TrailingBytes);
        }
        let body_end = (expected_total - PACK_INDEX_FOOTER_LEN as u64) as usize;
        let expected_checksum = compute_index_checksum(&bytes[..body_end]);
        if bytes[body_end..] != *expected_checksum.as_bytes() {
            return Err(PackError::DigestMismatch);
        }
        let mut pack_ck = [0u8; 32];
        pack_ck.copy_from_slice(&bytes[16..48]);
        let pack_checksum = Hash::from_bytes(pack_ck);

        let mut entries = Vec::with_capacity(count as usize);
        let mut prev_hash: Option<[u8; 32]> = None;
        let mut cursor = PACK_INDEX_PREFIX_LEN;
        for _ in 0..count {
            let mut h = [0u8; 32];
            h.copy_from_slice(&bytes[cursor..cursor + 32]);
            if let Some(prev) = prev_hash {
                match h.cmp(&prev) {
                    std::cmp::Ordering::Less => {
                        return Err(PackError::UnsortedIndex);
                    }
                    std::cmp::Ordering::Equal => {
                        return Err(PackError::DuplicateEntry);
                    }
                    std::cmp::Ordering::Greater => {}
                }
            }
            prev_hash = Some(h);
            let offset = u64::from_be_bytes(
                bytes[cursor + 32..cursor + 40]
                    .try_into()
                    .expect("8-byte offset"),
            );
            if offset < PACK_HEADER_LEN as u64 {
                return Err(PackError::InvalidOffset);
            }
            let payload_len = u64::from_be_bytes(
                bytes[cursor + 40..cursor + 48]
                    .try_into()
                    .expect("8-byte len"),
            );
            let kind = ObjectKind::from_byte(bytes[cursor + 48])
                .map_err(|_| PackError::UnknownKind(bytes[cursor + 48]))?;
            let encoding = ObjectEncoding::from_byte(bytes[cursor + 49])
                .map_err(|_| PackError::UnknownEncoding(bytes[cursor + 49]))?;
            let flags = u16::from_be_bytes([bytes[cursor + 50], bytes[cursor + 51]]);
            if flags & REQUIRED_FLAGS_MASK != 0 {
                return Err(PackError::UnsupportedRequiredFlags(flags));
            }
            if payload_len > kind.max_payload_bytes() {
                return Err(PackError::PayloadTooLarge {
                    kind,
                    len: payload_len,
                    max: kind.max_payload_bytes(),
                });
            }
            entries.push(PackIndexEntry {
                hash: Hash::from_bytes(h),
                offset,
                payload_len,
                kind,
                encoding,
                flags,
            });
            cursor += PACK_INDEX_ENTRY_LEN;
        }
        Ok(Self {
            pack_checksum,
            entries,
        })
    }
}

/// Encode records into a canonical sealed `.pack` buffer and `.idx`.
///
/// Duplicate payloads sharing the same BLAKE3 digest are deduplicated in
/// first-seen order so the resulting index stays strictly sorted and unique.
pub fn encode_pack(
    items: &[(ObjectKind, ObjectEncoding, u16, &[u8])],
) -> Result<(Vec<u8>, PackIndex), PackError> {
    use std::collections::HashSet;

    let mut seen = HashSet::with_capacity(items.len());
    let mut unique = Vec::with_capacity(items.len());
    let mut total_bytes = PACK_HEADER_LEN + PACK_FOOTER_LEN;

    for &(kind, encoding, flags, payload) in items {
        let hash = Hasher::hash(payload);
        if !seen.insert(hash) {
            continue;
        }
        let header = PackRecordHeader {
            kind,
            encoding,
            flags,
            payload_len: payload.len() as u64,
            hash,
        };
        header.validate()?;
        total_bytes = total_bytes
            .checked_add(PACK_RECORD_HEADER_LEN + payload.len())
            .ok_or(PackError::PayloadTooLarge {
                kind,
                len: payload.len() as u64,
                max: kind.max_payload_bytes(),
            })?;
        unique.push((header, payload));
    }

    let entry_count: u32 = unique
        .len()
        .try_into()
        .map_err(|_| PackError::TooManyEntries(u32::MAX))?;
    let pack_header = encode_pack_header(entry_count)?;

    let mut out = Vec::with_capacity(total_bytes);
    out.extend_from_slice(&pack_header);
    let mut entries = Vec::with_capacity(unique.len());
    for (header, payload) in unique {
        let offset = out.len() as u64;
        out.extend_from_slice(&header.encode());
        out.extend_from_slice(payload);
        entries.push(PackIndexEntry {
            hash: header.hash,
            offset,
            payload_len: header.payload_len,
            kind: header.kind,
            encoding: header.encoding,
            flags: header.flags,
        });
    }
    let checksum = compute_pack_checksum(&out);
    out.extend_from_slice(checksum.as_bytes());
    let index = PackIndex::from_entries(checksum, entries)?;
    Ok((out, index))
}

/// Decode and BLAKE3-verify one record at `offset` inside `pack_bytes`.
pub fn decode_record_at(pack_bytes: &[u8], offset: u64) -> Result<PackRecord, PackError> {
    if offset < PACK_HEADER_LEN as u64 {
        return Err(PackError::InvalidOffset);
    }
    let start = usize::try_from(offset).map_err(|_| PackError::InvalidOffset)?;
    if start >= pack_bytes.len() {
        return Err(PackError::Truncated);
    }
    let header = PackRecordHeader::decode(&pack_bytes[start..])?;
    let payload_start = start
        .checked_add(PACK_RECORD_HEADER_LEN)
        .ok_or(PackError::InvalidOffset)?;
    let payload_len =
        usize::try_from(header.payload_len).map_err(|_| PackError::PayloadTooLarge {
            kind: header.kind,
            len: header.payload_len,
            max: header.kind.max_payload_bytes(),
        })?;
    let payload_end = payload_start
        .checked_add(payload_len)
        .ok_or(PackError::Truncated)?;
    if payload_end > pack_bytes.len() {
        return Err(PackError::Truncated);
    }
    let payload = &pack_bytes[payload_start..payload_end];
    if Hasher::hash(payload) != header.hash {
        return Err(PackError::DigestMismatch);
    }
    Ok(PackRecord {
        offset,
        header,
        payload: payload.to_vec(),
    })
}

/// Rebuild a canonical `PackIndex` by validating an entire sealed `.pack`.
pub fn rebuild_index_from_pack(pack_bytes: &[u8]) -> Result<PackIndex, PackError> {
    let min_len = PACK_HEADER_LEN + PACK_FOOTER_LEN;
    if pack_bytes.len() < min_len {
        return Err(PackError::Truncated);
    }
    let expected_count = decode_pack_header(pack_bytes)?;
    let body_end = pack_bytes.len() - PACK_FOOTER_LEN;
    let pack_checksum = compute_pack_checksum(&pack_bytes[..body_end]);
    if pack_bytes[body_end..] != *pack_checksum.as_bytes() {
        return Err(PackError::DigestMismatch);
    }

    let mut cursor = PACK_HEADER_LEN;
    let mut entries = Vec::with_capacity(expected_count.min(4096) as usize);
    let mut actual_count: u32 = 0;

    while cursor < body_end {
        if actual_count >= MAX_PACK_ENTRIES {
            return Err(PackError::TooManyEntries(actual_count));
        }
        let header = PackRecordHeader::decode(&pack_bytes[cursor..body_end])?;
        let payload_start = cursor
            .checked_add(PACK_RECORD_HEADER_LEN)
            .ok_or(PackError::Truncated)?;
        let payload_len =
            usize::try_from(header.payload_len).map_err(|_| PackError::PayloadTooLarge {
                kind: header.kind,
                len: header.payload_len,
                max: header.kind.max_payload_bytes(),
            })?;
        let payload_end = payload_start
            .checked_add(payload_len)
            .ok_or(PackError::Truncated)?;
        if payload_end > body_end {
            return Err(PackError::Truncated);
        }
        if Hasher::hash(&pack_bytes[payload_start..payload_end]) != header.hash {
            return Err(PackError::DigestMismatch);
        }
        entries.push(PackIndexEntry {
            hash: header.hash,
            offset: cursor as u64,
            payload_len: header.payload_len,
            kind: header.kind,
            encoding: header.encoding,
            flags: header.flags,
        });
        cursor = payload_end;
        actual_count += 1;
    }

    if actual_count != expected_count {
        return Err(PackError::EntryCountMismatch {
            header: expected_count,
            actual: actual_count,
        });
    }
    PackIndex::from_entries(pack_checksum, entries)
}

/// Recover every complete, BLAKE3-verified record from a possibly truncated
/// `.pack` byte slice, returning `(records, valid_end_offset)`.
pub fn scan_recoverable_prefix(raw_bytes: &[u8]) -> Result<(Vec<PackRecord>, u64), PackError> {
    if raw_bytes.len() < PACK_HEADER_LEN {
        return Err(PackError::Truncated);
    }
    // Header `entry_count` may be 0 if interrupted before header sealing.
    let _ = decode_pack_header(raw_bytes)?;

    let mut cursor = PACK_HEADER_LEN;
    let mut records = Vec::new();
    while cursor + PACK_RECORD_HEADER_LEN <= raw_bytes.len() {
        let Ok(header) = PackRecordHeader::decode(&raw_bytes[cursor..]) else {
            break;
        };
        let Some(payload_start) = cursor.checked_add(PACK_RECORD_HEADER_LEN) else {
            break;
        };
        let Ok(payload_len) = usize::try_from(header.payload_len) else {
            break;
        };
        let Some(payload_end) = payload_start.checked_add(payload_len) else {
            break;
        };
        if payload_end > raw_bytes.len() {
            break;
        }
        let payload = &raw_bytes[payload_start..payload_end];
        if Hasher::hash(payload) != header.hash {
            break;
        }
        records.push(PackRecord {
            offset: cursor as u64,
            header,
            payload: payload.to_vec(),
        });
        cursor = payload_end;
    }
    Ok((records, cursor as u64))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pack_and_index_round_trip_and_rebuild() {
        let a = b"alpha chunk payload".as_slice();
        let b = b"beta chunk payload!".as_slice();
        let (pack, index) = encode_pack(&[
            (ObjectKind::Chunk, ObjectEncoding::Raw, 0, a),
            (ObjectKind::Chunk, ObjectEncoding::Raw, 0, b),
            // Duplicate payload is coalesced deterministically.
            (ObjectKind::Chunk, ObjectEncoding::Raw, 0, a),
        ])
        .unwrap();
        assert_eq!(index.len(), 2);

        let idx_bytes = index.encode().unwrap();
        let decoded_idx = PackIndex::decode(&idx_bytes).unwrap();
        assert_eq!(decoded_idx, index);

        let rebuilt = rebuild_index_from_pack(&pack).unwrap();
        assert_eq!(rebuilt, index);

        for (hash, expected) in [(Hasher::hash(a), a), (Hasher::hash(b), b)] {
            let entry = decoded_idx.lookup(&hash).expect("indexed");
            let rec = decode_record_at(&pack, entry.offset).unwrap();
            assert_eq!(rec.payload.as_slice(), expected);
        }
    }

    #[test]
    fn rejects_invalid_headers_and_corrupt_checksums() {
        assert_eq!(PackIndex::decode(b"short"), Err(PackError::Truncated));
        let (mut pack, index) =
            encode_pack(&[(ObjectKind::Chunk, ObjectEncoding::Raw, 0, b"immutable")]).unwrap();

        // Corrupt payload byte must trigger DigestMismatch on read & rebuild.
        pack[PACK_HEADER_LEN + PACK_RECORD_HEADER_LEN] ^= 0x01;
        let entry = index.lookup(&Hasher::hash(b"immutable")).unwrap();
        assert_eq!(
            decode_record_at(&pack, entry.offset),
            Err(PackError::DigestMismatch)
        );
        assert_eq!(
            rebuild_index_from_pack(&pack),
            Err(PackError::DigestMismatch)
        );

        // Oversized record length fails before allocating payload.
        let mut huge = [0u8; PACK_RECORD_HEADER_LEN];
        huge[0..4].copy_from_slice(PACK_RECORD_MAGIC);
        huge[4] = ObjectKind::Chunk as u8;
        huge[5] = ObjectEncoding::Raw as u8;
        let over = (ObjectKind::Chunk.max_payload_bytes() + 1).to_be_bytes();
        huge[8..16].copy_from_slice(&over);
        assert!(matches!(
            PackRecordHeader::decode(&huge),
            Err(PackError::PayloadTooLarge { .. })
        ));
    }

    #[test]
    fn recovers_complete_prefix_after_truncated_write() {
        let mut items: Vec<(ObjectKind, ObjectEncoding, u16, Vec<u8>)> = Vec::new();
        for i in 0..10u32 {
            items.push((
                ObjectKind::Chunk,
                ObjectEncoding::Raw,
                0,
                format!("chunk-payload-{i:04}-data").into_bytes(),
            ));
        }
        let refs: Vec<_> = items
            .iter()
            .map(|(k, e, f, p)| (*k, *e, *f, p.as_slice()))
            .collect();
        let (pack, _) = encode_pack(&refs).unwrap();

        // Truncate inside the 7th record (after 6 complete records).
        let rec_len = PACK_RECORD_HEADER_LEN + items[0].3.len();
        let cut = PACK_HEADER_LEN + rec_len * 6 + PACK_RECORD_HEADER_LEN + 4;
        let (recovered, valid_end) = scan_recoverable_prefix(&pack[..cut]).unwrap();
        assert_eq!(recovered.len(), 6);
        assert_eq!(valid_end as usize, PACK_HEADER_LEN + rec_len * 6);
        for (idx, rec) in recovered.iter().enumerate() {
            assert_eq!(rec.payload, items[idx].3);
        }
    }
}
