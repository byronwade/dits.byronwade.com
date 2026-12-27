# Desktop and research publishing integration verification

**Maturity:** Experimental

**Review date** 2026-12-26. **Scope** Local Windows integration and
disposable deployments. These results do not authorize production changes,
plugin distribution, research spending or a V1 release.

**Historical decision for the original integration.** The security hold
below applied to the pre-migration CLI. [The current release review](release-readiness.md)
records its resolution, the latest test results and the remaining external
decisions. Keep this record for comparison.

## Baseline and preservation

The isolated branch is `integration/dits-mcp-research-publication`. Its
baseline merge `7e97cfae530f3cb8d615e9b2456cad0050b5ed51` joins fetched
`origin/main` at `5c1811c7` and local `main` at `bd927d75`. The README
resolution retained product illustrations and the scientific record.
The existing working copy's modified npm launcher stayed in place.
[PR #60](https://github.com/byronwade/dits.byronwade.com/pull/60)
had already merged upstream. The audit found a skill package, an existing
CLI and a Next.js/OpenNext site. No repository MCP server, public research
routes or review-to-deployment queue existed in those base trees.

The read-only preservation audit checked all 19 ordered index events,
47 Git-pinned artifacts and ten protected local references. Five SQLite
archives retained 14 jobs, 134 checkpoints and 308 events. Plans, saved
events and checkpoints matched. The branch preserves the [record
index](../../research/index.jsonl), [protocol](../../research/protocol.json),
[scientific evidence](../../research/evidence/README.md), the saved replay,
negative and failed results, and the proposal. No new investigation ran.

## Verified source and scope

- `738d7ef8` integrated the desktop package, research publisher and portal.
  `0c21015b` normalized the tracked launcher's line endings on Windows.
- `f68056bd` serialized publication across worktrees and routed the npm
  deployment command through the signed queue. There is no direct npm
  upload shortcut. Invoking deployment without a signature failed before
  a build. The website still uses OpenNext and the original Cloudflare Worker.
- `089ddf4f` contains the native security update and compatibility test.
  The complete tested implementation is
  `33165706205582cde3cf678ab8ef3a4db1540a27`. The following verification
  record adds no executable changes. Both main references were checked
  again. Neither main branch changed.

A fresh Windows clone of that implementation had no protected archive,
publication register or model key. An offline npm install resolved the
patched dependency tree. Owner-authorized bootstrap produced one verified
preview on the first attempt with four local receipts and zero production
URLs. A second bootstrap reused it. Every manifest, the public index,
browser navigation, responsive layout and download restrictions matched.
A clean rebuild produced the exact two [package hashes](../../chatgpt-plugin/VALIDATION.md)
and passed the seven SDK cases. Git remained clean.

All 19 publication tests also passed with Python 3.12.10 and OpenSSH in a
Linux container with networking disabled. The first reduced test checkout
lacked the core's golden vector. Supplying the tracked source and vectors
fixed the harness without changing the tests. The Linux run exercised
the POSIX lock, shared-queue conflict, active-dispatch exclusion, role
signatures, crash recovery, publication permissions and withdrawals.

A local pattern scan at `33165706` covered 1,251 source files, 118 recent
commits, 1,243 historical blobs, archive members, generated HTML, Worker
scripts, public assets and downloadable data. Matches reviewed were
templates, documentation, npm setting names and test markers. No
credential or SQLite payload was identified in the publication surface or
delivery ZIPs. Pattern matching cannot certify arbitrary content safe for
disclosure. Keep human review and the strict schema.

## Verification matrix

| Area | Observed result |
| --- | --- |
| Rust product | Locked Windows workspace, 56 suites, 731 passed, six ignored, zero failures after the security update. Includes missing embedded Git store protection, per-call telemetry opt-out, storage, history and the added archive reader test. |
| Rust formatting and lint | Nightly workspace format passed. Stable strict default-feature Clippy passed. All features failed natively on Windows because `fuser` could not locate FUSE. The locked all-targets, all-features check with warnings denied passed in a local Linux Rust 1.91.1 Bookworm build with libfuse3-dev. |
| Desktop | [Pre-submission report](../../chatgpt-plugin/VALIDATION.md). Installed the extracted package in an isolated Windows ChatGPT host profile. 17 tools, two roots, 12 read operations, seven SDK integration cases and five packaging tests passed. The 12-question answer key matched fixture observations. Scripted interactive decisions exercised branch and tag creation and denial. |
| Science and budgets | 12 existing engine tests, 19 publication tests and ten offline provider/financial tests passed. Local Node evidence checks validated all four saved exports. The independent verifier used the archived source revision and locked dependencies. |
| Publication controls | Tested real disabled-ledger events, rollback, duplicate import, projected pins, CLI role separation and signatures, refusal to self-approve, correction, rejection, private draft closure, withdrawal, stale artifacts, retries, interruption, two checkouts sharing one register, reconciliation exclusion, stable links and receipts. The external transport was a test double. |
| Clean checkout | On Windows `0c21015b` installed dependencies, generated the exact catalog, verified a real loopback deployment and remained clean. A second import returned the original revision. In a separate disposable website copy a synthetic correction preserved the previous edition, then withdrawal removed the earlier body and downloads. The original file was restored byte for byte. |
| Local website | A fresh private register regenerated the exact initial catalog, built the site, compared every edition to its downloaded evidence and stored local receipts. The production OpenNext build generated 132 pages with Next.js 16.5.3. Wrangler produced a dry-run Worker for local Miniflare. |
| Browser | Headless Windows Edge passed on standalone Next and on the local packaged Worker. Verified links, search, filters, navigation, responsive layout from 320 to 1440 CSS pixels, chart selection by keyboard, dark mode, logo loading, manifests, proposal restrictions and missing downloads. External browser requests were blocked and treated as failures. |
| Website regressions | Worker HTML checked for the home, docs, benchmarks and research. The three downloadable benchmark files matched the committed public bytes. The Worker test blocks outbound requests. TypeScript passed. ESLint reported zero errors and five pre-existing `no-console` warnings across four unrelated files. |

## Security and compatibility

At `f68056bd` the existing cargo-audit policy reported 31 vulnerability
matches and 19 denied warnings. A disposable lockfile update reduced these
to six ZIP advisories and two warnings. Moving to the patched
[ZIP reader](https://rustsec.org/advisories/RUSTSEC-2026-0548.html) and
[Git binding](https://rustsec.org/advisories/RUSTSEC-2026-0706.html)
required small source adaptations. ZIP member names and merge labels are now
fallible. Vendored libgit2 2.0 removed the ProgramData config level. Dits
continues to isolate the remaining external configuration levels. The
resolver selected `zip` 9.10.1 and `git2` 0.22.0. The locked Rustls 0.23.47
includes the [0.23.46 security fixes](https://rustsec.org/advisories/RUSTSEC-2026-0349.html)
and preserves the existing provider configuration.

The final local RustSec check used the same two pre-existing exclusions,
1,691 advisories and 397 locked dependencies. It reported **zero vulnerability
matches and one denied warning**. The command still exited 1. No audit
exception was added. These are dependency matches and do not establish which
code paths are reachable in a given binary.

**Migration blocker at the original review.** [RUSTSEC-2026-0543](https://rustsec.org/advisories/RUSTSEC-2026-0543.html)
lists `chrono` 0.4.45 as unmaintained with no fixed upgrade. The timestamp
in [Commit](../../apps/cli/src/core/commit.rs) is a serialized `DateTime<Utc>`.
The exact RFC 3339 bytes enter both current and legacy identity checks.
Replacing the type requires the [compatibility gate](../adr/0003-pre-1.0-repository-compatibility.md)
and [commit identity review](../adr/0004-versioned-commit-identity.md).
Before lifting the hold, provide a maintained path, establish preservation of
historical timestamp bytes and IDs, and test both readers with known, invalid
and cross-version samples. Review any format or migration decision through an
ADR, then rerun the unchanged audit and compatibility tests. No existing
commit, timestamp or archived dependency tree was migrated.

**Website supply chain.** Four moderate npm findings shared the same
[Terser advisory](https://github.com/advisories/GHSA-6jpm-p5cq-9q44).
The OpenNext adapter depended on an exact older version. The root now
declares the same `@node-minify/terser` 10.5.0 already used by OpenNext
and overrides its minifier to 5.51.4. Without the root declaration a
workspace-only install reported the patched package as invalid. A separate
resolution trial omitted the minifier altogether and was discarded.
The accepted lock retains all 917 entries. A fresh install, `npm ls terser`,
runtime resolution through the adapter, TypeScript, the Next and Worker
builds and both browser runs passed. The npm audits for the root and the
separate MCP lock each reported zero findings. Both checks now run in CI.
Revisit the explicit root entry when the adapter itself requires a patched
version.

**Two-way upgrade check.** The [interoperability script](../../scripts/test_cli_interop.py)
uses two independently built native executables with the telemetry opt-out.
The previous integration binary and security candidate each created a local
text and media repository. The other read it, exported its initial revision
and added a second commit. The first then verified and exported both versions.
All six ZIPs passed independent Python checks of names, file count, CRC and
payload bytes. Repository metadata digests were unchanged by inspections.
This is a bounded compatibility sample. It does not establish compatibility
for every historical product release or any proposed timestamp migration.

## Reproduce the gates

Work from the repository root with full history. Commands assume the
platform dependencies in the [MCP guide](../../integrations/dits-mcp/README.md)
and [publisher runbook](../operations/research-engine/publication.md).
Use the [package commands](../../chatgpt-plugin/PACKAGING.md) to build,
validate, install and exercise the integration. Use the following checks on
a checkout with the required toolchains and cached Rust dependencies.

```powershell
cargo audit --deny warnings --ignore RUSTSEC-2025-0141 --ignore RUSTSEC-2025-0119
cargo +nightly fmt --all -- --check
cargo +stable clippy --locked --workspace --all-targets -- -D warnings
# Run the next command on Linux with libfuse3-dev and pkg-config.
cargo +stable clippy --locked --all-targets --all-features -- -D warnings
cargo test --locked --workspace --no-fail-fast
cargo build --locked -p dits-core --example research_probe
python -B -E -m unittest discover -s research -v
python -B -I -m unittest discover -s research/release -v
node research/verify-evidence.mjs
python -B -I research/evidence/independent-review.py
& 'C:\Program Files\Git\bin\bash.exe' scripts/check-cli-docs.sh
& 'C:\Program Files\Git\bin\bash.exe' scripts/check-product-truth.sh
node scripts/check-markdown-links.mjs
git diff --check
```

For the two-way check use a separate checkout at `f68056bd` and the
updated integration checkout. Work from the latter, set `$previousTree`
to the other checkout and use two empty prefixes. No change to an existing
installation is needed.

```powershell
cargo install --locked --path "$previousTree/apps/cli" --root target/old-cli --bin dits
cargo install --locked --path apps/cli --root target/new-cli --bin dits
python -I -B scripts/test_cli_interop.py target/old-cli/bin/dits.exe target/new-cli/bin/dits.exe
```

The offline scientific verifier rechecks recorded experiments. The
publication tests create synthetic state and temporary signing keys. No
owner keys, provider credentials or operational ledgers are needed.

```powershell
npm.cmd ci --ignore-scripts --no-fund --no-audit
npm.cmd ls terser
npm.cmd audit --audit-level high
npm.cmd --prefix integrations/dits-mcp audit --audit-level high
npm.cmd --workspace apps/web run lint
npm.cmd --workspace apps/web run test:ci
npm.cmd --workspace apps/web run build
python -m pip install playwright==1.43.0
python -B -I scripts/test_research_site.py --channel msedge --capture
Push-Location apps/web
node ../../node_modules/@opennextjs/cloudflare/dist/cli/index.js build
Pop-Location
node scripts/test_research_worker.mjs msedge
```

Run the commands independently to collect all results. The current Rust
maintenance warning stops a fail-fast audit job. The two `npm audit`
commands and `cargo audit` use public advisory services. The research
and plugin tests require no model requests.

The Worker script always uses Wrangler's dry-run output and a temporary
loopback instance. The browser argument is optional. CI uses Chrome on
Linux. Browser captures stay under `target/site-captures`. Run `bootstrap`
and `verify-source` with fresh private state as described in the runbook
to test automatic local delivery of the initial editions.

## What changed after testing

- The older command openings initialized missing Git storage. Status, log
  and ref operations now open without initialization. A ref edit writes
  through the existing ref API. Two equivalent integer parity expressions
  use the standard library for strict Clippy. No chunk rule or persistent
  product format changed.
- The initial Worker served JSON but returned HTTP 500 for HTML on several
  routes. The pinned OpenNext build warned about Cache Components.
  Conventional prerendering and build-time imports of the same three
  benchmark datasets restored HTML. The browser then exposed an unbound
  `__name` helper in the serialized theme script and missing image bindings.
  Disabling Wrangler's name instrumentation and serving the existing local
  logo directly fixed both. Production dispatch now checks the actual Worker
  package before initiating any upload.
- The original disclosure timestamp is pinned so fresh checkouts reproduce
  the identical catalog. An unfinished or rejected correction cannot
  obstruct removal of the last public version. An uncertain external send
  requires its own signed receipt or a signed verification that no upload
  occurred. A failed website build cannot change the scientific record.

## Approved record and remaining limits

The [byte-insertion method](../../research/experiments/byte-insertion.md)
uses eight deterministic pairs and one separate photo. For 0001 and 0002
the declared positive-mean criterion passed. For 0003 the synthetic suffix
mean was `−66587/2400008` while the photo measured `722/13807`. The
[counterexample and review limits](../../research/evidence/independent-review.md)
remain visible. These are computational results on a finite panel. No
human attestation, physical validation or production savings claim follows.

The initial local catalog revision is
`802a274e32efd97a5c6be4474dbf9ff9bbedd5fc3c22b7b1ccabcdc262371b3c`.
The stable locations under `/research/DITS-INV-NNNN` and version locations
under `/v/N` render approved editions. Only completed reports offer a
`manifest.json`. DITS-INV-0004 discloses its question and proposal status only.
The [publication CLI](../operations/research-engine/publication.md) records
the deployment identifier, target, URL, timestamp and revision locally.

Actual external deployment, DNS, credentials, provider rollback and
GitHub-hosted CI were not exercised. The ChatGPT host tests did not send
a signed-in user message or verify human prompt interaction. The owner
must confirm partner eligibility before plugin submission. A distinct
production release decision remains outstanding. The existing
[research V1 acceptance gates](research-engine-v1.md) are unchanged.
