# Dits desktop 0.1.0 release candidate

**Maturity:** Experimental

**Decision on 2026-12-27 UTC** Hold for release review. The ChatGPT plugin
and standalone MCP server are experimental. The local Windows graphical
test exercised a real operator decision. Windows and Linux x64 passed the
stdio suite. macOS remains unverified. No release tag, push, merge, plugin
submission, production deployment, model API purchase or research run
was performed.

## What changed

- Both desktop packages remain at 0.1.0. A clean build of the package sources
  at `2d5fa5c07032a32e8e420f724ce0583493a92651` matches the signed bytes.
  Native source and the two ZIPs are unchanged from the
  [security closure](release-readiness.md). Use the CLI hashes below.
  Several incompatible builds identify themselves as 0.1.5.
- `c839983b64deaa9641c0911572880b987d2f43c7` adds detached proof verification,
  an independent standalone ZIP installation test and a deployment check
  for the site's existing private origin. It updates the existing Wrangler
  toolchain to run the actual Worker settings.
- `039e9d64bff629ff00bdd47474952bf05764b5f0` pins the Worker configuration
  through build, dry run and dispatch and tests rejection of deployment
  redirects. The signed publication decision and queue remain mandatory.
- The archive, protocol, algorithms, persistent formats, public catalog,
  permissions to disclose and product release versions stay unchanged.

## Signed files and installation

The seven delivery files are together under `dist/desktop-0.1.0/` in the
integration worktree. Use the exact signed ZIPs. Keep detached verification
files outside the two archives. The release record stores only
[public verification data](desktop-0.1.0-proof.json). Neither archive
includes Node, a native CLI, repository grants, the website or scientific
data.

| File | SHA-256 |
| --- | --- |
| `dits-chatgpt-plugin.zip` · 8 files, 274002 bytes | `2cbc9127f33f6903b33beec7439439e2820af8a165ee47dc2920c8a28db61f1a` |
| `dits-chatgpt-plugin.zip.sig` | `b50ae78c9df0f41734b4c4f18db0be1e6f0d6cfb0896ed56f27ba512161b3e63` |
| `dits-mcp-0.1.0.zip` · 5 files, 271459 bytes | `f5f11e05817b6842d90339b59dadd6944f2a6782b1be6e51a42d3b370310642b` |
| `dits-mcp-0.1.0.zip.sig` | `db40a245328225f2e833f779e362ee598bdce748a7c74fe62da1bac55d94b3fb` |
| `SHA256SUMS` | `7fb7235499980644a82dc6e549e4590fefbff62d9620dfa67dd433f4541aa688` |
| `SHA256SUMS.sig` | `8ba8579917d867bd6c6103cdd22c8286ced83885d24f8746721be0f4ab6f6781` |
| `candidate-public.pem` | `b70303e13c9e80df83597f538bdb19ca6da2ef3d195d190ac28c06b53c166d44` |

For local handoff, `dist/dits-desktop-0.1.0-candidate.zip` contains
exactly those seven files. Its SHA-256 is
`c8d09406d93b5aa7774fd847c872410a45bf35b3ab550633530399311e35f56c`.
The outer ZIP is an unsigned transport container. It was assembled twice
using sorted filenames, fixed timestamps and no compression. The bytes
matched. Extract into an empty folder and verify the inner deliveries
before using them. Never submit the outer ZIP.

The operator authorized creation of a new candidate identity. Windows
[CNG](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.cngkeycreationparameters)
reports `Dits-Desktop-Candidate-01` in the current user's Microsoft Software
Key Storage Provider with signing-only usage and export policy None.
ECDSA uses P-256, SHA-256 and DER signatures. Verify the public key's
**DER SubjectPublicKeyInfo SHA-256** through a trusted channel.

`ca631c8c1f72b15f26b23c70bd9999c1b0ea169627121520a0da0090fd494c9a`

From a trusted checkout run the first command on the delivery folder.
After an [independent rebuild](../../chatgpt-plugin/PACKAGING.md#rebuild-from-a-clean-checkout)
use the second command on the new ZIPs. A nonzero exit blocks use.

```bash
node scripts/verify_desktop_release.mjs dist/desktop-0.1.0
node scripts/verify_desktop_release.mjs --rebuilt dist
```

The first check requires three detached signatures and a matching public
key. The second uses the committed public proof and reconstructs the exact
two-line checksum list from the generated ZIPs. Windows CNG, Node and
Linux OpenSSL independently verified all three signatures. Twelve negative
delivery checks covered altered inputs, swapped or truncated signatures,
extra PEM data and missing proof. Two altered rebuilds also failed.

The signatures bind file contents to this candidate key. They do not
authenticate the publisher to a new recipient, timestamp the build, sign
a Git commit or CLI executable, confer OpenAI approval or sign an Ed25519
publication decision. Keep the private key in its existing Windows account.
Its software storage does not guarantee hardware protection. On loss or
suspected compromise, quarantine the key, notify recipients, obtain new
approval, rotate the pin and issue a distinct reviewed candidate. Preserve
this record and the prior public proof.

### Install and test

1. Follow [native CLI prerequisites and grant rules](../../integrations/dits-mcp/README.md).
   Use a single-link installation outside the selected repositories. Confirm
   both `status --help` and `diff --help` offer `--no-refresh`. Grant only
   explicitly chosen local roots. Default to read-only.
2. Choose one integration per client. Follow the
   [desktop installation](../../chatgpt-plugin/PACKAGING.md#manual-desktop-acceptance)
   for the plugin. For standalone MCP, extract its ZIP into an empty trusted
   location and launch `node <absolute-path-to-server/dist/dits-mcp.cjs>`
   over stdio. Use the documented `setup` command once in a trusted terminal.
   Never expose an HTTP listener or allow the assistant to grant itself
   access. A model conversation may send prompts and tool output to the host.
3. Discover actual capabilities and grants before selecting an explicit
   label. Check the working tree and a short history. Use the
   [signed-in checks](../../chatgpt-plugin/PACKAGING.md#signed-in-windows-host-acceptance)
   on disposable roots for reference creation. Only a human may decide.
   Revoke test grants before removal and verify that the original settings
   and references are intact.

The matching native test archives are kept separately under
`target/guard-win-archives/A/artifacts/` and
`target/guard-epoch-linux-archives/A/artifacts/` in the verification
worktree. Neither is signed by the desktop key. Check the archive hash
before extraction and check the single executable again before enrollment.

For the tested Linux x64 setup, extract `dits-linux-x64.tar.gz` into an
empty private directory. Keep the executable bit on `dits`. Extract the
verified standalone MCP ZIP into another empty private directory. Before
enrollment, set `DITS_MCP_CONFIG` in both the terminal and client to a
new private absolute file outside the repository. Substitute the actual
absolute paths and a disposable repository in this read-only example.

```bash
node /absolute/mcp/server/dist/dits-mcp.cjs setup /absolute/bin/dits "film=/absolute/fixture"
```

Launch the same Node entry point without `setup` using the client's
stdio transport. Check `dits_capabilities`,
`dits_repositories` and `dits_select_repository` before status or history.
Stop the client and revoke the isolated grant after the check.

## Compatibility and graphical evidence

| Environment | Evidence and limit |
| --- | --- |
| Windows x64 build 26220, Node 25.9.0, Python 3.12.10 | Both packages passed 9/9 SDK tests against the native CLI. Clean installation of the plugin into a signed-in desktop profile with no prior Dits install. Earlier host checks used a separate clean temporary profile. |
| Linux x64 Debian Bookworm, Node 22.19.0, Python 3.11.2 | Verified and extracted the native archive under Docker Desktop. Both packages passed 9/9 local SDK checks with the network disabled, read-only inputs and temporary filesystems. No graphical ChatGPT or Linux distribution certification. |
| macOS | Deferred by the operator after the trusted SSH alias timed out. No Mac run, upload, compatibility or support claim. |
| Other CPUs, operating systems and hosts | Untested. No support inference. |

| Native input | SHA-256 |
| --- | --- |
| Windows x64 `dits-win32-x64.zip` | `073c648d08086efb4c75fec4ab8e57b096287df2f98756108b32c42838c2c012` |
| Windows x64 `dits.exe` | `fbb17eeac891f23554aea4a08429786612e1dc79874339ddad96c4c8a1da41eb` |
| Linux x64 `dits-linux-x64.tar.gz` | `35dd98570077250fe7cbd5738ae380591472e316e9b43714deefea7155d5dbed` |
| Linux x64 stripped `dits` | `7f37cdbe6256f9078165aac3b49833cde182d4e47b113d6706d32354986ab5d4` |

The [SDK suite](../../integrations/dits-mcp/test/desktop.test.mjs)
installed the standalone ZIP separately and checked all five files against
the plugin. Its default grant exposed 12 operations. The opted-in plugin
offered 14. The host enumerated 17 tools, including discovery and selection.
The suite exercised both labels, status, history, branches, tags, working
and commit comparisons, file history, storage, chunks, integrity, MP4
structure and payload differences. It checked stale caches, damaged
indexes, invalid inputs, missing capabilities, unknown roots, cancellation,
bounded output, changed executables, stale approvals, successful branch
and tag creation and refusal without consent. SDK decisions are simulated.
Five packaging, three CLI archive and six desktop prompt tests also passed.

### Windows ChatGPT walkthrough

The Store app `OpenAI.Codex` 26.1218.6710.0 used its bundled
`0.180.0-alpha.5.1` host with ChatGPT sign-in. The profile, host and
cache checks were local. The conversational turns used the signed-in app
with disposable content. No developer inference API call was made. The
installation source was a local marketplace. The walkthrough covered
this specific build and did not exercise a public directory listing.

1. Added the local test marketplace through the graphical Plugins menu,
   connected Dits 0.1.0 and checked all eight cached files against the ZIP.
   The listing showed one skill. The host used the pinned native CLI and two
   explicit grants, `film` and `audio`.
2. Through **Try now**, the conversation returned both labels, 14 available
   operations, changed file `notes.txt`, the film subjects `Revised cut` and
   `Initial cut`, the audio subject `Initial mix`, healthy integrity and
   two chunks. The CLI and 67-file inventory corroborated the read.
3. The first write conversation in **Full access** produced two confirmation
   errors without forms. Neither reference existed. The operator authorized
   one further attempt in **Ask for approval**. The app presented a separate
   exact target for each action. The operator approved `gui-check` and
   submitted **No** on `gui-refuse`. Both forms displayed *Accepted*.
   The second tool returned a generic confirmation failure. The tag list
   and filesystem both showed no tag.
4. Only the new branch and its one-entry log appeared, both at
   `3c55f88c28a6383f93e38bd0c79c95a0e141ffa4ff110505423030138fdb637f`.
   The original 35 film and 32 audio files, both main refs and active film
   checkout were unchanged. An accepted form alone cannot establish a write.
5. Revoked the two grants. The app initially failed to disconnect while
   fixture servers remained open. After closing only the verified Dits
   children, **Settings → Remove** cleared the cached package and the GUI
   showed **Connect**. Removed the disposable marketplace using the bundled
   host. No fixture process, grant, cached install or Dits registration
   remained. The operator confirmed restoration of **Full access**.
   ChatGPT remained signed in.
6. The plugin, marketplace and MCP server settings matched the baseline
   in both profiles. The separate API configuration matched byte-for-byte.
   The signed-in desktop profile's full raw and parsed configuration hashes
   differed. No test identifiers remained. Automatic approval review blocked
   an encrypted profile backup because it could duplicate sensitive data.
   Only pre-test hashes were retained.
   A separate automatic review blocked sending a draft with an extra
   `+`. The operator handled that draft. No unrelated setting was changed
   in an attempt to force a match. Complete restoration remains unverified.
   Repeat on a dedicated disposable signed-in profile before claiming an
   exact restore.

### Submission boundary

The owner confirmed organization allowlisting for local MCP, submission
access and identity verification. This is an owner report. The local
preflight cannot verify portal access or guarantee acceptance. Follow
[OpenAI's desktop-only process](https://developers.openai.com/plugins/deploy/desktop-only)
and [packaging guidance](https://developers.openai.com/plugins/build/plugins).
After a separate submission decision, use the portal's Skills only ZIP
flow with `dits-chatgpt-plugin.zip` alone. Check the current review
materials, listing, privacy and support details, and applicable eligibility
again. Hold publication until OpenAI review and a separate owner decision.

## Production readiness

**Hold.** The [production checklist](../operations/production-release-checklist.md)
and [publication runbook](../operations/research-engine/publication.md)
cover authorization, command order, failure recovery and rollback. A local
preview receipt permits no live action.

### Build, routes and recovery

- The live custom domain `dits.byronwade.com` is served through
  `dits-byronwade-com`, which binds to `dits-byronwade-com-origin`.
  The earlier configuration named `dits`. The [configuration](../../apps/web/wrangler.jsonc)
  now targets only that existing private origin. It declares no route.
  Checked the origin's self-reference, assets, images, placement, flags,
  observability, disabled public development and preview URLs and lack of
  a direct domain. No new public endpoint or secret is needed for the site.
- The earlier local runtime could only emulate through 2026-12-17.
  Wrangler 4.177.0 and the locked local runtime now exercise the origin's
  2026-12-20 compatibility date. Install the web tools with Node 22.19
  or later. The [local check](../../scripts/test_research_worker.mjs)
  refuses other settings. Production build, dry run and deployment commands
  specify the config. [Generated redirects](https://developers.cloudflare.com/workers/wrangler/configuration/#generated-wrangler-configuration)
  fail preflight. Eleven unsafe variants and one missing build failed
  before upload.
- Real local OpenNext build and Wrangler dry run passed. Edge tested
  standalone Next and the local Worker. Stable and versioned pages,
  navigation, timeline, roadmap, findings search and filtering, keyboard
  charts, evidence links, sitemap, benchmark bytes, catalog and download
  hashes, restricted 404s, dark mode and 320–1440 px layouts passed.
  The browser tests blocked external requests. One intermediate launcher
  omitted Windows program directories and could not start Edge. The
  documented invocation passed with the pinned settings.
- Live read-only HTTP probes returned 200 for `/`, `/docs`, `/robots.txt`
  and `/sitemap.xml`. `/research` returned 404, consistent with the
  pre-deployment site. No live portal health or release receipt was claimed.
- Read-only inspection identified a single active version at 100% on each
  service. Kept the deployment and version references locally outside Git.
  Before any release, refresh both sets of IDs and traffic weights, check
  binding and asset compatibility, and identify a retained prior origin
  that is still safe to publish. A withdrawal may rule it out. Check the
  [Cloudflare rollback conditions](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/).
  Verified the installed CLI's rollback interface. No real rollback or
  traffic switch was performed.
- No dedicated deployment token or account ID was configured for this runner.
  Existing interactive access permitted inspection. An operator must
  verify scoped write and recovery rights, provider-managed settings,
  branch protections, external build triggers and the exact production
  target before approval. Keep release credentials out of builds. Synthetic
  markers verified that only the intended Cloudflare variables reach
  dispatch. Never reuse desktop signing authority for publication.

### Scientific record and disclosure

The catalog revision approved for this preview is
`802a274e32efd97a5c6be4474dbf9ff9bbedd5fc3c22b7b1ccabcdc262371b3c`.
All four canonical editions and their hashes matched the
[prior record](release-readiness.md). The [independent computational check](../../research/evidence/independent-review.md)
has a limited scope. It supplies no external attestation or physical
validation.

| ID | Authorized preview |
| --- | --- |
| DITS-INV-0001 | Prefix insertion, accepted on the registered panel. Sanitized report and manifest. |
| DITS-INV-0002 | Middle insertion, accepted on the registered panel. Sanitized report and manifest. |
| DITS-INV-0003 | Suffix insertion, rejected on mean reuse difference `-66587/2400008`. The separate photo result `722/13807` favored FastCDC. Both results and the manifest remain visible. |
| DITS-INV-0004 | ID, proposed status and question only. No public protocol, results or download. |

The protected record check covered 19 ordered index events, 47 Git and
10 protected references. All five archived SQLite files passed integrity
checks with 14 jobs, **134 checkpoints** and 308 events. The four original
acceptance jobs matched the preserved plans, checkpoint outputs and event
streams. The independent evidence reader matched the three results and
the replay without running an investigation.

The separate publication register survived a two-step in-memory backup and
restore. All nine tables, foreign keys, source pins and four preview
receipts matched. The original database digest stayed unchanged. No trusted
release key was present. Promotion with an invalid proof was refused.
Three distinct authorized human custodians must establish scientific,
publication and release trust. Require the specific signed deployment
decision and explicit live authorization before dispatch.

The [fourth investigation checklist](../operations/research-engine/investigation-0004-checklist.md)
pins the unchanged preregistration at `9eef2d70628dfb9e20697a27f6422641ff2ac70a`.
The review form exists. No affirmative review disposition or approval was
found for `DITS-INV-0004-R01-DRAFT-01`. The current worker has no executable
for that matrix. No pilot, schedule, inference spend or research execution
was authorized or started.

## Verification record

| Check | Outcome |
| --- | --- |
| Windows Rust | Nightly format check and stable strict Clippy for workspace targets passed. The locked workspace passed 737 tests with zero failures. Strict all-feature Clippy stopped in `fuser` for missing FUSE development libraries. |
| Linux x64 Rust | Rust 1.91.1 and FUSE 3.14.0 in isolated Docker. Strict all-feature Clippy passed. The locked workspace passed 770 tests with zero failures. The separate all-feature run passed 773 with zero failures. |
| Scope of Rust runs | Each workspace run covered 56 suites and ignored six benchmarks by default. No kernel FUSE mount exercised. An initial container connection closed during compilation. The repeat ran from tracked sources with networking disabled. |
| Dependency checks | The Rust audit checked 389 dependencies against 1691 advisories under the existing policy. No Chrono exception. The web and separate MCP npm audits found zero reported vulnerabilities. |
| Desktop packages | Fresh dependency install, TypeScript build, manifest validation, packaging, ZIP validation, independent byte comparison, signature checks and both 9-test SDK suites passed. |
| Web | Clean locked install, TypeScript `test:ci`, lint with five existing console warnings and zero errors, Next production build with 132 prerendered pages and the two browser surfaces passed. No byte reproducibility claim for the full Next build. |
| Research infrastructure | 20 publication tests, 10 provider mock tests and four offline finance controls passed. The publication suite includes evidence and permission checks, retries, duplicate delivery, recovery, corrections, withdrawal and refusal of redirected configuration. |
| Documentation | Both command references covered 110 CLI commands. Product claim checks passed. Relative links resolved across 222 files, and 23 section references matched the headings in the updated guides. Parsed eight PowerShell and four Bash examples. Whitespace checks passed. No production command ran. |
| Disclosure | Reviewed credential-pattern categories across source, integration history, ZIP members, public site data, Worker files and downloads. Reviewed template, property, setting and test marker matches. Checked both native executables and desktop packages for protected paths. No credential or private SQLite database was identified in the public artifacts. This is a bounded pattern check. |

These are local results. They do not establish hosted CI, platform signing,
provider acceptance, deployment success or approval to conduct science.

## Safe integration plan

The integration branch is `integration/dits-mcp-research-publication`.
The read-only remote lookup agreed with the tracking ref and did not
return a remote integration branch. The two main refs are different.

| Ref | Inspected commit | Relationship to the integration branch |
| --- | --- | --- |
| Local `main` | `bd927d756e07e219e492d27f3173cf12b1df11be` | Ancestor |
| `origin/main` | `5c1811c7e54e560cc5ae7a26d8a121d2c8a6e6ec` | Ancestor |

Local main has 14 commits outside remote main. Remote main has two commits
outside local main. The integration branch contains both lines of history.
The separate primary checkout still has the original uncommitted
`packages/npm/bin/dits` edit, SHA-256
`cc4cfa8b405837715869dce0664f479589066ab275b2d24777f34e93baf357f0`.
The edit is outside this candidate. Its owner must decide its disposition.

1. Leave the primary checkout alone. Keep the integration ref, both main
   tips and the separate launcher edit recoverable. Before review, take a
   protected backup of the edit outside the checkout and preserve the
   matching private research register and repository history.
2. A repository owner must check branch rules, required reviews, CI and
   automatic deployment settings. The observed GitHub main branch reported
   `protected: false`. Block unattended uploads before any push. Only
   after permission, publish the integration branch to a review ref without
   force and open a PR into main. Keep the review checkout clean.
3. Fetch and compare both tips again. Review the full diff from remote main,
   including the local-only commits. Confirm ancestry and dry-run the merge
   with `git merge-tree --write-tree origin/main HEAD`. For the inspected
   refs the tree must equal `git rev-parse "HEAD^{tree}"`. If either tip
   changed, integrate on a separate review branch and repeat the relevant
   tests, builds, signature checks and approvals.
4. Require the exact hosted results and a final owner decision. Preserve
   the reviewed commits with a history-preserving merge. Verify the
   resulting tree and scientific record before updating any clean local ref.
   Keep merge, tagging, package publishing, plugin submission, website
   deployment and research execution as independent decisions.
5. If the merge needs reversal, prepare a reviewed revert of the merge
   against its main parent. Recheck the tree, history and archived evidence.
   Never reset or force-push main. Undo any separate live deployment only
   through its authorized recovery procedure.

## Decision register

| Class | Disposition |
| --- | --- |
| Resolved | Pinned desktop deliveries and clean rebuild, both local stdio environments, real Windows read and write decisions, plugin-specific cleanup, private origin target, local portal and signed publication safeguards. |
| Documented limitation | Full desktop configuration mismatch, client confirmation wording and initial disconnect lock. Repeat full-profile restoration in isolation before making a stronger claim. |
| Documented limitation | macOS deferred, Windows lacks FUSE, no kernel mount test. Restrict compatibility claims to the tested rows. |
| External approval required | The owner must authenticate the candidate public key to recipients and choose any production signing authority. Review Windows executable signing and the existing CLI/npm version conflict before any CLI distribution. The tag workflow may publish packages. |
| External approval required | Confirm submission access in the portal, listing and policy materials, submission authority and subsequent provider review. No plugin approval or publication. |
| External approval required | Main protection and hosted CI, merge review, deployment trigger controls, scoped runner, three publication roles, verified recovery rights, approved catalog and explicit site release decision. |
| External approval required | Scientific disposition and a separately authorized, bounded implementation and run for 0004. No automatic execution follows from a release. |

An owner can review this candidate now. Unresolved conditions block the
corresponding live action. Keep this report with the candidate's Git
history and public proof.
