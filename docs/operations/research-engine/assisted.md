# Bounded AI assistance for DITS

**Maturity:** Experimental

Windows operator guide. Execution is initially disabled.

Use this checkout for the local dashboard and private assisted ledger.
The [original V1 guide](README.md) still governs archived jobs, its
simulation units and the consumed standalone check. The
[verification log](assisted-progress.md) distinguishes a mock from a live
provider result. No existing authorization transfers to this worker.

## Inspect now

Run PowerShell in the isolated integration checkout. Use the repository
root if your worktree is elsewhere. The first four commands work without
an API key, signing identity, listener or initialized database.

```powershell
Set-Location -LiteralPath 'C:\Dev\dits\.worktrees\dits-ai-research'
python -B -E -m research.assisted --help
python -B -E -m research.assisted investigations
python -B -E -m research.assisted status
python -B -E -m research.assisted usage
```

Use the pinned dependency tree from the root lockfile. On a fresh checkout
run `npm.cmd ci --ignore-scripts` with an approved dependency cache before
building. The private entry point is part of `apps/web`. It uses the DITS
components and runs separately from the public Next build. Start the
read-only console with one command from this checkout.

```powershell
npm.cmd --workspace apps/web run operator
```

This shortcut builds the operator assets each time. Press Ctrl+C to stop
the listener. If Windows asks whether to terminate the batch job, answer
`Y`. Closing a listener does not revoke job approvals. To build and start
separately, use the following commands.

```powershell
npm.cmd --workspace apps/web run operator:build
if ($LASTEXITCODE) { throw 'Operator build failed' }
python -B -E -m research.assisted serve
```

Enter a new random passphrase of 24–128 printable ASCII characters at the
hidden prompt. Never use a provider secret or signing key. Open
[the local console](http://127.0.0.1:8765/research/operator) in a trusted
browser and enter that temporary passphrase. Review the four registrations,
their protocols, hypotheses and archived results. Without an authority
register, the console uses an empty in-memory query-only ledger. The saved
V1 history is available through the original guide and its Git evidence.

The four tabs expose protocol, approvals, execution and evidence, and usage.
The selected job shows progress, last known stage, verified experimental units,
receipts, the evidence digest, independent decisions and pending referrals.
The signed plan and private evidence are sensitive. Never share screenshots
or run this interface on a remote host. Keep the dashboard away from
tunnels, reverse proxies, shared machines, browser extensions and public builds.
The public research site has **no launch or administration endpoint**.

The server binds only to `127.0.0.1`. Host and Origin must match the
listener. It serves three local assets and a bounded JSON interface. Login
issues one in-memory bearer session for 30 minutes. A new login replaces it.
Six bad attempts in five minutes temporarily lock login. Lock the console
before leaving. Closing the tab or listener does not cancel signed work.
Use the job controls or emergency command below.

## Operator custody

Use a trusted, clean, full Git checkout on an access-controlled local
volume. Use CPython 3.12.10, Git and system OpenSSH with `ssh-keygen -Y`.
Keep the workspace, binaries, Python installation, PATH, time source,
ledger and backup access under operating-system control. Avoid a shared
or synced directory. The trusted operator can change software and files
as the OS user. This design cannot constrain a malicious administrator.
No provider has shell access, client tools, the signing device or a DB handle.

Enroll once after independent authorities are designated. Each key belongs
to a different actual authority. The private signing devices stay off the
worker. Verify public fingerprints through a separate trusted channel.
For 0004, put five bare public values in a private JSON file. Each is
`ssh-ed25519`, a space and the base64 public part without a comment.
The exact keys are `scientist`, `implementer` (implementation reviewer),
`finance`, `operator` and `verifier`. A separate custodian signs the
offline dossier. The existing four-key enrollment without `implementer`
retains its non-adaptive scope. Enrollment is immutable. Preserve that
ledger and provision a separate, clean reviewed checkout for an offline
study if necessary. Never pool real keys. Software fixtures use temporary
signers with no authority over any investigation.

```powershell
$state = Join-Path $PWD 'research\.state\operator'
python -B -E -m research.assisted init C:\DitsPrivate\assisted-public-keys.json
if ($LASTEXITCODE) { throw 'Enrollment failed' }
python -B -E -m research.assisted status
```

`init` creates `research/.state/operator/assisted.sqlite` with an immutable
trust record and a random ledger ID. The database uses the existing V1
jobs, worker controls, events, leases and checkpoint tables. Its own
instance keeps the older V1 scheduler from taking a signed job. Never
point the old worker at this file. Use a single authoritative instance.
Do not copy active ledgers, reinitialize them, rotate away a hold or
change machines to reset a cap. Treat key loss or compromise as an incident.
Stop, preserve the register and require a separately reviewed recovery.
Use the existing publication register in `research/.state/publication/`.

After enrollment, start `python -B -E -m research.assisted serve --operate`
for signed decisions, offline controls and emergency stop. This still
forbids provider dispatch. Only after explicit authorization, add `--live`
to permit the Start, Resume and Recover buttons to run a provider plan.
A server start alone never launches work. No polling worker, auto-start or
automatic credit purchase exists. Use the CLI for creating a plan, offline
intake, private export and interrupted publication handoff.

## Scope and roles

Use `audit` for archived arithmetic and interpretation. Use `replicate`
only when explicitly authorized to recalculate the nine original pairs
with the V1 Rust probe. A repeat needs its own ID, rationale and review.
Permitted input rounds are `DITS-INV-0001-R01` through `DITS-INV-0003-R01`.
The fourth protocol has a separate offline path. It permits zero AI calls.
`smoke` receives only a fixed connectivity prompt.

| Role | Allowed evidence and responsibility |
| --- | --- |
| Literature | Read the pinned primary-source citation, hash, scope and protocol. Report literature gaps. No general web retrieval. |
| Mathematics | Review units, ratios, limiting cases and assumptions. |
| Design | Challenge pairing, controls and falsifier with the first two notes. Cannot alter the protocol. |
| Computation | Interpret the engine's verified local calculation. No model-generated replacement numbers. |
| Adversary | Read the design and computation notes. Look for counterexamples, confounding and dependence. |
| Verification | Critique the independent arithmetic and shared assumptions. Cannot attest, authorize or publish. |
| Writer | Draft a private report containing citations, adverse findings and caveats. |

Each role gets one call, one selected model, a limited context and at most
512 output tokens. The provider receives a restricted evidence projection
and only specified prior notes. Each output must be a bounded JSON note,
a concern flag and citations to supplied evidence keys. Generated text is
untrusted. It is never executed, promoted as proof or automatically sent to
the public site. The independent check uses exact fractions on the frozen
paired counts. A replication also revalidates trace recovery. The human
disposition remains separate. Keep the negative suffix verdict and photo
exception visible regardless of a model's interpretation.

## Private provider setup and ceilings

Provision only the chosen provider in the worker environment using a
trusted secret store. Never paste values in chat, CLI arguments, plan
files, Git or logs. Rotate any previously exposed credential first.
Leave desktop authentication alone. No model enumeration, login, count,
message or charge occurs when inspecting a scope or preparing a proposal.

* OpenAI needs `OPENAI_API_KEY`, `OPENAI_ORG_ID` and `OPENAI_PROJECT_ID`
  for the approved DITS-Research project. If the verified response label
  differs from the organization ID, pin that verified nonsecret label in
  `OPENAI_RESPONSE_ORGANIZATION`. Both replies must match the scope.
  The worker makes one [input count](https://developers.openai.com/api/reference/resources/responses/subresources/input_tokens/methods/count)
  and then one [Responses request](https://developers.openai.com/api/reference/resources/responses/methods/create)
  per role. Require explicit eligibility for a free count and standard
  processing. The count must be at most 8,192 and match returned input
  usage, including cached inputs. Storage is disabled on the request.
* Claude needs a dedicated workspace developer `ANTHROPIC_API_KEY`,
  `ANTHROPIC_ORG_ID` and `ANTHROPIC_WORKSPACE_ID`. The key determines the
  workspace. A local pin cannot independently prove its billing source.
  Confirm scope before authorizing. Require both returned
  [scope headers](https://platform.claude.com/docs/en/manage-claude/workspaces)
  for each [Messages response](https://platform.claude.com/docs/en/api/messages/create).
  The worker requests standard-only service, excludes cache creation and
  reserves the full [Haiku 4.5 input window](https://platform.claude.com/docs/en/models/haiku-4-5/overview)
  rather than treating a token estimate as a hard bound.

The permanent proposal includes the digest of the exact credential and
scope. Changing a key, project, provider, rate, role text or source revision
invalidates reuse. The worker uses fixed HTTPS destinations, bounded bodies,
no proxy routing, redirects, fallback providers, server tools or request
retries. A malformed or unverified receipt cannot release a reservation.
External provider retention policies still apply to content sent for processing.

These are the pinned standard USD rates per million tokens used by this
implementation. Compare against [OpenAI pricing](https://developers.openai.com/api/docs/pricing)
and [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
and the organization's actual contract before any signature. A higher
price, charge for counting, surcharge or ineligible grant requires stopping
before dispatch and a new reviewed plan or code change.

| Snapshot | Input | Cached input | Output | Maximum reservation per 512-token role |
| --- | ---: | ---: | ---: | ---: |
| gpt-5.4-mini-2026-03-17 | 0.75 | 0.075 | 4.50 | $0.008448 |
| gpt-5.4-2026-03-05 | 2.50 | 0.25 | 15.00 | $0.02816 |
| claude-haiku-4-5-20251001 | 1.00 | 0.10 | 5.00 | $0.20256 |

One USD is 1,000,000,000 integer nanodollars. The worst-case hold is
`maximum_input × full_rate + maximum_output × output_rate`. The worker
serializes reservations before sending. It enforces a per-request ceiling,
call count, per-study lifetime ceiling across retries and providers, rolling
24-hour daily ceiling and rolling 31-day global and role ceilings. All
amounts are positive and at most $160, preserving the $20 reserve within
the $180 envelope for this worker. A lower signed ceiling binds that plan.
A new plan needs its own signatures. The ledger cannot see other applications,
purchases, taxes, account balances or the separate historical provider check.
Finance must reduce available headroom for prior and outside spend and use
dedicated accounts with provider-side restrictions. No automatic overages.

## Proposed live test, awaiting explicit authorization

The recommended first test is **one OpenAI generation capped at $0.01**,
plus one explicitly free count. Exactly `Reply READY`, 64 output tokens
maximum, $0.006432 worst-case hold, one-hour authorization window, zero
research content, no retries. The independent Claude alternative needs
a separate decision with a $0.21 cap for a $0.20032 hold. A $0.10 limit
does not cover this conservative Claude reservation. These checks have
no inherited approval. Do not run both under one approval.

To inspect both independent offers now, without opening a ledger or
reading credentials, use these commands.

```powershell
python -B -E -m research.assisted check-plan openai --preview
python -B -E -m research.assisted check-plan anthropic --preview
```

After enrollment and private provisioning, this command prepares the
unsigned OpenAI proposal only. Use `anthropic` in both places for the
separate alternative. Neither command tests the live account.

```powershell
python -B -E -m research.assisted scope openai
if ($LASTEXITCODE) { throw 'Scope unavailable' }
$proposal = python -B -E -m research.assisted check-plan openai | ConvertFrom-Json
if ($LASTEXITCODE -or $proposal.approved -or $proposal.network) { throw 'Check proposal failed' }
$subject = $proposal.subject
python -B -E -m research.assisted inspect $subject
```

A future, independently requested scientific audit instead uses
`python -B -E -m research.assisted plan C:\DitsPrivate\plan.json`.
Capture its `subject`. The file loader accepts only an audit or replication.
Only `check-plan` creates a connectivity proposal. Require exactly these
JSON fields for the scientific plan.

| Field | Meaning |
| --- | --- |
| `mode` | `audit` or `replicate` |
| `round_id` | One completed registered round ID |
| `run` | Unique 4–70 character run ID, letters, digits, hyphen or underscore |
| `reason` | 12–200 characters explaining the new scientific need |
| `model` | A pinned snapshot from the table |
| `pin` | The digest returned by `scope` |
| `expires` | UTC Unix seconds, more than 60 seconds and no more than 24 hours ahead |
| `budget` | Exact keys `cycle`, `day`, `investigation`, `role`, `request` in integer nanodollars and `requests` from 1 to 7 |

Seven role requests are needed for a complete audit. A smaller allowance
suspends before the next unbudgeted call. For a permitted replication build
`cargo +1.97.1 build --frozen -p dits-core --example research_probe` first.
The selected environment is rechecked on each local pair. Never use this
path for the adaptive protocol.

## Sign a plan and run a single job

1. An independent scientist chooses `review` or `reject` after inspecting
   the plan, prior contradictions, source and protocol.
2. Only for an adaptive phase, the implementation reviewer chooses
   `implementation` after inspecting the pinned harness, checker,
   toolchain, recovery plan and contamination controls.
3. Finance chooses `budget` for the exact plan, ceiling, account and
   applicable eligibility. It must confirm no additional fees, overage
   or automatic purchases. Offline approval covers only local resources.
4. The operator chooses `execute` for that revision, scope and deadline.
   This grants permission to queue once. It starts nothing by itself.
5. After a scientific job completes, a separate verifier chooses `verify`
   or `dispute` against the actual evidence chain. A check-only job
   cannot be a scientific finding. Disputes or rejection block handoff.

For **one decision at a time**, use Approvals in the console, or use
this PowerShell sequence. Set `$action` to the actual decision for that
step. The signer must review the file's content and digest on their own
trusted device. Preserve its bytes and newline exactly.

```powershell
$action = 'review'
$challenge = python -B -E -m research.assisted challenge $subject $action | ConvertFrom-Json
if ($LASTEXITCODE) { throw 'Decision unavailable' }
$file = Join-Path $state $challenge.file
if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $challenge.sha256) { throw 'Challenge mismatch' }
```

Only on that signer's device, with `$signerKey` the private signing key
path there and `$file` the transferred challenge file, the authorized
signer runs the following command.

```powershell
ssh-keygen -Y sign -f $signerKey -n dits-research-v1 $file
```

Return only the detached signature alongside the original challenge on
the worker. Never transmit the private key. Repeat the procedure for
each distinct decision and authority.

```powershell
python -B -E -m research.assisted sign $subject $action ($file + '.sig')
if ($LASTEXITCODE) { throw 'Decision refused' }
python -B -E -m research.assisted status
```

**Stop here without explicit live authorization.** Only an authorized
operator may run the following for a signed provider plan. A smoke plan
performs exactly one bounded generation. An unsuccessful attempt is
never automatically repeated. A response verifies neither invoice
settlement nor remaining credits.

```powershell
$launch = python -B -E -m research.assisted start $subject | ConvertFrom-Json
if ($LASTEXITCODE) { throw 'No authorization to queue' }
$job = $launch.job
python -B -E -m research.assisted work $job --live --once
python -B -E -m research.assisted report $job
python -B -E -m research.assisted usage
```

`start` queues a plan exactly once. `work` consumes one named job only.
`--once` limits it to one stage. Omitting that flag permits the remaining
signed stages up to the finite plan limit. `--live` is mandatory for a
provider job and forbidden for 0004. A smoke approval is scoped to one
provider and one job in this ledger. The test expects a validated READY,
one receipt, one completed checkpoint and no referral. Otherwise stop and
review. Do not delete the hold or use another key.

## Monitor, stop and recover

For a running job, use a second terminal in the same checkout. Select its
numeric ID from `status`. These are independent controls, not a script.

| Intent | PowerShell |
| --- | --- |
| Monitor stages, units and approvals | `python -B -E -m research.assisted status` |
| Inspect private evidence and failures | `python -B -E -m research.assisted report $job` |
| List charges, reservations and unmatched items | `python -B -E -m research.assisted usage` |
| Pause | `python -B -E -m research.assisted pause $job` |
| Stop | `python -B -E -m research.assisted stop $job` |
| Requeue a permitted paused, stopped or suspended job | `python -B -E -m research.assisted resume $job` |
| Consume an authorized provider job after requeue or expired lease | `python -B -E -m research.assisted work $job --live --once` |
| Save a new private packet without replacing an existing file | `python -B -E -m research.assisted export $job (Join-Path $state "job-$job.json")` |
| Revoke all current assisted authorities | `python -B -E -m research.assisted emergency` |

After a crash, inspect the original job. If queued, use `work` directly.
For a running lease, wait for expiry and check for a surviving supervisor.
A valid response arriving during a pause or stop can close that paid step.
An ambiguous paid step stays blocked and must never be replayed. Preserve
the hold and reconcile it. A missing result requires a distinct, reviewed
follow-up if scientifically justified. No automatic rollover or emergency
restart occurs. Emergency invalidates the prior authorization epoch and
stops future dispatch. Already-sent traffic cannot be recalled. For a
suspected compromise also revoke provider credentials out of band.
This command controls only the assisted ledger. Stop any separate V1
worker with its own [emergency procedure](README.md#emergency-shutdown).

A verified receipt charges full uncached input, discounted cached input
and all billed output tokens at the signed prices. `committed` includes
unresolved worst-case holds. `billed` sums operator-reconciled provider
charges. `unmatched` includes unconfirmed or disputed items. Do not
substitute a calculated amount, approximate dashboard number or rounded
zero for provider evidence. Keep independent expense evidence protected.

For reconciliation, create a private JSON file with `step` (zero-based
integer), `amount` (exact nonnegative integer nanodollars) and `proof`
(SHA-256 of that item's independently retained billing evidence). The
operator must establish the mapping to the stored request digest. The
program verifies the finance signature, bound meter and uniqueness of
the proof reference. It cannot verify a billing export's authenticity.
Use a distinct retained proof per line. A signed mismatch freezes spending.

```powershell
$detail = 'C:\DitsPrivate\settlement.json'
$settle = python -B -E -m research.assisted challenge $subject settle --detail $detail | ConvertFrom-Json
if ($LASTEXITCODE) { throw 'Settlement unavailable' }
$file = Join-Path $state $settle.file
# Finance signs these exact bytes independently in the research namespace.
python -B -E -m research.assisted sign $subject settle ($file + '.sig') --detail $detail
python -B -E -m research.assisted usage
```

## Publication and preservation

The committed `verify` decision on an eligible completed 0001–0003 job
is the durable handoff record. It attempts to stage and submit a private
edition in the [existing publication register](publication.md). An absent
register, pending prior edition or interrupted handoff leaves a visible
referral. After restoring the approved destination, retry it once with
`python -B -E -m research.assisted refer $job`. The assessment digest
prevents duplicates. No signed finding is lost if publication fails.

Only a verified review milestone and the existing Git projection can
cross this boundary. A new scientific claim needs reviewed Git evidence.
Only the proposed question is authorized for 0004. No model text, prompts,
billing data, file paths, raw private outputs or signatures are published.
The publication scientist and publisher make two further independent
decisions before preview generation. Production requires separate release
authorization. Never push this candidate over the migrated website.

Preserve exact Git revisions, the protected operator and publication stores,
all approved source packets and toolchains, and both copies of offline
artifacts. Quiesce writers and use consistent SQLite backups including
committed WAL state. Never reopen a stale copy with live credentials. Check
`PRAGMA quick_check`, counts, SHA-256, evidence chains, saved authorities
and unsettled receipts on an isolated restore before recovery. A job export
is a review packet. It does not replace a complete backup. Follow the
[permanent record policy](../../../research/RECORDS.md) for new records,
immutable revisions, negative findings and independent review.

## DITS-INV-0004 offline preparation

Read the [software verification record](0004-execution.md),
[execution checklist](investigation-0004-checklist.md) and
[eight engineering responses](investigation-0004-review.md). No phase
has been approved or run. There is no model-assisted alteration of this
protocol. Use the pinned Python build with zlib 1.3.1, an approved offline
wheelhouse, cached Rust dependencies and a dedicated host. Use a new venv
outside tracked files. Skip creation if already provisioned.

```powershell
python -m venv research\.state\lab-env
$python = (Resolve-Path research\.state\lab-env\Scripts\python.exe).Path
& $python -I -m pip install --no-index --find-links C:\DitsPrivate\wheels -r research\assisted\requirements-lab.txt
if ($LASTEXITCODE) { throw 'Pinned dependencies unavailable' }
cargo +1.97.1 build --release --frozen --no-default-features -p dits-core --example adaptive_probe --example research_probe
if ($LASTEXITCODE) { throw 'Probe build failed' }
& $python -B -E -m research.assisted preflight
& $python -B -E -m research.assisted dossier inventory
```

`preflight` checks the six Git objects, pinned sources, prior rejection,
catalog identities, runtime versions and protocol arithmetic. It prints
`missing` for any unbuilt probe. `dossier inventory` prints an **unsigned
pending template**. Both can be run before enrollment. They make no
draw, fitting pass, numerical measurement, billed call or experiment.
The signed decision must bind the final clean Git revision. Require
trusted local storage, a separate protected backup volume, host resource
limits and enforced network isolation for the scientific process.

### Protected intake after independent review

Use `$state` from enrollment. Provision `$state\adaptive` and
`$state\intake` as private directories and set `DITS_RESEARCH_BACKUP`
to an existing protected directory on a different volume outside the
repository. Allocate independent backup capacity. Check recovery before
accepting a release. Prepare these files inside `intake` without symlinks,
hard links, secrets or edits to historical evidence.

| Input | Required contents |
| --- | --- |
| `media\` | The eight exact names, lengths and hashes in `preflight` and the [catalog](../../../benchmarks/media/public-inputs.json). Confirm licenses and provenance. |
| `publisher.html` and `paper.pdf` | Original retained USENIX page and paper bytes matching the pinned digests. |
| `source.bundle` | Run `git bundle create (Join-Path $state 'intake\source.bundle') HEAD` only at the exact reviewed commit and only if absent. Intake restores it into an empty bare repository and verifies objects offline. |
| `prior.json` | A JSON object with `coverage`, `sources` and `files`. Record coverage limitations. Each extra file needs `sha256` and `provenance`, with exact bytes at `prior\<sha256>`. The original V1 pairs are screened separately. |
| `lineage.json` | Object with `unresolved` as an empty array and `adjudicated` keyed by each resolved inventory flag. Only a substantiated `separate-lineage` finding releases a flagged pair. Otherwise stop. |
| `access.json` | Exact `phase` and `predecessor` from the dossier, `disclosure` set to `none` and a nonempty `events` custody log. Record roles, access, times and applicable blinding. |
| `custody.json` | Complete the current dossier. Keep all pins unchanged. Bind the preceding files by SHA-256, the six distinct names (author, reviewer, implementation reviewer, custodian, verifier and operator), eight substantive review entries, rights, backup, tool and host checks, dissent and disposition. Use UTC timestamps ending in Z and `expires` in Unix seconds within 36 hours. Use a unique `record_id`. The `excluded-` prefix is reserved for software tests. A pending or negative disposition cannot run. |
| `custody.json.sig` | Detached signature by the authorized independent custodian on the exact bytes, using `ssh-keygen -Y sign -f $custodianKey -n dits-custody-v1 $file` on their signing device. The dossier contains only the custodian's bare public key. |

Do not edit a signed packet. Preserve each version separately. Review
the custodian's public fingerprint and role separation out of band before
any scientific signature. The software checks unique public keys and
names, not personal identity, conflicts or the truth of a human statement.
Archive changed, rejected and dissenting dispositions as linked records
under the permanent record policy. Do not silently replace the draft.

### Only after independent authorization

Use the same pinned interpreter and checkout for every step. Prepare one
phase with `& $python -B -E -m research.assisted phase (Join-Path $state 'intake\custody.json')`.
This validates and mirrors intake and proposes a plan. Inspect the returned
subject. Apply `review`, `implementation`, `budget` and `execute` in
order for that exact subject. A new phase requires a new packet and decisions.
The financial decision is for zero API usage and bounded local resources.

```powershell
# Restricted to a separately approved phase with signed custody.
$plan = & $python -B -E -m research.assisted inspect $subject | ConvertFrom-Json
if ($LASTEXITCODE -or $plan.mode -ne 'adaptive') { throw 'Wrong phase' }
$launch = & $python -B -E -m research.assisted start $subject | ConvertFrom-Json
if ($LASTEXITCODE) { throw 'Queue refused the phase' }
$job = $launch.job
& $python -B -E -m research.assisted run-phase $plan.run
& $python -B -E -m research.assisted report $job
```

One invocation supervises one signed phase. Inspect the sealed outcome
and use a verifier's signed `verify` or `dispute` decision. There is no
automatic successor. The order is inventory, controls, development,
prediction-lock, test, transfer, tail, timing, verification, replication
and adjudication. The next dossier requires independent acceptance of
every predecessor. Preserve complete dispositions and linked manifests.

A transient interruption before test access can permit one linked retry
within the original authority and residual ceilings. Recover the same
job only. Check for unsealed attempts and review all intervention events.
A lost lease must be accounted for before a retry. Never use a new run to
repeat a test or change thresholds. A permanent fault, expired approval,
uncertain custody or a late interruption requires quarantine and review.
No command can turn an offline phase into an approved publication.

Use the authenticated dashboard's **Offline phases** section or
`& $python -B -E -m research.assisted status` to find sealed attempt IDs,
counts, resource charges and outcome hashes. With the protected copies
mounted and the same checkout, verify a receipt without running a worker.

```powershell
$attempt = Read-Host 'Sealed attempt ID'
& $python -B -E -m research.assisted verify-attempt $attempt
if ($LASTEXITCODE) { throw 'Quarantine receipt and inspect both copies' }
```

If the supervisor disappeared with an open attempt and authority is
still valid, recover the same job. Its first invocation seals the lapse.
Inspect the resulting manifest before any eligible resume. Never retry
a disclosed panel. If authority has expired, confirm the worker is gone,
wait at least 90 seconds after both deadlines and use
`& $python -B -E -m research.assisted seal-interruption $attempt`
with the **open** attempt ID. This writes a terminal, non-retryable record.
Review it with `verify-attempt`. A refused close requires investigation,
never deletion, editing or a replacement attempt.
