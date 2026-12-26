# DITS repository integration report

**Maturity:** Current

On 2026-12-26 the product and the V1 research application were integrated on
`chore/dits-research-integration`. This report covers the repository migration.
Research remains disabled and V1 remains unreleased. The [repository map](../architecture/repository.md)
and [documentation index](../README.md) are the ongoing references.

## Provenance and recovery

| Ref or checkpoint | Verified value |
| --- | --- |
| Original `research/dits-engine-v1` | `67a5d68cf78da3a7a4d0f36e5db67ed37e6b89bd` |
| Local `main`, left in place | `cc30c403f1c81d8c5e6ebdf8e568d61e0bd6a147` |
| Fetched `origin/main` | `2855b238dc510846520cd5bc245bb25d3cc90c46` |
| Integration merge, V1 first parent and upstream second | `cbf4dd72185b5b789c8fd6bac690be89562134df` |
| Organization and isolated verification | `c581b7e8` |
| Final migration commit | Run `git log -1 --format=%H -- docs/development/repository-integration.md` at handoff. |

The two histories had five V1-only commits and 96 upstream-only commits.
The fetch and merge brought 353 changed paths onto the integration branch.
No upstream file was deleted or renamed in that merge. Both experimental
sections of [status](../STATUS.md) survive. The merged npm lock retains the
Cloudflare workspace configuration and the upstream dependency updates.
Offline lock normalization and a dry run succeeded.

The only pre-existing local change was the npm launcher `packages/npm/bin/dits`.
Its raw SHA-256 stayed
`cc4cfa8b405837715869dce0664f479589066ab275b2d24777f34e93baf357f0`.
It remains unstaged. No production branch was updated, no history was
rewritten, no remote settings or branch protection rules were changed and
nothing was pushed or tagged. Keep the original tips and full history for
future reproduction.

## Resulting ownership

- The [active architecture](../architecture/active-architecture.md) still
  assigns the Rust product to `apps/cli` and `packages/dits-core`. Their
  implementation, root Rust dependency files, standalone `packages/dits-wasm`,
  browser binding, launcher library and quarantined `legacy/backend-crates`
  match the fetched product. Web edits correct claims, status labels,
  benchmark units and command coverage without a layout change.
- The [DITS agenda](../../RESEARCH.md) owns research priorities. The separate
  [application](../../research/README.md) retains its Python entry points
  alongside `protocol.json`. The worker calls the existing Rust example.
  Neither the CLI nor the site imports the worker. Verified the original
  worker modules, release adapter and tests, protocol, local policy example,
  core probe, pinned technical foundations, photo and evidence JSON against V1.
- The [method](../../research/experiments/byte-insertion.md) links each study
  to its source, software, settings, raw and processed outputs, validation and
  [separate computational review](../../research/evidence/independent-review.md).
  The updated product has additional core sources. The independent verifier
  builds the recorded core from local Git and checks its input hashes against
  each manifest. The full-engine replay guard still requires the recorded
  sources. A later checkout cannot silently replace an earlier finding.
- Product benchmarks retain their existing home. The separate upstream
  [media evidence archive](../../benchmarks/media/evidence/Dits-evidence-checkpoint.zip)
  is 351,162 bytes with SHA-256
  `6428a796de954ff40e5276331b09b1df4a11209f1b58762b21e66b753a820a9f`.
  Its internal Markdown record matches the [readable copy](../../benchmarks/media/evidence/Research-record.md)
  after newline normalization. No public benchmark captures were refreshed.
- [Contributor guidance](contributing.md#research-to-product) requires
  scientific review, a separate engineering proposal, product implementation,
  benchmarks and an explicit release decision. Persistent changes still need
  an [ADR](../adr/README.md), migration and conformance evidence. No scientific
  result was promoted. No storage encoding, protocol, algorithm, tolerance or
  eligibility criterion changed.
- Git and Docker exclusions isolate runtime data, private inputs and secrets.
  Small reviewed evidence stays in Git. Large retained data needs an immutable
  ID, size and checksum per the [storage rules](../../research/README.md#what-belongs-in-git).
  No new database, service or research program was created.

## Verification on Windows

The following results are local to this checkout. See [product checks](contributing.md#before-opening-a-pull-request)
and [offline research checks](../../research/README.md#verify-offline) for the
commands. The local checks ran with the provider credential removed from
child environments. No additional live model or literature request, approval,
purchase or persistent listener was used.

| Check | Observed result |
| --- | --- |
| `cargo +nightly fmt --all -- --check` and core formatting | Passed. |
| `cargo test --locked --workspace` | Blocked compiling the CLI library tests on Windows. `apps/cli/src/store/remote_server.rs:350` imports `std::os::unix::fs::symlink`. |
| `cargo +stable clippy --locked --all-targets --all-features -- -D warnings` | Failed. Missing FUSE development metadata for `fuser`. Core-only Clippy also reported `manual_is_multiple_of` at `packages/dits-core/src/strided.rs:70`. The product code and lint rules were preserved. |
| `cargo test --locked -p dits-core --all-features` | 110 passed. The debug CLI, research probe and Rust documentation built. |
| `cargo test --locked --release -p dits --test '*' --no-fail-fast` | 268 passed, 7 failed, 6 ignored across 27 integration targets. See below. |
| `cargo test --locked -p dits --release --test benchmarks -- --ignored --nocapture --test-threads=1` | All 6 passed, including both FastCDC cases. They were also run separately. These executions did not update benchmark history. |
| Offline Windows release smoke tests | Both conflict-side choices resolved the requested path, completed the merge and restored a 1.5 MiB binary byte for byte. Integrity checks passed. Standalone fetch was refused. |
| Git Bash `t0000-basic.sh` and `qa/t1400-network-failures.sh` | Harness totals 7/7 and 13/13. These are local checks, including simulations. |
| CLI, public claims and relative Markdown links | Both references cover 110 default commands. Two optional FUSE entries are separate. Maturity, product boundary and install guards passed. The local link check covered 201 files including the rule file and extensionless shell guide. |
| Playground binding | The committed WASM matched all four Rust golden offsets, lengths, identities and independent rehashes. Empty input returned no chunks. No WASM rebuild was performed. |
| Worker tests and financial controls | 12/12 engine tests and 10/10 mocked provider tests passed. Includes recovery, controls, duplicate prevention, concurrency, ceilings, suspension, failure preservation and bounded correction. Both local operational databases had no active approval or queued or running work. |
| Evidence and reproducibility | Node trace audit passed. The pinned Rust 1.97.1 review matched 27 pairs, controls and the saved prefix replay. A changed core hash in an in-memory copy was rejected even with a recomputed envelope checksum. |
| Original V1 worker | A temporary detached `5c71f67f` checkout, cached publisher data opened read-only, original probe and in-memory ledger reproduced all 11 checkpoints for each of three saved manifests. The temporary ledger was stopped and discarded. The clean test checkout was removed. |
| Web type check and lint | `npm --workspace apps/web run test:ci` passed. Lint reported zero errors and five existing console warnings. Only generated OpenNext and Wrangler output was added to the exclusions. No tracked web source was exempted. |
| Web production build | 114/114 static pages generated. The emitted reference payload contained all default command IDs. Eleven cached Geist font files were supplied on loopback with mocked font CSS. Next warned about the unset partial-prefetch option. No deployment. |
| Web dependencies | Node 25.9, npm 11.12.1 and installed Next 16.5.1. An isolated offline `npm ci` could not install the merged lock because Wrangler 4.171.1 was absent from the cache. The exact locked Next 16.5.3 build remains unverified. |
| Launcher and comparative harness | `npm --workspace packages/npm run test` reported 3 passed and one platform skip for libc detection. `npm run bench:comparative:test` passed 15/15. |
| Git and CI | Ancestry, launcher checksum, immutable evidence, all 20 original release criteria and dispositions, workflow structure and whitespace checked. No existing CI job was removed. A read-only research job runs the offline tests and Node verifier. The final gate includes it. Hosted CI and Docker build were not run locally. |

The default Windows debug executable overflowed its stack on help. For CLI
documentation checks only, the local debug executable was linked with
`cargo rustc --locked -p dits --bin dits -- -C link-arg=/STACK:16777216`.
Release smoke tests used the ordinary release binary.

### Seven release-mode failures

| Target | Cases and observed boundary |
| --- | --- |
| `commands` | `history::a_reader_that_stops_early_is_not_an_error` exceeded the Windows command length. `mp4_stream::refuse_bad_layouts_without_publishing_an_output_or_loading_oversized_atoms` and `provenance::grep_includes_staged_additions_scopes_paths_and_skips_raw_and_overlong_lines` failed while creating trillion-byte sparse fixtures with OS error 112. |
| `config_fail_closed` | `malformed_global_config_is_never_overwritten_by_telemetry_commands` expected telemetry status to fail under the simulated XDG config home. It succeeded on this Windows run. |
| `prepare_hevc` | `shared_display_has_constant_edit_size_and_refuses_keyframes` and `exact_source_and_saturated_display_after_two_gops` returned an unexpected frame hash format with installed FFmpeg 9.1. The cause remains unverified. |
| `store` | `reader::a_damaged_chunk_is_an_error_and_never_wrong_bytes` could not find the fixture. Its lookup strips forward slashes only and returned no Windows path. |

These failures concern unchanged upstream code or tests. They remain open.
No test was disabled and no assertion or baseline was relaxed.

### Security checks

Verified 21 private path exclusions and seven trackable controls with
`git check-ignore`. No tracked file matched repository ignore rules. Local
pattern scans covered the checkout, commits and blobs introduced since the
common base, archived evidence members, generated static assets and HTML.
The candidate hits were environment references in a checklist, Helm
substitution syntax and an intentional test canary. No literal credential
or SQLite header was detected. Pattern matching can miss secrets.

The offline all-platform dependency check lacked cached crates. With Windows
Cargo metadata and the local advisory snapshot `b5fc89b8` from 2026-07-17,
`cargo deny` failed on the existing unmaintained `bincode` and `number_prefix`
advisories. The repository's separate `cargo audit` policy already records
both. The cached index also warned about yanked `chacha20`, `pin-project-lite`,
`serde`, `serde_core` and `serde_derive` versions. No new exception was added.
A current online Rust or npm advisory audit was not run. The existing hosted
security checks remain required.

## Handoff

Review the local integration branch before any merge. Validate the merged
lock in a clean dependency environment, run the existing Linux CI gates and
review the Windows and advisory failures. The [acceptance record](../testing/research-engine-v1.md)
still shows 15 passed, four partial and one blocked. Independent settlement
of the previous one-shot provider check and confirmation of eligible
capable-model credits remain open. See [known limitations](../operations/research-engine/known-limitations.md).
This migration made no billing inquiry. No tag, research start or V1.1 work
follows from it.

Inspect the integrated product with `dits --help` and the
[getting started guide](../user-guide/getting-started.md). Use the
[read-only evidence index](../../research/evidence/README.md) and
[operator guide](../operations/research-engine/README.md) for V1. Keep
private state out of commits and use new destinations for every export.

## Document audit and migration ledger

The post-merge inventory at `cbf4dd72` contained 204 Markdown files and one
Markdown rule file, totaling 32,941 lines. The audit covered paths, headings,
maturity, relative links, duplicate bodies and claims against the owning
sources. The shell README without an extension and the zipped copy of the
media research record were also reviewed. The tables below account for
every moved, archived and consolidated file. Old paths are recovery references
to the merge checkpoint. Use
`git show cbf4dd72:<old-path>` for original content.

### Nine V1 documents moved by responsibility

The baseline is a historical audit. V1 decisions remain separate from product ADRs.

| Prior path | Destination |
| --- | --- |
| `docs/DECISION_LOG.md` | [`docs/operations/research-engine/decisions.md`](../operations/research-engine/decisions.md) |
| `docs/IMPLEMENTATION_PROGRESS.md` | [`docs/operations/research-engine/implementation-progress.md`](../operations/research-engine/implementation-progress.md) |
| `docs/KNOWN_LIMITATIONS.md` | [`docs/operations/research-engine/known-limitations.md`](../operations/research-engine/known-limitations.md) |
| `docs/RESEARCH_BASELINE.md` | [`docs/research/baseline.md`](../research/baseline.md) |
| `docs/RESEARCH_BUDGET_POLICY.md` | [`docs/operations/research-engine/budget-policy.md`](../operations/research-engine/budget-policy.md) |
| `docs/RESEARCH_ENGINE_ARCHITECTURE.md` | [`docs/architecture/research-engine.md`](../architecture/research-engine.md) |
| `docs/RESEARCH_METHODOLOGY.md` | [`research/experiments/byte-insertion.md`](../../research/experiments/byte-insertion.md) |
| `docs/RESEARCH_OPERATIONS.md` | [`docs/operations/research-engine/README.md`](../operations/research-engine/README.md) |
| `docs/V1_ACCEPTANCE_TESTS.md` | [`docs/testing/research-engine-v1.md`](../testing/research-engine-v1.md) |

### Archived records

All 38 original Markdown plans and runbooks remain accessible. The original
shell test catalog is archived in full, with a short navigation note left at
its existing path.

| Prior path | Destination |
| --- | --- |
| `docs/action-plan/phase1.md` | [`docs/archive/action-plan/phase1.md`](../archive/action-plan/phase1.md) |
| `docs/action-plan/phase2.md` | [`docs/archive/action-plan/phase2.md`](../archive/action-plan/phase2.md) |
| `docs/action-plan/phase3.5-git-parity.md` | [`docs/archive/action-plan/phase3.5-git-parity.md`](../archive/action-plan/phase3.5-git-parity.md) |
| `docs/action-plan/phase3.6-hybrid-storage.md` | [`docs/archive/action-plan/phase3.6-hybrid-storage.md`](../archive/action-plan/phase3.6-hybrid-storage.md) |
| `docs/action-plan/phase3.md` | [`docs/archive/action-plan/phase3.md`](../archive/action-plan/phase3.md) |
| `docs/action-plan/phase4.md` | [`docs/archive/action-plan/phase4.md`](../archive/action-plan/phase4.md) |
| `docs/action-plan/phase5.md` | [`docs/archive/action-plan/phase5.md`](../archive/action-plan/phase5.md) |
| `docs/action-plan/phase6.md` | [`docs/archive/action-plan/phase6.md`](../archive/action-plan/phase6.md) |
| `docs/action-plan/phase7.md` | [`docs/archive/action-plan/phase7.md`](../archive/action-plan/phase7.md) |
| `docs/action-plan/phase8.md` | [`docs/archive/action-plan/phase8.md`](../archive/action-plan/phase8.md) |
| `docs/action-plan/phase9.md` | [`docs/archive/action-plan/phase9.md`](../archive/action-plan/phase9.md) |
| `docs/operations/runbooks/README.md` | [`docs/archive/runbooks/README.md`](../archive/runbooks/README.md) |
| `docs/operations/runbooks/database-issues.md` | [`docs/archive/runbooks/database-issues.md`](../archive/runbooks/database-issues.md) |
| `docs/operations/runbooks/high-latency.md` | [`docs/archive/runbooks/high-latency.md`](../archive/runbooks/high-latency.md) |
| `docs/operations/runbooks/scaling.md` | [`docs/archive/runbooks/scaling.md`](../archive/runbooks/scaling.md) |
| `docs/operations/runbooks/service-down.md` | [`docs/archive/runbooks/service-down.md`](../archive/runbooks/service-down.md) |
| `docs/roadmap/phases.md` | [`docs/archive/roadmap/phases.md`](../archive/roadmap/phases.md) |
| `docs/roadmap/prioritized-features.md` | [`docs/archive/roadmap/prioritized-features.md`](../archive/roadmap/prioritized-features.md) |
| `docs/superpowers/plans/2026-06-02-benchmarks-keynote.md` | [`docs/archive/superpowers/plans/2026-06-02-benchmarks-keynote.md`](../archive/superpowers/plans/2026-06-02-benchmarks-keynote.md) |
| `docs/superpowers/plans/2026-06-02-facr-incremental-streaming.md` | [`docs/archive/superpowers/plans/2026-06-02-facr-incremental-streaming.md`](../archive/superpowers/plans/2026-06-02-facr-incremental-streaming.md) |
| `docs/superpowers/plans/2026-06-02-website-byronwade-ui-migration.md` | [`docs/archive/superpowers/plans/2026-06-02-website-byronwade-ui-migration.md`](../archive/superpowers/plans/2026-06-02-website-byronwade-ui-migration.md) |
| `docs/superpowers/specs/2026-06-02-benchmarks-keynote-design.md` | [`docs/archive/superpowers/specs/2026-06-02-benchmarks-keynote-design.md`](../archive/superpowers/specs/2026-06-02-benchmarks-keynote-design.md) |
| `docs/superpowers/specs/2026-06-02-facr-abr-ladder-design.md` | [`docs/archive/superpowers/specs/2026-06-02-facr-abr-ladder-design.md`](../archive/superpowers/specs/2026-06-02-facr-abr-ladder-design.md) |
| `docs/superpowers/specs/2026-06-02-facr-cmaf-packaging-design.md` | [`docs/archive/superpowers/specs/2026-06-02-facr-cmaf-packaging-design.md`](../archive/superpowers/specs/2026-06-02-facr-cmaf-packaging-design.md) |
| `docs/superpowers/specs/2026-06-02-facr-frame-addressable-video-design.md` | [`docs/archive/superpowers/specs/2026-06-02-facr-frame-addressable-video-design.md`](../archive/superpowers/specs/2026-06-02-facr-frame-addressable-video-design.md) |
| `docs/superpowers/specs/2026-06-02-facr-incremental-streaming-slice-design.md` | [`docs/archive/superpowers/specs/2026-06-02-facr-incremental-streaming-slice-design.md`](../archive/superpowers/specs/2026-06-02-facr-incremental-streaming-slice-design.md) |
| `docs/superpowers/specs/2026-06-02-facr-jpegxl-canonical-frames-design.md` | [`docs/archive/superpowers/specs/2026-06-02-facr-jpegxl-canonical-frames-design.md`](../archive/superpowers/specs/2026-06-02-facr-jpegxl-canonical-frames-design.md) |
| `docs/superpowers/specs/2026-06-02-facr-quic-delta-push-design.md` | [`docs/archive/superpowers/specs/2026-06-02-facr-quic-delta-push-design.md`](../archive/superpowers/specs/2026-06-02-facr-quic-delta-push-design.md) |
| `docs/superpowers/specs/2026-06-02-unified-media-model.md` | [`docs/archive/superpowers/specs/2026-06-02-unified-media-model.md`](../archive/superpowers/specs/2026-06-02-unified-media-model.md) |
| `docs/superpowers/specs/2026-06-02-website-byronwade-ui-migration-design.md` | [`docs/archive/superpowers/specs/2026-06-02-website-byronwade-ui-migration-design.md`](../archive/superpowers/specs/2026-06-02-website-byronwade-ui-migration-design.md) |
| `docs/superpowers/specs/2026-06-03-about-howitworks-playground-design.md` | [`docs/archive/superpowers/specs/2026-06-03-about-howitworks-playground-design.md`](../archive/superpowers/specs/2026-06-03-about-howitworks-playground-design.md) |
| `docs/superpowers/specs/2026-06-03-facr-device-player-qa-matrix.md` | [`docs/archive/superpowers/specs/2026-06-03-facr-device-player-qa-matrix.md`](../archive/superpowers/specs/2026-06-03-facr-device-player-qa-matrix.md) |
| `docs/superpowers/specs/2026-06-03-facr-origin-auth-design.md` | [`docs/archive/superpowers/specs/2026-06-03-facr-origin-auth-design.md`](../archive/superpowers/specs/2026-06-03-facr-origin-auth-design.md) |
| `docs/superpowers/specs/2026-06-03-facr-otio-import-design.md` | [`docs/archive/superpowers/specs/2026-06-03-facr-otio-import-design.md`](../archive/superpowers/specs/2026-06-03-facr-otio-import-design.md) |
| `docs/superpowers/specs/2026-06-03-facr-per-shot-vmaf-design.md` | [`docs/archive/superpowers/specs/2026-06-03-facr-per-shot-vmaf-design.md`](../archive/superpowers/specs/2026-06-03-facr-per-shot-vmaf-design.md) |
| `docs/superpowers/specs/2026-06-03-facr-segment-encryption-design.md` | [`docs/archive/superpowers/specs/2026-06-03-facr-segment-encryption-design.md`](../archive/superpowers/specs/2026-06-03-facr-segment-encryption-design.md) |
| `docs/superpowers/specs/2026-06-03-facr-trim-insert-cdc-design.md` | [`docs/archive/superpowers/specs/2026-06-03-facr-trim-insert-cdc-design.md`](../archive/superpowers/specs/2026-06-03-facr-trim-insert-cdc-design.md) |
| `docs/superpowers/specs/2026-06-03-wasm-playground-phase2-design.md` | [`docs/archive/superpowers/specs/2026-06-03-wasm-playground-phase2-design.md`](../archive/superpowers/specs/2026-06-03-wasm-playground-phase2-design.md) |
| `apps/cli/t/README` (original catalog) | [`docs/archive/cli-shell-tests.md`](../archive/cli-shell-tests.md) |

### Thirteen superseded pages consolidated

The API pages shared a single disclaimer. The SDK consolidation keeps the
JavaScript launcher distinction. The Docker and Kubernetes pages had identical
bodies. The FAQ and common-issue notices now point through the maintained
troubleshooting guide. Only the redundant source pages were removed.

| Prior path | Destination |
| --- | --- |
| `docs/api/error-codes.md` | [`docs/api/README.md`](../api/README.md) |
| `docs/api/rest-api.md` | [`docs/api/README.md`](../api/README.md) |
| `docs/api/webhook-payloads.md` | [`docs/api/README.md`](../api/README.md) |
| `docs/api/webhooks.md` | [`docs/api/README.md`](../api/README.md) |
| `docs/api/wire-protocol.md` | [`docs/api/README.md`](../api/README.md) |
| `docs/deployment/docker.md` | [`docs/deployment/README.md`](../deployment/README.md) |
| `docs/deployment/kubernetes.md` | [`docs/deployment/README.md`](../deployment/README.md) |
| `docs/sdks/go-sdk.md` | [`docs/sdks/README.md`](../sdks/README.md) |
| `docs/sdks/javascript-sdk.md` | [`docs/sdks/README.md`](../sdks/README.md) |
| `docs/sdks/python-sdk.md` | [`docs/sdks/README.md`](../sdks/README.md) |
| `docs/sdks/rust-sdk.md` | [`docs/sdks/README.md`](../sdks/README.md) |
| `docs/troubleshooting/common-issues.md` | [`docs/operations/troubleshooting.md`](../operations/troubleshooting.md) |
| `docs/troubleshooting/faq.md` | [`docs/operations/troubleshooting.md`](../operations/troubleshooting.md) |

### Documents retained at their original paths

The remaining 145 inventory entries kept their paths. Some were edited in
place to correct terminology, links or commands. The groups below identify
every retained file by its name relative to the listed directory. Root means
the checkout root. The original archive inside the media ZIP remains intact.

| Directory | Retained files |
| --- | --- |
| `.github` | `PULL_REQUEST_TEMPLATE.md` |
| `Root` | `AGENTS.md`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `CONTRIBUTORS.md`, `README.md`, `RESEARCH.md`, `REVIEW-AND-VISION.md`, `ROADMAP.md`, `SECURITY.md`, `SUPPORT.md` |
| `apps/cli/t/lib` | `README.md` |
| `apps/cli/tests` | `README.md` |
| `apps/web` | `AGENTS.md`, `SEO_ENHANCEMENTS.md` |
| `apps/web/.cursor/rules` | `byronwade-ui.mdc` |
| `apps/web/src/app/docs` | `_PATTERN.md` |
| `apps/web/src/wasm/dits` | `README.md` |
| `benchmarks` | `README.md` |
| `benchmarks/comparative` | `README.md` |
| `benchmarks/media/evidence` | `Research-record.md` |
| `docs` | `README.md`, `STATUS.md`, `concepts.md` |
| `docs/adr` | `0001-one-canonical-engine.md`, `0002-exact-cas-semantic-media-graph.md`, `0003-pre-1.0-repository-compatibility.md`, `0004-versioned-commit-identity.md`, `0005-verified-byte-recipes.md`, `0006-in-place-recovery.md`, `0007-receiver-driven-sync.md`, `0008-local-verification-trees.md`, `0009-conditional-residuals.md`, `0010-prores-dc.md`, `0011-record-fields.md`, `0012-local-bisect.md`, `0013-escaped-prefix.md`, `0014-record-reversal.md`, `README.md` |
| `docs/ai` | `AGENTS.md`, `CLAUDE.md` |
| `docs/algorithms` | `bloom-filter.md`, `delta-sync.md`, `fastcdc.md`, `isobmff.md`, `keyframe-alignment.md`, `nle-parsers.md`, `transparent-decompression.md` |
| `docs/architecture` | `active-architecture.md`, `authentication.md`, `branching.md`, `caching.md`, `client-caching.md`, `clients.md`, `competitive-differentiation.md`, `edge-cases-failure-modes.md`, `encryption.md`, `feature-recommendations.md`, `garbage-collection.md`, `high-availability.md`, `hybrid-architecture.md`, `hybrid-text-storage.md`, `implementation-safety-checklist.md`, `known-issues-and-solutions.md`, `local-storage.md`, `master-architecture.md`, `merge-conflicts.md`, `nle-parsers.md`, `open-problems-solutions.md`, `overview.md`, `provenance-injection.md`, `quic-protocol.md`, `rate-limiting.md`, `security.md`, `speculative-transport.md`, `standout-features.md`, `storage-layout.md`, `tech-stack.md`, `wormhole-feature-analysis.md` |
| `docs/business` | `competitors.md`, `compliance.md`, `portfolio-summary.md`, `pricing.md`, `sla.md` |
| `docs/concepts` | `how-dits-works.md` |
| `docs/data-structures` | `asset.md`, `branch.md`, `chunk.md`, `commit.md`, `config.md`, `diff.md`, `expansion-roadmap.md`, `index-spec.md`, `lock.md`, `manifest-spec.md`, `reflog.md`, `remote.md`, `repository.md`, `tag.md`, `user.md` |
| `docs/database` | `schema.md` |
| `docs/development` | `contributing.md`, `plugin-sdk.md` |
| `docs/education` | `course-standard.md` |
| `docs/guides` | `3d-artists.md`, `cicd-integration.md`, `game-developers.md`, `migration.md`, `performance.md`, `photographers.md`, `video-editors.md` |
| `docs/marketing` | `github-growth.md`, `positioning.md`, `revolutionary-vision.md`, `unique-positioning.md` |
| `docs/operations` | `backup-restore.md`, `monitoring.md`, `performance-tuning.md`, `self-hosting.md`, `troubleshooting.md` |
| `docs/p2p` | `README.md` |
| `docs/performance` | `benchmarks.md`, `engineering-plan.md` |
| `docs/reference` | `cli.md`, `comparison.md` |
| `docs/research` | `README.md`, `technical-foundations.md` |
| `docs/security` | `security-privacy.md` |
| `docs/testing` | `compatibility.md`, `test-plan.md` |
| `docs/user-guide` | `cli-reference.md`, `config-reference.md`, `getting-started.md`, `p2p-sharing.md` |
| `docs/workflows` | `daily-workflow.md`, `disaster-recovery.md`, `first-time-setup.md`, `quick-fix.md`, `team-collaboration.md` |
| `legacy` | `README.md` |
| `packages/npm` | `README.md` |
| `research/evidence` | `README.md`, `independent-review.md`, `review.md` |

### New index and record paths

- [`docs/api/README.md`](../api/README.md)
- [`docs/architecture/repository.md`](../architecture/repository.md)
- [`docs/archive/README.md`](../archive/README.md)
- [`docs/archive/cli-shell-tests.md`](../archive/cli-shell-tests.md)
- [`docs/deployment/README.md`](../deployment/README.md)
- `docs/development/repository-integration.md` (this report)
- [`docs/sdks/README.md`](../sdks/README.md)
- [`research/README.md`](../../research/README.md)
