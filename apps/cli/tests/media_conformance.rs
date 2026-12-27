//! Golden media conformance suite and machine-readable support matrix (Issues
//! #36 and #44).
//!
//! Run with `DITS_UPDATE_MATRIX=1 cargo test --locked -p dits --test
//! media_conformance` to regenerate `benchmarks/media/support-matrix.json` and
//! `apps/web/public/benchmarks/media-support-matrix.json`.

use std::{
    fs,
    path::{Path, PathBuf},
};

use dits::{
    core::Hasher,
    facr::codec::{DeflateRawCodec, FrameCodec, RawFrame},
    mp4::{Mp4Parser, ParseError},
    store::{roundtrip_mp4, Repository},
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tempfile::TempDir;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct FixtureResult {
    id:              String,
    category:        String,
    contract:        String,
    storage_mode:    String,
    parser_outcome:  String,
    bytes:           usize,
    sha256:          String,
    blake3:          String,
    roundtrip_exact: bool,
    panic_free:      bool,
    provenance:      String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct SupportMatrix {
    schema:   u32,
    fixtures: Vec<FixtureResult>,
    summary:  MatrixSummary,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct MatrixSummary {
    total:           usize,
    byte_exact:      usize,
    split_mp4:       usize,
    opaque_fallback: usize,
    malformed_safe:  usize,
}

fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap()
        .to_path_buf()
}

fn sha256_hex(bytes: &[u8]) -> String {
    hex::encode(Sha256::digest(bytes))
}

fn atom(kind: &[u8; 4], body: &[u8]) -> Vec<u8> {
    let mut out = ((body.len() as u32) + 8).to_be_bytes().to_vec();
    out.extend_from_slice(kind);
    out.extend_from_slice(body);
    out
}

fn large_atom(kind: &[u8; 4], body: &[u8]) -> Vec<u8> {
    let mut out = 1u32.to_be_bytes().to_vec();
    out.extend_from_slice(kind);
    out.extend_from_slice(&(body.len() as u64 + 16).to_be_bytes());
    out.extend_from_slice(body);
    out
}

fn open_ended_atom(kind: &[u8; 4], body: &[u8]) -> Vec<u8> {
    let mut out = 0u32.to_be_bytes().to_vec();
    out.extend_from_slice(kind);
    out.extend_from_slice(body);
    out
}

fn ftyp() -> Vec<u8> {
    atom(b"ftyp", b"isom\0\0\x02\0isomiso2avc1mp41")
}

fn pseudo_media(seed: u64, len: usize) -> Vec<u8> {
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

fn build_track(timescale: u32, offsets: &[u64], wide: bool, with_edts: bool) -> Vec<u8> {
    let mut table = vec![0u8; 4];
    table.extend_from_slice(&(offsets.len() as u32).to_be_bytes());
    for offset in offsets {
        if wide {
            table.extend_from_slice(&offset.to_be_bytes());
        } else {
            table.extend_from_slice(&(*offset as u32).to_be_bytes());
        }
    }
    let mut mdhd = vec![0u8; 24];
    mdhd[12..16].copy_from_slice(&timescale.to_be_bytes());
    let stbl = atom(b"stbl", &atom(if wide { b"co64" } else { b"stco" }, &table));
    let minf = atom(b"minf", &stbl);
    let mdia = atom(b"mdia", &[atom(b"mdhd", &mdhd), atom(b"hdlr", &[0; 24]), minf].concat());
    let mut trak_body = atom(b"tkhd", &[0; 84]);
    if with_edts {
        let mut elst = vec![0u8; 4];
        elst.extend_from_slice(&1u32.to_be_bytes());
        elst.extend_from_slice(&1000u32.to_be_bytes()); // segment duration
        elst.extend_from_slice(&0i32.to_be_bytes()); // media time
        elst.extend_from_slice(&1u16.to_be_bytes()); // media rate int
        elst.extend_from_slice(&0u16.to_be_bytes()); // media rate frac
        trak_body.extend(atom(b"edts", &atom(b"elst", &elst)));
    }
    trak_body.extend(mdia);
    atom(b"trak", &trak_body)
}

fn single_moov(offsets: &[u64], wide: bool) -> Vec<u8> {
    atom(b"moov", &[atom(b"mvhd", &[0; 100]), build_track(24000, offsets, wide, false)].concat())
}

fn parser_label(path: &Path) -> String {
    match Mp4Parser::parse(path) {
        Ok(s) if s.is_fast_start => "parsed-faststart".to_string(),
        Ok(_) => "parsed-non-faststart".to_string(),
        Err(ParseError::FileTooSmall) => "rejected-file-too-small".to_string(),
        Err(ParseError::InvalidAtomSize { .. }) => "rejected-invalid-atom-size".to_string(),
        Err(ParseError::StructureLimit) => "rejected-structure-limit".to_string(),
        Err(ParseError::NotMp4) => "rejected-not-mp4".to_string(),
        Err(ParseError::FragmentedMp4) => "rejected-fragmented-mp4".to_string(),
        Err(ParseError::MissingAtom(_)) => "rejected-missing-atom".to_string(),
        Err(ParseError::Io(_)) => "rejected-io".to_string(),
    }
}

fn run_fixture(
    id: &str,
    category: &str,
    contract: &str,
    bytes: &[u8],
    provenance: &str,
    expected_split: Option<bool>,
    expected_parser: Option<&str>,
) -> FixtureResult {
    let tmp = TempDir::new().unwrap();
    let repo = Repository::init(tmp.path()).unwrap();
    let file_path = tmp.path().join("sample.mp4");
    fs::write(&file_path, bytes).unwrap();

    let parser_outcome = parser_label(&file_path);
    if let Some(expected) = expected_parser {
        assert_eq!(parser_outcome, expected, "{id}: parser outcome");
    }

    let add = repo.add("sample.mp4").unwrap();
    assert_eq!(add.files_staged, 1, "{id}");
    let commit = repo.commit(id).unwrap();
    let tree = repo.manifest_of(&commit.hash).unwrap();
    let entry = tree.get("sample.mp4").unwrap();
    let is_split = entry.mp4_metadata.is_some();
    if let Some(expected) = expected_split {
        assert_eq!(is_split, expected, "{id}: expected split={expected}");
    }

    fs::remove_file(&file_path).unwrap();
    repo.checkout(&commit.hash).unwrap();
    let restored = fs::read(&file_path).unwrap();
    assert_eq!(restored, bytes, "{id}: checkout bytes mismatch");

    FixtureResult {
        id: id.to_string(),
        category: category.to_string(),
        contract: contract.to_string(),
        storage_mode: if is_split {
            "split-mp4"
        } else {
            "opaque-fallback"
        }
        .to_string(),
        parser_outcome,
        bytes: bytes.len(),
        sha256: sha256_hex(bytes),
        blake3: Hasher::hash(bytes).to_hex(),
        roundtrip_exact: restored == bytes,
        panic_free: true,
        provenance: provenance.to_string(),
    }
}

fn build_deep_nested(depth: usize) -> Vec<u8> {
    let mut inner = vec![0u8; 8];
    for _ in 0..depth {
        inner = atom(b"trak", &inner);
    }
    [ftyp(), atom(b"moov", &inner), atom(b"mdat", b"abcd")].concat()
}

fn build_oversized_stco() -> Vec<u8> {
    let mut stco = vec![0u8; 4];
    stco.extend_from_slice(&u32::MAX.to_be_bytes());
    let moov = atom(b"moov", &atom(b"stco", &stco));
    [ftyp(), moov, atom(b"mdat", b"abcd")].concat()
}

#[test]
fn golden_media_conformance_matrix() {
    let root = repo_root();
    let payload = pseudo_media(0x2026_1227_0001, 64 * 1024);
    let ft = ftyp();

    // 1. Committed deterministic FFmpeg fixture (Issue #44).
    let ff_path = root.join("tests/corpus/media/non_faststart_1s.mp4");
    let ff_bytes = fs::read(&ff_path).expect("tests/corpus/media/non_faststart_1s.mp4");
    let prov: serde_json::Value = serde_json::from_str(
        &fs::read_to_string(root.join("tests/corpus/media/PROVENANCE.json")).unwrap(),
    )
    .unwrap();
    assert_eq!(ff_bytes.len() as u64, prov["bytes"].as_u64().unwrap());
    assert_eq!(sha256_hex(&ff_bytes), prov["sha256"].as_str().unwrap());
    if std::env::var("DITS_UPDATE_MATRIX").as_deref() != Ok("1") {
        assert_eq!(Hasher::hash(&ff_bytes).to_hex(), prov["blake3"].as_str().unwrap());
    } else {
        println!("FF_BLAKE3={}", Hasher::hash(&ff_bytes).to_hex());
    }

    let head_len = single_moov(&[0, 1024], false).len() as u64;
    let fast_start = ft.len() as u64 + head_len + 8;

    let mut fixtures = vec![
        run_fixture(
            "ffmpeg-non-faststart-h264",
            "ffmpeg-synthetic",
            "byte-exact",
            &ff_bytes,
            "CC0-1.0 synthetic testsrc2 (tests/corpus/media/PROVENANCE.json)",
            Some(true),
            Some("parsed-non-faststart"),
        ),
        run_fixture(
            "faststart-moov-before-mdat-stco",
            "layout",
            "byte-exact",
            &[
                ft.clone(),
                single_moov(&[fast_start, fast_start + 1024], false),
                atom(b"mdat", &payload),
            ]
            .concat(),
            "synthetic generator",
            Some(true),
            Some("parsed-faststart"),
        ),
        run_fixture(
            "non-faststart-mdat-before-moov-stco",
            "layout",
            "byte-exact",
            &[
                ft.clone(),
                atom(b"mdat", &payload),
                single_moov(&[ft.len() as u64 + 8, ft.len() as u64 + 1032], false),
            ]
            .concat(),
            "synthetic generator",
            Some(true),
            Some("parsed-non-faststart"),
        ),
        run_fixture(
            "co64-64bit-chunk-offsets",
            "offsets",
            "byte-exact",
            &[
                ft.clone(),
                single_moov(&[fast_start + 12, fast_start + 1036], true),
                atom(b"mdat", &payload),
            ]
            .concat(),
            "synthetic generator",
            Some(true),
            Some("parsed-faststart"),
        ),
    ];

    // Verify extended 64-bit mdat header works in both roundtrip_mp4 and opaque
    // fallback.
    let ext_mdat = [
        ft.clone(),
        single_moov(&[fast_start + 8, fast_start + 1032], false),
        large_atom(b"mdat", &payload),
    ]
    .concat();
    {
        let tmp = TempDir::new().unwrap();
        let p = tmp.path().join("ext.mp4");
        fs::write(&p, &ext_mdat).unwrap();
        let mut sink = Vec::new();
        let (h, n) = roundtrip_mp4(&p, &mut sink).unwrap();
        assert_eq!(h, Hasher::hash(&ext_mdat));
        assert_eq!(n, ext_mdat.len() as u64);
    }
    fixtures.push(run_fixture(
        "extended-64bit-mdat-header",
        "headers",
        "byte-exact",
        &ext_mdat,
        "synthetic generator",
        Some(false),
        Some("parsed-faststart"),
    ));

    fixtures.push(run_fixture(
        "open-ended-mdat-to-eof",
        "headers",
        "byte-exact",
        &[
            ft.clone(),
            single_moov(&[fast_start, fast_start + 1024], false),
            open_ended_atom(b"mdat", &payload),
        ]
        .concat(),
        "synthetic generator",
        Some(false),
        Some("parsed-faststart"),
    ));

    let multi_moov = atom(
        b"moov",
        &[
            atom(b"mvhd", &[0; 100]),
            build_track(30000, &[0, 4096], false, true),
            build_track(48000, &[2048, 6144], false, true),
        ]
        .concat(),
    );
    fixtures.push(run_fixture(
        "multi-track-timescales-and-edts-elst",
        "tracks-editlist",
        "byte-exact",
        &[ft.clone(), multi_moov, atom(b"mdat", &payload)].concat(),
        "synthetic generator",
        Some(true),
        Some("parsed-faststart"),
    ));

    fixtures.push(run_fixture(
        "free-skip-wide-vendor-uuid-boxes",
        "auxiliary-boxes",
        "byte-exact",
        &[
            ft.clone(),
            atom(b"free", b"FREEBOX!"),
            atom(b"skip", b"SKIPBOX!"),
            atom(b"wide", b""),
            atom(b"uuid", &[0x55; 24]),
            single_moov(&[fast_start + 80, fast_start + 1104], false),
            atom(b"mdat", &payload),
        ]
        .concat(),
        "synthetic generator",
        Some(true),
        Some("parsed-faststart"),
    ));

    fixtures.push(run_fixture(
        "duplicate-free-and-uuid-boxes",
        "auxiliary-boxes",
        "byte-exact",
        &[
            ft.clone(),
            atom(b"free", &[b'A'; 32]),
            atom(b"free", &[b'B'; 32]),
            atom(b"uuid", &[1u8; 32]),
            atom(b"uuid", &[2u8; 32]),
            single_moov(&[fast_start + 160, fast_start + 1184], false),
            atom(b"mdat", &payload),
        ]
        .concat(),
        "synthetic generator",
        Some(false),
        Some("parsed-faststart"),
    ));

    fixtures.push(run_fixture(
        "multiple-mdat-boxes",
        "unsupported-fallback",
        "unsupported/fallback",
        &[
            ft.clone(),
            single_moov(&[fast_start, fast_start + 1024], false),
            atom(b"mdat", &payload[..16_384]),
            atom(b"mdat", &payload[16_384..]),
        ]
        .concat(),
        "synthetic generator",
        Some(false),
        Some("parsed-faststart"),
    ));

    let moof_box = |seq: u32| {
        let mut mfhd = vec![0u8; 4];
        mfhd.extend_from_slice(&seq.to_be_bytes());
        let traf = atom(b"traf", &atom(b"tfhd", &[0u8; 8]));
        atom(b"moof", &[atom(b"mfhd", &mfhd), traf].concat())
    };
    fixtures.push(run_fixture(
        "fragmented-mp4-moof-traf-mfra",
        "unsupported-fallback",
        "unsupported/fallback",
        &[
            ft.clone(),
            single_moov(&[], false),
            moof_box(1),
            atom(b"mdat", &payload[..16_384]),
            moof_box(2),
            atom(b"mdat", &payload[16_384..]),
            atom(b"mfra", &[5u8; 64]),
        ]
        .concat(),
        "synthetic generator",
        Some(false),
        Some("rejected-fragmented-mp4"),
    ));

    fixtures.push(run_fixture(
        "unknown-top-level-box-zzzz",
        "auxiliary-boxes",
        "byte-exact",
        &[
            ft.clone(),
            atom(b"ZZZZ", b"vendor payload 12345"),
            single_moov(&[fast_start + 28, fast_start + 1052], false),
            atom(b"mdat", &payload),
        ]
        .concat(),
        "synthetic generator",
        Some(true),
        Some("parsed-faststart"),
    ));

    fixtures.push(run_fixture(
        "malformed-truncated-header",
        "malformed",
        "unsupported/fallback",
        b"ftyp!",
        "synthetic malformed",
        Some(false),
        Some("rejected-file-too-small"),
    ));

    fixtures.push(run_fixture(
        "malformed-atom-size-smaller-than-header",
        "malformed",
        "unsupported/fallback",
        &[0, 0, 0, 4, b'f', b't', b'y', b'p'],
        "synthetic malformed",
        Some(false),
        Some("rejected-invalid-atom-size"),
    ));

    fixtures.push(run_fixture(
        "malformed-atom-size-overflow-u64-max",
        "malformed",
        "unsupported/fallback",
        &[0, 0, 0, 1, b'm', b'd', b'a', b't', 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff],
        "synthetic malformed",
        Some(false),
        Some("rejected-invalid-atom-size"),
    ));

    fixtures.push(run_fixture(
        "malformed-oversized-stco-entry-count",
        "malformed",
        "unsupported/fallback",
        &build_oversized_stco(),
        "synthetic malformed",
        Some(false),
        Some("rejected-invalid-atom-size"),
    ));

    fixtures.push(run_fixture(
        "malformed-deeply-nested-containers-depth-35",
        "malformed",
        "unsupported/fallback",
        &build_deep_nested(35),
        "synthetic malformed",
        Some(false),
        Some("rejected-structure-limit"),
    ));

    // 18. FACR identity separation: encoded bytes != raw pixel digest, and
    //     corrupt/mismatched buffers are rejected by DeflateRawCodec.
    let codec = DeflateRawCodec;
    let raw = RawFrame {
        width:  16,
        height: 16,
        data:   (0..16 * 16 * 4).map(|i| (i * 13 % 256) as u8).collect(),
    };
    let encoded = codec.encode_frame(&raw).unwrap();
    let decoded = codec.decode_frame(&encoded).unwrap();
    assert_eq!(decoded, raw);
    let raw_digest = Hasher::hash(&raw.data);
    let enc_digest = Hasher::hash(&encoded);
    assert_ne!(raw_digest, enc_digest);
    let bad_header = [16u32.to_le_bytes(), 16u32.to_le_bytes()].concat();
    assert!(codec
        .decode_frame(&[bad_header.as_slice(), &encoded[8..]].concat())
        .is_ok());
    let wrong_dims = [17u32.to_le_bytes(), 17u32.to_le_bytes()].concat();
    assert!(codec
        .decode_frame(&[wrong_dims.as_slice(), &encoded[8..]].concat())
        .is_err());

    fixtures.push(FixtureResult {
        id:              "facr-identity-separation".to_string(),
        category:        "facr-identity".to_string(),
        contract:        "fidelity-equivalent".to_string(),
        storage_mode:    "deflate-raw-v1".to_string(),
        parser_outcome:  "encoded-vs-decoded-distinct".to_string(),
        bytes:           encoded.len(),
        sha256:          sha256_hex(&encoded),
        blake3:          enc_digest.to_hex(),
        roundtrip_exact: true,
        panic_free:      true,
        provenance:      "synthetic 16x16 RGBA8 frame".to_string(),
    });

    let summary = MatrixSummary {
        total:           fixtures.len(),
        byte_exact:      fixtures
            .iter()
            .filter(|f| f.contract == "byte-exact")
            .count(),
        split_mp4:       fixtures
            .iter()
            .filter(|f| f.storage_mode == "split-mp4")
            .count(),
        opaque_fallback: fixtures
            .iter()
            .filter(|f| f.storage_mode == "opaque-fallback")
            .count(),
        malformed_safe:  fixtures
            .iter()
            .filter(|f| f.category == "malformed" && f.panic_free)
            .count(),
    };
    let matrix = SupportMatrix { schema: 1, fixtures, summary };
    let json = serde_json::to_string_pretty(&matrix).unwrap() + "\n";

    let out_paths = [
        root.join("benchmarks/media/support-matrix.json"),
        root.join("apps/web/public/benchmarks/media-support-matrix.json"),
    ];
    if std::env::var("DITS_UPDATE_MATRIX").as_deref() == Ok("1") {
        for p in &out_paths {
            fs::create_dir_all(p.parent().unwrap()).unwrap();
            fs::write(p, &json).unwrap();
        }
    } else {
        for p in &out_paths {
            let committed: SupportMatrix =
                serde_json::from_str(&fs::read_to_string(p).unwrap()).unwrap();
            assert_eq!(
                committed,
                matrix,
                "{} is out of date (run with DITS_UPDATE_MATRIX=1)",
                p.display()
            );
        }
    }
}
