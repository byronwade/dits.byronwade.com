# DITS research publication console

**Maturity:** Experimental

Use this private CLI to turn a registered investigation into an approved,
versioned website edition. The scientific record stays in the [research
system](../../../research/RECORDS.md). No command here starts the worker,
authorizes a research budget or calls a model. The [boundary decision](../../adr/0015-local-tools-and-publication.md)
and [integration record](../../testing/desktop-publication.md) describe the implementation.
Consult [release readiness](../../testing/release-readiness.md) and the
[production checklist](../production-release-checklist.md) before promotion.

## Install and inspect

Work from the repository root with full Git history, the pinned Python
3.12.10, system OpenSSH with `ssh-keygen -Y`, Node and npm. Use a clean
operator-controlled checkout. No Python package is required by the
publication CLI. Use the repository lockfile to install the website
dependencies. Browser acceptance also needs Playwright and a local browser.

```powershell
npm.cmd ci --ignore-scripts --no-fund --no-audit
python -B -m research.publication --help
python -B -m research.publication status
python -B -m research.publication history DITS-INV-0003
```

By default the private database, WAL and signing challenges live in
`research/.state/publication/`. Restrict that directory to the operator.
For a private volume, pass the same `--state C:\DitsPrivate\publisher`
before every action. Only the private research state directory and disposable
`target` are accepted inside this checkout. Do not store private keys there.
Keep the authoring application, evidence archives, private signers and the
public tree in separate access domains.

- `status` lists each edition, review, delivery targets, attempts, phase,
  errors, deployment IDs and receipts. A local delivery can mark an edition
  `published` in the preview catalog. Only a verified `production` receipt
  establishes a public URL. Local preview URLs expire at shutdown.
- `inspect DITS-INV-0003` shows the latest version and its revalidated
  sanitized report. `history DITS-INV-0003` includes all editions, decisions
  and receipts for the study, plus the shared journal and delivery attempts.
  A previously verified URL in history is a receipt, not a current availability
  guarantee. Check the latest production revision for withdrawals.
- `verify-source` compares the current generated file with the latest sealed
  catalog and rechecks the approval chain, evidence and report hashes.

## Reproduce the initial disclosure locally

The owner authorized sanitized reports and public manifests for 0001–0003,
including the negative finding and computational review limits. For 0004 the
only approved scientific content is the question and proposed status. There
is no report, experiment download or protocol for that question on the site.
The source index is pinned to `ce944297653a04d0357438d8707895e05bb59061`.
The first three decisions come from that record. They were computationally
reproduced with shared software and host, without independent human attestation.

```powershell
python -B -m research.publication bootstrap
python -B -m research.publication verify-source
python -B -m research.publication inspect DITS-INV-0003
python -B -m research.publication status
```

This once-only import checks all four projections against the precise
disclosure digests in `research/publication/authority.py`. It writes local
events first and queues a local preview. It rebuilds the same original
issuance timestamp on a fresh checkout. A repeated successful bootstrap
returns the existing revision. It cannot authorize an edit or contact the
live deployment service. Use `bootstrap --stage-only` to materialize
before a separate `drain`. On an already advanced catalog, restore the
corresponding private register from backup. Never replace a newer approved
record with this baseline.

The preview runs a Vite + TanStack Start production build, serves it on a
temporary loopback port, compares the served catalog, five indexes, stable
and versioned URLs, manifest bytes and negative lookups, then exits. No
persistent service is installed. To read the current site interactively, run
`npm.cmd --workspace apps/web run dev -- --hostname 127.0.0.1` and open
`http://127.0.0.1:3000/research`. Stop with Ctrl+C.

## Capture scientific events

The [assisted operator](assisted.md#publication-and-preservation) already
creates a private referral from an independent verification decision on
a supported historical investigation. Never use `bind` on that register.
The signed milestone is idempotent and eligible only for the existing
scientific and disclosure decisions. Any new scientific content still
requires reviewed Git evidence. Model text and private artifacts stay local.

All historical evidence and research execution controls remain in their
original locations. `sync` ingests the commit-indexed stream. On a future
**mutable and still disabled** local engine ledger, `bind` optionally adds a
small private table and transactional SQLite triggers. Never run it on an
archive or an enabled investigation. First back up the ledger and stop all
writers. Supply the exact path to the existing operational `research.sqlite`.

```powershell
python -B -m research.publication sync
python -B -m research.publication bind C:\DitsPrivate\engine\research.sqlite
python -B -m research.publication sync --ledger C:\DitsPrivate\engine\research.sqlite
```

Binding imports committed events once and records future matching events
in the same transaction. Rollbacks produce no signal. Repeated sync is
idempotent. The publication journal retains origin, source ID, type, time and
a digest, leaving raw details in the source. Registration, hypothesis,
experiment start, completion, failure, finding decisions, replay requests,
review references and contradictions come from the ledger or the index.
The index additionally supplies documented protocol approvals, independent
reproduction, review, correction, proposal and implementation events.
An ordinary replay or an external review reference alone cannot confer
independent verification.

Every round must already meet the [permanent record policy](../../../research/RECORDS.md).
Commit the approved small exports and append-only index records first.
The projector reads immutable Git objects and checks ancestry, artifact
length and SHA-256, original protocol, fixture, software pins, citation,
panel traces, fixed control, ratios, sensitivity bounds and recorded decision.
No new scientific simulation runs during publication. Schema 1 accepts
the registered DITS V1 byte-insertion method plus the narrow 0004 proposal.
A new method must get a reviewed allowlist and tests before publication.
Unrecognized input fails closed.

Progress is private by default. For a documented milestone in a supported
round, link the original round as a parent and set `round` to its exact ID,
`investigations` to the single study, and `disclosure` to `candidate`.
Only verified Git evidence under `docs/adr/`, `research/evidence/` or
`research/experiments/` is accepted. The permitted kind and status pairs
are defined in `records.milestones`. A corrected or additional milestone
enters the next signed version. The publication model includes only its
type, date and evidence pins. Internal free text and local locators remain
private. No unattended routine disclosure policy is enabled.

## Review, approve and publish a future edition

**Provision once, outside the worker account.** Assign separate people and
distinct Ed25519 public keys to `scientist` and `publisher`. Add a distinct
`release` key only at a site authorized for production promotion. Use the
operator's absolute path to a small JSON object with these role names and
bare `ssh-ed25519 …` public-key values, without comments. Check their
fingerprints out of band. The private keys stay with their owners. Nobody
who generated the claims should control the scientific signer. The server
verifies separate keys. An operator is responsible for validating the
different people and their independence. Protect the register and checkout
with OS access controls. A fresh database cannot be trusted to impersonate
a provisioned operator register.

```powershell
python -B -m research.publication trust C:\DitsPrivate\reviewers.json
```

Provisioning is immutable in this register. There is no in-place signer
replacement. For a key incident stop publication, preserve the register
and obtain independent recovery review before authorizing any new signing
policy. The pre-authorized bootstrap requires no new keys.

Set `$round` to the real ID in the committed index, such as the shape
`DITS-INV-NNNN-R01`. Use an exact source revision. Each of the following
commands is a separate operator action. Stop at any failure.

```powershell
$study = $round -replace '-R[0-9]{2}$',''
$source = git rev-parse HEAD
python -B -m research.publication stage $round --source $source
python -B -m research.publication inspect $study
python -B -m research.publication submit $study
python -B -m research.publication challenge review $study
```

`stage` creates a **private** edition. `submit` marks it **internal**.
The reviewer checks the candidate, source commit, proposed interpretation,
counterevidence, limits, predecessor and evidence. The challenge command
returns the exact bytes' filename in private state and their parsed fields.
Use the indicated file, without recoding its line endings. Each human signer
should read the challenge on their own trusted machine before signing.

```powershell
ssh-keygen -Y sign -f $signerKey -n dits-publication-v1 $challengeFile
```

Transfer the detached `.sig` file to the operator through a trusted channel.
The scientific reviewer's detached signature is `$reviewSignature`.
Obtain a different signature on the next challenge from the publisher,
who checks licensing, consent, privacy, permitted use and the exact text.

```powershell
python -B -m research.publication review $study $reviewSignature
python -B -m research.publication challenge approve $study
# The publisher signs this new challenge before the next command.
python -B -m research.publication approve $study $publicationSignature
python -B -m research.publication verify-source
python -B -m research.publication status
```

Scientific review moves an edition to **pending review** for disclosure.
It can validate a report of a negative or inconclusive result. Approval
atomically records **approved for publication**, seals a catalog and enqueues
its delivery. A successful build and local verification produce preview
receipts automatically. The process never sends generated prose to an AI
service. The only public input it writes is
`apps/web/src/lib/research/catalog.json`. All report pages, links, findings,
tables, chart data, metadata, roadmap, sitemap and timeline derive from it.
Inspect the diff and commit that exact artifact on an isolated branch.

## Corrections, rejections and withdrawal

| Action | Procedure |
| --- | --- |
| Reject a disclosure | Issue `challenge reject $study`, obtain the publisher's signature and run `reject $study $signature`. The rejected edition remains private and immutable. |
| Revise | Commit the successor evidence first. Run `revise $round --source $source --notice correction` or use `updated-evidence`. The console creates the next version. Repeat independent review and disclosure. Former public versions keep their dated URLs and a supersession notice. |
| Withdraw | Review `history $study`. Issue `challenge withdraw $study` against the last published edition. Obtain the publisher's signature and run `withdraw $study $signature`. A later private or rejected draft cannot block removal. A new tombstone replaces public bodies and retains citations. Prior downloads and version pages must return 404. Local results, approvals and receipts survive. |
| Retry | Fix the recorded cause first. Run `drain` after ordinary interruption, or `retry` to authorize a new bounded group after failure. Inspect `history`. |

Use the same `python -B -m research.publication` prefix for each action.
A withdrawal or correction reaches the production site only through the
separate release procedure below. Published copies, third-party caches and
Git history cannot be recalled. Treat a data disclosure as an incident
requiring independent containment and operator review.

## Production promotion and recovery

**No production action was authorized for the initial integration.** These
commands describe the future operator path. Obtain explicit authorization
for public release and the destination first. Verify a clean committed
checkout, preview receipt, passing integration checks, the current Worker
version and rollback access. The release signer verifies the exact Git
revision, catalog SHA-256, disclosure scope and destination. Use the existing
Cloudflare project and a scoped deployment environment. Never put credentials
in source, screenshots, CLI arguments, website files or reports.

The publication job pins `dist/server/wrangler.json` emitted by the Vite build
for dry-run and dispatch. It rejects any `.wrangler/deploy/config.json` redirect
that does not resolve strictly to `dist/server/wrangler.json`. The reviewed origin is `dits-byronwade-com`.
Keep the public gateway `dits-byronwade-com` and its private configuration
intact. No direct worker or preview URLs are authorized. Follow the
[origin, rollback and health checks](../production-release-checklist.md#prepare-production-without-sending)
before obtaining a signature. The 0.1.0 desktop key cannot authorize this job.

```powershell
python -B -m research.publication challenge promote latest
# After verification the independent release operator signs that file.
python -B -m research.publication promote $releaseSignature
```

The second command **can publish**. It validates the release signature,
rechecks committed inputs, builds the TanStack Start + Vite Worker and verifies
it using the local loopback Worker acceptance check before dispatch.
Only the deployment child receives explicit `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID`. The application verifies the exact approved catalog,
report markers, old and current URLs and downloaded manifests on
`https://dits.byronwade.com` before recording the production URL and Worker
version ID.

For operators using the default private register, the website's
`npm.cmd --workspace apps/web run deploy -- $releaseSignature` now enters
the same signed queue. Use an absolute signature file path. The former
direct `upload` shortcut was removed because it could send an unreviewed
Worker to the provider. Use the local Worker test for preflight. Keep
provider access limited to the release operator and turn off any external
auto-deployment that would bypass this register. The CLI cannot police
a separately invoked hosting tool or an external service.

The operator uses one local register on a filesystem that supports SQLite
and OS locks. A lock beside the private database serializes delivery across
checkouts. A second lock guards the website while a build is in progress.
A running dispatch also blocks reconciliation. After a process exits the OS
releases both locks. Finish the outstanding release before approving another.

Queue state is separate from immutable decisions. Three attempts use one-
and two-second backoff. A blocked job
exits nonzero and remains visible in `status` and `history`. A known
deployment ID resumes verification without uploading again. If the process
lost the receipt while dispatching, blind retry is blocked. Inspect the
provider's deployment history. The release signer must sign a fresh
challenge for that exact interrupted send.

```powershell
python -B -m research.publication challenge reconcile $deployment
python -B -m research.publication reconcile $deployment $receiptSignature
```

Use the confirmed Worker UUID for `$deployment`. Only after independently
confirming **no upload occurred**, the release operator can instead sign
`not-deployed`. That choice permits rebuilding and sending again. If
uncertain, leave the job blocked. Do not change the database by hand.

For rollback, stop delivery, preserve the failure and recover the last
known-safe Worker version through the existing operator account. Never
restore withdrawn material. Record the incident and follow with a signed
corrected edition. Preserve the release Git commit and local register
together. With all writers stopped, use SQLite's backup API into a new
protected file, verify `PRAGMA integrity_check` and store its checksum,
size, provenance and immutable ID alongside the archive. Back up the
outstanding detached decisions and custody records separately. Restore
to a fresh protected directory alongside the matching Git history,
inspect `status`, compare `verify-source` and reconcile uncertain dispatches
before resuming. The website cannot reconstruct private decisions.
