//! Windows NTFS durability & experimental Packfile v1 benchmark harness.
//!
//! Run explicitly in release mode:
//! `cargo test --release --locked -p dits --test packfile_bench -- \
//!     --ignored --nocapture`

use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::Path,
    time::Instant,
};

use dits::store::pack::{rebuild_pack_index_file, PackReader, PackWriter};
use dits_core::{
    envelope::{ObjectEncoding, ObjectKind},
    hash::{Hash, Hasher},
};
use tempfile::TempDir;

fn gen_chunks(count: usize, size: usize, salt: u32) -> Vec<(Hash, Vec<u8>)> {
    let mut out = Vec::with_capacity(count);
    for i in 0..count {
        let mut x = (i as u32)
            .wrapping_mul(0x85EB_CA6B)
            .wrapping_add(salt.wrapping_mul(0xC2B2_AE35))
            .wrapping_add(17);
        let mut buf = vec![0u8; size];
        for b in &mut buf {
            x ^= x << 13;
            x ^= x >> 17;
            x ^= x << 5;
            *b = (x & 0xFF) as u8;
        }
        let h = Hasher::hash(&buf);
        out.push((h, buf));
    }
    out
}

fn write_loose_atomic(
    root: &Path,
    chunks: &[(Hash, Vec<u8>)],
    per_file_sync: bool,
) -> (f64, u64, u32) {
    let t0 = Instant::now();
    let mut total_bytes = 0u64;
    let mut fsyncs = 0u32;
    for (hash, payload) in chunks {
        let hex = hash.to_hex();
        let dir = root.join(&hex[..2]).join(&hex[2..4]);
        fs::create_dir_all(&dir).unwrap();
        let tmp = dir.join(format!(".{hex}.tmp"));
        let dest = dir.join(&hex);
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&tmp)
            .unwrap();
        file.write_all(payload).unwrap();
        if per_file_sync {
            file.sync_all().unwrap();
            fsyncs += 1;
        }
        drop(file);
        fs::rename(&tmp, &dest).unwrap();
        total_bytes += payload.len() as u64;
    }
    (t0.elapsed().as_secs_f64() * 1000.0, total_bytes, fsyncs)
}

fn median(values: &mut [f64]) -> f64 {
    values.sort_by(|a, b| a.total_cmp(b));
    let mid = values.len() / 2;
    if values.len() % 2 == 1 {
        values[mid]
    } else {
        (values[mid - 1] + values[mid]) / 2.0
    }
}

fn run_workload(name: &str, chunk_count: usize, chunk_bytes: usize, salt: u32) {
    let chunks = gen_chunks(chunk_count, chunk_bytes, salt);
    let payload_bytes = (chunk_count * chunk_bytes) as u64;
    let payload_mib = payload_bytes as f64 / (1024.0 * 1024.0);
    let iters = 3usize;

    // 1. Loose per-chunk sync_all() (current Windows ObjectStore baseline).
    let mut loose_sync_ms = Vec::with_capacity(iters);
    for _ in 0..iters {
        let dir = TempDir::new().unwrap();
        let (ms, _, _) = write_loose_atomic(dir.path(), &chunks, true);
        loose_sync_ms.push(ms);
    }

    // 2. Loose without per-file sync_all() (isolates metadata/rename cost).
    let mut loose_nosync_ms = Vec::with_capacity(iters);
    for _ in 0..iters {
        let dir = TempDir::new().unwrap();
        let (ms, _, _) = write_loose_atomic(dir.path(), &chunks, false);
        loose_nosync_ms.push(ms);
    }

    // 3. Experimental DITSPACK v1 single durability barrier + .idx.
    let mut pack_ms = Vec::with_capacity(iters);
    let mut read64_ms = Vec::with_capacity(iters);
    let mut rebuild_ms = Vec::with_capacity(iters);
    let mut pack_disk_bytes = 0u64;
    let mut idx_disk_bytes = 0u64;

    for run in 0..iters {
        let dir = TempDir::new().unwrap();
        let pack_path = dir.path().join("objects.pack");
        let idx_path = dir.path().join("objects.idx");
        let t0 = Instant::now();
        let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
        for (_, payload) in &chunks {
            writer
                .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, payload)
                .unwrap();
        }
        let sealed = writer.finish().unwrap();
        let elapsed = t0.elapsed().as_secs_f64() * 1000.0;
        pack_ms.push(elapsed);
        if run == 0 {
            pack_disk_bytes = sealed.pack_bytes;
            idx_disk_bytes = sealed.index_bytes;
        }

        // Verify 64 pseudo-random single-chunk reads via .idx.
        let reader = PackReader::open(&pack_path, &idx_path).unwrap();
        let tr = Instant::now();
        let probes = 64.min(chunks.len());
        for s in 0..probes {
            let idx = (s * 73) % chunks.len();
            let got = reader.read_verified(&chunks[idx].0).unwrap();
            assert_eq!(got.len(), chunks[idx].1.len());
        }
        read64_ms.push(tr.elapsed().as_secs_f64() * 1000.0);

        // Rebuild .idx from scratch from .pack.
        let rebuilt_idx = dir.path().join("rebuilt.idx");
        let tb = Instant::now();
        let rebuilt = rebuild_pack_index_file(&pack_path, &rebuilt_idx).unwrap();
        rebuild_ms.push(tb.elapsed().as_secs_f64() * 1000.0);
        assert_eq!(rebuilt.len(), chunks.len());
    }

    let ls_med = median(&mut loose_sync_ms);
    let ln_med = median(&mut loose_nosync_ms);
    let pk_med = median(&mut pack_ms);
    let rd_med = median(&mut read64_ms);
    let rb_med = median(&mut rebuild_ms);

    let json = format!(
        "{{\"workload\":\"{name}\",\"chunks\":{chunk_count},\"chunk_bytes\":{chunk_bytes},\"\
         payload_bytes\":{payload_bytes},\"iterations\":{iters},\"modes\":[{{\"mode\":\"\
         loose_per_chunk_fsync\",\"fsync_calls\":{chunk_count},\"wall_ms_median\":{ls_med:.2},\"\
         mib_per_s\":{:.2},\"disk_bytes\":{payload_bytes}}},{{\"mode\":\"loose_no_fsync\",\"\
         fsync_calls\":0,\"wall_ms_median\":{ln_med:.2},\"mib_per_s\":{:.2},\"disk_bytes\":\
         {payload_bytes}}},{{\"mode\":\"ditspack_v1_single_fsync\",\"fsync_calls\":2,\"\
         wall_ms_median\":{pk_med:.2},\"mib_per_s\":{:.2},\"disk_bytes\":{}}},],\"pack_bytes\":\
         {pack_disk_bytes},\"index_bytes\":{idx_disk_bytes},\"random_read_64_verified_ms\":\
         {rd_med:.2},\"index_rebuild_ms\":{rb_med:.2},\"speedup_vs_loose_fsync\":{:.2}}}",
        payload_mib / (ls_med / 1000.0),
        payload_mib / (ln_med / 1000.0),
        payload_mib / (pk_med / 1000.0),
        pack_disk_bytes + idx_disk_bytes,
        ls_med / pk_med,
    );
    // Strip accidental trailing comma before closing bracket.
    println!("DITSPACK_BENCH {}", json.replace("},]", "}]"));
}

#[test]
#[ignore = "Windows NTFS durability benchmark; run explicitly in release mode"]
fn bench_packfile_vs_loose_ntfs() {
    // Warmup to populate directory allocator and page cache evenly.
    let _ = gen_chunks(64, 4096, 1);
    run_workload("media_32mib_512_chunks", 512, 64 * 1024, 101);
    run_workload("many_small_2000_chunks", 2000, 8 * 1024, 202);
}
