# Known limitations and unresolved work

**Maturity:** Experimental

## Mandatory release blockers

- The owner supplied organization and project IDs and confirmed credit
  eligibility for one GPT-5.4 mini verification. The API accepted both
  scope headers, returned the same organization label with and without
  them and echoed the project ID. The organization label differs from the
  supplied organization ID. The project administration and Costs endpoints
  returned HTTP 403. Project name and grant eligibility therefore rely on
  owner confirmation. Independent reconciliation of the metered amount
  requires the owner's isolated provider expense record.
- Standard GPT-5.4 was visible, with route selection tested offline. No owner
  confirmation of credit eligibility for that second route, grant expiration
  date or continuing research allowance was supplied. No further live call
  is authorized. Worker advice remains synthetic.

## Evidence boundaries

- A separate AI reviewer completed an [independent computational
  procedure](../../../research/evidence/independent-review.md). Both implementations
  depend on the same canonical library. No human attestation is claimed.
- Current automation selects from three DITS edits and one curated primary
  source. It cannot discover arbitrary new theories, validate new bibliographies
  or propose a reviewed protocol change without engineering work. The bounded
  worker never launches an open-ended research program.
- Private SQLite state assumes trusted local operators and filesystem ACLs.
  The cache and budgets apply to one database. There is no cross-host accounting,
  tamper-proof audit service or credential management integration. Clock changes
  can affect leases and budget periods. Use a reliable local UTC clock.
- A replay verifies the scientific outputs against a saved envelope. Checksums
  cannot prove the publisher or experimenter's identity. Preserve the checkout,
  locked dependencies and fixture. A changed PDF or source tree requires review.
  No compatibility guarantee exists for internal research state across revisions.

## Platform classification

At the preserved V1 tip `67a5d68c`, the Windows Unix-only symlink test,
missing FUSE development libraries, workspace formatting differences and
lint of generated OpenNext output were recorded as wider repository issues.
The V1 scoped core, formatting and Clippy checks passed at that revision.
The investigation worker depends on the core example and Python. It needs
neither a CLI server, FUSE nor a web build. Keep these wider checks visible
without treating them as additional engine release gates.

The integrated source changes that picture. Nightly formatting passed.
Lint of maintained web source passed with five warnings after excluding
generated adapter output. Workspace tests still hit the Unix import on
Windows. All-feature Clippy still requires FUSE. Scoped Clippy now flags
the upstream parity expression in `strided.rs`. The debug CLI overflows
the default Windows stack on help. The documentation check used a local
larger stack. See the [migration report](../../development/repository-integration.md)
for dependency, security and release-mode test results.

## Unexecuted DITS follow-up questions

The [standing research priorities](../../../RESEARCH.md#standing-priorities)
govern selection. These are candidate follow-ups to the existing study.

1. The separate-build review is complete. Generalization beyond the chosen
   seeds and file lengths remains unresolved.
2. Preregister a DITS-only suffix sensitivity study varying distance to fixed
   boundaries and final chunk lengths. Check when the tail explanation fails.
3. If justified, validate on a separately licensed, checksum-pinned media corpus.
   Measure actual repository growth separately from chunk reuse. Retain negative
   re-export and full-grade controls from the comparative benchmark history.

Keep this backlog unexecuted until reviewed. No V1.1 work or unlimited execution.
