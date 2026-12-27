# Dits production release checklist

**Maturity:** Experimental

This checklist prepares a decision for the local desktop integration and
research site. Every live action below is for the authorized operator. A
local test, a passing audit or permission to share a preview does not
authorize a tag, a submission, an upload, a rollback or a research run.

## Decide the scope

- [ ] Record the requester, reviewer, operator, destination, UTC window,
  full Git SHA, exact artifacts, public disclosure and rollback owner.
  Obtain a separate decision for each of the website, CLI distribution
  and desktop plugin. Keep the [scientific engine acceptance record](../testing/research-engine-v1.md)
  separate. Keep investigation execution and paid inference disabled.
- [ ] Review the [0.1.0 candidate record](../testing/desktop-0.1.0.md) and
  [prior security checks](../testing/release-readiness.md). Stop on
  a failed gate, unexplained difference, unknown deployment state or
  missing recovery permission. Do not reuse signatures after any change.
- [ ] Use a clean, trusted, full-history checkout of the approved commit.
  Verify the local clone and review changes since the last deployed SHA.
  An operator must independently verify provenance. An unsigned commit
  hash or ZIP checksum by itself cannot identify the signer.

```powershell
git rev-parse HEAD
git status --porcelain --untracked-files=normal
git diff --check
git log -1 --format="%H %G?"
```

A clean status prints nothing. `N` means there is no Git signature.
Investigate unknown or invalid signatures before proceeding.

## Check the artifacts

- [ ] Run the [repository checks](../../AGENTS.md) and the unchanged
  [CI security gate](../../.github/workflows/ci.yml). Include the actual
  Linux FUSE job. Review all warnings. Require the hosted matrix and
  security results for the exact SHA before a distribution decision.
- [ ] Follow the [package guide](../../chatgpt-plugin/PACKAGING.md) on a
  clean Windows installation. Verify both ZIP hashes, member counts,
  license notices, desktop-only flag, stdio command and version 0.1.0.
  For the signed candidate, check the public key fingerprint out of band
  and run `node scripts/verify_desktop_release.mjs` from a trusted checkout.
  Check both ZIPs, the signed checksum list and all three detached signatures.
  For an independent clean rebuild use `node scripts/verify_desktop_release.mjs --rebuilt`.
  The candidate key has no authority over scientific decisions, hosting
  or general distribution. Verify the applicable publisher identity separately.
  Compare two clean builds. Pin a separate installed native executable by
  digest. Verify `--no-refresh` is advertised in both `status --help`
  and `diff --help`. Exercise both operations with an unchanged cold
  cache and confirm a damaged index is preserved. Compare the repository
  before and after inspection, including the embedded Git configuration.
  Verify [both real operator decisions](../testing/release-readiness.md#windows-desktop-evidence)
  for the exact host, ZIP and CLI. Repeat after any of these changes.
  Separately verify installation in the graphical app and walk through
  the user-facing conversation before submission. Keep the assistant
  read-only outside approved fixtures.
- [ ] Record the target, exact Rust, C compiler, linker, SDK, lockfiles
  and dependency inputs. Use a fresh shell with no compiler or target
  directory overrides. Keep credentials out of the environment. Run
  benchmarks in a different checkout. To compare Windows x64 builds,
  start in the clean, approved source checkout. This procedure keeps
  both local clones for inspection and never installs into the profile.

```powershell
$ErrorActionPreference = 'Stop'
$source = (Get-Location).Path
$approved = git rev-parse --verify HEAD
if ($LASTEXITCODE -or $approved -notmatch '^[0-9a-f]{40}$') { throw 'Verify the release checkout' }
if ($env:CARGO_TARGET_DIR) { throw 'Remove the custom build directory override first' }
$builds = New-Item -ItemType Directory -Path (Join-Path $env:TEMP "dits-check-$([guid]::NewGuid())")
$hashes = foreach ($n in 1,2) {
    $copy = Join-Path $builds.FullName "src-$n"
    git clone --no-hardlinks --no-checkout --quiet -- $source $copy | Out-Host
    if ($LASTEXITCODE) { throw 'Local clone failed' }
    Push-Location -LiteralPath $copy
    try {
        git switch --detach --quiet $approved | Out-Host
        if ($LASTEXITCODE) { throw 'Source revision unavailable' }
        python -B -I scripts/build_windows_release.py x86_64-pc-windows-msvc | Out-Host
        if ($LASTEXITCODE) { throw 'Release compilation failed' }
        $exe = Join-Path $copy 'target/x86_64-pc-windows-msvc/release/dits.exe'
        (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
    } finally { Pop-Location }
}
if ($hashes.Count -ne 2 -or $hashes[0] -ne $hashes[1]) { throw 'Release digest mismatch' }
$hashes
Get-AuthenticodeSignature -LiteralPath $exe | Select-Object Status
```

- [ ] Independently inspect the outputs for private strings. The
  [Windows builder](../../scripts/build_windows_release.py) retains the
  static runtime and `/Brepro` and checks for profile and checkout paths.
  [Rust path remapping](https://doc.rust-lang.org/rustc/remap-source-paths.html)
  has limits. The native `/d1trimfile` switch depends on the MSVC version.
  Stop on any private paths or unexplained difference.
- [ ] For each Unix target start twice with empty build directories and
  identical source, SDK, image, linker, compiler and filesystem locations.
  Set `SOURCE_DATE_EPOCH` to the approved commit's Unix time before
  compiling vendored OpenSSL. Pass that same value into the container
  when using `cross`. For Bash use the following setup, then the matching
  locked build and strip steps from the release workflow.

```bash
set -euo pipefail
epoch="$(git show -s --format=%ct HEAD)"
[[ "$epoch" =~ ^[0-9]+$ ]]
export SOURCE_DATE_EPOCH="$epoch"
export CROSS_BUILD_ENV_PASSTHROUGH=SOURCE_DATE_EPOCH
```

- [ ] Use a fresh shell after this comparison. Verify [both historical
  commit schemes](../adr/0016-utc-timestamp-compatibility.md), archived
  writers, two-way repository exchange and exact extraction before
  replacing any CLI. Retain the previous executable and repository backup.
- [ ] Run `python -B -E scripts/test_cli_release.py -v`. Check the
  [native packager](../../scripts/package_cli_release.py) on a disposable
  copy staged as `artifacts/<platform>/dits` or `dits.exe`. With an empty
  output location run `python -B -I scripts/package_cli_release.py win32-x64`
  for Windows x64, or use the corresponding platform from the workflow.
  Repeat separately with the other build. Verify the exact archive and
  checksum bytes, extract the single file, compare the executable digest
  and run its version and help checks. Record Python, zlib and toolchain
  versions. Verify publisher identity separately from the checksum.
- [ ] The [release workflow](../../.github/workflows/release.yml) publishes
  on a release tag or manual dispatch. It also attempts npm publication.
  Stop until the owner chooses an unused version and reconciles the source,
  package, lock and tag versions. Never republish the existing 0.1.5 version.
  No current workflow step signs the Windows executable. Verify applicable
  publisher certificates, signatures and release provenance independently.
  Check build reproducibility on unsigned bytes, then recompute checksums for
  final signed distributions. Never use a candidate key for production.

## Verify the research surface locally

- [ ] Use the [publication console](research-engine/publication.md) with
  one protected local register, full source history, system OpenSSH,
  Python 3.12 and the repository's Node lockfile. Use Node 22.19 or newer
  for the locked Cloudflare tooling. Run the following checks
  without provider keys, deploy tokens or local dotenv files. Use `bootstrap`
  only for the authorized initial edition in an empty disposable register.
  Restore the matching private register for later editions.

```powershell
npm.cmd ci --ignore-scripts --no-fund --no-audit
npm.cmd --workspace apps/web run lint
npm.cmd --workspace apps/web run test:ci
npm.cmd --workspace apps/web run build
python -B -E -m research.publication status
python -B -E -m research.publication verify-source
python -B -I scripts/test_research_site.py --channel msedge
Push-Location apps/web
try {
    node ../../node_modules/@opennextjs/cloudflare/dist/cli/index.js build --config wrangler.jsonc
    if ($LASTEXITCODE) { throw 'OpenNext build failed' }
} finally { Pop-Location }
node scripts/test_research_worker.mjs msedge
```

- [ ] Stop at the first nonzero exit. Compare the catalog revision,
  stable and versioned pages, timeline, findings, roadmap, sitemap and
  every manifest with the sealed local editions. Verify the actual
  visibility of superseded reports, notices and withdrawn 404s. Check
  content digests independently of Next's per-build ID.
- [ ] Confirm the initial grant covers only three sanitized computational
  reports with their public manifests and limitations, including the
  negative result, and the proposed fourth question. No public experiment,
  protocol or manifest is authorized for 0004. Check permissions for every
  subsequent edition. Require separate scientific and disclosure decisions.
- [ ] Check generated HTML, downloads, Worker scripts, static assets and
  archives. Exclude ledgers, private evidence, protected paths, keys,
  credentials, financial information, logs, symlinks and untracked files.
  Scan the build as well as the source. Keep API keys, private state,
  signing material and other user data outside the build environment.
  Public pages must work from the checked-in catalog alone.

## Prepare production without sending

- [ ] Verify the existing Cloudflare account and access out of band.
  Check the [pinned config](../../apps/web/wrangler.jsonc) against live
  settings. The site targets `dits-byronwade-com-origin`. Public traffic
  for `https://dits.byronwade.com` goes through `dits-byronwade-com`.
  Verify the gateway's production service binding to the intended origin.
  Leave gateway code, credentials, routes and custom domains untouched.
  Stop if the account, origin or service mapping differs.
- [ ] Require `ASSETS`, `IMAGES` and the origin's own `WORKER_SELF_REFERENCE`.
  Verify smart placement, compatibility date and flags, observability,
  existing tags and no new secrets. Both `workers_dev` and `preview_urls`
  must stay false. Verify the origin has no direct route or custom domain.
  Use the [Wrangler settings reference](https://developers.cloudflare.com/workers/wrangler/configuration/).
  Check for generated `.wrangler/deploy/config.json` overrides, ignored files
  or alternate config. Stop on drift. Sign off on any provider-managed
  settings before dispatch.
- [ ] Confirm that no automatic deployment, external build binding,
  alternate upload route or unrelated credentials can bypass review.
  Use a dedicated scoped account and runner. Disable automatic uploads.
  Confirm recovery rights independently. Developer login alone cannot
  authorize a release. Protect the branch and the deployment environment
  before review or merge.
- [ ] In the Cloudflare dashboard, record the existing active deployment,
  all version IDs and traffic percentages for both Workers. Save the last suitable
  **origin version ID** for rollback, previous commit, approved catalog digest and
  static asset checks. Obtain explicit rollback authority. Check for
  removed bindings, incompatible data and any withdrawn content. Stop
  if no safe prior version exists. Confirm it is retained and among
  the 100 most recently published versions under the provider's
  [rollback rules](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/).
- [ ] Stop all register writers, take an access-controlled SQLite backup
  with the online backup API and test restoration before promotion.
  Check integrity, foreign keys, approvals, queue, receipts, source pins
  and catalog equality. Preserve the checksum, size, immutable archive ID
  and provenance privately with the matching Git history. Keep detached
  decisions and key custody separate. Never copy a live SQLite file alone.
- [ ] Verify the three independent human custodians and public Ed25519
  fingerprints for `scientist`, `publisher` and `release`. Follow the
  [one-time trust procedure](research-engine/publication.md#review-approve-and-publish-a-future-edition)
  only in an authorized operator register. Reject missing or reused keys.
  A signed release request covers the commit, catalog revision, destination,
  action and namespace. It does not sign CLI binaries or plugin ZIPs.
- [ ] Check `status` for a verified preview of the exact revision and no
  pending dispatch. Review each approved edition against the source. Get
  explicit authorization for actual public disclosure and deployment.
  **Stop here for a release decision.**

## After explicit authorization only

The following procedure can publish. Only the release operator may run
it. Do not use this section for local acceptance. Use the same private
`--state` argument before each action if the register uses a custom path.

1. In the clean checkout and protected register, run
   `python -B -E -m research.publication challenge promote latest`. Verify the
   exact message and have the independent release custodian sign its
   unmodified file in namespace `dits-publication-v1`. Recheck the approved
   SHA, website, action and catalog. Transfer only the detached signature.
2. Supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` through the
   scoped operator environment. Keep all model and research credentials
   absent. The publisher passes these explicit Cloudflare variables only
   to the deployment child. Keep private configuration out of web files.
3. Run `python -B -E -m research.publication promote $releaseSignature`
   once. A nonzero exit requires inspection. Verify `status`, `history`,
   target URL, Worker version, timestamp, stable and versioned report
   digests, manifest bytes and withdrawal behavior. Confirm externally
   that the intended origin version serves the domain through the gateway.
   Check `/`, `/docs`, `/robots.txt`, `/sitemap.xml`, `/research`,
   `/research/findings`, `/research/experiments`, `/research/timeline`
   and `/research/roadmap`. Verify the approved catalog and each edition
   at the public domain. Confirm the proposed question has no downloadable
   manifest. Recheck both public origin access toggles and the unchanged
   gateway deployment and service binding. Stop on stale data or exposure.
4. Archive the receipt with the release SHA and source checksums. Clear
   deployment credentials from the runner. Publish no other product by
   implication.

## Failure, rollback and recovery

1. Halt promotion, retain the local queue, record failure evidence and
   notify the operator. Inspect `status` and `history`. Three attempts
   exhaust a retry group. A known deployment ID resumes verification.
   Never blindly resubmit an uncertain dispatch.
2. For an interrupted send, compare provider history with the expected
   release. Use the [signed reconcile procedure](research-engine/publication.md#production-promotion-and-recovery).
   The `not-deployed` option can trigger another upload. Require independent
   evidence that nothing was sent and explicit authority to retry.
3. For a confirmed bad deployment, recheck the selected prior version
   against current withdrawal and privacy requirements. With incident
   approval, use **Workers & Pages → dits-byronwade-com-origin → Deployments** and roll back
   to that verified version. Alternatively, from `apps/web` use the
   installed Wrangler command `node ../../node_modules/wrangler/bin/wrangler.js rollback $safeVersionId --config wrangler.jsonc --name dits-byronwade-com-origin`.
   Verify the origin name and **version ID** at the confirmation prompt.
   Never substitute a deployment ID, front-door version or automatic approval.
   A rollback is a new deployment that sends all traffic to that version.
   It does not undo external data changes. If it would restore withdrawn
   material, contain access and prepare a signed correction instead.
4. Validate the resulting domain, routes, static assets, public documents,
   receipts and absence of withdrawn data. Allow for cache propagation.
   Record the incident and rollback deployment separately without
   rewriting past receipts. Pair any restored register with its matching
   checkout. Reconcile pending operations before resuming. Keep scientific
   findings, negative results and prior decisions intact.
