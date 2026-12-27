# DITS engine V1 working record

**Maturity:** Experimental

- Baseline commit 93d79a02, docs/research/baseline.md. Existing golden test
  passed with cargo test --locked -p dits-core --test golden.
- Development branch research/dits-engine-v1. No authorization for live costs.
  Keep release blocked until every row in V1_ACCEPTANCE_TESTS passes.

- Local prototype in packages/dits-core/examples/research_probe.rs and
  research/{science,worker,ledger,engine,review}.py with protocol and example
  policy. Isolated Windows test exposed access denied on a sandbox-created
  directory with mode 0700. Use inherited ACLs on Windows and a private parent.
  Fresh test state retrieved USENIX metadata, refused unapproved start,
  completed 11 checkpoints, replayed exported job and disabled local policy.
  Remaining work includes adversarial tests, documentation and provider gates.

- Added research/{advisory,knowledge,test_engine}.py, scope in AGENTS.md,
  docs/operations/research-engine/decisions.md and docs/architecture/research-engine.md.
  Pinned the USENIX paper and added cache, independent review references,
  challenge propagation, budget race tests and crash fencing. The first ten
  tests passed. A new process test detected the difference between mock and
  actual publisher hashes. Kept integrity checks, created the mock job within
  the fixture context and verified a genuine child exit and separate CLI resume.
  Dits-core tests, scoped fmt and Clippy passed. Web typecheck and build
  passed after network retry. CLI docs passed after a local larger-stack link.
  Broader check failures are recorded in KNOWN_LIMITATIONS.

## Verification on Windows 11

- Implementation commit 5c71f67fda951135580bacc6f6517547d6e43352.
  Completed the engineering contract documents and linked developer status,
  concepts, architecture and roadmap. Preserved original benchmark files.
- research/evidence contains three insertion manifests, a prefix replication,
  a separately labeled injected-failure trace and internal review. USENIX HTML
  and pinned PDF were retrieved live. Three fresh database replays completed.
  All test databases checked with SQLite integrity_check returned ok.
  No policy remained enabled. No paid request or background worker remains.
- research/test_engine.py passed 12 tests, including UTC rollover, crash and
  stale-worker fencing. research/test_fault_record.py preserved original and
  corrected evidence plus the terminal timeout. research/verify-evidence.mjs
  independently regenerated inputs and checked means, sensitivity, suffix
  accounting and replay. It shares recorded cuts with the original study.
- cargo test --locked -p dits-core passed 11 unit tests and one golden test.
  Scoped nightly formatting and all-feature Clippy passed. Whole-workspace
  formatting, all-feature Clippy and tests failed for the separate issues in
  docs/operations/research-engine/known-limitations.md. No unrelated fixes applied.
- Git Bash check-cli-docs passed for 90 commands after a local debug rebuild
  with cargo rustc --locked -p dits --bin dits -- -C link-arg=/STACK:16777216.
  check-product-truth passed after adding maturity labels to the new docs.
  Web test:ci and production build passed. Build required network access for
  Google Fonts. Full lint failed on generated .open-next code. A second lint
  run excluding .open-next/** passed with five warnings.
- Release remains blocked on provider, financial and scientific review
  requirements in docs/testing/research-engine-v1.md. No release tag, merge or push.

- Both ignored 32 MiB FastCDC release benchmarks passed sequentially.
  research/evidence/fastcdc-benchmark.json retains raw output, exact command,
  hardware, commit, method and independently regenerated dataset checksum.
  No comparison of speeds across machines. See research/evidence/review.md.
  Acceptance tally is 13 passed, 5 partial and 2 blocked. Remain experimental.

## Release verification from 477bf121 on 2026-12-26

- Preserved the branch, scientific protocol, core, original manifestations of
  the three trials, replay and failure evidence. No worker or default approval
  was started. Used an isolated offline test database for the three fresh
  replays and revoked its local approval on completion.
- Added research/release/openai_check.py and test_openai_check.py. The owner
  provided organization and project identifiers and confirmed one eligible
  GPT-5.4 mini response capped at USD 0.01. The scoped model list returned
  95 entries. The project ID matched. The organization response label matched
  across scoped and default contexts, differing from the ID. The project and
  Costs administration requests returned HTTP 403.
- One free count and one paid response completed at 18:31:36 UTC. The
  expected answer validated. research/evidence/provider-check.json records
  27 input tokens, zero cached and five output. Calculated USD 0.00004275
  against a maximum reservation of USD 0.00016425. Halted the provider slot.
  No automatic retry or second model invocation. The default queue remains
  disabled. Codex authentication is unchanged.
- A separate AI reviewer added independent-review.md, independent-review.py
  and review-cuts.rs in research/evidence. Replicated all 27 pairs and the
  prefix replay with the parallel core and a new stream under Rust 1.97.1.
  Verified five controls, the golden vector, all omissions, the negative
  suffix result and the photo reversal. The verifier refuses optimized Python
  that would skip assertions. No human attestation is claimed.
- Reran 12 engine tests, 10 release adapter tests, 12 core tests, two ignored
  release benchmarks, Node audit, live USENIX retrieval and three separate
  manifest replays. All passed. Scoped nightly fmt and Clippy passed. Both
  Git Bash documentation checks passed after relinking the Windows debug
  CLI with the documented stack setting. Web typecheck and production build
  passed. Lint excluding generated .open-next files passed with five warnings.
  The four wider failures in docs/operations/research-engine/known-limitations.md reproduced. No unrelated
  platform code was changed.
- Updated STATUS, DECISION_LOG, RESEARCH_ENGINE_ARCHITECTURE,
  RESEARCH_BUDGET_POLICY, RESEARCH_OPERATIONS, KNOWN_LIMITATIONS,
  V1_ACCEPTANCE_TESTS and the evidence index. At this checkpoint 15 gates
  passed, four were partial and one blocked. The outstanding external inputs
  are the isolated provider amount and capable-route grant terms.

## Repository integration checkpoint

Work continued on `chore/dits-research-integration` from `67a5d68c` with
upstream `2855b238`, merged at `cbf4dd72`. The [repository map](../../architecture/repository.md)
and [research guide](../../../research/README.md) describe the preserved
entry points and moved documents. No product format or scientific threshold changed.

The current probe passed 12 engine tests. All 10 mocked provider tests passed.
The Node trace audit and pinned independent Rust review reproduced three
conditions and the saved replay. The original worker at `5c71f67f` replayed
all 33 checkpoints using the cached publisher material and an in-memory ledger.
The two release FastCDC benchmark cases passed on the updated checkout.
No live verification, persistent worker, spending approval or release action
was part of this migration. The existing acceptance decisions stand.

## Public documentation checkpoint

Reviewed the current source against local command help and disposable Windows
repositories. Updated branch receive, conflict handling, CLI coverage and
benchmark units in the product guides and web copy. The website now
distinguishes the separate worker and workload-specific evidence from product
capabilities. No site layout or application behavior changed. The initial
documentation checks covered 110 default commands, maturity labels and local
links. The final checks also compare the website command table to executable help.

## Post-integration readiness on 2026-12-26

At `171d759d` the seven reported release failures reproduced. The CLI-only
fixes at `d6ecc80b` corrected FFmpeg checksum negotiation and Windows output
synchronization, isolated the test fixtures and restored debug and symlink
test support. The Windows workspace passed 729 tests. Release integrations
passed 275 and all six ignored benchmark cases passed separately. See the
[readiness report](readiness.md) for remaining all-feature lint limits.

The unchanged V1 engine passed 12 tests and the isolated provider adapter
passed 10 mocked tests. All 33 scientific checkpoints replayed at `5c71f67f`
using the cached source in disposable databases. The verified operator
sequence and budget are in [operations](README.md). The [ten ranked proposals](../../research/investigation-roadmap.md)
remain unexecuted. V1 acceptance criteria and outcomes are unchanged.
Operational approvals are absent and the provider slot remains halted.

## Protocol registration and local record on 2026-12-26

Prepared [DITS-INV-0004-R01](../../../research/experiments/adaptive-chunking/README.md)
at the readiness baseline `d38c869da910331901da0d35c83a00f75813398c`.
The proposed comparison uses the original content and a forecast available
before an edit. It preserves the suffix counterexample and includes a
separate conditional tail prediction. No protocol approval, executable
adaptive workload, scientific run, provider request or budget change.

[Permanent records](../../../research/RECORDS.md) and an
[append-only index](../../../research/index.jsonl) link the three original
V1 findings, prefix replay, errors, verification and predecessor evidence.
Five protected local ledger copies preserve 14 jobs and 134 checkpoints,
including the earlier prototype and injected faults. They are historical
records, with no new scientific samples. Keep the documented prototype
source gap and offline dependency limits visible. V1 acceptance is unchanged.

Static verification matched all six profile definitions, checked the panel
and timing arithmetic, parsed six PowerShell examples and their offline
Python snippet, and passed the repository link and product-claim checks.
The proposed schema passed 69 in-memory shape checks, including 61 expected
rejections. The initial index verified 18 ordered events and 50 distinct
artifact references. All four original ledger plans, checkpoint sequences
and job histories matched their Git envelopes. No scientific check was
rerun as part of protocol preparation.

## Unified main integration on 2026-12-26

Registration `ce944297653a04d0357438d8707895e05bb59061` pins the six review
files at `9eef2d70628dfb9e20697a27f6422641ff2ac70a`. All 19 index events
and 57 distinct references verified, including the original private
ledger histories. Protocol review is still pending. Research execution
remains disabled. No proposed finding or production algorithm was promoted.

Integrated website commit `6f395401c6ffe613644d4bd22256eaed18acc6a7`.
Resolved 26 conflicting sections in 21 files. The site now distinguishes
the eight targets of the tagged v0.1.7 release workflow from the verified
contents of the v0.1.5 npm artifact. No registry was queried. The experimental
media sections link the original evidence. They report 2,503 bytes of new
objects in the cited brightness case. The combined website passed TypeScript,
lint with five existing warnings and an offline Webpack production build
with 114 generated pages. Next.js used the locally cached Geist fonts via
its test response setting and warned about partial prefetch configuration.
The build inspection covered all 30 changed pages and 11 repository links.
No deployment or V1 release was performed.

## 2026-12-26 — MCP and publication integration audit

The separate `integration/dits-mcp-research-publication` branch joins
`5c1811c7` (upstream, including already merged PR 60 and the illustrations)
with local `bd927d75` at `7e97cfae`. The only conflict was the README.
The main checkout and its pre-existing npm launcher edit remain untouched.
Before development the 19 ordered index entries resolved to 47 Git and ten
protected artifacts. Read-only checks matched the original four exports and
all five SQLite archives, 14 jobs, 134 checkpoints and 308 events. The fourth
investigation is a proposal. Neither research execution nor website deployment
was enabled.

The two pipelines have separate privileges. The optional TypeScript stdio
adapter invokes explicitly pinned local CLI commands. Six Windows integration
tests and four archive tests passed. The ChatGPT desktop package's bundled
runtime installed the ZIP in a fresh temporary profile, discovered 17 tools
and returned a native status result without a model turn. The repository
has Next.js and OpenNext on Cloudflare. No independent scientific signing
policy, website disclosure queue or research routes existed in the baseline.
The owner authorized sanitized reports and manifests for 0001–0003 and
only the question and proposed status for 0004 on this integration branch.
This leaves scientific decisions, live deployment and the V1 gate separate.

## 2026-12-26 — Integrated desktop runtime and scientific publishing

- `apps/cli` and `integrations/dits-mcp` use call-scoped telemetry opt-out,
  inspection without store initialization and pinned operator grants.
  `chatgpt-plugin` and `scripts` produced deterministic 0.1.0 archives.
  The clean local ChatGPT host exercised both grants and 12 read operations.
  Seven SDK tests and five archive tests passed. Scripted elicitation
  exercised accepted and denied writes on disposable repositories.
- `research/publication` recorded the approved local disclosure and verified
  the original three results, the counterexample and the proposal-only limit.
  The initial revision was identical under fresh private state. All 16
  publication, 12 engine and ten offline provider tests passed.
  The preserved ledger audit again matched all 134 checkpoints.
- `apps/web` integrated five research views and versioned report routes.
  The first local Worker returned HTTP 500 on HTML pages. The site now uses
  ordinary prerendering and the existing committed benchmark snapshots.
  Adjusting script name retention and static logo delivery also fixed the
  Worker browser errors. The repaired local Worker and standalone site
  passed browser checks. CI now exercises the native Windows and web paths.
- Rust passed 730 tests with six ignored. Rewriting two parity predicates
  with equivalent standard-library calls resolved strict Clippy. Linux
  with FUSE passed the full feature gate. The Windows default gate passed.
  See the [verification record](../../testing/desktop-publication.md) for
  commands and remaining limitations. No deployment, provider spending,
  research activation, plugin publication or V1 release occurred.

## 2026-12-26 — Delivery concurrency and release control

A second checkout could finish another checkout's in-flight delivery when
both used the same private register. A two-connection regression reproduced
the failure. `research/publication` now locks both resources and refuses
reconciliation while the dispatch is active. The website's npm deployment
command enters the signed release path. The former direct upload shortcut
bypassed this decision and was removed. All 19 offline publication tests
passed. Calling the npm command without a signature failed at argument
validation. No Worker upload or live provider call was attempted.

## 2026-12-26 — Native dependency compatibility and hold

The isolated integration was checked before and after the authorized
dependency updates. `Cargo.lock` and `apps/cli/Cargo.toml` pull in the
security fixes. Small API adaptations in `git_engine.rs` and `parser.rs`
retain the existing Git store and handle fallible names and labels.
`tests/commands/safety.rs` continues to inspect every exported ZIP member.
The new Resolve import case covers known and nested XML names. The
[interoperability test](../../../scripts/test_cli_interop.py) passed both
ways with six verified ZIPs. Locked Windows tests passed 731 with six
ignored. Windows default and Linux full-feature Clippy passed. The patched
CLI also passed all seven MCP cases and the clean ChatGPT host check.

The unchanged RustSec policy still fails on the unmaintained timestamp
library. There were no remaining vulnerability matches. The hold and
required identity compatibility work are recorded in the
[security report](../../testing/desktop-publication.md#security-and-compatibility).
No timestamp migration, new audit exception or release was performed.

## 2026-12-26 — Public build dependency and verification

`package.json` and the root lock now resolve the existing OpenNext adapter
to Terser 5.51.4. An isolated resolution that dropped dependencies and a
workspace-only override with an invalid tree were discarded. The accepted
install keeps all lockfile keys. Both npm audits reported zero findings.
`.github/workflows/ci.yml` now checks the separate MCP lock as well.
The full Next build generated 132 pages. TypeScript, OpenNext, local
Worker and standalone Edge checks passed. ESLint reported five existing
warnings. No website was uploaded. Read-only checks again matched the
47 Git and ten private references and all 134 checkpoints. All 31 engine
and publication tests and ten provider-mock tests passed.

## 2026-12-26 — Clean installation confirmation

A clean clone of `33165706` built byte-identical desktop and MCP archives.
One local publication attempt generated the exact approved catalog and four
preview receipts. Repeating the request created no extra delivery. The
browser checks passed and the checkout stayed clean. All 19 publication
tests also passed on Linux with networking disabled and the required
tracked golden vectors. The [verification report](../../testing/desktop-publication.md)
records coverage and unresolved gates. The branch remains on release hold.
There was no push, production deployment, submission or scientific work.

## 2026-12-26 — Release security and compatibility review

The integration review started at `7482030d`. The CLI dependency and lock
change in `66cd8b22` removed Chrono from the active workspace under
[ADR 0016](../../adr/0016-utc-timestamp-compatibility.md). Its status,
architecture, concepts, roadmap, user guide, stored timestamp samples
and historical verifier changed together. Existing commits and scientific
artifacts required no rewrite. The unchanged RustSec gate passed against
389 locked dependencies. No new exception was added.

The Windows host checks and CI installation were updated in `f834e3e0`.
LF checkout rules preserve the catalog and compatibility corpus. The
`87b90e04` benchmark change keeps the raw storage totals after a shrinking
index invalidated a CI run. The evidence, diagnosis and successful rerun
are in the [release report](../../testing/release-readiness.md#comparative-ci-measurement).
No website measurements were replaced.

At `1f90041d` both original commit writers matched all 28 IDs and four full
objects. The verifier compared 146,097 calendar days, and both previous
executables exchanged repositories, media, stashes and reflogs with the
candidate. Windows passed 735 workspace tests. Linux passed 768 default
and 771 all-feature tests. The `919dd4f6` native archive script and workflow
produced repeatable ZIPs and tarballs from identical input bytes. Each
extracted binary passed its smoke test. The release and security jobs
remain separate from the scientific engine.

`8e7a9ad2` added offline checks for fresh console input and unattended
expiry. In a disposable signed-out profile a 90-second timeout canceled
the write, preserved the fixture and removed the temporary installation.
The signed-in host passed skill discovery, 17 tools, two grants and 12
reads. Both live write decisions remained pending at that checkpoint.
The owner confirmed the submitting organization's prerequisites. No
plugin submission, production deployment or scientific execution occurred.

The Windows build at `bbaea828` removed embedded private source paths
and pinned the final CLI code generation order. It updated the builder,
CI, native release workflow and regression tests. The Unix job pins the
build timestamp from Git for vendored OpenSSL. See the [native build
evidence](../../testing/release-readiness.md#windows-reproduction-and-local-paths).

Cross-system inspection exposed a write to the embedded Git configuration.
`8f289393` corrected `show`, added non-writing status and diff reads,
required those flags in the desktop adapter and added CLI, SDK and
desktop regression fixtures. The two 0.1.0 ZIPs changed. Earlier
copies stay available for diagnosis only. Both archived commit writers
and the 146,097-day check passed again. Windows workspace and nextest
each passed 737 tests. Linux passed 770 default tests and strict
all-feature lint. Native Windows all-feature lint still needs FUSE.
No scientific, web or audit source changed.

Both fresh Windows and Linux x64 pairs at `8f289393` reproduced their
respective executables and archives. Linux passed 773 all-feature tests
without a kernel mount. All six Windows release benchmark tests passed.
The cross-platform exchange check compared eight archives and confirmed
that the earlier reader alone changed the test repository configuration.
At `2a4e217a` the top-level CLI shell harness, optional chunking fixtures
and test guide changed after four optional failures. Both Linux binaries
then passed seven standard and 30 optional checks with the original
thresholds. See [integration coverage](../../testing/release-readiness.md#linux-integration-coverage)
for the fixture evidence and limits.

The final plugin ZIP passed the signed-in host's discovery, selection,
stale-cache, safe error, configuration and cleanup checks. Eight SDK tests
passed. The signed-out host exercised both edit decisions in both orders.
The window in the operator session exited at the startup limit without
a signed-in decision. The visible app's Plugins navigation and Back control
worked. The [production checklist](../production-release-checklist.md)
keeps human confirmation, provider review, production signing and release
authority separate. Rechecking the protected history recovered all 134
checkpoint hashes. The publication restore matched all nine tables in
memory and refused an untrusted promotion. No production dispatch occurred.

The final offline replay of the comparative CI profile on the corrected
Linux CLI measured eight available rows and met all four FACR thresholds.
The website source was unchanged. Edge retested both local builds, including
the packaged Worker. Search, the four preview entries, responsive navigation,
benchmark bytes, versioned catalog and manifest checks passed. All 48
distinct SHA-256 values in the [release report](../../testing/release-readiness.md)
were verified against the artifacts, canonical data and installed host.

The default Linux runner passed 17 scripts and the separate network
failure suite passed 13 local checks. Its subtest skips and coverage
limits are in the report. The signed-in operator identified a mismatch
using an older command. Both executable versions said `0.1.5`. An
isolated comparison confirmed the two missing safe operations. At
`84282fc4` the desktop test explains the mismatch and rejects duplicate
operation names. Both permission levels rejected the older executable,
and the current one passed clean, signed-in read and simulated confirmation
checks. No release package changed.

At `fc1c663d` the Windows test gained isolated mouse dialogs. A
keyboard attempt canceled on queued input. An initial in-process dialog
crashed before either action. The verified test cache and disposable
repositories were removed. Six relay tests passed, including a simulated
dialog crash. In the first isolated run both requests were declined.
The check rejected that pair and confirmed cleanup. The next signed-in
run completed at 2026-12-27 01:26:15 UTC. The operator accepted the branch
and declined the tag. Both outcomes, the checkout and cleanup passed.
No simulated answers were used in the signed-in runs. The signed-out
host independently exercised both orders using test input.

The [release report](../../testing/release-readiness.md) classifies the
remaining decisions. The approved catalog, all 134 historical checkpoints
and the original launcher edit were preserved. The updated installation,
operator and production guides describe the remaining graphical walkthrough,
signing, release authorization and rollback checks. The documentation and
test changes leave the candidate ZIPs and release permissions unchanged.
No plugin submission, production deployment, merge or research run occurred.

## Desktop 0.1.0 candidate and deployment preparation, 2026-12-27 UTC

Starting from `2d5fa5c0`, `c839983b` added the desktop signature verifier,
public proof and separate MCP ZIP installation test. It aligned the existing
Worker build and dry run with the private origin and updated the locked
Wrangler tools. At `039e9d64` the publisher pinned the config and rejected
generated redirects. The package sources, algorithms, evidence and
disclosure decisions did not change.

The [candidate report](../../testing/desktop-0.1.0.md) records the detached
signatures, clean rebuild, Windows and Linux SDK results, graphical
operator decisions and restoration limits. The [production checklist](../production-release-checklist.md),
[publication guide](publication.md) and [plugin instructions](../../../chatgpt-plugin/PACKAGING.md)
cover installation, review, recovery and the remaining release decisions.
Production, submission, CLI distribution and merging remain on hold.

The publication suite passed 20 tests. Recovery in memory preserved all nine
tables and four preview receipts. The archive audit matched all 134
checkpoints. The negative suffix finding and draft question remain in the
same authorized catalog. The [first execution checklist](investigation-0004-checklist.md)
records the missing scientific disposition and runner. No new study,
credit use, key enrollment for publication or scheduler activation occurred.

## 2026-12-27 · Bounded assistance

The [integration record](assisted-progress.md) tracks implementation,
tests and limitations for the signed provider worker and the local web
operator. An [offline 0004 runner and independent verifier](investigation-0004-review.md)
are now available for review. Earlier readiness assessments apply to
their original commits. The draft, historical jobs and original financial
register are unchanged. [Operating instructions](assisted.md) explain
the remaining approval gates. No live requests or scientific trials were
authorized by implementing these tools.

## 2026-12-27 · Offline 0004 execution infrastructure

The [execution record](0004-execution.md) tracks the adaptive harness,
independent reader and arithmetic, authority checks, excluded software
walkthrough and dashboard tests. The six registered documents are unchanged.
An engineering test, even with successful verification, grants no permission
to generate registered data, execute a phase, publish a finding or spend credits.

## 2026-12-27 · Independent review preparation for 0004

The [review packet](review-0004-r01/README.md) on the isolated documentation
branch binds the two assignments, source references, review forms, objections,
capacity assessment and unsigned authorization checklist to candidate
`24d9113e6a1c5fa54c3564714ce822dafddf474d`. It preserves the original
review snapshot and the frozen candidate checkout. The [evidence register](review-0004-r01/evidence.md)
records the historical, descriptor and read-only receipt checks. Implementation,
protocol, financial controls and public reports are unchanged.

Independent human decisions remain outstanding. The development host lacks
offline clearance and independently restored storage. Clock resolution,
calibration overlap, audit coverage and the full pass schedule require review.
No scientific run, source acquisition, service call from the engine,
signature, enrollment or deployment occurred.

### Private custody receipt for review preparation

The [assignment and review documents](review-0004-r01/README.md) are
frozen at `f53da0aa60ef9db32422b32dc79fcad5bd9f1985`.
The receipt below binds the separate custody copy to that documentation
revision. It records packaging only. It supplies no personal opinion,
signature, scientific decision, publication authority or execution right.

| Protected local reference | Value |
| --- | --- |
| Parent | `DITS-INV-0004-R01-DRAFT-01` |
| Review package | `DITS-INV-0004-R01-REVIEW-PREP-01` |
| Locator relative to the candidate checkout | `research/artifacts/excluded-0004/independent-r01-24d9113e/contents.json` |
| Immutable ID | `sha256:458bac19c020628507b11f379c9e345e5d0f737812ff1b7561f470b98ce16919` |
| SHA-256 on 3,075 raw bytes | `458bac19c020628507b11f379c9e345e5d0f737812ff1b7561f470b98ce16919` |
| Origin | Raw Git objects at the [pinned revisions](review-0004-r01/pins.json), existing excluded software receipts and counters, local host observations and distribution instructions. No new scientific inputs. |

Check the outer digest against this record from a trusted checkout **before**
using `START-HERE.txt`. The index binds all five private files by digest,
size and provenance. Preserve the original files. Do not issue the whole
folder to either reviewer. Provide only the respective first-reading ZIP
and its verified digest. Keep the challenge sealed until both independently
signed initial opinions have been verified. Never submit an opinion as
a job authorization.

| Private ZIP | Bytes | SHA-256 |
| --- | ---: | --- |
| `A-first-reading.zip` | 108,566 | `d103ed638679ea2e09c129c1b101d91b15e3e1e5973304b5ac13f7a5e3365670` |
| `B-first-reading.zip` | 563,638 | `f30993cc9781f936612eb6d4fb27f1872c0e9f720a86327d6d9be6436efcd414` |
| `challenge.zip` | 577,618 | `3091bbc9d7e6115dba1630a1c72ed5aab9cf536815e83a3ebe9b28c7b5fff77b` |

Python ZIP validation and a separate PowerShell and .NET readback
verified the three archives and all 229 payload entries. The checks
covered role separation, six unchanged registered files, raw bytes,
member sizes and provenance. All 384 timing-counter projections match
their archived excluded source records. The delivery folder and six
files showed no reparse points or allow entries for Everyone,
Authenticated Users or the local Users group. This limited access check
does not certify a research host or independent archival storage.

The candidate still reported review required, four registrations, no
enrolled operator, no jobs and zero provider entries. No historical
index row or decision changed. Record any future independent dispositions
as new events under the [permanent record policy](../../../research/RECORDS.md).

### DITS-INV-0004-R01-HANDOFF-01 · 2026-12-27 UTC

**Custodian only until both first opinions are preserved.** The
[handoff and operational assessment](handoff-0004-r01/README.md) follows
`DITS-INV-0004-R01-REVIEW-PREP-01` at `ab15d96c`. It is an engineering
preparation event. No human decision or scientific result was recorded.
The subject remains `24d9113e`. All six registration files, engine code,
previous records and the original private packet remain unchanged.

The [diagnostic plan](handoff-0004-r01/verification-plan.md) at `050d8c0b`,
first discrepancy at `57d97a22` and [portable engineering checks](../../../scripts/review_0004/test_offline.py)
at `63204ff2` are preserved separately. The [verification record](handoff-0004-r01/evidence.md)
includes the Windows controls, original failures, 18 focused software tests,
two 40-case host screens, four candidate metadata tests and a backup-only
readback of the excluded rehearsal. Keep the three conditioning discrepancies,
calibration lineage, CPU resolution, schedule fit, physical recovery and
offline evidence open for independent disposition. No provider calls,
registered dataset, launch, policy change or signed decision.

### Sealed handoff receipt for DITS-INV-0004-R01-HANDOFF-01

**Custodian only · private · unissued · 2026-12-27 UTC.** The
[assessment](handoff-0004-r01/README.md) is frozen at
`27d31c4a880b15f1c2dcd6a2a005783e4352d024`. Verify the raw bytes of
`research/artifacts/excluded-0004/operations-r01-ab15d96c/contents.json`
under the `24d9113e` candidate checkout. Its separate immutable ID is
`sha256:8265e132d947a2c47cb10e2c96970250b7338945afa85a6b840f1cfa86c5d225`
on 4,721 bytes. The receipt binds all nine files by SHA-256, size, access
and origin. Match the receipt before opening the distribution instructions.

| Relative path | Bytes | SHA-256 |
| --- | ---: | --- |
| `A/A-first-reading.zip` | 108,566 | `d103ed638679ea2e09c129c1b101d91b15e3e1e5973304b5ac13f7a5e3365670` |
| `B/B-first-reading.zip` | 563,638 | `f30993cc9781f936612eb6d4fb27f1872c0e9f720a86327d6d9be6436efcd414` |
| `after-both/challenge.zip` | 577,618 | `3091bbc9d7e6115dba1630a1c72ed5aab9cf536815e83a3ebe9b28c7b5fff77b` |
| `after-both/operational-addendum.zip` | 85,954 | `d63bdece429eb8f5bf600a46292a1ffe43a7c7aeb9bd7b5d8a4c3cf78c1ae44e` |
| `raw-receipt.json` | 21,256 | `5c8ae792813393931d9d21b77d591920ed5b9e030a42bca6e78ac2369ea7ef63` |

Each first reader gets only the corresponding ZIP and cover letter
through a distinct controlled channel. Do not share this directory.
Withhold both second-stage archives until both independent initial
submissions and signatures have been verified and preserved. The original
three ZIPs are byte-identical to the earlier handoff. No assignments,
submissions, distribution or execution were performed.

Python and a separate .NET readback verified all 261 payloads across the
four ZIPs (26, 98, 105 and 32). The first cover scan matched the substring
`hold` inside `thresholds`. A whole-word test plus the exact single expected
word passed on the unchanged letters. The 54 private files referenced by
`raw-receipt.json` matched. Neither delivery nor raw trees showed reparse
points or allow entries for Everyone, Authenticated Users or local Users.
This screen does not demonstrate physical independence or host isolation.

The original 27-file review packet, excluded archive and nine-file
historical receipt matched. The five historical ledgers passed read-only
SQLite quick checks with 14 jobs and all 134 checkpoints. The historical
publisher capture and paper bytes matched the index. The Markdown checker
passed for 244 files. The eight new documents had 101 local links,
including 67 section or source-line targets. No result in this handoff
supersedes an existing scientific finding or constitutes human review.
