# ADR 0017: Repository Format v1 Marker and Level 0 Object Envelope

**Maturity:** Current

Accepted ADRs govern new work, but they do not by themselves prove that every consequence
is implemented; implementation status remains authoritative.

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

Dits 0.1.x repositories store objects, manifests, commits, refs, and working
indexes without an explicit repository format version or feature-negotiation
section in `.dits/config.toml`. Independent verifiers, future packfiles, and
remote CAS transports require a small, deterministic, cross-language contract
that older readers cannot silently misinterpret.

## Decision

1. **Repository format marker:** New repositories created by `Repository::init`
   write `[format]\nversion = 1\n` into `.dits/config.toml`. The optional keys
   `required_features` and `optional_features` are string arrays defaulting to
   empty.
2. **Pre-v1 compatibility:** A repository whose `.dits/config.toml` omits
   `[format]` defaults to `version = 1` with empty feature sets so existing
   0.1.x evaluation repositories continue to open unchanged.
3. **Fail-closed negotiation:** Readers MUST reject `version != 1` and any
   unknown string in `required_features` before reading or mutating repository
   state. Unknown strings in `optional_features` MUST be ignored.
4. **Level 0 binary object envelope (`DITSOBJ1`):** Cross-implementation
   conformance, bundles, and future pack/wire formats use a fixed 20-byte
   big-endian header: magic `DITSOBJ1` (8 B), `kind` (1 B), `encoding` (1 B),
   `flags` (2 B, high byte `0xFF00` reserved for required flags), and
   `payload_len` (8 B), followed by `payload`. Per-kind payload limits are
   enforced before allocation. The envelope identity is
   `BLAKE3("dits-object-v1\0" || header_after_magic[12] || payload)`.
5. **Independent conformance suite:** Positive and malformed vectors live in
   `tests/conformance/v1/vectors.json`, verified by both the Rust reference
   implementation (`apps/cli/tests/format_conformance.rs`) and a standalone
   zero-dependency verifier (`scripts/verify-format-v1.mjs`) that does not
   invoke the CLI or Cargo.

## Consequences

- Existing 0.1.x repositories stay readable and writable without migration.
- Future format changes (packfiles, trees, encrypted envelopes, binary
  manifests) can bump `format.version` or append to `required_features` so
  current binaries fail closed instead of corrupting unknown state.
- Current loose-object payloads retain their existing ADR 0003/0004/0016
  encodings until a later ADR introduces packfiles or binary manifests.

## Alternatives considered

- **Immediate migration to binary-only loose objects:** rejected as too
  disruptive before packfiles (`#38`) and the remote CAS protocol (`#39`).
- **Keep format unversioned until 1.0:** rejected because unknown-version
  rejection must exist before releasing packs or interoperable transports.

## Enforcement

- `packages/dits-core/src/envelope.rs` implements `DITSOBJ1`.
- `apps/cli/src/config/mod.rs` and `apps/cli/src/store/repository.rs` enforce
  `[format]` validation on open and save.
- `apps/cli/tests/format_conformance.rs` and `scripts/verify-format-v1.mjs`
  run in CI against `tests/conformance/v1/vectors.json`.
