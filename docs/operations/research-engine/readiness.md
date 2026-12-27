# DITS research readiness after stabilization

**Maturity:** Experimental

The assessment below covers the original worker. For the separate
2026-12-27 integration see the [operator guide](assisted.md),
[software verification](assisted-progress.md) and [review dossier](investigation-0004-review.md).
No new provider allowance or scientific approval is in effect.

**Assessment on 2026-12-26.** The existing V1 worker passed offline control
and reproduction checks. Keep execution disabled. The archived program has
exhausted its three preregistered conditions, the
[ranked questions](../../research/investigation-roadmap.md) need different
protocols, and the [V1 release gates](../../testing/research-engine-v1.md)
are still open. No new investigation or release is authorized.

| Intended use | Assessment |
| --- | --- |
| Read evidence, check provenance, run offline tests | Ready. Start with the [evidence index](../../../research/evidence/README.md). |
| Reproduce an existing study | Verified on the recorded source revision with a matching cache and a disposable local allowance. Future runs require approval. |
| Investigate a new question autonomously | Blocked. The only worker design is one-byte insertion. Its planning and review messages are fixtures. No new design was implemented. |
| Use a live model, spend credits or run continuously | Disabled. The one-shot provider ledger remains halted. |
| Release V1 | Blocked. The existing acceptance table remains at 15 passed, four partial and one blocked. |

## What changed

The starting point was `chore/dits-research-integration` at
`171d759de71226c45f329e5de324bd126974ff27`. The CLI-only stabilization
commit is `d6ecc80b84ce605106d56503b6d78408cadda9cf` on
`fix/dits-cli-stabilization`. This report and the operator guide are on
`chore/dits-research-readiness`, based on that commit. The integration tip,
`research/dits-engine-v1` at `67a5d68c` and local `main` remain unchanged.
The pre-existing local npm launcher edit was preserved outside the commits.

### Seven CLI failures

All seven [original failures](../../development/repository-integration.md#seven-release-mode-failures)
reproduced on the integration tip. The tested Rust CLI sources, Rust test
files and dependency locks matched the fetched product at `2855b238`.
None was introduced by the documentation and research reorganization.
Two tests exposed actual product compatibility defects. Five failed during
fixture setup or lookup. All seven passed in both debug and release builds
after stabilization. No failing case was skipped or assertion removed.

| Integration test | Classification and evidence | Correction |
| --- | --- | --- |
| `history::a_reader_that_stops_early_is_not_an_error` | Windows command-line limit, test infrastructure. A 52,000-character message failed at process launch with OS error 206. | Six shorter commands preserve 156,000 message characters, the early pipe closure and the empty-stderr assertion. |
| `mp4_stream::refuse_bad_layouts_without_publishing_an_output_or_loading_oversized_atoms` | Windows sparse-file setup. The final marker write failed with error 112 before the parser ran. | Mark the temporary file sparse before extending it. Preserve the trillion-byte atom and refusal to publish. |
| `provenance::grep_includes_staged_additions_scopes_paths_and_skips_raw_and_overlong_lines` | Same Windows allocation assumption. Extending a normal file failed with error 112. | Preserve the staged prefix and flag the fixture before growing it to 1,000,000,000,000 logical bytes. |
| `malformed_global_config_is_never_overwritten_by_telemetry_commands` | Test isolation. The Windows roaming folder did not use the supplied XDG path. | Isolate the child profile. Require the CLI warning to name the malformed test file before trying telemetry actions. All three refusals and byte-preservation assertions passed. |
| `reader::a_damaged_chunk_is_an_error_and_never_wrong_bytes` | Test path portability. Removing only forward slashes missed the Windows object. | Join the actual chunk directory and its two name components. The intact prefix remains readable and reading the damaged chunk fails. |
| `exact_source_and_saturated_display_after_two_gops` | Product compatibility. FFmpeg 9.1 defaults to a different stream checksum layout. A second failure occurred flushing a read-only Windows handle. | Select the original typed record format when advertised, and open only the private candidate with write access. Both bit depths and decoded checks passed. |
| `shared_display_has_constant_edit_size_and_refuses_keyframes` | Same two defects in the shared-display path. | Use the same output controls for the reference and both independent decodes. Constant-size edits, decoded samples and unsupported-keyframe refusal passed. |

FFmpeg's local muxer help and two-stream outputs confirmed both formats.
The unmodified parser still demands ordered video records, 64 hexadecimal
SHA-256 characters and the exact stream count. A local file flush failed
with error 5 on a read-only handle and succeeded on a writable one.
The temporary copy is synchronized before no-clobber publication. The
original source remains read-only. Older muxer arguments were unit tested.
Only FFmpeg 9.1 was exercised end to end.

Two [previously documented Windows limitations](known-limitations.md#platform-classification)
also blocked workspace verification. The server tests now use the platform
file and directory symlink functions with both refusal checks retained.
The debug MSVC executable reserved 1 MiB, but its generated command parser
alone requested 1,985,592 bytes. The [CLI build script](../../../apps/cli/build.rs)
reserves 8 MiB only for the Windows MSVC debug binary. The release reserve
remained 1 MiB. Both executables passed `--help`. Windows hosts need a
sparse-capable volume, `fsutil` and permission to create test links.

## Research integrity

The [five standing priorities](../../../RESEARCH.md#standing-priorities)
remain authoritative for DITS alone. See the [repository map](../../architecture/repository.md)
for the one-way dependency from the Python worker through the Rust probe
to the same canonical core. This stabilization changed no product storage
format, core computation, provider adapter, budget policy, worker code,
protocol, scientific criterion or evidence file.

The seven V1 JSON evidence files matched `67a5d68c`. Both operational
research ledgers passed SQLite quick checks when opened read-only. The
acceptance ledger contained four terminal records, 44 verified checkpoints,
and no untried positions. Its reconstructed manifests matched every archived
envelope. The default ledger had no jobs. Neither database had an active
policy, queued job or running job. The separate provider ledger had one
consumed slot and its halt set.

| Preserved evidence | Synthetic-panel mean difference | Separate photo | Decision |
| --- | ---: | ---: | --- |
| [Prefix](../../../research/evidence/insertion-1.json) | 1681215/2400008 | 26058/96649 | Accepted |
| [Middle](../../../research/evidence/insertion-2.json) | 110523/600002 | 26058/96649 | Accepted |
| [Suffix](../../../research/evidence/insertion-3.json) | −66587/2400008 | 722/13807 | Rejected |
| [Prefix replay](../../../research/evidence/replay-1.json) | 1681215/2400008 | 26058/96649 | Same decision |

The [method](../../../research/experiments/byte-insertion.md) defines the
dimensionless difference in reused bytes divided by edited length. Each
envelope records the code and machine, primary source metadata, full input
checksums, original and edited traces, metrics, controls and decision.
The cached USENIX citation and pinned PDF digest were verified locally.
The paper supports method provenance. The DITS comparisons come from the
traces. Six suffix cases failed strict dominance and the photo had the
opposite sign from the suffix panel mean. No population, storage savings or
physical validation claim follows. The [injected faults](../../../research/evidence/faults.json)
are retained separately.

## What the engine actually did

| Boundary | Verification and result |
| --- | --- |
| Queue, persistence and recovery | [SQLite ledger](../../../research/ledger.py) and [worker](../../../research/worker.py) tests covered due times, priority ordering, duplicate IDs, reopen, concurrent claims, an interrupted subprocess exiting 23 and a simulated lease expiry. The worker resumed the verified step and fenced late writes. |
| Lifecycle and experiments | The fixed protocol runs one source and control checkpoint, eight generated pairs, a separate photo and one analysis checkpoint. Real Rust stream and memory traces, the golden case, exact rational arithmetic, single omissions and a separate reconstruction check were exercised. |
| Failures and evidence | An injected wrong checksum stayed in the event log and recovered once. Repeated timeouts stopped at the two-attempt bound. Tampered input and replay mismatches failed. Export refused overwrite. A synthetic review dispute changed classification and left the original export byte-identical. |
| Independent checks | [Node](../../../research/verify-evidence.mjs) recalculated the saved traces. The [separate procedure](../../../research/evidence/independent-review.md) rebuilt the pinned core with Rust 1.97.1 and reproduced 27 pairs, controls and the prefix replay. It shares the core library and carries no independent human attestation. |
| Budget and expenditure | Concurrent reservations, all six limits, UTC boundaries, retained unresolved charges, one-shot contention, identity checks, offline response handling and mocked settlement passed. The worker accounts in local test units. Provider cost settlement remains a separate open gate. |
| Controls and reporting | The actual CLI exercised disabled startup, approval, a delayed duplicate, pause, resume, stop, emergency, report, history, knowledge, priorities, usage, export, review and reproduction. The PowerShell control sequence also passed on a disposable ledger through the initial controls only. No continuous listener was started. |

The full replay used a temporary detached worktree at
`5c71f67fda951135580bacc6f6517547d6e43352`, Python 3.12.10, Rust 1.91.1,
the frozen probe, and isolated test databases. Test setup supplied the
verified publisher bytes from the read-only archive in place of network
retrieval. It did not change the archived database. Each original manifest
matched all 11 scientific checkpoints, 33 in total. The current checkout
correctly refused all three full replays on source mismatch before queueing
anything. Use the [archived checkout procedure](README.md#archived-insertion-trials).

The first replay hit a deliberate two-unit daily ceiling after checkpoint
two. Emergency prevented resume without a new fixture approval. With the
14-unit test ceiling, one checkpoint advanced, pause held the count, and the
finite worker completed the remaining eight. Each replay settled 12 local
units and zero provider requests. All temporary approvals were revoked and
the replay databases and worktree removed. The [operator guide](README.md#run-a-bounded-local-study)
includes the tested budget calculation and shutdown procedure.

## Verification record

Local Windows 11 x86-64 checks used the cached toolchains and no live
provider or literature requests. Counts overlap across profiles. The
[original migration report](../../development/repository-integration.md)
remains a record of the earlier failures.

| Check | Result |
| --- | --- |
| `cargo test --locked --workspace --no-fail-fast` | 729 passed, zero failed, six ignored benchmark cases. |
| `cargo test --locked --release -p dits --test '*' --no-fail-fast` | 275 passed, zero failed across 27 integration targets, six ignored benchmark cases. |
| `cargo test --locked -p dits --release --test benchmarks -- --ignored --nocapture --test-threads=1` | All six passed. No public baseline was replaced. |
| `cargo test --locked -p dits-core --all-features` | 110 passed. 106 default core tests and the frozen probe build also passed. |
| `cargo +nightly fmt --all -- --check` | Passed. |
| `cargo +stable clippy --locked -p dits --bin dits --test commands --test config_fail_closed --test prepare_hevc --test store --no-deps -- -D warnings` | Passed. |
| `cargo +stable clippy --locked --all-targets --all-features -- -D warnings` | Failed. The Windows host lacks FUSE development metadata and upstream `packages/dits-core/src/strided.rs:70` triggers `manual_is_multiple_of`. Neither check was relaxed. |
| [Offline engine and verification commands](../../../research/README.md#verify-offline) | 12 engine tests, 10 mocked provider tests, Node and independent verification passed. |
| `npm --workspace apps/web run test:ci` and `lint` | Type checking passed. Lint had zero errors and five existing console warnings. |
| Documentation and separation | CLI and web references matched 110 commands. Product guardrails, relative links in 203 files, Git whitespace, 21 private-path exclusions and seven trackable controls passed. |

All 14 PowerShell blocks in the operator guide parsed successfully.
The test harness exercised the controls described above. Live retrieval,
external settlement and listener activation were intentionally excluded.

The full workspace and release reruns used six build jobs and six test
threads. No Linux or macOS run, hosted CI, web deployment, fresh online
dependency audit or provider reconciliation was performed. The earlier
[dependency and advisory limitations](../../development/repository-integration.md#security-checks)
remain open. They are distinct from the scientific release criteria.

## Decision before launch

1. **V1 release remains blocked.** [Acceptance rows 1, 3 and 19](../../testing/research-engine-v1.md)
   require independent settlement of the earlier metered provider check.
   Row 2 needs owner-confirmed credit eligibility and restrictions for the
   capable route. Row 20 depends on closing the other gaps. Preserve the
   halted slot and [original requirements](known-limitations.md). No new
   live verification was attempted.
2. **No novel study can be dispatched.** The three locations are already
   studied. A different ledger or software fingerprint can offer them again.
   Check the project evidence before selecting any work. The first proposed
   [boundary study](../../research/investigation-roadmap.md#1-can-the-original-chunk-boundaries-predict-when-an-insertion-loses-reuse)
   needs a prior-work review, frozen new inputs, reviewed method and a
   separately authorized implementation before execution. None is implied by
   a budget or a provider reconciliation.
3. **Operational approval is absent.** Verify the intended state directory,
   the exact scope, eligible resources, six limits, source access, wall-clock
   stop and review responsibility before any authorized run. Budget ceilings
   are local to one ledger. The operator must enforce the deadline. Use
   [emergency shutdown](README.md#emergency-shutdown) on completion or doubt.

Keep V1 unreleased and idle. The changes are local. No merge into `main`,
release tag, provider request, research expenditure, new investigation or
V1.1 work occurred.
