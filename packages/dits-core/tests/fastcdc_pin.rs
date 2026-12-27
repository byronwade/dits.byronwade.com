//! Regression pin for `fastcdc = "=3.2.1"` chunk boundaries across all
//! built-in presets (separate from `tests/golden.rs`, which stays untouched).

use dits_core::{chunk_data_with_refs, ChunkerConfig, Hasher};

fn synth_bytes(len: usize, seed: u64) -> Vec<u8> {
    let mut x = seed;
    let mut out = vec![0u8; len];
    for b in &mut out {
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        *b = (x & 0xFF) as u8;
    }
    out
}

fn digest_layout(data: &[u8], config: &ChunkerConfig) -> (usize, String) {
    let (_chunks, refs) = chunk_data_with_refs(data, config);
    let count = refs.len();
    let mut h = Hasher::new();
    for r in refs {
        h.update(&r.offset.to_be_bytes());
        h.update(&r.size.to_be_bytes());
        h.update(r.hash.as_bytes());
    }
    (count, h.finalize().to_hex())
}

#[test]
fn fastcdc_3_2_1_presets_match_frozen_boundary_digests() {
    let data = synth_bytes(2 * 1024 * 1024, 0xD175_C0DE_2026_0001);
    assert_eq!(
        digest_layout(&data, &ChunkerConfig::small()),
        (
            421,
            "c067f24a63ae7599e8bf29bf1b569feb6b791d1e99baeeed9529a7bc6a18a682".to_string()
        )
    );
    assert_eq!(
        digest_layout(&data, &ChunkerConfig::project()),
        (
            107,
            "c6f0267092092d2445a006c26a54e368f50760d0da7332f33f9b61155a394657".to_string()
        )
    );
    assert_eq!(
        digest_layout(&data, &ChunkerConfig::default()),
        (
            27,
            "3886daf616125edca0f16834933ed2050cfa8dad8579eff9ebe2e5fdf5277852".to_string()
        )
    );
    assert_eq!(
        digest_layout(&data, &ChunkerConfig::media()),
        (
            9,
            "60e447342407fcd5e4f9e0850a85536514509d1243488783f1eb02ca5a0747fd".to_string()
        )
    );
}
