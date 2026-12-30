# Dits integration release readiness

**Maturity:** Experimental

**Follow-up on 2026-12-27 UTC.** See the [0.1.0 candidate report](desktop-0.1.0.md)
for the signed packages, graphical walkthrough, platform coverage and
current deployment gates. Retain the evidence below for its original revisions.

**Decision record for 2026-12-26.** The integration is ready for a
release decision. Keep external distribution and production on hold.
The Chrono maintenance issue is resolved. The signed-in Windows test
passed with a real operator. Production signing, distribution and
deployment still require separate decisions and checks.

There was no tag, push, merge, submission, deployment, paid model call
or new investigation. This review does not release the research engine.

## Scope and evidence

The verified branch is `integration/dits-mcp-research-publication`. The
baseline was `7482030dd3f6a893fce0e248f63e88e416210fe7`. The [prior
report](desktop-publication.md) preserves the original hold and evidence.
The following local revisions identify the tested implementation.

| Revision | Change |
| --- | --- |
| `66cd8b220f38105d7e71313deb5a4a1c14e932a9` | CLI, lockfile, [ADR 0016](../adr/0016-utc-timestamp-compatibility.md), archived writers and compatibility vectors. |
| `f834e3e0478d5f0ec7fa98d5aebe9664b7014606` | Desktop acceptance driver, single-link CI installation, deterministic Windows release flags and LF checkout rules. |
| `87b90e0462c245db806aafbb467ab04c9213d8fe` | Preserve raw repository and index sizes in the generic benchmark and test the shrinking index case. |
| `1f90041db0f82817463c07a8f32dc61a7fe4394d` | Extend the historical verification and cross-reader tests and guard Windows operator prompts. |
| `919dd4f603f83cad1714731f427def1d58de1ad0` | Normalize native CLI archive metadata, verify the single binary and check packaging in CI. |
| `8e7a9ad2597fe8df45ad2bbe5f54086dedd27933` | Require fresh operator input and expire the desktop confirmation even without a keypress. |
| `bbaea828729aa1a93d96560e9078da04af73bda1` | Exclude Windows profile and source paths, fix code generation order and use the source time in Unix release builds. |
| `8f289393b5bcfb90419b5607b5bc1a767c638f39` | Open `show` read-only and require non-writing status and file comparisons in the desktop adapter. |
| `2a4e217ad9c54ef1d23b578529f8c0bda41f7bd1` | Restore the opt-in Linux chunking tests and correct their input files. No product changes. |
| `84282fc4fe897e93b098dd6cd8db8d77f9b6dd9f` | Explain incompatible CLI flags in the desktop test and require distinct operations. |
| `fc1c663d3cdae3ac16611f374b2bd08a81ffd88a` | Isolate optional mouse dialogs in the Windows desktop test and reject failed, late or malformed replies. |

The release check covers the corrected CLI and adapter at `8f289393`.
The following three commits change only acceptance tests and their instructions.
The report and checklist are separate from the artifacts they describe.
Dates in this report refer to the Windows operator's local date (UTC−05:00).
Earlier results below identify their own inputs. No scientific evidence,
published data or website source changed during this review.
Use the full SHA of the actual approved release checkout when signing.
A later commit needs a new challenge. These are local, unsigned commits.

## Blocker register

| Area | Classification | Decision or remaining action |
| --- | --- | --- |
| RUSTSEC-2026-0543 | Resolved | Removed Chrono from the active workspace. Unchanged security policy passed. |
| Stored commit compatibility | Resolved | Both identity algorithms, historical objects, invalid timestamps, two-way repository reads and stash transfer passed. No object migration. |
| Native host installation, CLI execution, skills, tools, safe reads and errors | Resolved | Installed locally in a clean profile. The signed-in host also loaded the same verified files and ran the CLI. |
| Desktop read isolation | Resolved | Added read-only checks for foreign Git metadata, cold caches and damaged indexes. Replaced both desktop ZIPs at the existing 0.1.0 version. |
| Desktop organization eligibility | Resolved | Owner confirmed local MCP allowlisting through an OpenAI representative, submission access and identity verification. Evidence is the owner's confirmation. |
| Signed-in human decisions | Resolved | The operator accepted the disposable branch and declined the tag in one [signed-in session](#windows-desktop-evidence). Both outcomes and cleanup passed. |
| Windows confirmation driver | Resolved | Moved the optional mouse dialogs into separate processes after a native crash. The driver rejects failed dialogs. Six relay checks and the real operator test passed. |
| ChatGPT presentation | Documented limitation | Verified the visible Plugins navigation. The installation and CLI checks used the bundled host. Complete a graphical installation and conversation walkthrough before submission. |
| Plugin submission and publication | External approval required | Owner authorizes submission separately. OpenAI review and a later publication decision remain outstanding. |
| Research preview and local deployment | Resolved | All four authorized projections, exact evidence, public-only downloads, correction, withdrawal and recovery passed locally. |
| Production signing and release | External approval required | No trusted production signer is provisioned in the inspected register. Obtain disclosure and release authority, independent custodians and a detached signature for the exact catalog, website and commit. |
| Cloudflare access and recovery | External approval required | Release operator must confirm deployment and rollback rights, live version IDs, a safe rollback target and explicit authorization. |
| Cloud operations | Documented limitation | Local Worker checks and response simulations cannot certify live permissions, cache propagation or a real rollback. |
| CLI public distribution | External approval required | Select a new product release version, review provenance and obtain release authority. The local 0.1.5 build shares a version string with older binaries. Never overwrite the published package. |
| Windows build privacy and reproduction | Resolved | Two Windows x64 checkouts produced identical path-checked executables. Both early diagnostic binaries failed the privacy guard and are excluded. |
| Linux build reproduction | Resolved | Two controlled native x64 builds matched before and after stripping with the commit time supplied to vendored OpenSSL. |
| Native archive reproducibility | Resolved | Matching Windows x64 ZIPs and Linux x64 tarballs after input time changes. Verified one executable each, checksums, permissions and execution. |
| Native signing and cross-platform matrix | Documented limitation | The tested Windows binary is unsigned. The workflow supplies checksums. No Authenticode identity, signed release tag, macOS or ARM build, remote CodeQL result or hosted workflow is attested here. |
| CI benchmark accounting | Resolved | The generic runner now retains the raw totals and charges additional storage separately from reclaimed index space. The unchanged regression thresholds passed. |
| Optional shell fixtures | Resolved | The opt-in flag was ignored, one case never entered the chunk store and three generators failed. Both tested CLIs now pass the same checks with real input bytes. |
| Windows test sandbox | Documented limitation | The restricted process could not access its own scratch folder on a packaging replay. Stopped the stalled copy and reran the unchanged tests in an authorized Windows process. All passed. |
| Legacy script coverage | Documented limitation | Some checks simulate behavior or ignore command failures. Script totals cannot prove performance bounds, editor interoperability, remote connectivity or every subcommand. |
| Windows FUSE | Documented limitation | Native all-feature Clippy cannot build `fuser` here. Strict all-feature lint passed on Linux with libfuse3-dev. |
| Web lint | Documented limitation | Five existing console warnings across four files, zero errors. No policy was relaxed. |
| Separate research engine V1 | External approval required | The [original acceptance record](research-engine-v1.md) stays at 15 passed, four partial and one blocked. Provider settlement, additional route eligibility and any continuing budget remain outside this review. |

## Timestamp security and historical reconstruction

[RustSec](https://rustsec.org/advisories/RUSTSEC-2026-0543) identifies
Chrono as unmaintained across all versions and provides no patched release.
The notice identifies no specific exploitable operation. The CLI package
`dits` directly selected Chrono 0.4.45. In the locked workspace it was the
only reverse dependency, including all targets and features. This code ran
during normal commit creation and verification, merge and replay, history
ordering, stash and reflog access, proxy metadata and date displays.
The excluded historical `legacy/backend-crates` tree still refers to
Chrono. This audit covers the active workspace only.

For a control, cargo-audit 0.23.0 ran offline against both lockfiles
using the same 1,691-advisory database. The baseline failed on this
exact advisory. The revised lockfile passed. The recorded audit policy
and the checked-in policy were byte-identical in the test image. Neither
CI nor the local test added an exception for Chrono.

The replacement uses the existing `time` dependency at 0.3.55. A private
copy would leave the project responsible for an unmaintained library.
The CLI now owns the historical encoding. Both digest paths include
the UTC timestamp with `+00:00`. The pretty JSON stores `Z`. Writers
retain the established fractional groups and leap seconds. Calendar
checks, allowed offsets, supported years, resource bounds, malformed cases
and rollback are in [ADR 0016](../adr/0016-utc-timestamp-compatibility.md).
The public Rust field type changed. Source consumers of Chrono methods
must adapt. The bounded reader rejects noncanonical inputs such as more
than nine fractional digits. No known historical writer emits these.

- Reconstructed the legacy `v0.1.7` source and baseline v2 source offline.
  The legacy tag has no root lockfile. This checks the archived code with
  pinned integration dependencies. The original tag toolchain is unknown.
- The two original writers and the candidate matched 14 input instants,
  28 expected IDs and four complete UTF-8 commit objects. Cases include
  regular and merge commits, pre-epoch, offsets, leap seconds, leap days,
  signed years and nanosecond precision. Altered timestamps and malformed
  or out-of-range input failed verification.
- Compared each date from 1900 through 2299 with the archived dependency.
  All 146,097 days matched with rotating offsets from −23:59 to +23:59
  and six fractional values. Checks covered UTC digest text, serialized
  JSON, readback and CLI log output. This test samples the combinations.
- Compared the corrected Windows CLI with both earlier integration
  executables, the pre-remapping build and the first path-checked
  candidate. All four tests wrote and read in both directions. In
  each pair, six archives
  preserved exact text and media bytes. Historical reads preserved metadata
  digests. Existing reflog entries, log and show output, stash list, stash
  contents and restoration of uncommitted bytes matched. The results apply
  to these tested encodings and repositories.

### Read-only compatibility

A Linux-written repository exposed a side effect in Windows `show`.
The older command opened the embedded Git store for writing and added
`fsyncobjectfiles = true` to `.dits/objects/git/config`. This changed the
repository even though the commit and payload still verified. Separate
checks found that a cold or stale file cache could be rewritten on a
desktop read. Normal CLI status can also set a damaged index aside.

The [correction](../../apps/cli/tests/commands/history.rs) opens `show`
read-only. The desktop adapter requires `status --no-refresh` and
`diff --no-refresh` for status and working or staged file comparisons.
If discovery cannot verify a required flag, the adapter withholds the
affected operation. Commit-to-commit comparison uses recorded trees.
Normal CLI cache refresh and recovery remain available without these
flags. No setting is removed from an existing repository.

On three disposable repositories the Linux and Windows builds exchanged
two revisions each. The test covered both generations of the Windows
writer, the Linux writer, log, show, integrity checks and exact LF, CRLF
and binary bytes. All eight archives matched. The corrected readers
preserved all 34 metadata files in each Windows fixture and all 33 in
the Linux fixture. Running the earlier Windows reader on a separate copy
reproduced only the configuration change above.

Fourteen Windows commands against copied Linux data each preserved all
36 file digests. Repeating with a damaged index and unusable cache kept
all 36 unchanged again. Status, working diff and staged diff refused the
damaged input. The other eleven succeeded. The automated cases in the
[CLI suite](../../apps/cli/tests/commands/history.rs) and [MCP suite](../../integrations/dits-mcp/test/desktop.test.mjs)
cover the configuration and cache regressions.

## Deliverable checksums

SHA-256 of the tested bytes. The plugin and MCP archives live in the integration
worktree's ignored `dist` directory. The signed release operator must
compare the actual distribution bytes before sending anything. All
48 distinct SHA-256 values in this report were checked. File checks use
raw bytes. Catalog and report digests use the publication service's
canonical JSON representation. The Windows Store host was checked
against its installed package. No signature is inferred from a checksum.

| Artifact | SHA-256 |
| --- | --- |
| `dist/dits-chatgpt-plugin.zip`, 8 members, 274002 bytes | `2cbc9127f33f6903b33beec7439439e2820af8a165ee47dc2920c8a28db61f1a` |
| `dist/dits-mcp-0.1.0.zip`, 5 members, 271459 bytes | `f5f11e05817b6842d90339b59dadd6944f2a6782b1be6e51a42d3b370310642b` |
| `dist/SHA256SUMS`, 175 bytes | `7fb7235499980644a82dc6e549e4590fefbff62d9620dfa67dd433f4541aa688` |
| Windows x64 `target/guard-ready/bin/dits.exe`, 22035968 bytes | `fbb17eeac891f23554aea4a08429786612e1dc79874339ddad96c4c8a1da41eb` |
| Windows `dits-win32-x64.zip`, 8437067 bytes | `073c648d08086efb4c75fec4ab8e57b096287df2f98756108b32c42838c2c012` |
| Windows `.zip.sha256`, 85 bytes | `7f539dc6beb1e7198e0ff0cc72405c7f03a24504e15131028a8fbb6212516250` |
| Linux x64 before strip, 31701584 bytes | `a6ed30fd2fa2100ed33f49df70bfe823e020680dc11b6cd5c474a6364dcf54bb` |
| Linux x64 after strip, 26106952 bytes | `7f37cdbe6256f9078165aac3b49833cde182d4e47b113d6706d32354986ab5d4` |
| Linux `dits-linux-x64.tar.gz`, 10163470 bytes | `35dd98570077250fe7cbd5738ae380591472e316e9b43714deefea7155d5dbed` |
| Linux `.tar.gz.sha256`, 88 bytes | `e8a5adb9951c0b6572073a69a6ac62b74dae55bc7d9dbf3928905e5c9bf69426` |
| Superseded desktop ZIP, 273878 bytes | `4e6ea17cc2e61278431248dd4a01a80c9a7b9b604f1435754b804eeead6a3441` |
| Superseded MCP ZIP, 271335 bytes | `47a703010e74dcaee56c5c98dacf704a4235d3ce13d2847fb62c2526ee6001f9` |
| Superseded desktop `SHA256SUMS` | `9d8f20f6b1efb662f8e11af887b2e17d6d44571c225101d34a685a5148e4506d` |
| Pre-fix Windows test CLI `target/closure-candidate/bin/dits.exe`, 22030336 bytes | `3efda7b071718a533df07fd4ef5cd0a6badb189d3b437eab7dfbbf161f3636c3` |
| Pre-fix Windows ZIP, 8437239 bytes | `08ec04550e24d4ffeeb6484771a20fcfec1d62acbb70870cb708aab500e44463` |
| Pre-fix Windows `.zip.sha256` | `c9959d37aeddf65a5cc773520310fe35adcf5157ea261ce599c43d5e3d8dc3a9` |
| Private diagnostic CLI `target/closure-install/bin/dits.exe`, 23132672 bytes | `2da8206b404de24b345ee79597530f79fca83c273b3b70998f1e79bd985d791c` |
| Private early Windows ZIP, 8770545 bytes | `b2d8ea3eccccc1cfcd374652a189d3e3ca74fe2139b2a2e7492ad913f582ffa7` |
| Private early Windows `.zip.sha256` | `a172ec2edb5523036127a11c6b96a928cc77da842c3a85bbb9b511e13616b945` |
| Pre-fix Linux x64 before strip, 31762000 bytes | `e86413dbaeb5088f10734c822a62f766f0f3b7db64f0185f22ecf894cae6fd24` |
| Pre-fix Linux x64 after strip, 26168552 bytes | `8da478ee2fe100995761195474facb8344cf7f1134c97360dea68cb6fd2acd56` |
| Pre-fix Linux x64 test tarball, 10156835 bytes | `67456b0147aa9381c8207ff2c8f0b2d0332f6cfcfad00866ac2ecaa64449a8ff` |
| Pre-fix Linux `.tar.gz.sha256` | `7c2c267732f88aab7c2b0b1fab85779f739556ae42167ead156e211386b5c330` |
| CLI from the local Linux x64 Docker image | `20b63e40f51b614ce0e6319997b03d20846b1224e964651e4b4a4816b9f83799` |
| Earlier Linux Docker CLI tarball, 11162154 bytes | `c97aef11b41a389f921b8b0d0fb9eb587b028b3cbed7c688dba07f0d2fd212fa` |
| Earlier Docker CLI `.tar.gz.sha256` | `ab2d3d48bd4676bcbcfc57a7675d54de4aa5db06ff3ff66aadd3e748312826fc` |
| Earlier security update CLI | `2adb4d2cea16dad0a4f4f1fff6987e808c7a143ab80d40d5d31c95146d8e250f` |
| Earlier integration CLI | `45dce1202d1e0b037f39cbd17013cc05c2c0593bece3ac0a1895a940ea4b9e07` |
| Git catalog file including final LF | `0ac973aa4f15f3ae5cc92fa99132e5356e4e6311133a3f746a32383771195f4a` |
| Sealed catalog revision, over canonical editions | `802a274e32efd97a5c6be4474dbf9ff9bbedd5fc3c22b7b1ccabcdc262371b3c` |
| Commit timestamp cases | `2f453d8e3f503f61acf893b741dda885865bfe6cace708bca2cf4f95a09d5fae` |
| Full historical objects | `17b9e6c323c2d2f093daf1c5d50c9f3b56dc9bd77bed2e3c534c7281a9cfae78` |

Keep the prior desktop archives in `target/closure-pre-read-guard/`
for comparison only. The new package uses the same version 0.1.0 per
the release instructions. Compare full hashes and re-enroll the exact
verified native executable. All test executables and native archives
stay outside `dist/`.

### Windows reproduction and local paths

The corrected build at `8f289393` matched from two fresh checkouts,
including a path with a space. Both CLIs advertised `--no-refresh`.
The standalone installation matched both outputs. The executable,
both desktop archives and public catalog passed a separate path and
credential-pattern check. Rebuilding both desktop archives in a fresh
checkout reproduced the files in `dist/` exactly.

#### Earlier diagnostic builds

Two independent target directories on this Windows machine first produced
byte-identical CLI releases using Rust 1.91.1, static MSVC runtime and
`/Brepro`. Running the release benchmark in the first target directory
subsequently replaced its build output. Comparing that path to the second
build failed. The preserved first installation still matched the second
build. Rebuilding the first directory with the original release flags
restored a three-way byte match. Use separate target directories when
testing. The clean checkout independently reproduced both desktop
ZIPs. CRCs, member names, counts, digests and bytes matched. Neither
desktop ZIP embeds the CLI.

An additional Windows build from a different source directory changed
the original CLI digest to
`ddd043ed45740cff0299811158594256a0cbaf582862a33211a84432623a1565`.
Both early builds embedded local home and workspace paths in compiler
diagnostics. Keep these binaries and the early native test ZIP private.
The candidate plugin, MCP ZIP and public catalog contained no such path.
The failure happened before the additional desktop tests in that clone.
Both desktop ZIPs still matched, including in this checkout.

[Rust path remapping](https://doc.rust-lang.org/rustc/remap-source-paths.html)
and the MSVC 14.44.35207 `/d1trimfile` switch removed those paths. The
first remapped builds still differed. Both were 23,118,848 bytes with
the same printable data strings. A change in the ordering of static data
also changed references to it. Compiling the final CLI as a single codegen
unit eliminated the difference. Dependencies retain their usual settings.
The [Windows build script](../../scripts/build_windows_release.py) applies
these flags in one child process and rejects home and checkout paths in
the executable. The guard rejected both early binaries.

Before the read-only correction, two Windows directories had identical product source,
lock and build inputs. Both produced the 22,030,336-byte CLI. A third
fresh build at `bbaea828` in a path with a space matched. The helper
script had different checkout line endings but was identical after
normalizing CRLF to LF for that comparison. Executables were compared
as raw bytes. The script independently confirmed the digest.
Profile, worktree and private
state scans had zero hits. Both Windows native test archives and their
extracted binaries matched. The Windows CLI has no Authenticode signature.
This result applies to the tested toolchain and inputs on this host.

The first clone added CRLF to the catalog's final line ending. The semantic
revision and every download still matched. LF attributes now pin this file
and the two compatibility corpora. A second fresh Windows clone verified
the actual working bytes against Git without filters.

### Linux reproduction

For `8f289393` both fresh, network-disabled builds used
`SOURCE_DATE_EPOCH=1798330590`. Their ELF files contained the expected
2026-12-27 00:16:30 UTC build date and matched before and after stripping.
Both archives matched including their checksum sidecars. GNU tar
extracted the original bytes with mode 0755 and zero owner IDs and time.
The CLI version and help probes passed on both extractions.

#### Earlier diagnostic builds

Two retained early Linux native builds had SHA-256
`447ffdca839e20acf2b588ca119f6ea9da214ca20a00669bd7946bb6aa7e947a`
and `efffa2f65353bfb3055d07c58da49cb4779d3f5d77072c4952bab5684c1deee5`.
Only the ELF build ID and five bytes in read-only data differed between
this pair. The bytes were in the timestamp generated by the vendored
[OpenSSL 3.6.3 build script](https://github.com/openssl/openssl/blob/openssl-3.6.3/util/mkbuildinf.pl).
A separate initial comparison also failed. Its temporary executable
expired with the container.

Two clean offline containers then used Rust 1.91.1, Bookworm, the same
locked source tree at `/src` and `SOURCE_DATE_EPOCH=1798325894`, the
commit time of `f834e3e0`. The two outputs matched byte for byte before
and after stripping. Both carried the expected UTC time. Relative to
the early build, the new one also had changes in string placement,
relocations, linked code bytes and the build ID. Only the build date
changed in the multiset of printable read-only strings of ten or more
bytes. The stripped CLI exchanged repositories, text, media, reflog and
stashes with the independently built Docker CLI in both directions.
Six ZIPs passed this Linux check.

The corrected stripped CLI from `8f289393` exchanged repositories in
both directions with the earlier Docker CLI. Six further archives matched
along with the stash contents, reflog and all metadata digests.

The release workflow derives the epoch from the approved checkout. The
[`cross` configuration](https://github.com/cross-rs/cross/blob/v0.2.5/src/config.rs)
passes it through to the build container. Only native Linux x64 was
compiled here. A new release commit, SDK, build location or compiler
can change output hashes. Require two builds of the exact authorized
revision for each release target.

### Native packaging

The previous native archive commands stored source modification times.
Repackaging identical executable bytes produced two different hashes on
each OS. The [release packager](../../scripts/package_cli_release.py) now
sets fixed entry metadata, requires one executable and verifies its bytes.
Both Windows builds yielded identical ZIPs. Two differently dated copies
of the Linux Docker CLI yielded identical tarballs. Git Bash and Linux
`sha256sum` accepted the sidecars. PowerShell and GNU tar extracted runnable
binaries. An independent reader verified the archive content. An additional two
Linux tarballs from the new full builds also matched, including metadata,
contents and sidecars. These checks cover native local execution only.
Cross-compilation and distribution compatibility remain unverified. Compression toolchain
versions can affect the final bytes. Windows used Python 3.12.10 and
zlib 1.3.1. Linux used Python 3.11.2 and zlib 1.2.13.

The final native test archives and sidecars are in
`target/guard-win-archives/A/artifacts/` and
`target/guard-epoch-linux-archives/A/artifacts/`. The second builds use
the corresponding `B` directories. The pre-correction binaries archived in
`target/closure-win-candidate/A/artifacts/` and
`target/closure-epoch-linux-archives/D/artifacts/` are for comparison only.
The Docker CLI package
remains in `target/closure-tar-437f2e1c-d8e0-475c-ace7-b369339adead/output/`.
The earlier Windows archive in
`target/closure-native-e953d63d-6af1-444d-acb8-acad1d49e899/A/artifacts/`
must stay private. Both workflows parsed. All eight platform names matched the archiver.
The release triggers, permissions, security gates and publication jobs
were unchanged. Git Bash ran the build-time extraction step and wrote
only the expected value.

## Verification matrix

| Gate | Observed result |
| --- | --- |
| RustSec | cargo-audit 0.23.0 loaded 1691 advisories and checked 389 locked dependencies. Exit 0 with warnings denied. The existing two exceptions for RUSTSEC-2025-0141 and RUSTSEC-2025-0119 remain unchanged. No Chrono exception. |
| Rust tooling | Nightly formatting, locked CLI all-target check, stable rustdoc and strict Windows workspace Clippy passed. Linux Rust 1.91.1 Bookworm strict all-target, all-feature Clippy passed. |
| Locked workspace | Windows passed 737 tests and Linux passed 770 across 56 suites each. A separate Linux all-feature run passed 773 tests in 56 suites without a kernel mount. Six benchmark tests ignored by default. All six passed separately on Windows in release mode. |
| CI test runner | Windows nextest 0.9.140, profile `ci`, 737 passed, one slow, six skipped, zero failed. |
| Linux shell suite | Passed all 17 top-level scripts and the separate 13 checks in `t1400-network-failures.sh`. See the [internal skips and test limits](#linux-integration-coverage). |
| Container | Built the repository Dockerfile with a scoped tracked CLI context. The image reported 0.1.5, initialized an empty repository and reported a clean working tree with networking disabled. |
| Documentation | Matched all 110 CLI commands, passed product and maturity checks, and resolved relative links across 220 Markdown and rule files. Parsed seven PowerShell and two Bash blocks across the package, release and shell test guides without executing live steps. |
| Package safety | Both npm audits reported zero findings. Three native packaging and private path tests passed on Windows and Linux. Five Python packaging tests, six operator relay tests and all eight MCP SDK tests passed. Independent local rebuilds passed the validator. |
| Launcher and benchmark harness | Three Windows launcher tests passed. Linux passed the platform-specific libc test skipped on Windows. The 15 original comparative tests and two regression tests passed on Windows and Linux. |
| Research | On Windows, 12 engine tests, 19 publication tests and ten offline provider and budget tests passed. Linux passed the same 19 publication tests with networking disabled. Node verified all four saved exports. The independent archived verifier reproduced all decisions and the prefix replay. |
| Signing and recovery | Offline tests exercised disposable Ed25519 roles, role separation, invalid or stale approvals, missing credentials, interrupted delivery, locking, reconciliation, retry bounds, duplicate prevention and verification after a known dispatch. No real operator key was used. |
| Site | Clean offline installation, lint, TypeScript `test:ci`, Next build with 132 generated pages, standalone webpack preview, OpenNext and Wrangler dry-run passed. Local Worker tests compared the homepage, docs, benchmarks, research and the bytes of three benchmark files. |
| Browser | Edge on standalone Next and the local Worker passed sitemap, navigation, search, filters, keyboard chart interaction, evidence links, dark mode, missing downloads and responsive checks from 320 to 1440 CSS pixels. The browser refused external requests. |
| Confirmed private boundary | Scanned the clean implementation, recent history, ZIP members, generated HTML, static resources, Worker code and research downloads. Reviewed pattern matches were code references, templates, configuration names and test markers. No credential or SQLite payload was identified in the public artifacts. A pattern scan cannot replace a disclosure review. |

### Linux integration coverage

The network-disabled run at `8f289393` returned zero for the build,
the [top-level runner](../../apps/cli/t/run-tests.sh) and the [separate remote
test](../../apps/cli/t/qa/t1400-network-failures.sh). The runner reported
17 passed, zero failed and zero skipped scripts. Its subtests printed
23 skips, consisting of one long chunk script, 20 FFmpeg cases and two
external connectivity checks. The stress script completed after 2,602
seconds. It tolerated an overlong filename error. The remote script
reported 13 passes using local and simulated conditions.

With the same corrected binary in an offline FFmpeg 5.1.9 environment,
`t0200-video-comprehensive.sh` reported 34 passed and no skips. No editing
application was installed or exercised. No external network check was
attempted outside the isolated runner.

The top-level [test library](../../apps/cli/t/test-lib.sh) reset
`GIT_TEST_LONG` unconditionally. Enabling it just after that reset in
a disposable copy exposed four failures among 29 checks. Three Perl
generators lost quotes in shell evaluation. The original 44-byte text
example didn't produce a payload chunk, so the fourth assertion could
never observe chunk reuse. Both the earlier security-update CLI and
the current Windows executable reported zero chunks for that text.
A duplicate 256 KiB binary produced one shared chunk on both executables.
A different payload failed the unchanged reuse assertion on both.

The [top-level suite](../../apps/cli/t/t0100-fastcdc-comprehensive.sh)
now checks the two short files for equal content IDs and zero chunks,
uses the binary for the original reuse assertion, preserves quotes,
cycles incremental input through byte values and checks generated lengths.
Both the pre-correction and final Linux CLIs passed seven basic and 30
opt-in checks with the updated harness at `2a4e217a`. Both also kept
the default skip. No thresholds changed. The suite uses coarse timing
and includes staging smoke tests. Its names alone do not demonstrate
chunk boundaries or resource limits. The release check used the
[top-level runner and helpers](../../apps/cli/t/README).

### Comparative CI measurement

The first CI smoke failed. After a metadata-only edit, the generic
runner reported negative storage and over 100% reuse. Validation
refused to replace the prior result. Three isolated repetitions showed
that the mutable staging index shrank more than the growth in history.
In one run the index fell from 111,809 to 1,614 bytes while the remaining
files grew by 4,547 bytes. A separate `fsck` and ZIP extraction reproduced
both revisions, including every byte of both media inputs.

The [measurement notes](https://github.com/byronwade/dits.byronwade.com/blob/52c8df5cc7451a5fc9b47c38069bc5cf6769e616/benchmarks/comparative/README.md#what-it-measures)
of that time explain the conservative charge for added storage and the raw sizes retained
with each new generic row. Shrinkage outside the index still fails validation.
The measurement correction left the CLI, published captures, validator
and all four FACR thresholds unchanged. Use the smoke test as a regression check only.

The offline Linux rerun at `87b90e04` with Node 22.19.0, FFmpeg 5.1.9
and Git LFS 3.3.0 passed. The `small` profile checked seven media hashes,
including the two exact files used for the archive test. Eight of 15
rows were measured, including all four FACR assertions and three generic
rows. The seven unavailable rows use restic, Borg or xdelta3, which the
CI job omits. All four thresholds and three storage calculations were
also checked against the raw JSON. The existing website and Git captures
were untouched.

Local diagnostic files for this CI run are in the ignored directory
`target/closure-bench-3e3c0135-412b-49e1-858b-2e130391387a/evidence/`.
The `report.json` file contains the machine, source commit and measurements.
The failed run and the index and extraction checks remain in `target/`.

The final CI replay used the stripped `8f289393` Linux binary with the
same seven fixture checksums. It again measured eight of 15 rows. The
four FACR thresholds and three generic storage calculations passed.
The replay ran in a network-disabled container with the checkout metadata
mounted read-only. Its report and input checksums are separate in
`target/guard-bench-final/evidence/`. The log files live directly under
`target/`. Both runs used the same `checksums.txt` bytes.

| Local diagnostic | Bytes | SHA-256 |
| --- | ---: | --- |
| Final `report.json` | 13928 | `600c065c7618c5de2411c6b2f47c6cc19b19ff110ad71911900b279cb3bada04` |
| `guard-smoke.log` | 553 | `4297821cce0d2ba755475219665a867db0ed0b075df1748075e6a49ece36509e` |
| Initial `report.json` | 13929 | `b443afd3edd40db2572ac255e34ee33826c302e2c080f13ab173ab6972948dbb` |
| `checksums.txt` | 541 | `8535c4541d72b5d7e99304113d6ce79f0026de2293206ae2a10fa0ed36743124` |
| `closure-smoke.log` | 712 | `a1246972615e967af61fa82bb86718a85b31b398110d447845a77d00d71c9c76` |
| `closure-measure.log` | 865 | `413ef1b82e49a05c6eff2c79424d1f42605306785ee86fc8e59c86c5acbae447` |
| `closure-restore.log` | 603 | `d3d8ca4c973a9cf26d5264da79baebafa8341e97aab45f1f72c432a967ec1184` |

### Windows desktop evidence

The Store-signed Windows package `OpenAI.Codex` 26.1218.6710.0 identified
itself as ChatGPT and reported status OK. Its bundled native host
`0.180.0-alpha.5.1` had SHA-256
`354298e06c4272b6e5413bfd0554bc8f35e7862bc0dabe432909948964751beb`. The [desktop report](../../chatgpt-plugin/VALIDATION.md)
details the fixture and [OpenAI's desktop prerequisites](https://developers.openai.com/plugins/deploy/desktop-only).
The CLI announced version 0.1.5. The enrollment guard correctly refused
Cargo's hard-linked build output. The updated CI step copied the binary
into a fresh directory, compared its hash and passed the same SDK suite.

In the Windows Store app, the visible Plugins button opened the Plugins
view. The Local, Skills and Refresh controls were present. Back restored the
prior navigation. No profile settings changed. Existing Dits labels also
appeared before navigation, so they provide no proof of installation.
The [local marketplace documentation](https://developers.openai.com/plugins/build/plugins)
describes the separate directory and cache. No permanent marketplace entry,
graphical installation or model-led conversation was tested.

The clean profile installed the extracted verified ZIP through the local
marketplace. A separate process used the signed-in host and that exact
installation in a temporary cache. The host confirmed ChatGPT account type,
discovered the skill and 17 tools, selected both local grants and passed
12 read operations. Unknown grants and unsupported media failed without
changing fixtures. Both installations were temporary and saved desktop
configuration remained unchanged. The current ZIP and CLI also passed the
stale-cache fixture on the signed-in host. The independent SDK run passed
all eight cases, including damaged index, missing flag, redirected path,
confirmation expiry, cancellation and output limits. No model turn was started.
Before the read-only fix, the Windows CLI with digest prefix `3efda7b0`
passed both installations, signed-in read and error tests and the seven
then-existing MCP cases. The new stale-cache fixture and damaged-index
checks cover the earlier gap.

An operator attempt used the superseded `closure-candidate` executable
with the new ZIP. It reached registration, stopped before confirmation
and cleaned up. A controlled replay with the installed desktop host found
10 eligible read operations on that CLI and 12 on the new one. With
temporary ref permission the counts were 12 and 14 respectively. The
difference was precisely `dits_status` and `dits_file_diff`. The updated
driver now explains the missing `--no-refresh` capability, verifies unique
operation counts and refuses the old build with either permission level.
The corrected build passed the new check in a clean profile and on
signed-in reads. Do not diagnose compatibility from `0.1.5` alone.

The isolated signed-out host exercised both accepted and declined branches
and tags with synthetic answers. Accepted references matched on disk and
in a fresh tool listing. Denials preserved the files. A signed-in request
reached the interactive form. Both replies arrived too late to apply.
Neither expiration changed the fixture. A separate console stopped in text
selection before installation. The test driver now temporarily disables
QuickEdit, restores the original mode on completion or cancellation and
rejects answers after the deadline. These behaviors passed terminal tests.
Four console tests passed for both decisions, duplicate responses,
changed forms, queued input and late or absent replies. A signed-out
native host with an unattended terminal canceled after 90.0 seconds,
verified no file changes and removed its disposable profile. Separate
scripted runs verified both orders of acceptance and decline again.
Two console attempts reached the ten-minute startup limit, including
one using the pinned `fbb17eea` build. Another exited with code 1 before
a verified result. A subsequent session passed reads and canceled on
queued input before the first prompt. Cleanup succeeded. No signed-in
decision is credited from those attempts.

The initial mouse dialog returned a start decision, but Windows
then reported a `tcl86t.dll` crash (0x80000003) in the driver. Neither
reference existed. The temporary cache and marketplace each matched all
eight ZIP members. The saved desktop configuration predated the run.
The verified temporary directories were removed. The revised driver
isolates each dialog in a child process with only system and temporary
directory variables. Tests covered three isolated window lifetimes,
closing without a choice, reader-thread cleanup and two additional
relay tests including a simulated child crash. All six relay tests
passed. A missing, malformed or late choice cancels the request.

The first signed-in run with isolated dialogs recorded two declines.
Both protected the original files. The driver correctly refused to count
that session as the required pair and verified cleanup.

**Signed-in operator pass, 2026-12-27 01:26:15 UTC.** The operator
requested a fresh run. The native host installed the verified plugin
in a clean profile, then loaded those bytes in the signed-in test.
The pinned host, CLI and plugin below passed registration, skill
discovery, 17 tools, both grants, all 12 reads and the negative cases.
The operator used the local test dialogs to answer the host's exact
requests. The driver verified both decisions in the same session.

- **Branch accepted.** The disposable `desktop-check` ref equaled the
  original commit of `desktop`. A fresh MCP branch listing confirmed it.
- **Tag declined.** The host reported an error for `desktop-review`.
  The repository file inventory and every file digest were unchanged
  by that request. Neither operation changed the checkout, moved the
  original branch or created a reference in the other repository.
- **Cleanup passed.** The driver compared the desktop configuration
  digest, removed the temporary installation and exited 0. A separate
  check matched all ten recorded milestones and found no test cache
  or fixture left. No keys, account identifiers or keystrokes were
  needed as evidence.

The dialogs belong to the [acceptance driver](../../scripts/test_desktop_interactive.py).
This proves the bundled host's execution and confirmation behavior.
Graphical installation through the Plugins view and a conversational
model turn remain untested. No submission or approval is inferred.

The operator can run the check from this integration worktree with
the local installation. Run it directly in a Windows PowerShell console.
A clean checkout needs the build and packaging steps in the guide first.
If the desktop software or CLI changes, revalidate the installation with
the [package guide](../../chatgpt-plugin/PACKAGING.md) before testing.

```powershell
$app = Get-AppxPackage -Name OpenAI.Codex
$hostExe = Join-Path $app.InstallLocation 'app/resources/codex.exe'
if ((Get-FileHash -LiteralPath $hostExe).Hash -ne '354298e06c4272b6e5413bfd0554bc8f35e7862bc0dabe432909948964751beb') { throw 'Host changed' }
if ((Get-FileHash -LiteralPath dist/dits-chatgpt-plugin.zip).Hash -ne '2cbc9127f33f6903b33beec7439439e2820af8a165ee47dc2920c8a28db61f1a') { throw 'Plugin changed' }
$cli = (Resolve-Path target/guard-ready/bin/dits.exe).Path
if ((Get-FileHash -LiteralPath $cli).Hash -ne 'fbb17eeac891f23554aea4a08429786612e1dc79874339ddad96c4c8a1da41eb') { throw 'CLI changed' }
python -B -E scripts/test_desktop_interactive.py $hostExe $cli --profile (Join-Path $HOME '.codex') --click
if ($LASTEXITCODE) { throw 'Signed-in operator test incomplete' }
```

Use a Windows Python installation with Tk. Click **Begin checks** and wait
for the two separate dialogs after the reads. Inspect the repository,
commit, operation and reference before each choice. The buttons activate
after one second. Use one **Accept** and one **Decline** on the disposable
targets within 90 seconds of each prompt. Escape or closing cancels.
Verify the cleanup message and exit code. Do not enter credentials.
The [keyboard alternative](../../chatgpt-plugin/PACKAGING.md#signed-in-windows-host-acceptance)
uses the same deadlines.

### Local publication and preservation

The original register held one verified preview, four receipts and zero
production receipts. Repeating the import in a clean private test register
returned the same revision without another delivery. The control register
remained unchanged. A two-stage in-memory SQLite backup and recovery
matched all nine tables, integrity checks, approvals and catalog. An
initial serialized in-memory reload could not open the WAL-mode snapshot.
Using SQLite's backup API both ways succeeded. The missing release key
failed closed. Environment tests with dummy values confirmed provider and
deployment keys were excluded from builds.

| Edition | Approved evidence and outcome | Canonical report SHA-256 |
| --- | --- | --- |
| DITS-INV-0001 v1 | Prefix insertion, accepted. Exact mean difference `1681215/2400008`. Replay matched. | `06b8ac9735c656bebf851411a4938a56e9b05665b440dbbdc57c09794393b6dc` |
| DITS-INV-0002 v1 | Middle insertion, accepted. Exact mean difference `110523/600002`. | `ded8d63f92681f6da5205c900bcf3a4e70980584f615d5ccc3d3f31fa5805d00` |
| DITS-INV-0003 v1 | Suffix insertion, rejected. Mean `-66587/2400008`. Separate photo `722/13807` favored FastCDC. | `307b15e3858483c045ee4e098041e874a48134cb59c29e225536ab3079cc7cd7` |
| DITS-INV-0004 v1 | Proposed question and ID only. Manifest route returned 404. | `c57c9173e199123aeb13fd6adb726c0d9cb84df62741f6fcde02b9d09a81c6a6` |

These are recorded differences in reused-byte fractions for FastCDC minus
fixed 64 KiB blocks over the eight synthetic inputs. The photo is separate.
Each completed manifest contained nine pairs. All 31 report references
matched the sizes and SHA-256 of 13 distinct Git objects. The stable and
versioned HTML carried the corresponding pins. The cited
[USENIX FastCDC paper](https://www.usenix.org/conference/atc16/technical-sessions/presentation/xia)
resolved at its primary source. The [computational review](../../research/evidence/independent-review.md)
shared the implementation and host. No human scientific attestation or
physical validation is implied.

A separate scratch checkout used the publication suite's synthetic
correction and withdrawal with ephemeral test keys. A real Next preview
showed the correction, superseded edition, old and new downloads and
timeline entry. The prior approved Worker was verified again locally before
withdrawal. After withdrawal the stable URL showed the notice and both
old reports and downloads returned 404. Public indexes excluded the old
manifest digest. The packaged Worker also passed those route checks.
The disposable register retained three editions during the test. Its source
catalog was restored byte for byte. No synthetic finding entered Git or the
operational research record.

The protected record audit verified 19 ordered index records, 47 Git
references, ten protected references, five SQLite archives, 14 jobs,
134 checkpoints and 308 events. The original plans, events and checkpoints
matched their manifests. The production research state, saved protocol,
negative finding and proposal stayed intact.

## Decision handoff

1. Keep the project on the integration branch. Local `main` remained at
   `bd927d756e07e219e492d27f3173cf12b1df11be` and the local `origin/main`
   reference at `5c1811c7e54e560cc5ae7a26d8a121d2c8a6e6ec`. The pre-existing
   modified `packages/npm/bin/dits` in the primary checkout retained SHA-256
   `cc4cfa8b405837715869dce0664f479589066ab275b2d24777f34e93baf357f0`.
2. Retain the successful [desktop operator check](#windows-desktop-evidence)
   for the pinned host, plugin and CLI. Repeat it after any changes.
   Complete the visible installation and conversation walkthrough before
   submission. Keep submission, provider review and publication separate.
3. Use the [production checklist](../operations/production-release-checklist.md)
   for any proposed release. Confirm current permission to disclose, the
   release signer, rollback version and exact revision. No outstanding
   decision authorizes live operation.
