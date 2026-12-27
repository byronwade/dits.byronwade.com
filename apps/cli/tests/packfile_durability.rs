use std::fs;

use dits::store::pack::{
    rebuild_pack_index_file, recover_truncated_pack_file, PackReader, PackStoreError, PackWriter,
};
use dits_core::{
    envelope::{ObjectEncoding, ObjectKind},
    hash::Hash,
    pack::{PACK_HEADER_LEN, PACK_RECORD_HEADER_LEN},
};
use tempfile::TempDir;

fn synth_chunk(seed: u32, len: usize) -> Vec<u8> {
    let mut x = seed.wrapping_mul(0x9E37_79B9).wrapping_add(1);
    let mut out = vec![0u8; len];
    for byte in &mut out {
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        *byte = (x & 0xFF) as u8;
    }
    out
}

#[test]
fn round_trips_1000_chunks_with_verified_random_reads() {
    let dir = TempDir::new().unwrap();
    let pack_path = dir.path().join("objects.pack");
    let idx_path = dir.path().join("objects.idx");

    let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
    let mut expected: Vec<(Hash, Vec<u8>)> = Vec::with_capacity(1000);
    for i in 0..1000u32 {
        let payload = synth_chunk(i, 1024 + (i as usize % 37));
        let (hash, inserted) = writer
            .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, &payload)
            .unwrap();
        assert!(inserted);
        expected.push((hash, payload));
    }
    let sealed = writer.finish().unwrap();
    assert_eq!(sealed.entry_count, 1000);
    assert_eq!(sealed.fsync_calls, 2);

    let reader = PackReader::open(&pack_path, &idx_path).unwrap();
    // Read in pseudo-random order using a coprime stride.
    for step in 0..1000usize {
        let i = (step * 397) % 1000;
        let (hash, ref want) = expected[i];
        assert!(reader.has(&hash));
        let got = reader.read_verified(&hash).unwrap();
        assert_eq!(&got, want);
    }
}

#[test]
fn rebuilds_index_after_deletion_or_corruption() {
    let dir = TempDir::new().unwrap();
    let pack_path = dir.path().join("store.pack");
    let idx_path = dir.path().join("store.idx");

    let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
    let mut hashes = Vec::new();
    for i in 0..64u32 {
        let payload = synth_chunk(i + 500, 4096);
        let (hash, _) = writer
            .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, &payload)
            .unwrap();
        hashes.push((hash, payload));
    }
    writer.finish().unwrap();
    let original_idx = fs::read(&idx_path).unwrap();

    // Corrupt index and verify open fails closed.
    let mut broken = original_idx.clone();
    broken[24] ^= 0xFF;
    fs::write(&idx_path, &broken).unwrap();
    assert!(PackReader::open(&pack_path, &idx_path).is_err());

    // Delete index, rebuild from .pack, assert byte-identical .idx.
    fs::remove_file(&idx_path).unwrap();
    let rebuilt = rebuild_pack_index_file(&pack_path, &idx_path).unwrap();
    assert_eq!(rebuilt.len(), 64);
    assert_eq!(fs::read(&idx_path).unwrap(), original_idx);

    let reader = PackReader::open(&pack_path, &idx_path).unwrap();
    for (hash, want) in &hashes {
        assert_eq!(&reader.read_verified(hash).unwrap(), want);
    }
}

#[test]
fn detects_bit_flip_payload_corruption_on_read() {
    let dir = TempDir::new().unwrap();
    let pack_path = dir.path().join("bitflip.pack");
    let idx_path = dir.path().join("bitflip.idx");

    let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
    let payload = synth_chunk(42, 8192);
    let (hash, _) = writer
        .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, &payload)
        .unwrap();
    writer.finish().unwrap();

    let mut raw = fs::read(&pack_path).unwrap();
    raw[PACK_HEADER_LEN + PACK_RECORD_HEADER_LEN + 100] ^= 0x80;
    fs::write(&pack_path, &raw).unwrap();

    let reader = PackReader::open(&pack_path, &idx_path).unwrap();
    assert!(matches!(reader.read_verified(&hash), Err(PackStoreError::DigestMismatch { .. })));
}

#[test]
fn recovers_complete_records_from_crash_truncated_pack() {
    let dir = TempDir::new().unwrap();
    let pack_path = dir.path().join("full.pack");
    let idx_path = dir.path().join("full.idx");
    let corrupt_path = dir.path().join("crashed.pack");
    let out_pack = dir.path().join("recovered.pack");
    let out_idx = dir.path().join("recovered.idx");

    let chunk_len = 2048usize;
    let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
    let mut expected = Vec::new();
    for i in 0..100u32 {
        let payload = synth_chunk(i + 900, chunk_len);
        let (hash, _) = writer
            .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, &payload)
            .unwrap();
        expected.push((hash, payload));
    }
    writer.finish().unwrap();

    // Truncate halfway through record #73 (72 complete records intact).
    let rec_size = PACK_RECORD_HEADER_LEN + chunk_len;
    let cut = PACK_HEADER_LEN + rec_size * 72 + PACK_RECORD_HEADER_LEN + 512;
    let full = fs::read(&pack_path).unwrap();
    fs::write(&corrupt_path, &full[..cut]).unwrap();

    let report = recover_truncated_pack_file(&corrupt_path, &out_pack, &out_idx).unwrap();
    assert_eq!(report.recovered_entries, 72);
    assert_eq!(report.discarded_bytes as usize, PACK_RECORD_HEADER_LEN + 512);

    let reader = PackReader::open(&out_pack, &out_idx).unwrap();
    for (hash, want) in expected.iter().take(72) {
        assert_eq!(&reader.read_verified(hash).unwrap(), want);
    }
    for (hash, _) in expected.iter().skip(72) {
        assert!(!reader.has(hash));
    }
}

#[test]
fn typed_lookup_prevents_cross_kind_namespace_collision() {
    let dir = TempDir::new().unwrap();
    let pack_path = dir.path().join("typed.pack");
    let idx_path = dir.path().join("typed.idx");

    let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
    let payload = synth_chunk(77, 1024);
    let (hash, _) = writer
        .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, &payload)
        .unwrap();
    writer.finish().unwrap();

    let reader = PackReader::open(&pack_path, &idx_path).unwrap();
    assert!(reader.has_typed(ObjectKind::Chunk, &hash));
    assert!(!reader.has_typed(ObjectKind::Manifest, &hash));
    assert_eq!(
        reader
            .read_verified_typed(ObjectKind::Chunk, &hash)
            .unwrap(),
        payload
    );
    assert!(matches!(
        reader.read_verified_typed(ObjectKind::Manifest, &hash),
        Err(PackStoreError::NotFound(_))
    ));
}

#[test]
fn open_rejects_oversized_pack_index_before_reading() {
    use dits_core::pack::{
        PackError, MAX_PACK_ENTRIES, PACK_INDEX_ENTRY_LEN, PACK_INDEX_FOOTER_LEN,
        PACK_INDEX_PREFIX_LEN,
    };

    let dir = TempDir::new().unwrap();
    let pack_path = dir.path().join("sparse.pack");
    let idx_path = dir.path().join("sparse.idx");

    let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
    writer
        .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, b"payload")
        .unwrap();
    writer.finish().unwrap();

    let max_idx_bytes = PACK_INDEX_PREFIX_LEN as u64
        + MAX_PACK_ENTRIES as u64 * PACK_INDEX_ENTRY_LEN as u64
        + PACK_INDEX_FOOTER_LEN as u64;
    let oversized = fs::OpenOptions::new().write(true).open(&idx_path).unwrap();
    oversized.set_len(max_idx_bytes + 1).unwrap();
    drop(oversized);

    assert!(matches!(
        PackReader::open(&pack_path, &idx_path),
        Err(PackStoreError::Format(PackError::TooManyEntries(_)))
    ));
}
