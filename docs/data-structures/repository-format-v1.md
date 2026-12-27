# Repository Format v1 Specification (Level 0)

**Maturity:** Current

This specification defines the normative Format v1 contract implemented by
`dits-core`, `apps/cli`, and the independent Level 0 verifier
[`scripts/verify-format-v1.mjs`](../../scripts/verify-format-v1.mjs), governed
by [ADR 0017](../adr/0017-repository-format-v1-and-conformance.md).

## 1. Repository format marker and feature negotiation

1. New repositories MUST record `[format]` with `version = 1` in
   `.dits/config.toml`.
2. Repositories lacking a `[format]` table MUST default to `version = 1`,
   `required_features = []`, and `optional_features = []`.
3. A reader MUST fail closed if `format.version != 1`.
4. A reader MUST fail closed if `format.required_features` contains any string
   not in its supported required-feature table (currently empty for v1).
5. A reader SHOULD ignore unknown entries in `format.optional_features`.

## 2. Canonical `DITSOBJ1` object envelope

All integers are unsigned big-endian:

| Offset | Length | Field | Constraint |
| --- | --- | --- | --- |
| 0 | 8 | `magic` | MUST equal ASCII `"DITSOBJ1"` |
| 8 | 1 | `kind` | `1`=chunk, `2`=blob, `3`=manifest, `4`=commit, `5`=index, `6`=recipe |
| 9 | 1 | `encoding` | `0`=raw, `1`=json, `2`=binary |
| 10 | 2 | `flags` | High byte `0xFF00` is required; any unknown set bit MUST be rejected |
| 12 | 8 | `payload_len` | Byte length of `payload`; MUST be checked against per-kind limit before allocation |
| 20 | `payload_len` | `payload` | Exact object bytes; truncated or trailing bytes MUST be rejected |

Per-kind limits:

- `chunk` (`1`): `16 MiB` (`16,777,216` bytes)
- `blob` (`2`): `64 MiB` (`67,108,864` bytes)
- `manifest` (`3`): `256 MiB` (`268,435,456` bytes)
- `commit` (`4`): `4 MiB` (`4,194,304` bytes)
- `index` (`5`): `256 MiB` (`268,435,456` bytes)
- `recipe` (`6`): `64 MiB` (`67,108,864` bytes)

Envelope identity:

```text
envelope_id = BLAKE3("dits-object-v1\0" || bytes[8..20] || payload)
```

Transport identity pairs `(envelope_id, payload_len)` so receivers bound
allocation before reading bytes.

## 3. Loose-store object identities (v1 compatible)

- **Chunk / blob:** raw `BLAKE3(bytes)`.
- **Manifest:** `BLAKE3(Manifest::to_json())` (pretty-printed UTF-8 JSON,
  `BTreeMap` lexicographic UTF-8 path ordering). Readers MUST reject duplicate
  keys, path traversal (`..`, absolute paths, Windows drive prefixes, `.dits`
  components, backslashes, NUL bytes), and entries where `map_key != entry.path`.
- **Commit (v2 identity):** `BLAKE3("dits-commit-v2\0" || parent_marker ||
  parent? || u64_be(extra_parents.len) || extra_parents... || manifest ||
  framed(message) || framed(author.name) || framed(author.email) ||
  framed(committer.name) || framed(committer.email) ||
  framed(timestamp_rfc3339))`, where `framed(s) = u64_be(len(s)) || utf8(s)`
  (ADR 0004, ADR 0016).
- **Legacy commit read bridge:** Readers MAY accept the pre-v0.1.5 unframed
  digest ONLY when `committer == author`. Tampered or distinct legacy
  committers MUST be rejected.

## 4. Index, refs, encryption, and recovery

- **Working index:** Bounded JSON (`<= 256 MiB`) with legacy bincode fallback
  for pre-v1 reads, published atomically via sibling temp file + `sync_data` +
  rename after `ObjectStore::flush()`. Damaged indexes are quarantined aside
  and rebuilt from `HEAD`.
- **Ingest transactions:** Active `add_paths` operations write recoverable JSON
  journals under `.dits/transactions/<id>.json` and remove them once index
  publication succeeds. Retries reuse already written immutable chunks.
- **Refs:** Nested slash-delimited names validated against `..`, `@{`, control
  characters, spaces, leading/trailing slashes, `.lock` suffixes, and reserved
  prefixes (`refs/`, `HEAD`, `-`). Updates use temp+rename staging outside
  `refs/`.
- **Encryption:** Disabled in v1 alpha (`RepoError::EncryptionUnsupported` fails
  closed if a legacy keystore is present). Note that convergent/message-locked
  encryption leaks content equality for identical chunks.
- **`fsck`:** Verifies commit/manifest identities, ref targets, referenced
  chunks, Git blobs, MP4 structural blobs, and regular-entry sizes read-only.

## 5. Compatibility & migration matrix

| Repository state | Format v1 reader | Format v1 writer |
| --- | --- | --- |
| Missing `[format]` (0.1.x) | Accepted (defaults to v1) | Preserves repo; `init` emits v1 |
| `[format] version = 1` | Accepted | Accepted |
| Unknown `optional_features` | Accepted (ignored) | Accepted |
| Unknown `required_features` | Rejected fail-closed | Rejected fail-closed |
| `format.version != 1` | Rejected fail-closed | Rejected fail-closed |

## 6. Conformance assets

- Golden positive and malformed vectors: `tests/conformance/v1/vectors.json`.
- Rust reference test: `apps/cli/tests/format_conformance.rs`.
- Standalone zero-dependency verifier: `scripts/verify-format-v1.mjs`.
- Machine-readable report: `benchmarks/conformance/format-v1-report.json`.
