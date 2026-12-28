//! Engine and repository micro-benchmarks for the canonical `dits` binary.
//!
//! These are #[ignore]d so they don't run in the normal test pass. The bench
//! collector (`scripts/bench/run.mjs`, `npm run bench`) runs them with
//! `--ignored --nocapture` and scrapes the `DITS_BENCH:` lines.
//!
//! They benchmark the SAME chunking + hashing + repository paths the real
//! binary uses, so website numbers stay tied to measurable code.

use std::{io::Cursor, time::Instant};

use dits::{
    core::{chunk_data, stream_chunk_reader, ChunkerConfig, Hasher},
    Repository,
};
use tempfile::tempdir;

const MIB: usize = 1024 * 1024;

/// Deterministic pseudo-random fill (no rng → stable across runs).
fn make_bytes(size: usize) -> Vec<u8> {
    let mut v = Vec::with_capacity(size);
    let mut x: u64 = 0x9E3779B97F4A7C15;
    while v.len() < size {
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        v.extend_from_slice(&x.to_le_bytes());
    }
    v.truncate(size);
    v
}

fn emit_mb_per_s(suite: &str, name: &str, bytes_per_iter: usize, iters: u64, ms_total: f64) {
    let mb = (bytes_per_iter as f64 * iters as f64) / (MIB as f64);
    let value = mb / (ms_total / 1000.0);
    println!(
        r#"DITS_BENCH: {{"suite":"{suite}","name":"{name}","metric":"throughput","unit":"mb_per_s","value":{value},"iterations":{iters},"bytes_per_iter":{bytes_per_iter},"elapsed_ms_total":{ms_total}}}"#
    );
}

fn emit_wall_ms(suite: &str, name: &str, iters: u64, ms_total: f64, bytes_per_iter: Option<usize>) {
    let value = ms_total / iters as f64;
    let bytes = bytes_per_iter
        .map(|b| format!(r#","bytes_per_iter":{b}"#))
        .unwrap_or_default();
    println!(
        r#"DITS_BENCH: {{"suite":"{suite}","name":"{name}","metric":"latency","unit":"ms","value":{value},"iterations":{iters},"elapsed_ms_total":{ms_total}{bytes}}}"#
    );
}

#[test]
#[ignore]
fn bench_fastcdc_chunk_32mib() {
    let data = make_bytes(32 * MIB);
    let cfg = ChunkerConfig::media();
    let iters = 5u64;
    // warm up
    let _ = chunk_data(&data, &cfg);
    let t0 = Instant::now();
    for _ in 0..iters {
        let chunks = chunk_data(&data, &cfg);
        std::hint::black_box(&chunks);
    }
    let ms = t0.elapsed().as_secs_f64() * 1000.0;
    emit_mb_per_s("rust.dits-engine", "FastCDC chunk (32 MiB)", 32 * MIB, iters, ms);
}

#[test]
#[ignore]
fn bench_fastcdc_stream_32mib() {
    let data = make_bytes(32 * MIB);
    let cfg = ChunkerConfig::media();
    let iters = 5u64;
    let _ = stream_chunk_reader(Cursor::new(&data), &cfg, |_| Ok(())).unwrap();
    let t0 = Instant::now();
    for _ in 0..iters {
        let summary = stream_chunk_reader(Cursor::new(&data), &cfg, |chunk| {
            std::hint::black_box(chunk);
            Ok(())
        })
        .unwrap();
        std::hint::black_box(&summary);
    }
    let ms = t0.elapsed().as_secs_f64() * 1000.0;
    emit_mb_per_s("rust.dits-engine", "FastCDC stream (32 MiB)", 32 * MIB, iters, ms);
}

#[test]
#[ignore]
fn bench_blake3_hash_1mib() {
    let data = make_bytes(MIB);
    let iters = 200u64;
    let _ = Hasher::hash(&data);
    let t0 = Instant::now();
    for _ in 0..iters {
        let h = Hasher::hash(&data);
        std::hint::black_box(&h);
    }
    let ms = t0.elapsed().as_secs_f64() * 1000.0;
    emit_mb_per_s("rust.dits-engine", "BLAKE3 hash (1 MiB)", MIB, iters, ms);
}

#[test]
#[ignore]
fn bench_sha256_hash_1mib() {
    use sha2::{Digest, Sha256};
    let data = make_bytes(MIB);
    let iters = 100u64;
    let _ = Sha256::digest(&data);
    let t0 = Instant::now();
    for _ in 0..iters {
        let h = Sha256::digest(&data);
        std::hint::black_box(&h);
    }
    let ms = t0.elapsed().as_secs_f64() * 1000.0;
    emit_mb_per_s("rust.dits-engine", "SHA-256 hash (1 MiB)", MIB, iters, ms);
}

/// End-to-end local repository path: stage a large classified binary (streaming
/// FastCDC ingest), commit, delete the working copy, and check it out again.
///
/// This is a single-machine wall-time measurement of the library API, not a
/// claim about remote transfer, packfiles, or competitive baselines.
#[test]
#[ignore]
fn bench_repo_add_commit_checkout_32mib() {
    let size = 32 * MIB;
    let content = make_bytes(size);
    let iters = 3u64;
    let mut add_ms = 0.0;
    let mut commit_ms = 0.0;
    let mut checkout_ms = 0.0;

    for _ in 0..iters {
        let temp = tempdir().unwrap();
        let repo = Repository::init(temp.path()).unwrap();
        let path = temp.path().join("asset.bin");
        std::fs::write(&path, &content).unwrap();

        let t_add = Instant::now();
        let add = repo.add("asset.bin").unwrap();
        add_ms += t_add.elapsed().as_secs_f64() * 1000.0;
        assert!(add.files_staged == 1);
        assert!(add.new_chunks + add.dedup_chunks > 1);

        let t_commit = Instant::now();
        let commit = repo.commit("bench snapshot").unwrap();
        commit_ms += t_commit.elapsed().as_secs_f64() * 1000.0;

        std::fs::remove_file(&path).unwrap();
        let t_checkout = Instant::now();
        let checkout = repo.checkout(&commit.hash).unwrap();
        checkout_ms += t_checkout.elapsed().as_secs_f64() * 1000.0;
        assert_eq!(checkout.files_restored, 1);
        assert_eq!(std::fs::read(&path).unwrap(), content);
    }

    let total_ms = add_ms + commit_ms + checkout_ms;

    emit_wall_ms("rust.dits-repo", "add 32 MiB binary (streaming)", iters, add_ms, Some(size));
    emit_wall_ms("rust.dits-repo", "commit after 32 MiB add", iters, commit_ms, Some(size));
    emit_wall_ms("rust.dits-repo", "checkout 32 MiB binary", iters, checkout_ms, Some(size));
    emit_wall_ms("rust.dits-repo", "add+commit+checkout 32 MiB", iters, total_ms, Some(size));
    emit_mb_per_s("rust.dits-repo", "add 32 MiB binary throughput", size, iters, add_ms);
}

/// Time the second add and measure object-store growth across commits.
/// An exact recipe can reference the first version without staging any
/// ordinary chunks. Check both versions independently of the representation.
#[test]
#[ignore]
fn bench_repo_dedup_append_edit() {
    let base = make_bytes(32 * MIB);
    let mut edited = base.clone();
    // The appended MiB repeats the original prefix. Also change a middle byte.
    edited.extend_from_slice(&make_bytes(MIB));
    edited[16 * MIB] = edited[16 * MIB].wrapping_add(1);

    let temp = tempdir().unwrap();
    let repo = Repository::init(temp.path()).unwrap();
    let path = temp.path().join("clip.bin");
    std::fs::write(&path, &base).unwrap();
    repo.add("clip.bin").unwrap();
    let v1 = repo.commit("v1").unwrap();
    let before = repo.stats().unwrap().storage_bytes;

    std::fs::write(&path, &edited).unwrap();
    let t0 = Instant::now();
    let add = repo.add("clip.bin").unwrap();
    let ms = t0.elapsed().as_secs_f64() * 1000.0;
    assert_eq!(add.files_staged, 1);
    assert!(
        add.dedup_chunks > 0 || (add.recipe_files == 1 && add.recipe_bytes > 0),
        "expected chunk reuse or an exact recipe, got {add:?}"
    );
    let v2 = repo.commit("v2").unwrap();
    let growth = repo
        .stats()
        .unwrap()
        .storage_bytes
        .checked_sub(before)
        .unwrap();
    // Allow a MiB for the append and another for the edit and object headers.
    assert!((1..=2 * MIB as u64).contains(&growth), "object store grew by {growth} bytes");

    // Exclude verification from the timed add. Rebuild the edited version
    // from an empty working path so a no-op checkout cannot pass this test.
    std::fs::remove_file(&path).unwrap();
    repo.checkout(&v2.hash).unwrap();
    assert!(std::fs::read(&path).unwrap() == edited, "incorrect edited bytes");
    repo.checkout(&v1.hash).unwrap();
    assert!(std::fs::read(&path).unwrap() == base, "incorrect original bytes");

    emit_wall_ms("rust.dits-repo", "re-add append-ish 33 MiB edit", 1, ms, Some(edited.len()));
    println!(
        r#"DITS_BENCH: {{"suite":"rust.dits-repo","name":"append-ish edit object store growth","metric":"count","unit":"bytes","value":{growth},"iterations":1,"elapsed_ms_total":{ms}}}"#
    );
    println!(
        r#"DITS_BENCH: {{"suite":"rust.dits-repo","name":"append-ish edit new chunks","metric":"count","unit":"chunks","value":{},"iterations":1,"elapsed_ms_total":{ms}}}"#,
        add.new_chunks
    );
    println!(
        r#"DITS_BENCH: {{"suite":"rust.dits-repo","name":"append-ish edit dedup chunks","metric":"count","unit":"chunks","value":{},"iterations":1,"elapsed_ms_total":{ms}}}"#,
        add.dedup_chunks
    );
}

#[test]
#[ignore]
fn bench_mp4_structure_edit_dedup() {
    let atom = |kind: &[u8; 4], body: &[u8]| -> Vec<u8> {
        let mut out = ((body.len() as u32) + 8).to_be_bytes().to_vec();
        out.extend_from_slice(kind);
        out.extend_from_slice(body);
        out
    };
    let ftyp = atom(b"ftyp", b"isom\0\0\x02\0isomiso2avc1mp41");
    let moov = |offset: u32| -> Vec<u8> {
        let mut stco = vec![0u8; 4];
        stco.extend_from_slice(&1u32.to_be_bytes());
        stco.extend_from_slice(&offset.to_be_bytes());
        let stbl = atom(b"stbl", &atom(b"stco", &stco));
        let minf = atom(b"minf", &stbl);
        let mdia = atom(b"mdia", &[atom(b"hdlr", &[0; 24]), minf].concat());
        let trak = atom(b"trak", &[atom(b"tkhd", &[0; 84]), mdia].concat());
        atom(b"moov", &[atom(b"mvhd", &[0; 100]), trak].concat())
    };
    let payload = make_bytes(16 * MIB);
    let build = |padding: usize| {
        let free = atom(b"free", &vec![0u8; padding]);
        let start = (ftyp.len() + moov(0).len() + free.len() + 8) as u32;
        [ftyp.clone(), moov(start), free, atom(b"mdat", &payload)].concat()
    };

    let v1 = build(64);
    let v2 = build(1024);
    let temp = tempdir().unwrap();
    let repo = Repository::init(temp.path()).unwrap();
    let path = temp.path().join("clip.mp4");
    std::fs::write(&path, &v1).unwrap();
    repo.add("clip.mp4").unwrap();
    repo.commit("v1").unwrap();
    let before = repo.stats().unwrap().storage_bytes;

    std::fs::write(&path, &v2).unwrap();
    let t0 = Instant::now();
    let add = repo.add("clip.mp4").unwrap();
    let ms = t0.elapsed().as_secs_f64() * 1000.0;
    assert_eq!(add.new_chunks, 0);
    let c2 = repo.commit("v2 metadata pad").unwrap();
    let growth = repo.stats().unwrap().storage_bytes.saturating_sub(before);
    assert!(growth < 8192, "expected < 8 KiB growth, got {growth}");

    std::fs::remove_file(&path).unwrap();
    repo.checkout(&c2.hash).unwrap();
    assert_eq!(std::fs::read(&path).unwrap(), v2);

    emit_wall_ms("rust.dits-repo", "re-add MP4 metadata edit (16 MiB)", 1, ms, Some(v2.len()));
    println!(
        r#"DITS_BENCH: {{"suite":"rust.dits-repo","name":"MP4 metadata edit object store growth","metric":"count","unit":"bytes","value":{growth},"iterations":1,"elapsed_ms_total":{ms}}}"#
    );
    println!(
        r#"DITS_BENCH: {{"suite":"rust.dits-repo","name":"MP4 metadata edit new media chunks","metric":"count","unit":"chunks","value":{},"iterations":1,"elapsed_ms_total":{ms}}}"#,
        add.new_chunks
    );
}

#[test]
#[ignore]
fn bench_repo_checkout_noop_sparse_full() {
    const FILES: usize = 200;
    const FILE_SIZE: usize = 64 * 1024;
    const ITERS: u64 = 3;

    let temp = tempdir().unwrap();
    let repo = Repository::init(temp.path()).unwrap();
    for i in 0..FILES {
        let dir = temp.path().join(format!("dir{}", i % 10));
        std::fs::create_dir_all(&dir).unwrap();
        let mut buf = make_bytes(FILE_SIZE);
        buf[0] = (i & 0xFF) as u8;
        buf[1] = 1;
        std::fs::write(dir.join(format!("file_{i:03}.bin")), buf).unwrap();
    }
    repo.add(".").unwrap();
    repo.commit("main 200 files").unwrap();

    // Sparse branch modifies 1 of 200 files.
    repo.create_branch("sparse").unwrap();
    repo.checkout_branch("sparse").unwrap();
    let mut sparse_buf = make_bytes(FILE_SIZE);
    sparse_buf[0] = 42;
    sparse_buf[1] = 2;
    std::fs::write(temp.path().join("dir2/file_042.bin"), sparse_buf).unwrap();
    repo.add(".").unwrap();
    repo.commit("sparse 1 file").unwrap();

    // Full branch modifies all 200 files.
    repo.checkout_branch("main").unwrap();
    repo.create_branch("full").unwrap();
    repo.checkout_branch("full").unwrap();
    for i in 0..FILES {
        let dir = temp.path().join(format!("dir{}", i % 10));
        let mut buf = make_bytes(FILE_SIZE);
        buf[0] = (i & 0xFF) as u8;
        buf[1] = 3;
        std::fs::write(dir.join(format!("file_{i:03}.bin")), buf).unwrap();
    }
    repo.add(".").unwrap();
    repo.commit("full 200 files").unwrap();
    repo.checkout_branch("main").unwrap();

    // Warm up no-op.
    let noop = repo.checkout_branch("main").unwrap();
    assert_eq!((noop.files_restored, noop.files_removed), (0, 0));

    let t_noop = Instant::now();
    for _ in 0..ITERS {
        let r = repo.checkout_branch("main").unwrap();
        assert_eq!((r.files_restored, r.files_removed), (0, 0));
    }
    let noop_ms = t_noop.elapsed().as_secs_f64() * 1000.0;

    let mut sparse_ms = 0.0;
    for _ in 0..ITERS {
        let t0 = Instant::now();
        let r = repo.checkout_branch("sparse").unwrap();
        sparse_ms += t0.elapsed().as_secs_f64() * 1000.0;
        assert_eq!((r.files_restored, r.files_removed), (1, 0));
        let back = repo.checkout_branch("main").unwrap();
        assert_eq!((back.files_restored, back.files_removed), (1, 0));
    }

    let mut full_ms = 0.0;
    for _ in 0..ITERS {
        let t0 = Instant::now();
        let r = repo.checkout_branch("full").unwrap();
        full_ms += t0.elapsed().as_secs_f64() * 1000.0;
        assert_eq!((r.files_restored, r.files_removed), (FILES, 0));
        let back = repo.checkout_branch("main").unwrap();
        assert_eq!((back.files_restored, back.files_removed), (FILES, 0));
    }

    let total_bytes = FILES * FILE_SIZE;
    emit_wall_ms("rust.dits-repo", "checkout 200 files (no-op)", ITERS, noop_ms, Some(total_bytes));
    emit_wall_ms(
        "rust.dits-repo",
        "checkout 200 files (1-file sparse)",
        ITERS,
        sparse_ms,
        Some(FILE_SIZE),
    );
    emit_wall_ms(
        "rust.dits-repo",
        "checkout 200 files (200-file full)",
        ITERS,
        full_ms,
        Some(total_bytes),
    );
}

#[test]
#[ignore]
fn bench_repo_status_cold_warm_hint() {
    use std::collections::BTreeSet;

    use dits::store::MonitorHint;

    const FILES: usize = 1_000;
    const FILE_SIZE: usize = 8 * 1024;

    let temp = tempdir().unwrap();
    let repo = Repository::init(temp.path()).unwrap();
    for i in 0..FILES {
        let dir = temp.path().join(format!("dir{:02}", i % 20));
        std::fs::create_dir_all(&dir).unwrap();
        let mut buf = make_bytes(FILE_SIZE);
        buf[0] = (i & 0xFF) as u8;
        buf[1] = ((i >> 8) & 0xFF) as u8;
        std::fs::write(dir.join(format!("file_{i:04}.bin")), buf).unwrap();
    }
    repo.add(".").unwrap();
    repo.commit("1000 files").unwrap();

    // Wait briefly so timestamps are past the fine-clock margin.
    std::thread::sleep(std::time::Duration::from_millis(30));

    let _ = std::fs::remove_file(repo.state_dir().join("stat-cache"));
    let t_cold = Instant::now();
    let (s_cold, m_cold) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
    let cold_ms = t_cold.elapsed().as_secs_f64() * 1000.0;
    assert!(s_cold.is_clean());
    assert_eq!(m_cold.stat_cache.cache_misses, FILES);
    assert_eq!(m_cold.stat_cache.bytes_hashed, (FILES * FILE_SIZE) as u64);

    let t_warm = Instant::now();
    let (s_warm, m_warm) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
    let warm_ms = t_warm.elapsed().as_secs_f64() * 1000.0;
    assert!(s_warm.is_clean());
    assert_eq!(m_warm.stat_cache.cache_misses, 0);
    assert_eq!(m_warm.stat_cache.bytes_hashed, 0);
    assert_eq!(m_warm.stat_cache.cache_hits, FILES);

    let edited_rel = "dir05/file_0045.bin";
    let mut edited = make_bytes(FILE_SIZE);
    edited[0] ^= 0xFF;
    std::fs::write(temp.path().join(edited_rel), edited).unwrap();

    let t_edit_full = Instant::now();
    let (s_edit_full, m_edit_full) = repo.status_with_hint(MonitorHint::FullScan, true).unwrap();
    let edit_full_ms = t_edit_full.elapsed().as_secs_f64() * 1000.0;
    assert_eq!(s_edit_full.modified, vec![edited_rel]);
    assert_eq!(m_edit_full.stat_cache.cache_misses, 1);

    let mut edited2 = make_bytes(FILE_SIZE);
    edited2[0] ^= 0xAA;
    std::fs::write(temp.path().join(edited_rel), edited2).unwrap();
    let hint_paths: BTreeSet<String> = [edited_rel.to_string()].into_iter().collect();
    let t_hint = Instant::now();
    let (s_hint, m_hint) = repo
        .status_with_hint(
            MonitorHint::ChangedPaths { token: m_edit_full.cache_token, paths: hint_paths },
            true,
        )
        .unwrap();
    let hint_ms = t_hint.elapsed().as_secs_f64() * 1000.0;
    assert!(m_hint.used_hint);
    assert_eq!(m_hint.stat_cache.stat_checks, 1);
    assert_eq!(m_hint.stat_cache.cache_misses, 1);
    assert_eq!(m_hint.stat_cache.hint_fallbacks, 0);
    assert_eq!(s_hint.modified, vec![edited_rel]);

    let t_overflow = Instant::now();
    let (s_overflow, m_overflow) = repo.status_with_hint(MonitorHint::Overflow, true).unwrap();
    let overflow_ms = t_overflow.elapsed().as_secs_f64() * 1000.0;
    assert!(!m_overflow.used_hint);
    assert_eq!(m_overflow.stat_cache.hint_fallbacks, 1);
    assert_eq!(s_overflow.modified, vec![edited_rel]);

    let total_bytes = FILES * FILE_SIZE;
    emit_wall_ms("rust.dits-repo", "status 1000 files (cold)", 1, cold_ms, Some(total_bytes));
    emit_wall_ms("rust.dits-repo", "status 1000 files (warm no-op)", 1, warm_ms, Some(0));
    emit_wall_ms(
        "rust.dits-repo",
        "status 1000 files (warm 1-edit full scan)",
        1,
        edit_full_ms,
        Some(FILE_SIZE),
    );
    emit_wall_ms("rust.dits-repo", "status 1000 files (hint 1-edit)", 1, hint_ms, Some(FILE_SIZE));
    emit_wall_ms(
        "rust.dits-repo",
        "status 1000 files (overflow fallback)",
        1,
        overflow_ms,
        Some(FILE_SIZE),
    );
}
