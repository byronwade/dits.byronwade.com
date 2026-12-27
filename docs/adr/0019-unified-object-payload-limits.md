# ADR 0019: Unified Object Payload Limits

**Maturity:** Current

Accepted ADRs govern new work, but they do not by themselves prove that every consequence
is implemented; implementation status remains authoritative.

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

`packages/dits-core/src/envelope.rs` (`DITSOBJ1`, [ADR 0017](0017-repository-format-v1-and-conformance.md))
and `apps/cli/src/store/objects.rs` maintained separate payload-size tables:

| Object kind | `DITSOBJ1` / `Packfile v1` (`envelope.rs`) | Local `ObjectStore` (`objects.rs` before ADR 0019) |
| --- | ---: | ---: |
| `Chunk` | `16 MiB` | `64 MiB` |
| `Commit` | `4 MiB` | `16 MiB` |
| `Blob` | `64 MiB` | `64 MiB` |
| `Manifest` | `256 MiB` | `256 MiB` |
| `Index` | `256 MiB` | — |
| `Recipe` | `64 MiB` | — |

As a result, a legal local `17–64 MiB` chunk or `4–16 MiB` commit could be stored
under `.dits/objects/` yet fail `DITSOBJ1` envelope or `DITSPACK` v1 export with
`PayloadTooLarge`.

## Decision

1. **Single source of truth:** `packages/dits-core/src/envelope.rs` owns all
   canonical payload ceilings. `apps/cli/src/store/objects.rs` derives its limits
   from `ObjectKind` rather than maintaining duplicated constants.
2. **Canonical write limits:** New local writes (`store_chunk`, `store_commit`)
   enforce `ObjectKind::max_payload_bytes()`: `Chunk = 16 MiB` (built-in chunker
   presets cap at `4 MiB`), `Commit = 4 MiB`, `Blob = 64 MiB`,
   `Manifest = 256 MiB`.
3. **Explicit legacy v1 read compatibility:** Reading and importing pre-ADR-0019
   loose objects retains `ObjectKind::legacy_read_limit()`
   (`MAX_LEGACY_CHUNK_PAYLOAD = 64 MiB`, `MAX_LEGACY_COMMIT_PAYLOAD = 16 MiB`,
   equal to `max_payload_bytes()` for all other kinds). Every `ObjectType`
   satisfies `byte_limit() >= write_limit()`.
4. **Export path for legacy oversized objects:** Users holding `17–64 MiB`
   chunks or `4–16 MiB` commits in an older local store can read them normally
   and export clean working bytes via `dits cat FILE --source REV --output NEW_FILE`
   before re-ingesting under a current chunker profile.

## Consequences

- Every newly created local chunk or commit fits within `DITSOBJ1` and
  `DITSPACK` v1 without silent divergence.
- No existing object ID changes and pre-ADR-0019 loose repositories stay readable.
- Hierarchical manifest sharding and `chunker_profile` persistence remain
  separate future ADRs.

## Alternatives considered

- **Raise `DITSOBJ1` chunk/commit limits to `64`/`16 MiB`:** rejected because
  `16 MiB` chunks already provide `4×` headroom over the largest `4 MiB` chunker
  profile, and raising envelope limits expands allocation exposure for remote
  and cross-language verifiers.
- **Hard-reject legacy `17–64 MiB` reads immediately:** rejected because it
  would break existing alpha evaluation stores without a migration path.

## Enforcement

- `packages/dits-core/src/envelope.rs` defines `MAX_LEGACY_CHUNK_PAYLOAD`,
  `MAX_LEGACY_COMMIT_PAYLOAD`, and `ObjectKind::legacy_read_limit()`.
- `apps/cli/src/store/objects.rs` maps `ObjectType` to `ObjectKind`, enforces
  `write_limit()` on new writes, and tests parity against `ObjectKind`.
- `apps/cli/tests/format_conformance.rs`, `tests/conformance/v1/vectors.json`,
  and `scripts/verify-format-v1.mjs` include the `oversized-commit-declared`
  (`4 MiB + 1`) rejection vector.
