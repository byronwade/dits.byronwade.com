# Human opinions, objections and later authority

**Current record.** No reviewer designated, no human opinion received,
no keys enrolled and no execution requested. This packet records twelve
AI-raised questions. No signature, implied consent or approval is supplied.
This is a record convention. The existing engine has no import command for
these forms. Keep completed copies in protected private storage.

## Assign people independently

| Role | Name field in the later custody dossier | Responsibility |
| --- | --- | --- |
| Originator | `author` | Disclose contributions, prior exposure and conflicts. Answer objections without editing evidence. |
| A | `reviewer` | Independent scientific disposition. Later `scientist` signs review or rejection of each exact subject. |
| B | `implementation_reviewer` | Independent implementation disposition. Later `implementer` may sign the implementation decision. |
| Data custodian | `custodian` | Controls evidence, embargo, individuals, dissent, rights and custody release. Separate public key. |
| Independent verifier | `verifier` | Reconstructs from sealed inputs, controls disclosure of first calculations, verifies or disputes each phase. |
| Operator | `operator` | Owns the bounded local invocation, emergency stop, monitoring and closeout. |
| Resource authority | Separate enrolled `finance` key | Reviews the local caps and zero spending. There is no seventh name slot in the schema. Keep the authority mapping privately. |

The six named roles must be distinct. Five separate enrollment public keys
and the custodian key are required. The recommended assignment also keeps
finance separate from the six named people. Verify actual ownership and
conflicts outside the software. Never give the operator an independent
signer's private key. No agent may sign or approve its own work.

## Preserve each first reading and decision

1. Custodian verifies the packet against the separately held digest and
   issues the applicable first-reading ZIP only. Log delivery, UTC, person,
   role, packet SHA-256, available primary materials and prior access.
   The [A form](opinion-a.pending.json) and [B form](opinion-b.pending.json)
   are inert. Create a new copy outside the sealed tree with a unique
   record ID. Preserve `candidate`, `registration` and `pins_sha256`.
   Hash the exact archived `pins.json` bytes, avoiding line-ending changes.
   Set `source_packet_sha256` to the hash of the intact first-reading ZIP.
   Leave `challenge_packet_sha256` and `predecessor_signed_record_sha256`
   null on this first opinion. Use lowercase hexadecimal throughout.
2. Complete `stage` as `first-reading`, ISO 8601 UTC ending Z, identity,
   conflicts, independence, competence, contacts, conflicts mitigation,
   prior knowledge and any AI use. Cite passages or source lines and
   digests. Cover all eight sections. Explain any outside your competence.
   Give a reasoned `approve`, `revise` or `reject` verdict. A missing,
   conflicted or conditional answer does not clear a gate. A recusal
   remains a separate signed event with no approval. Never sign a blank.
3. Verify and seal both first readings and their signatures before issuing
   the challenge packet. Use a fresh file with `stage` set to `disposition`.
   Keep the first ZIP hash, reference the exact signed JSON file's SHA-256
   without its detached signature, and bind the intact challenge ZIP hash.
   Preserve the detached signature digest separately. Populate
   `responses` with an issue ID, position, reason, action, responsible
   person, affected claims and evidence for every Q01–Q12. Explain
   out-of-scope items. Do not replace an initial opinion on disagreement.
4. Use an [issue event](issue.pending.json) for each new objection,
   requested correction, response, disagreement, recusal, closure or
   supersession. Use a unique event ID. Retain prior hashes and dissent.
   For each attachment record a relative locator, bytes, SHA-256, immutable
   ID, access, creator, provenance and source revision. Require a dated,
   signed reviewer response accepting or contesting the resolution.
   An author cannot close their own objection on the reviewer's behalf.
5. Keep each file, detached signature, verified public fingerprint, trust
   record, verification result, UTC and parent links under a unique
   protected record directory. Preserve an append-only local register on
   both verified stores. After actual review, the responsible custodian
   proposes a **new** linked event under the [permanent record
   policy](../../../../research/RECORDS.md). Record both favorable and
   adverse decisions. Keep private material out of Git. A later index
   commit must retain the exact reviewed candidate and cannot inherit
   its authority as a new execution revision.

## Detached signature instructions for independent opinions only

One option is [OpenSSH file signing and verification](https://man.openbsd.org/ssh-keygen.1).
Use a dedicated evidence namespace `dits-inv-0004-opinion`, separate from
both engine namespaces. A custodian verifies identity out of band and
independently provisions an allowed-signers file with one exact principal
and public key per authorized person. Do not trust a key asserted by the
opinion alone. Obtain any relevant revocation information offline.

**Future signer only, on their trusted device.** Set `$file` to a new
completed opinion or event path, and `$signerKey` to the local approved
signing method's key path. Preserve the exact bytes, including newlines.

```powershell
if (Test-Path -LiteralPath ($file + '.sig')) { throw 'Preserve prior signature' }
Get-FileHash -Algorithm SHA256 -LiteralPath $file
ssh-keygen -Y sign -n dits-inv-0004-opinion -f $signerKey $file
if ($LASTEXITCODE) { throw 'Opinion signature unavailable' }
```

**Future custodian only.** Set `$allowed` to the verified allowed-signers
path, `$principal` to the reviewer identity there and `$file` to the
unchanged received record. Use binary input to avoid PowerShell text
conversion. A cryptographic match is only one part of the identity check.

```powershell
@'
import pathlib, subprocess, sys
allow, identity, path = sys.argv[1:]
subprocess.run(["ssh-keygen", "-Y", "verify", "-f", allow, "-I", identity,
                "-n", "dits-inv-0004-opinion", "-s", path + ".sig"],
               input=pathlib.Path(path).read_bytes(), check=True)
'@ | python -B -I - $allowed $principal $file
if ($LASTEXITCODE) { throw 'Invalid or untrusted opinion' }
Get-FileHash -Algorithm SHA256 -LiteralPath $file, ($file + '.sig')
```

## What the engine accepts later

The [operator guide](../assisted.md#protected-intake-after-independent-review)
describes the actual fixed-format custody release and plan challenges.
Do not add fields to their schema. Link private decision and issue
digests in the substantive review text or signed custody evidence. Keep
the six name slots and eight ordered topics from
[registration.py lines 28–32 and 114–162](../../../../research/assisted/lab/registration.py#L28).
Copy no AI-generated paragraph as a human judgment.

- A scientific rejection may use `reject` on an eligible unreviewed
  engine subject. B has no negative implementation command. A request for
  revision or B's refusal stays signed in the review record. Withhold the
  corresponding affirmative engine action. Do not misstate a missing
  signature as consent or a refusal.
- A future approved custodian signs the exact release under `dits-custody-v1`.
  The engine requires separate subject-specific decisions under
  `dits-research-v1` in order `review → implementation → budget → execute`.
  The last enables policy and is prohibited during this review.
- A completed job needs `verify` or `dispute` over its actual evidence.
  A disagreement blocks successor approval. Keep both opinions even if
  a later review differs. See [control.py lines 216–255 and 269–356](../../../../research/assisted/control.py#L216).
  No signature is supplied or needed to inspect this packet.
