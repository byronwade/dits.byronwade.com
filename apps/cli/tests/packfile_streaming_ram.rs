use std::{
    alloc::{GlobalAlloc, Layout, System},
    fs,
    sync::atomic::{AtomicUsize, Ordering},
};

use dits::store::pack::{rebuild_pack_index_file, recover_truncated_pack_file, PackWriter};
use dits_core::{
    envelope::{ObjectEncoding, ObjectKind},
    pack::{PACK_HEADER_LEN, PACK_RECORD_HEADER_LEN},
};
use tempfile::TempDir;

struct CountingAllocator;

static LIVE_BYTES: AtomicUsize = AtomicUsize::new(0);
static PEAK_BYTES: AtomicUsize = AtomicUsize::new(0);

fn record_peak(live: usize) {
    let mut peak = PEAK_BYTES.load(Ordering::Relaxed);
    while live > peak {
        match PEAK_BYTES.compare_exchange_weak(peak, live, Ordering::Relaxed, Ordering::Relaxed) {
            Ok(_) => break,
            Err(current) => peak = current,
        }
    }
}

unsafe impl GlobalAlloc for CountingAllocator {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let ptr = unsafe { System.alloc(layout) };
        if !ptr.is_null() {
            let live = LIVE_BYTES.fetch_add(layout.size(), Ordering::Relaxed) + layout.size();
            record_peak(live);
        }
        ptr
    }

    unsafe fn alloc_zeroed(&self, layout: Layout) -> *mut u8 {
        let ptr = unsafe { System.alloc_zeroed(layout) };
        if !ptr.is_null() {
            let live = LIVE_BYTES.fetch_add(layout.size(), Ordering::Relaxed) + layout.size();
            record_peak(live);
        }
        ptr
    }

    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        LIVE_BYTES.fetch_sub(layout.size(), Ordering::Relaxed);
        unsafe { System.dealloc(ptr, layout) };
    }

    unsafe fn realloc(&self, ptr: *mut u8, layout: Layout, new_size: usize) -> *mut u8 {
        let next = unsafe { System.realloc(ptr, layout, new_size) };
        if !next.is_null() {
            if new_size >= layout.size() {
                let delta = new_size - layout.size();
                let live = LIVE_BYTES.fetch_add(delta, Ordering::Relaxed) + delta;
                record_peak(live);
            } else {
                LIVE_BYTES.fetch_sub(layout.size() - new_size, Ordering::Relaxed);
            }
        }
        next
    }
}

#[global_allocator]
static ALLOCATOR: CountingAllocator = CountingAllocator;

fn reset_peak() {
    let live = LIVE_BYTES.load(Ordering::SeqCst);
    PEAK_BYTES.store(live, Ordering::SeqCst);
}

fn peak_delta_bytes(baseline: usize) -> usize {
    PEAK_BYTES.load(Ordering::SeqCst).saturating_sub(baseline)
}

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
fn rebuild_and_recover_12mib_pack_stay_under_1mib_heap() {
    const CHUNKS: u32 = 48;
    const CHUNK_LEN: usize = 256 * 1024;
    const LIMIT_BYTES: usize = 1024 * 1024;

    let dir = TempDir::new().unwrap();
    let pack_path = dir.path().join("large.pack");
    let idx_path = dir.path().join("large.idx");
    let corrupt_path = dir.path().join("truncated.pack");
    let out_pack = dir.path().join("recovered.pack");
    let out_idx = dir.path().join("recovered.idx");

    {
        let mut writer = PackWriter::create(&pack_path, &idx_path).unwrap();
        for i in 0..CHUNKS {
            let payload = synth_chunk(i + 17, CHUNK_LEN);
            writer
                .append(ObjectKind::Chunk, ObjectEncoding::Raw, 0, &payload)
                .unwrap();
        }
        writer.finish().unwrap();
    }

    let original_idx = fs::read(&idx_path).unwrap();
    let rec_size = PACK_RECORD_HEADER_LEN as u64 + CHUNK_LEN as u64;
    let cut = PACK_HEADER_LEN as u64 + rec_size * 44 + PACK_RECORD_HEADER_LEN as u64 + 512;
    fs::copy(&pack_path, &corrupt_path).unwrap();
    fs::OpenOptions::new()
        .write(true)
        .open(&corrupt_path)
        .unwrap()
        .set_len(cut)
        .unwrap();

    fs::remove_file(&idx_path).unwrap();

    let baseline = LIVE_BYTES.load(Ordering::SeqCst);
    reset_peak();
    let rebuilt = rebuild_pack_index_file(&pack_path, &idx_path).unwrap();
    let rebuild_peak = peak_delta_bytes(baseline);
    assert_eq!(rebuilt.len(), CHUNKS as usize);
    assert_eq!(fs::read(&idx_path).unwrap(), original_idx);
    assert!(rebuild_peak < LIMIT_BYTES, "rebuild peak heap delta {rebuild_peak} B exceeded 1 MiB");

    let baseline = LIVE_BYTES.load(Ordering::SeqCst);
    reset_peak();
    let report = recover_truncated_pack_file(&corrupt_path, &out_pack, &out_idx).unwrap();
    let recover_peak = peak_delta_bytes(baseline);
    assert_eq!(report.recovered_entries, 44);
    assert_eq!(report.discarded_bytes, PACK_RECORD_HEADER_LEN as u64 + 512);
    assert!(recover_peak < LIMIT_BYTES, "recover peak heap delta {recover_peak} B exceeded 1 MiB");
}
