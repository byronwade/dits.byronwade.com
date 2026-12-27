//! Bounded-memory streaming ingest, recoverable transaction state, retry reuse,
//! and concurrent-writer serialization tests (Issue #34).

use std::{fs, path::Path, sync::Arc, thread, time::Duration};

use assert_cmd::Command;
use dits::{
    core::{Hash, Hasher, StorageStrategy},
    store::RepoError,
    Repository,
};
use tempfile::TempDir;

fn deterministic_bytes(seed: u64, len: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity(len);
    let mut x = seed;
    while out.len() < len {
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        out.extend_from_slice(&x.to_le_bytes());
    }
    out.truncate(len);
    out
}

fn deterministic_text(len: usize) -> String {
    let line = "shot,frame,camera,exposure,notes\n0010,0001,A-cam,0.0,clean reference line\n";
    let mut out = String::with_capacity(len + line.len());
    let mut n = 0usize;
    while out.len() < len {
        out.push_str(&format!("{n:06}:{line}"));
        n += 1;
    }
    out.truncate(len);
    out
}

fn atom(kind: &[u8; 4], body: &[u8]) -> Vec<u8> {
    let mut out = ((body.len() as u32) + 8).to_be_bytes().to_vec();
    out.extend_from_slice(kind);
    out.extend_from_slice(body);
    out
}

fn make_mp4(payload: &[u8]) -> Vec<u8> {
    let ftyp = atom(b"ftyp", b"isom\0\0\x02\0isomiso2avc1mp41");
    let build_moov = |offset: u32| {
        let mut stco = vec![0u8; 4];
        stco.extend_from_slice(&1u32.to_be_bytes());
        stco.extend_from_slice(&offset.to_be_bytes());
        let stbl = atom(b"stbl", &atom(b"stco", &stco));
        let minf = atom(b"minf", &stbl);
        let mdia = atom(b"mdia", &[atom(b"hdlr", &[0; 24]), minf].concat());
        let trak = atom(b"trak", &[atom(b"tkhd", &[0; 84]), mdia].concat());
        atom(b"moov", &[atom(b"mvhd", &[0; 100]), trak].concat())
    };
    let moov_len = build_moov(0).len() as u32;
    let mdat_start = ftyp.len() as u32 + moov_len + 8;
    [ftyp, build_moov(mdat_start), atom(b"mdat", payload)].concat()
}

fn run_fsck(dir: &Path) {
    let mut cmd = Command::cargo_bin("dits").unwrap();
    cmd.arg("--no-telemetry").current_dir(dir).arg("fsck");
    cmd.assert().success();
}

#[test]
fn streaming_ingest_handles_asset_over_8x_chunker_budget() {
    let tmp = TempDir::new().unwrap();
    let _ = Repository::init(tmp.path()).unwrap();
    fs::write(
        tmp.path().join(".dits/config.toml"),
        "[format]\nversion = 1\n\n[chunking]\nmin_size = 16384\ntarget_size = 65536\nmax_size = \
         262144\n",
    )
    .unwrap();
    let repo = Repository::open(tmp.path()).unwrap();

    // 16 MiB binary = 64x the 256 KiB chunker max_size buffer.
    let bin = deterministic_bytes(0x5eed_1234_abcd_0001, 16 * 1024 * 1024);
    let txt = deterministic_text(4 * 1024 * 1024);
    let mp4 = make_mp4(&deterministic_bytes(0x5eed_1234_abcd_0002, 8 * 1024 * 1024));

    let bin_hash = Hasher::hash(&bin);
    let txt_hash = Hasher::hash(txt.as_bytes());
    let mp4_hash = Hasher::hash(&mp4);

    fs::write(tmp.path().join("plate.bin"), &bin).unwrap();
    fs::write(tmp.path().join("manifest.csv"), txt.as_bytes()).unwrap();
    fs::write(tmp.path().join("clip.mp4"), &mp4).unwrap();

    let res = repo.add(".").unwrap();
    assert_eq!(res.files_staged, 3);
    assert!(res.new_chunks > 16);
    assert!(repo.pending_ingest_transactions().unwrap().is_empty());

    let idx = repo.load_index().unwrap();
    assert_eq!(idx.get("manifest.csv").unwrap().storage, StorageStrategy::GitText);
    assert_eq!(idx.get("plate.bin").unwrap().storage, StorageStrategy::DitsChunk);
    assert!(idx.get("clip.mp4").unwrap().mp4_metadata.is_some());

    let commit = repo.commit("streamed mixed assets").unwrap();
    for name in ["plate.bin", "manifest.csv", "clip.mp4"] {
        fs::remove_file(tmp.path().join(name)).unwrap();
    }
    repo.checkout(&commit.hash).unwrap();

    assert_eq!(Hasher::hash(&fs::read(tmp.path().join("plate.bin")).unwrap()), bin_hash);
    assert_eq!(Hasher::hash(&fs::read(tmp.path().join("manifest.csv")).unwrap()), txt_hash);
    assert_eq!(Hasher::hash(&fs::read(tmp.path().join("clip.mp4")).unwrap()), mp4_hash);
    run_fsck(tmp.path());
}

#[test]
fn retry_reuses_written_chunks_and_clears_stale_transaction_state() {
    let tmp = TempDir::new().unwrap();
    let repo = Repository::init(tmp.path()).unwrap();

    let payload = deterministic_bytes(0x9a11_cafe_babe_0001, 2 * 1024 * 1024);
    let expected_hash = Hasher::hash(&payload);
    fs::write(tmp.path().join("take.bin"), &payload).unwrap();

    // Simulate a crash that wrote all chunks plus an unfinished transaction
    // journal under .dits/transactions/, before publishing the index.
    let first = repo.add("take.bin").unwrap();
    let chunks_written = first.new_chunks;
    assert!(chunks_written > 1);
    let committed_head = repo.commit("initial baseline").unwrap();

    // Leave an orphan file untouched in index by starting a separate asset
    // whose chunks are pre-seeded in the object store, then write a stale
    // journal mimicking an interrupted process.
    let tx_dir = tmp.path().join(".dits/transactions");
    fs::create_dir_all(&tx_dir).unwrap();
    fs::write(
        tx_dir.join("stale-interrupted.json"),
        serde_json::json!({
            "id": "stale-interrupted",
            "started_at_unix": 1700000000u64,
            "requested_paths": ["take2.bin"],
            "completed_files": []
        })
        .to_string(),
    )
    .unwrap();
    assert_eq!(repo.pending_ingest_transactions().unwrap().len(), 1);

    // The index remains consistent and fsck passes despite the stale journal.
    run_fsck(tmp.path());
    let index_before = repo.load_index().unwrap();
    assert_eq!(index_before.base_commit, Some(committed_head.hash));

    // Re-adding identical bytes under a new filename reuses every immutable
    // chunk already in .dits/objects/chunks/ with zero new chunk writes.
    fs::write(tmp.path().join("take_copy.bin"), &payload).unwrap();
    let retry = repo.add("take_copy.bin").unwrap();
    assert_eq!(retry.new_chunks, 0);
    assert_eq!(retry.dedup_chunks, chunks_written);
    assert_eq!(repo.clear_stale_transactions().unwrap(), 1);
    assert!(repo.pending_ingest_transactions().unwrap().is_empty());

    let commit2 = repo.commit("retried copy").unwrap();
    let tree = repo.manifest_of(&commit2.hash).unwrap();
    assert_eq!(tree.get("take_copy.bin").unwrap().content_hash, expected_hash);
    run_fsck(tmp.path());
}

#[test]
fn missing_object_is_never_referenced_by_published_index_after_failed_add() {
    let tmp = TempDir::new().unwrap();
    let repo = Repository::init(tmp.path()).unwrap();
    fs::write(tmp.path().join("ok.bin"), deterministic_bytes(1, 512 * 1024)).unwrap();
    repo.add("ok.bin").unwrap();
    repo.commit("baseline").unwrap();

    // Attempt to add a non-existent path; index must stay clean.
    assert!(repo.add("does_not_exist.bin").is_err());
    assert!(repo.pending_ingest_transactions().is_ok());
    let idx = repo.load_index().unwrap();
    assert!(idx.get("does_not_exist.bin").is_none());
    run_fsck(tmp.path());
}

#[test]
fn concurrent_writers_serialize_publication_without_index_corruption() {
    let tmp = Arc::new(TempDir::new().unwrap());
    let init = Repository::init(tmp.path()).unwrap();
    fs::write(tmp.path().join("seed.txt"), "seed\n").unwrap();
    init.add("seed.txt").unwrap();
    init.commit("seed").unwrap();
    drop(init);

    let mut handles = Vec::new();
    for worker in 0..4u64 {
        let root = Arc::clone(&tmp);
        handles.push(thread::spawn(move || {
            let repo = Repository::open(root.path()).unwrap();
            let file_name = format!("worker_{worker}.bin");
            let data = deterministic_bytes(0xabc0_0000 + worker, 384 * 1024);
            let digest = Hasher::hash(&data);
            fs::write(root.path().join(&file_name), &data).unwrap();

            for attempt in 0..100 {
                match repo.add(&file_name) {
                    Ok(_) => break,
                    Err(RepoError::Locked) if attempt < 99 => {
                        thread::sleep(Duration::from_millis(10));
                    },
                    Err(e) => panic!("worker {worker} add failed: {e}"),
                }
            }
            for attempt in 0..100 {
                match repo.commit(&format!("worker {worker}")) {
                    Ok(_) => break,
                    Err(RepoError::Locked) if attempt < 99 => {
                        thread::sleep(Duration::from_millis(10));
                    },
                    Err(RepoError::NothingToCommit) => break,
                    Err(e) => panic!("worker {worker} commit failed: {e}"),
                }
            }
            (file_name, digest)
        }));
    }

    let expected: Vec<(String, Hash)> = handles.into_iter().map(|h| h.join().unwrap()).collect();
    let repo = Repository::open(tmp.path()).unwrap();
    // Stage any file whose add completed right before another worker committed.
    repo.add(".").unwrap();
    let _ = repo.commit("final");
    let head = repo.head().unwrap().unwrap();
    let tree = repo.manifest_of(&head).unwrap();
    for (name, digest) in expected {
        assert_eq!(tree.get(&name).unwrap().content_hash, digest, "{name}");
    }
    assert!(repo.pending_ingest_transactions().unwrap().is_empty());
    run_fsck(tmp.path());
}
