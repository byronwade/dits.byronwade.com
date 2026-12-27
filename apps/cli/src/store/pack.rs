//! File-backed Experimental Packfile v1 (`DITSPACK`) writer, reader, and
//! recovery helpers (ADR 0018).
//!
//! Loose objects under `.dits/objects/` remain the Current default store.
//! This module implements single-barrier batch durability, `O(log N)` sorted
//! index lookup with BLAKE3-verified random reads, full index rebuild from
//! `.pack`, and crash-truncated tail recovery.

use std::{
    collections::HashSet,
    fmt,
    fs::{self, File, OpenOptions},
    io::{self, BufWriter, Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
};

use dits_core::{
    envelope::{ObjectEncoding, ObjectKind},
    hash::{Hash, Hasher},
    pack::{
        decode_pack_header, encode_pack_header, PackError, PackIndex, PackIndexEntry,
        PackRecordHeader, MAX_PACK_ENTRIES, PACK_CHECKSUM_DOMAIN, PACK_FOOTER_LEN, PACK_HEADER_LEN,
        PACK_INDEX_ENTRY_LEN, PACK_INDEX_FOOTER_LEN, PACK_INDEX_PREFIX_LEN, PACK_RECORD_HEADER_LEN,
    },
};

const MAX_PACK_INDEX_BYTES: u64 = PACK_INDEX_PREFIX_LEN as u64
    + MAX_PACK_ENTRIES as u64 * PACK_INDEX_ENTRY_LEN as u64
    + PACK_INDEX_FOOTER_LEN as u64;

use super::atomic::{self, temporary_path_in};

/// Errors produced by file-backed Packfile v1 operations.
#[derive(Debug)]
pub enum PackStoreError {
    Io(io::Error),
    Format(PackError),
    PackIndexMismatch,
    NotFound(Hash),
    DigestMismatch { expected: Hash, actual: Hash },
}

impl fmt::Display for PackStoreError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Io(err) => write!(f, "pack I/O error: {err}"),
            Self::Format(err) => write!(f, "pack format error: {err}"),
            Self::PackIndexMismatch => {
                write!(f, "pack index checksum does not match pack file")
            },
            Self::NotFound(hash) => {
                write!(f, "object not found in pack: {}", hash.to_hex())
            },
            Self::DigestMismatch { expected, actual } => write!(
                f,
                "pack payload digest mismatch: expected {}, got {}",
                expected.to_hex(),
                actual.to_hex()
            ),
        }
    }
}

impl std::error::Error for PackStoreError {}

impl From<io::Error> for PackStoreError {
    fn from(err: io::Error) -> Self {
        Self::Io(err)
    }
}

impl From<PackError> for PackStoreError {
    fn from(err: PackError) -> Self {
        Self::Format(err)
    }
}

/// Summary returned after sealing a `.pack` and `.idx` pair.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SealedPack {
    pub pack_path:     PathBuf,
    pub index_path:    PathBuf,
    pub entry_count:   u32,
    pub pack_bytes:    u64,
    pub index_bytes:   u64,
    pub pack_checksum: Hash,
    pub fsync_calls:   u32,
}

/// Summary returned after recovering a truncated or unsealed `.pack` file.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RecoveryReport {
    pub recovered_entries: u32,
    pub valid_end_offset:  u64,
    pub original_bytes:    u64,
    pub discarded_bytes:   u64,
    pub sealed:            SealedPack,
}

/// Streaming single-barrier writer for `DITSPACK` v1 containers.
pub struct PackWriter {
    staging_dir: PathBuf,
    temp_pack:   PathBuf,
    pack_dest:   PathBuf,
    index_dest:  PathBuf,
    writer:      Option<BufWriter<File>>,
    body_hasher: Hasher,
    seen:        HashSet<Hash>,
    entries:     Vec<PackIndexEntry>,
    cursor:      u64,
    finished:    bool,
}

impl PackWriter {
    /// Start writing a new temporary `.pack` alongside `pack_dest`.
    pub fn create(
        pack_dest: impl Into<PathBuf>,
        index_dest: impl Into<PathBuf>,
    ) -> Result<Self, PackStoreError> {
        let pack_dest = pack_dest.into();
        let index_dest = index_dest.into();
        let staging_dir = pack_dest
            .parent()
            .filter(|p| !p.as_os_str().is_empty())
            .unwrap_or_else(|| Path::new("."))
            .to_path_buf();
        fs::create_dir_all(&staging_dir)?;
        if let Some(parent) = index_dest.parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent)?;
            }
        }
        let temp_pack = temporary_path_in(&staging_dir);
        let file = OpenOptions::new()
            .write(true)
            .read(true)
            .create_new(true)
            .open(&temp_pack)?;
        let mut writer = BufWriter::with_capacity(256 * 1024, file);
        let placeholder = encode_pack_header(0)?;
        writer.write_all(&placeholder)?;
        Ok(Self {
            staging_dir,
            temp_pack,
            pack_dest,
            index_dest,
            writer: Some(writer),
            body_hasher: Hasher::new(),
            seen: HashSet::new(),
            entries: Vec::new(),
            cursor: PACK_HEADER_LEN as u64,
            finished: false,
        })
    }

    /// Append one object record if its BLAKE3 hash is not already present.
    ///
    /// Returns `(hash, inserted)` where `inserted` is `false` for duplicates.
    pub fn append(
        &mut self,
        kind: ObjectKind,
        encoding: ObjectEncoding,
        flags: u16,
        payload: &[u8],
    ) -> Result<(Hash, bool), PackStoreError> {
        let hash = Hasher::hash(payload);
        if !self.seen.insert(hash) {
            return Ok((hash, false));
        }
        if self.entries.len() >= MAX_PACK_ENTRIES as usize {
            return Err(PackError::TooManyEntries(MAX_PACK_ENTRIES).into());
        }
        let header =
            PackRecordHeader { kind, encoding, flags, payload_len: payload.len() as u64, hash };
        header.validate()?;
        let encoded_hdr = header.encode();
        let writer = self.writer.as_mut().expect("pack writer active");
        writer.write_all(&encoded_hdr)?;
        writer.write_all(payload)?;
        let offset = self.cursor;
        self.cursor = self
            .cursor
            .checked_add(PACK_RECORD_HEADER_LEN as u64 + payload.len() as u64)
            .ok_or(PackError::InvalidOffset)?;
        self.entries.push(PackIndexEntry {
            hash,
            offset,
            payload_len: header.payload_len,
            kind,
            encoding,
            flags,
        });
        Ok((hash, true))
    }

    /// Stream one record from `reader` if `expected_hash` is not already
    /// present, verifying BLAKE3 without buffering the full payload in RAM.
    ///
    /// On duplicate hashes, returns `Ok(false)` without consuming `reader`.
    pub fn append_from_reader(
        &mut self,
        kind: ObjectKind,
        encoding: ObjectEncoding,
        flags: u16,
        payload_len: u64,
        expected_hash: Hash,
        reader: &mut impl Read,
    ) -> Result<bool, PackStoreError> {
        if !self.seen.insert(expected_hash) {
            return Ok(false);
        }
        if self.entries.len() >= MAX_PACK_ENTRIES as usize {
            return Err(PackError::TooManyEntries(MAX_PACK_ENTRIES).into());
        }
        let header = PackRecordHeader { kind, encoding, flags, payload_len, hash: expected_hash };
        header.validate()?;
        let encoded_hdr = header.encode();
        let writer = self.writer.as_mut().expect("pack writer active");
        writer.write_all(&encoded_hdr)?;

        let mut hasher = Hasher::new();
        let mut buf = [0u8; 64 * 1024];
        let mut remaining = payload_len;
        while remaining > 0 {
            let want = remaining.min(buf.len() as u64) as usize;
            reader.read_exact(&mut buf[..want])?;
            hasher.update(&buf[..want]);
            writer.write_all(&buf[..want])?;
            remaining -= want as u64;
        }
        let actual = hasher.finalize();
        if actual != expected_hash {
            return Err(PackStoreError::DigestMismatch { expected: expected_hash, actual });
        }

        let offset = self.cursor;
        self.cursor = self
            .cursor
            .checked_add(PACK_RECORD_HEADER_LEN as u64 + payload_len)
            .ok_or(PackError::InvalidOffset)?;
        self.entries.push(PackIndexEntry {
            hash: expected_hash,
            offset,
            payload_len,
            kind,
            encoding,
            flags,
        });
        Ok(true)
    }

    /// Seal the header, append footer digest, sync once, and publish `.idx`.
    pub fn finish(mut self) -> Result<SealedPack, PackStoreError> {
        let entry_count: u32 = self
            .entries
            .len()
            .try_into()
            .map_err(|_| PackError::TooManyEntries(u32::MAX))?;
        let header = encode_pack_header(entry_count)?;
        let mut writer = self.writer.take().expect("pack writer active");
        writer.flush()?;

        let mut file = writer.into_inner().map_err(|err| err.into_error())?;

        // Patch final entry_count into the 16-byte header.
        file.seek(SeekFrom::Start(0))?;
        file.write_all(&header)?;

        // Stream the sealed body into the domain-separated footer digest.
        file.seek(SeekFrom::Start(0))?;
        self.body_hasher = Hasher::new();
        self.body_hasher.update(PACK_CHECKSUM_DOMAIN);
        let mut buf = vec![0u8; 64 * 1024];
        let mut remaining = self.cursor;
        while remaining > 0 {
            let chunk = remaining.min(buf.len() as u64) as usize;
            file.read_exact(&mut buf[..chunk])?;
            self.body_hasher.update(&buf[..chunk]);
            remaining -= chunk as u64;
        }
        let pack_checksum = self.body_hasher.finalize();
        file.write_all(pack_checksum.as_bytes())?;

        // One durable flush covers every record in this pack file.
        file.sync_all()?;
        drop(file);

        fs::rename(&self.temp_pack, &self.pack_dest)?;
        self.finished = true;

        let entries = std::mem::take(&mut self.entries);
        let index = PackIndex::from_entries(pack_checksum, entries)?;
        let idx_bytes = index.encode()?;
        atomic::replace_file(&self.staging_dir, &self.index_dest, &idx_bytes)?;
        if self.index_dest.parent() != Some(self.staging_dir.as_path()) {
            atomic::sync_directory(&self.staging_dir);
        }

        Ok(SealedPack {
            pack_path: self.pack_dest.clone(),
            index_path: self.index_dest.clone(),
            entry_count,
            pack_bytes: self.cursor + PACK_FOOTER_LEN as u64,
            index_bytes: idx_bytes.len() as u64,
            pack_checksum,
            fsync_calls: 2,
        })
    }
}

impl Drop for PackWriter {
    fn drop(&mut self) {
        if !self.finished {
            let _ = fs::remove_file(&self.temp_pack);
        }
    }
}

/// Random-access, BLAKE3-verifying reader for a sealed `DITSPACK` v1 pair.
pub struct PackReader {
    pack_path: PathBuf,
    index:     PackIndex,
}

impl PackReader {
    /// Load and validate `index_path` against `pack_path`'s footer digest.
    pub fn open(
        pack_path: impl Into<PathBuf>,
        index_path: impl AsRef<Path>,
    ) -> Result<Self, PackStoreError> {
        let pack_path = pack_path.into();
        let index_path = index_path.as_ref();
        let meta = fs::symlink_metadata(index_path)?;
        if !meta.is_file() {
            return Err(PackStoreError::Io(io::Error::new(
                io::ErrorKind::InvalidData,
                "pack index must be a regular file",
            )));
        }
        if meta.len() > MAX_PACK_INDEX_BYTES {
            return Err(PackError::TooManyEntries(MAX_PACK_ENTRIES).into());
        }
        let idx_bytes = fs::read(index_path)?;
        let index = PackIndex::decode(&idx_bytes)?;
        let footer = read_pack_footer(&pack_path)?;
        if footer != index.pack_checksum {
            return Err(PackStoreError::PackIndexMismatch);
        }
        Ok(Self { pack_path, index })
    }

    /// Access the loaded canonical index.
    pub fn index(&self) -> &PackIndex {
        &self.index
    }

    /// Return whether `hash` exists in this pack's index.
    pub fn has(&self, hash: &Hash) -> bool {
        self.index.lookup(hash).is_some()
    }

    /// Return whether `(kind, hash)` exists in this pack's index.
    pub fn has_typed(&self, kind: ObjectKind, hash: &Hash) -> bool {
        self.index.lookup_typed(kind, hash).is_some()
    }

    /// Seek directly to `hash`, read only that record, and verify BLAKE3.
    pub fn read_verified(&self, hash: &Hash) -> Result<Vec<u8>, PackStoreError> {
        let entry = self
            .index
            .lookup(hash)
            .ok_or(PackStoreError::NotFound(*hash))?;
        self.read_entry_verified(entry, hash, None)
    }

    /// Seek directly to `(kind, hash)`, verify record kind, and verify BLAKE3.
    pub fn read_verified_typed(
        &self,
        kind: ObjectKind,
        hash: &Hash,
    ) -> Result<Vec<u8>, PackStoreError> {
        let entry = self
            .index
            .lookup_typed(kind, hash)
            .ok_or(PackStoreError::NotFound(*hash))?;
        self.read_entry_verified(entry, hash, Some(kind))
    }

    fn read_entry_verified(
        &self,
        entry: PackIndexEntry,
        hash: &Hash,
        expected_kind: Option<ObjectKind>,
    ) -> Result<Vec<u8>, PackStoreError> {
        let mut file = File::open(&self.pack_path)?;
        file.seek(SeekFrom::Start(entry.offset))?;

        let mut raw_hdr = [0u8; PACK_RECORD_HEADER_LEN];
        file.read_exact(&mut raw_hdr)?;
        let header = PackRecordHeader::decode(&raw_hdr)?;
        if expected_kind.is_some_and(|k| header.kind != k) {
            return Err(PackStoreError::NotFound(*hash));
        }
        if header.hash != *hash || header.payload_len != entry.payload_len {
            return Err(PackError::DigestMismatch.into());
        }
        let len = usize::try_from(header.payload_len).map_err(|_| PackError::PayloadTooLarge {
            kind: header.kind,
            len:  header.payload_len,
            max:  header.kind.max_payload_bytes(),
        })?;
        let mut payload = vec![0u8; len];
        file.read_exact(&mut payload)?;

        let actual = Hasher::hash(&payload);
        if actual != header.hash {
            return Err(PackStoreError::DigestMismatch { expected: header.hash, actual });
        }
        Ok(payload)
    }
}

/// Read the trailing 32-byte footer checksum from a sealed `.pack` file.
pub fn read_pack_footer(pack_path: &Path) -> Result<Hash, PackStoreError> {
    let mut file = File::open(pack_path)?;
    let len = file.metadata()?.len();
    if len < (PACK_HEADER_LEN + PACK_FOOTER_LEN) as u64 {
        return Err(PackError::Truncated.into());
    }
    file.seek(SeekFrom::End(-(PACK_FOOTER_LEN as i64)))?;
    let mut bytes = [0u8; PACK_FOOTER_LEN];
    file.read_exact(&mut bytes)?;
    Ok(Hash::from_bytes(bytes))
}

/// Rebuild `index_path` by streaming and validating every record in `pack_path`
/// using constant buffer memory (no full-pack `fs::read`).
pub fn rebuild_pack_index_file(
    pack_path: &Path,
    index_path: &Path,
) -> Result<PackIndex, PackStoreError> {
    let mut file = File::open(pack_path)?;
    let len = file.metadata()?.len();
    if len < (PACK_HEADER_LEN + PACK_FOOTER_LEN) as u64 {
        return Err(PackError::Truncated.into());
    }
    let body_end = len - PACK_FOOTER_LEN as u64;

    let mut hdr = [0u8; PACK_HEADER_LEN];
    file.read_exact(&mut hdr)?;
    let header_count = decode_pack_header(&hdr)?;

    let mut body_hasher = Hasher::new();
    body_hasher.update(PACK_CHECKSUM_DOMAIN);
    body_hasher.update(&hdr);

    let mut entries = Vec::with_capacity((header_count as usize).min(1024));
    let mut buf = [0u8; 64 * 1024];
    let mut cursor = PACK_HEADER_LEN as u64;

    while cursor < body_end {
        if body_end - cursor < PACK_RECORD_HEADER_LEN as u64 {
            return Err(PackError::Truncated.into());
        }
        let mut raw_rec_hdr = [0u8; PACK_RECORD_HEADER_LEN];
        file.read_exact(&mut raw_rec_hdr)?;
        let rec_hdr = PackRecordHeader::decode(&raw_rec_hdr)?;
        let next_cursor = cursor
            .checked_add(PACK_RECORD_HEADER_LEN as u64)
            .and_then(|v| v.checked_add(rec_hdr.payload_len))
            .ok_or(PackError::InvalidOffset)?;
        if next_cursor > body_end {
            return Err(PackError::Truncated.into());
        }
        body_hasher.update(&raw_rec_hdr);

        let mut rec_hasher = Hasher::new();
        let mut remaining = rec_hdr.payload_len;
        while remaining > 0 {
            let want = remaining.min(buf.len() as u64) as usize;
            file.read_exact(&mut buf[..want])?;
            body_hasher.update(&buf[..want]);
            rec_hasher.update(&buf[..want]);
            remaining -= want as u64;
        }
        let actual = rec_hasher.finalize();
        if actual != rec_hdr.hash {
            return Err(PackStoreError::DigestMismatch { expected: rec_hdr.hash, actual });
        }
        entries.push(PackIndexEntry {
            hash:        rec_hdr.hash,
            offset:      cursor,
            payload_len: rec_hdr.payload_len,
            kind:        rec_hdr.kind,
            encoding:    rec_hdr.encoding,
            flags:       rec_hdr.flags,
        });
        cursor = next_cursor;
    }

    if entries.len() != header_count as usize {
        return Err(PackError::EntryCountMismatch {
            header: header_count,
            actual: entries.len() as u32,
        }
        .into());
    }

    let mut footer_bytes = [0u8; PACK_FOOTER_LEN];
    file.read_exact(&mut footer_bytes)?;
    let footer = Hash::from_bytes(footer_bytes);
    let computed = body_hasher.finalize();
    if computed != footer {
        return Err(PackError::PackChecksumMismatch.into());
    }

    let index = PackIndex::from_entries(footer, entries)?;
    let idx_bytes = index.encode()?;
    let staging_dir = index_path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    fs::create_dir_all(staging_dir)?;
    atomic::replace_file(staging_dir, index_path, &idx_bytes)?;
    Ok(index)
}

/// Recover every complete BLAKE3-verified record from a truncated or unsealed
/// `.pack` file via streaming I/O and publish a clean sealed `.pack` + `.idx`.
pub fn recover_truncated_pack_file(
    corrupt_pack_path: &Path,
    out_pack_path: &Path,
    out_index_path: &Path,
) -> Result<RecoveryReport, PackStoreError> {
    let mut input = File::open(corrupt_pack_path)?;
    let original_bytes = input.metadata()?.len();
    if original_bytes < PACK_HEADER_LEN as u64 {
        return Err(PackError::Truncated.into());
    }
    let mut hdr = [0u8; PACK_HEADER_LEN];
    input.read_exact(&mut hdr)?;
    let _ = decode_pack_header(&hdr)?;

    let mut valid_records: Vec<(u64, PackRecordHeader)> = Vec::new();
    let mut buf = [0u8; 64 * 1024];
    let mut cursor = PACK_HEADER_LEN as u64;

    while cursor < original_bytes {
        if original_bytes - cursor < PACK_RECORD_HEADER_LEN as u64 {
            break;
        }
        let mut raw_rec_hdr = [0u8; PACK_RECORD_HEADER_LEN];
        if input.read_exact(&mut raw_rec_hdr).is_err() {
            break;
        }
        let Ok(rec_hdr) = PackRecordHeader::decode(&raw_rec_hdr) else {
            break;
        };
        let Some(next_cursor) = cursor
            .checked_add(PACK_RECORD_HEADER_LEN as u64)
            .and_then(|v| v.checked_add(rec_hdr.payload_len))
        else {
            break;
        };
        if next_cursor > original_bytes {
            break;
        }

        let mut rec_hasher = Hasher::new();
        let mut remaining = rec_hdr.payload_len;
        let mut ok = true;
        while remaining > 0 {
            let want = remaining.min(buf.len() as u64) as usize;
            if input.read_exact(&mut buf[..want]).is_err() {
                ok = false;
                break;
            }
            rec_hasher.update(&buf[..want]);
            remaining -= want as u64;
        }
        if !ok || rec_hasher.finalize() != rec_hdr.hash {
            break;
        }
        valid_records.push((cursor, rec_hdr));
        cursor = next_cursor;
    }

    let valid_end_offset = cursor;
    let discarded_bytes = original_bytes.saturating_sub(valid_end_offset);

    let mut writer = PackWriter::create(out_pack_path, out_index_path)?;
    for (offset, rec_hdr) in &valid_records {
        input.seek(SeekFrom::Start(offset + PACK_RECORD_HEADER_LEN as u64))?;
        writer.append_from_reader(
            rec_hdr.kind,
            rec_hdr.encoding,
            rec_hdr.flags,
            rec_hdr.payload_len,
            rec_hdr.hash,
            &mut input,
        )?;
    }
    let sealed = writer.finish()?;
    debug_assert_eq!(read_pack_footer(&sealed.pack_path)?, sealed.pack_checksum);

    Ok(RecoveryReport {
        recovered_entries: sealed.entry_count,
        valid_end_offset,
        original_bytes,
        discarded_bytes,
        sealed,
    })
}
