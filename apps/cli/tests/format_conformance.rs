//! Format v1 conformance vectors and reference Rust reader/writer checks
//! (Issue #35 / ADR 0017).
//!
//! Run with `DITS_UPDATE_VECTORS=1 cargo test --locked -p dits --test
//! format_conformance` to regenerate `tests/conformance/v1/vectors.json` and
//! refresh the BLAKE3 digest in `tests/corpus/media/PROVENANCE.json`.

use std::{
    fs,
    path::{Path, PathBuf},
};

use dits::{
    config::FormatConfig,
    core::{
        Author, ChunkRef, Commit, Hash, Hasher, Manifest, ManifestEntry, ObjectEncoding,
        ObjectEnvelope, ObjectKind, UtcTimestamp, ENVELOPE_MAGIC,
    },
    Repository,
};
use serde::{Deserialize, Serialize};
use tempfile::TempDir;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct EnvelopeVector {
    id:             String,
    hex:            String,
    expect_valid:   bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_id:    Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct CommitPayload {
    hash:      String,
    parent:    Option<String>,
    parents:   Vec<String>,
    manifest:  String,
    message:   String,
    author:    Person,
    committer: Person,
    timestamp: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Person {
    name:  String,
    email: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct CommitVector {
    id:              String,
    commit:          CommitPayload,
    expect_valid:    bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_scheme: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_error:  Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct ManifestVector {
    id:             String,
    json:           String,
    expect_valid:   bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_id:    Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct FormatConfigVector {
    id:             String,
    config:         FormatConfig,
    expect_valid:   bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
struct ConformanceVectors {
    schema:                 u32,
    blake3_multichunk_2049: String,
    envelopes:              Vec<EnvelopeVector>,
    commits:                Vec<CommitVector>,
    manifests:              Vec<ManifestVector>,
    format_configs:         Vec<FormatConfigVector>,
}

fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap()
        .to_path_buf()
}

fn legacy_commit_hash(c: &CommitPayload) -> Hash {
    let mut h = Hasher::new();
    if let Some(p) = &c.parent {
        h.update(Hash::from_hex(p).unwrap().as_bytes());
    }
    for p in &c.parents {
        h.update(Hash::from_hex(p).unwrap().as_bytes());
    }
    h.update(Hash::from_hex(&c.manifest).unwrap().as_bytes());
    h.update(c.message.as_bytes());
    h.update(c.author.name.as_bytes());
    h.update(c.author.email.as_bytes());
    h.update(c.timestamp.as_bytes());
    h.finalize()
}

fn build_vectors() -> ConformanceVectors {
    let multichunk_input: Vec<u8> = (0..2049).map(|i| (i % 251) as u8).collect();
    let blake3_multichunk_2049 = Hasher::hash(&multichunk_input).to_hex();

    // Positive envelopes across all normative kinds.
    let chunk_env =
        ObjectEnvelope::new(ObjectKind::Chunk, ObjectEncoding::Raw, 0, b"dits-chunk-v1".to_vec())
            .unwrap();
    let blob_env =
        ObjectEnvelope::new(ObjectKind::Blob, ObjectEncoding::Raw, 0, b"ftypisom".to_vec())
            .unwrap();
    let opt_flag_env =
        ObjectEnvelope::new(ObjectKind::Chunk, ObjectEncoding::Raw, 0x0001, b"ok".to_vec())
            .unwrap();
    let recipe_env = ObjectEnvelope::new(
        ObjectKind::Recipe,
        ObjectEncoding::Binary,
        0,
        b"\x01\x02\x03\x04".to_vec(),
    )
    .unwrap();

    // Manifest positive + malformed vectors.
    let mut manifest = Manifest::new();
    manifest.add(ManifestEntry::new(
        "media/take.bin".to_string(),
        13,
        chunk_env.envelope_id(),
        vec![ChunkRef::new(chunk_env.envelope_id(), 0, 13)],
    ));
    let manifest_json = manifest.to_json();
    let manifest_env = ObjectEnvelope::new(
        ObjectKind::Manifest,
        ObjectEncoding::Json,
        0,
        manifest_json.as_bytes().to_vec(),
    )
    .unwrap();

    // Commit v2 positive vector (deterministic timestamp + distinct committer).
    let ts: UtcTimestamp = "2026-12-27T12:00:00+00:00".parse().unwrap();
    let author = Author::new("Alice Editor", "alice@example.invalid");
    let committer = Author::new("Bob Reviewer", "bob@example.invalid");
    let mut commit_v2 = Commit::new(
        Some(Hash::from_bytes([0x11; 32])),
        manifest.hash(),
        "Format v1 vector commit",
        author.clone(),
    );
    commit_v2.committer = committer.clone();
    commit_v2.timestamp = ts;
    commit_v2.hash = commit_v2.computed_hash();
    let commit_json = serde_json::to_string(&commit_v2).unwrap();
    let commit_env = ObjectEnvelope::new(
        ObjectKind::Commit,
        ObjectEncoding::Json,
        0,
        commit_json.as_bytes().to_vec(),
    )
    .unwrap();

    // Malformed envelopes.
    let mut bad_magic = chunk_env.encode().unwrap();
    bad_magic[0] = b'X';
    let mut unknown_kind = [0u8; 20];
    unknown_kind[..8].copy_from_slice(ENVELOPE_MAGIC);
    unknown_kind[8] = 99;
    let mut unknown_enc = [0u8; 20];
    unknown_enc[..8].copy_from_slice(ENVELOPE_MAGIC);
    unknown_enc[8] = ObjectKind::Chunk as u8;
    unknown_enc[9] = 42;
    let mut bad_flags = [0u8; 20];
    bad_flags[..8].copy_from_slice(ENVELOPE_MAGIC);
    bad_flags[8] = ObjectKind::Chunk as u8;
    bad_flags[10..12].copy_from_slice(&0x0100u16.to_be_bytes());
    let mut huge = [0u8; 20];
    huge[..8].copy_from_slice(ENVELOPE_MAGIC);
    huge[8] = ObjectKind::Chunk as u8;
    huge[12..20].copy_from_slice(&(16u64 * 1024 * 1024 + 1).to_be_bytes());
    let mut huge_commit = [0u8; 20];
    huge_commit[..8].copy_from_slice(ENVELOPE_MAGIC);
    huge_commit[8] = ObjectKind::Commit as u8;
    huge_commit[12..20].copy_from_slice(&(4u64 * 1024 * 1024 + 1).to_be_bytes());
    let mut truncated = chunk_env.encode().unwrap();
    truncated.pop();
    let mut trailing = chunk_env.encode().unwrap();
    trailing.push(0x00);

    let envelopes = vec![
        EnvelopeVector {
            id:             "chunk-raw-valid".into(),
            hex:            hex::encode(chunk_env.encode().unwrap()),
            expect_valid:   true,
            expected_id:    Some(chunk_env.envelope_id().to_hex()),
            expected_error: None,
        },
        EnvelopeVector {
            id:             "blob-raw-valid".into(),
            hex:            hex::encode(blob_env.encode().unwrap()),
            expect_valid:   true,
            expected_id:    Some(blob_env.envelope_id().to_hex()),
            expected_error: None,
        },
        EnvelopeVector {
            id:             "chunk-optional-flag-valid".into(),
            hex:            hex::encode(opt_flag_env.encode().unwrap()),
            expect_valid:   true,
            expected_id:    Some(opt_flag_env.envelope_id().to_hex()),
            expected_error: None,
        },
        EnvelopeVector {
            id:             "recipe-binary-valid".into(),
            hex:            hex::encode(recipe_env.encode().unwrap()),
            expect_valid:   true,
            expected_id:    Some(recipe_env.envelope_id().to_hex()),
            expected_error: None,
        },
        EnvelopeVector {
            id:             "manifest-json-valid".into(),
            hex:            hex::encode(manifest_env.encode().unwrap()),
            expect_valid:   true,
            expected_id:    Some(manifest_env.envelope_id().to_hex()),
            expected_error: None,
        },
        EnvelopeVector {
            id:             "commit-json-valid".into(),
            hex:            hex::encode(commit_env.encode().unwrap()),
            expect_valid:   true,
            expected_id:    Some(commit_env.envelope_id().to_hex()),
            expected_error: None,
        },
        EnvelopeVector {
            id:             "bad-magic".into(),
            hex:            hex::encode(bad_magic),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("bad_magic".into()),
        },
        EnvelopeVector {
            id:             "unknown-kind".into(),
            hex:            hex::encode(unknown_kind),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("unknown_kind".into()),
        },
        EnvelopeVector {
            id:             "unknown-encoding".into(),
            hex:            hex::encode(unknown_enc),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("unknown_encoding".into()),
        },
        EnvelopeVector {
            id:             "unsupported-required-flags".into(),
            hex:            hex::encode(bad_flags),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("unsupported_required_flags".into()),
        },
        EnvelopeVector {
            id:             "oversized-chunk-declared".into(),
            hex:            hex::encode(huge),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("payload_too_large".into()),
        },
        EnvelopeVector {
            id:             "oversized-commit-declared".into(),
            hex:            hex::encode(huge_commit),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("payload_too_large".into()),
        },
        EnvelopeVector {
            id:             "truncated-payload".into(),
            hex:            hex::encode(truncated),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("truncated".into()),
        },
        EnvelopeVector {
            id:             "trailing-bytes".into(),
            hex:            hex::encode(trailing),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("trailing_bytes".into()),
        },
        EnvelopeVector {
            id:             "digest-mismatch".into(),
            hex:            hex::encode(chunk_env.encode().unwrap()),
            expect_valid:   false,
            expected_id:    Some(Hash::ZERO.to_hex()),
            expected_error: Some("digest_mismatch".into()),
        },
    ];

    let v2_payload = CommitPayload {
        hash:      commit_v2.hash.to_hex(),
        parent:    commit_v2.parent.map(|h| h.to_hex()),
        parents:   commit_v2.parents.iter().map(|h| h.to_hex()).collect(),
        manifest:  commit_v2.manifest.to_hex(),
        message:   commit_v2.message.clone(),
        author:    Person {
            name:  commit_v2.author.name.clone(),
            email: commit_v2.author.email.clone(),
        },
        committer: Person {
            name:  commit_v2.committer.name.clone(),
            email: commit_v2.committer.email.clone(),
        },
        timestamp: commit_v2.timestamp.to_rfc3339(),
    };

    let mut legacy_same = CommitPayload {
        hash:      String::new(),
        parent:    None,
        parents:   vec![],
        manifest:  manifest.hash().to_hex(),
        message:   "Legacy commit".into(),
        author:    Person { name: "Alice".into(), email: "alice@example.invalid".into() },
        committer: Person { name: "Alice".into(), email: "alice@example.invalid".into() },
        timestamp: "2026-07-01T00:00:00+00:00".into(),
    };
    legacy_same.hash = legacy_commit_hash(&legacy_same).to_hex();

    let mut legacy_tampered = legacy_same.clone();
    legacy_tampered.committer = Person { name: "Eve".into(), email: "eve@example.invalid".into() };

    let commits = vec![
        CommitVector {
            id:              "commit-v2-valid".into(),
            commit:          v2_payload,
            expect_valid:    true,
            expected_scheme: Some("v2".into()),
            expected_error:  None,
        },
        CommitVector {
            id:              "commit-legacy-bridge-valid".into(),
            commit:          legacy_same,
            expect_valid:    true,
            expected_scheme: Some("legacy-bridge".into()),
            expected_error:  None,
        },
        CommitVector {
            id:              "commit-legacy-tampered-committer".into(),
            commit:          legacy_tampered,
            expect_valid:    false,
            expected_scheme: None,
            expected_error:  Some("commit_hash_mismatch".into()),
        },
    ];

    let manifests = vec![
        ManifestVector {
            id:             "manifest-valid".into(),
            json:           manifest_json,
            expect_valid:   true,
            expected_id:    Some(Hasher::hash(manifest.to_json().as_bytes()).to_hex()),
            expected_error: None,
        },
        ManifestVector {
            id:             "manifest-duplicate-key".into(),
            json:           r#"{"entries":{"a":{"path":"a"},"a":{"path":"a"}}}"#.into(),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("duplicate_key".into()),
        },
        ManifestVector {
            id:             "manifest-path-traversal".into(),
            json:           r#"{"entries":{"../evil":{"path":"../evil"}}}"#.into(),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("invalid_path".into()),
        },
        ManifestVector {
            id:             "manifest-key-path-mismatch".into(),
            json:           r#"{"entries":{"a.bin":{"path":"b.bin"}}}"#.into(),
            expect_valid:   false,
            expected_id:    None,
            expected_error: Some("key_path_mismatch".into()),
        },
    ];

    let format_configs = vec![
        FormatConfigVector {
            id:             "format-v1-default".into(),
            config:         FormatConfig::default(),
            expect_valid:   true,
            expected_error: None,
        },
        FormatConfigVector {
            id:             "format-v1-unknown-optional".into(),
            config:         FormatConfig {
                version:           1,
                required_features: vec![],
                optional_features: vec!["future-hint".into()],
            },
            expect_valid:   true,
            expected_error: None,
        },
        FormatConfigVector {
            id:             "format-v2-unsupported".into(),
            config:         FormatConfig {
                version:           2,
                required_features: vec![],
                optional_features: vec![],
            },
            expect_valid:   false,
            expected_error: Some("unsupported_format_version".into()),
        },
        FormatConfigVector {
            id:             "format-v1-unknown-required".into(),
            config:         FormatConfig {
                version:           1,
                required_features: vec!["packfiles-v2".into()],
                optional_features: vec![],
            },
            expect_valid:   false,
            expected_error: Some("unsupported_required_feature".into()),
        },
    ];

    ConformanceVectors {
        schema: 1,
        blake3_multichunk_2049,
        envelopes,
        commits,
        manifests,
        format_configs,
    }
}

#[test]
fn format_v1_vectors_and_repo_fail_closed_gate() {
    let root = repo_root();
    let expected = build_vectors();
    let vec_path = root.join("tests/conformance/v1/vectors.json");

    if std::env::var("DITS_UPDATE_VECTORS").as_deref() == Ok("1") {
        fs::create_dir_all(vec_path.parent().unwrap()).unwrap();
        fs::write(&vec_path, serde_json::to_string_pretty(&expected).unwrap() + "\n").unwrap();
    } else {
        let committed: ConformanceVectors =
            serde_json::from_str(&fs::read_to_string(&vec_path).unwrap()).unwrap();
        assert_eq!(committed, expected, "vectors.json mismatch (run with DITS_UPDATE_VECTORS=1)");
    }

    // Exercise Rust reader against every envelope vector.
    for v in &expected.envelopes {
        let bytes = hex::decode(&v.hex).unwrap();
        if v.expect_valid {
            let id = Hash::from_hex(v.expected_id.as_ref().unwrap()).unwrap();
            let decoded = ObjectEnvelope::decode_and_verify(&bytes, &id).unwrap();
            assert_eq!(decoded.encode().unwrap(), bytes, "{}", v.id);
        } else if let Some(expected_id) = &v.expected_id {
            let id = Hash::from_hex(expected_id).unwrap();
            let err = ObjectEnvelope::decode_and_verify(&bytes, &id).unwrap_err();
            assert_eq!(err.code(), v.expected_error.as_deref().unwrap(), "{}", v.id);
        } else {
            let err = ObjectEnvelope::decode(&bytes).unwrap_err();
            assert_eq!(err.code(), v.expected_error.as_deref().unwrap(), "{}", v.id);
        }
    }

    // Exercise Rust commit identity verification.
    for v in &expected.commits {
        let c = Commit {
            hash:      Hash::from_hex(&v.commit.hash).unwrap(),
            parent:    v
                .commit
                .parent
                .as_deref()
                .map(|h| Hash::from_hex(h).unwrap()),
            parents:   v
                .commit
                .parents
                .iter()
                .map(|h| Hash::from_hex(h).unwrap())
                .collect(),
            manifest:  Hash::from_hex(&v.commit.manifest).unwrap(),
            message:   v.commit.message.clone(),
            author:    Author::new(&v.commit.author.name, &v.commit.author.email),
            committer: Author::new(&v.commit.committer.name, &v.commit.committer.email),
            timestamp: v.commit.timestamp.parse().unwrap(),
        };
        assert_eq!(c.verify_hash(), v.expect_valid, "{}", v.id);
    }

    // Exercise Repository::init marker + fail-closed open on unsupported
    // version/feature.
    let tmp = TempDir::new().unwrap();
    let _repo = Repository::init(tmp.path()).unwrap();
    let config_path = tmp.path().join(".dits/config.toml");
    assert!(fs::read_to_string(&config_path)
        .unwrap()
        .contains("version = 1"));

    // Legacy 0.1.x repo without [format] section still opens cleanly.
    fs::write(&config_path, "[core]\ndefault_branch = \"main\"\n").unwrap();
    assert!(Repository::open(tmp.path()).is_ok());

    // Unknown optional feature is ignored cleanly.
    fs::write(&config_path, "[format]\nversion = 1\noptional_features = [\"future-hint\"]\n")
        .unwrap();
    assert!(Repository::open(tmp.path()).is_ok());

    // Unsupported version and unknown required feature MUST fail closed on
    // open.
    fs::write(&config_path, "[format]\nversion = 2\n").unwrap();
    assert!(Repository::open(tmp.path()).is_err());

    fs::write(&config_path, "[format]\nversion = 1\nrequired_features = [\"packfiles-v2\"]\n")
        .unwrap();
    assert!(Repository::open(tmp.path()).is_err());
}
