# ADR 0016 — Preserve historical UTC timestamp bytes

**Maturity:** Current

**Decision:** Adopted in the release candidate on 2026-12-26.
[ADR 0003](0003-pre-1.0-repository-compatibility.md) and
[ADR 0004](0004-versioned-commit-identity.md) still govern the objects.

## Context

[**RUSTSEC-2026-0543**](https://rustsec.org/advisories/RUSTSEC-2026-0543)
classifies all Chrono versions as unmaintained. There is no patched version
and the advisory identifies no specific exploitable function. The locked
workspace had one direct consumer, `apps/cli`, at Chrono 0.4.45. Reading,
creating, verifying and displaying commits use this code in normal operation.
The same type occurs in the reflog, stashes, revision ordering and proxy
metadata. Audit and telemetry displays also used Chrono.

The object store writes the exact pretty JSON from `Commit::to_json`.
The two hash paths each use a different spelling from the stored field.
Changing the UTC suffix or trimming significant groups of zeros would
invalidate old commits even if the instant represented were identical.

## Decision

Use the already resolved `time` 0.3.55 library for calendar validation, UTC
clock access and checked offset arithmetic. Enable `large-dates` to cover
the old signed year range. Keep the two encodings in
[UtcTimestamp](../../apps/cli/src/core/timestamp.rs). Derive the same total
order for revisions, including leap seconds. Keep the digest domains,
framing, parent handling, committer check, manifest encoding and every
object path unchanged.

| Field | Canonical representation |
| --- | --- |
| Stored timestamp | UTF-8 JSON string `YYYY-MM-DDTHH:MM:SS[.fraction]Z` |
| Timestamp bytes for either digest | Same spelling through the fraction followed by `+00:00`. The v2 length includes the suffix. |
| Year | Four digits for 0000 through 9999. Otherwise an explicit sign and at least four digits, from −262143 through +262142. |
| Fraction | Omitted for zero. Otherwise exactly three, six or nine digits, using the shortest group that preserves the nanoseconds. Thus a tenth is `.100`. |
| Leap second | Keep `:60` and its fraction. It sorts after the last ordinary second of the minute and before the next minute. |

The decoder bounds the timestamp at 38 ASCII bytes within the existing
object limits. It accepts `T`, `t` or a space, a UTC marker or signed
`HH:MM` offset, and one to nine fractional digits when present. Normalize
to UTC before verification. Reject invalid calendars, out-of-range hours,
minutes, seconds or offsets, missing zones, unrepresentable instants and
trailing bytes. No timezone database, local timezone or locale participates.
Canonical writers use uppercase `T` and `Z`. Some permissive input spellings
accepted by Chrono, including longer fractions, are outside this contract.

## Compatibility and alternatives

There is no format migration, new wire version, feature bit or rewrite.
Readers verify both existing identities. Writers emit v2. The legacy
committer must still equal the author. If verification fails, stop, retain
the original repository and check a backup using its original executable.
Never regenerate an ID to bypass verification. Restore the previous build
on a copy for rollback. The Rust library's public timestamp field types
change to `dits::core::UtcTimestamp`. Downstream Rust callers using Chrono
methods or constructors need a source update.

A minor upgrade, a local copy of Chrono or an audit waiver would leave
maintenance responsibility unresolved. A generic RFC 3339 serializer
can change padding, the UTC suffix and leap seconds. `jiff` would add a
second time library to the closure. No new runtime date stack is required.

## Acceptance

The [frozen cases](../../apps/cli/tests/fixtures/commit-timestamps.jsonl)
come from the original legacy writer at `ca4cd8921e3739d73b0ee9c859c52128088767e2`
(tag `v0.1.7`) and the v2 writer at `7482030dd3f6a893fce0e248f63e88e416210fe7`.
Each line gives input, stored timestamp, digest field, log label and both
IDs. The [object corpus](../../apps/cli/tests/fixtures/commit-objects.jsonl)
stores each exact pretty-printed UTF-8 object as one escaped JSON string,
including its LF line endings. The historical tag lacks a root lockfile.
The comparison reconstructs both writers using the integration dependency
versions. The original release toolchain is unknown.

- `cargo test --locked -p dits --lib timestamp_` checks all 14 rows,
  four full objects, both hash paths, storage, altered instants, ordering,
  malformed data and boundary cases. Do not update expected values from
  the candidate.
- [Rebuild the historical vectors](../../scripts/verify_commit_timestamps.py)
  by running `python -B -I scripts/verify_commit_timestamps.py` with
  full Git history and cached historical crates, offline. The temporary
  verifier also compares the candidate's UTC text, stored JSON, readback
  and log date against Chrono for each of 146,097 days from 1900 through
  2299. It rotates seven offsets and six fractions. The old dependency
  belongs only in the temporary verifier.
- [Test two-way repository exchange](../../scripts/test_cli_interop.py)
  with independent old and new executables. Check history, integrity,
  stash transfer, reflog retention, exported bytes and the absence of
  metadata writes on read.
- Run the existing RustSec policy unchanged. Leave other pre-1.0 repository
  and independent release decisions open until their own gates pass.
