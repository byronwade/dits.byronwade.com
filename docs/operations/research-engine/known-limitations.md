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

None of the four pre-existing checks below is a mandatory engine release
gate. The investigation runtime uses dits-core directly with a Python
worker. It has no CLI server, FUSE, Next.js or generated web dependency.
The scoped core tests, formatting, Clippy, standalone worker, release
benchmarks and separate review build passed. Keep the wider failures visible
as platform and repository maintenance issues. Do not infer a clean workspace
or general Windows CLI support from the scoped results.

On Windows the repository-wide Rust test build fails at the existing Unix-only
symlink import in apps/cli/src/store/remote_server.rs. All-feature workspace
Clippy requires unavailable FUSE development libraries. Nightly workspace
formatting reports pre-existing CLI differences. The default Windows debug CLI
overflowed its stack during --help. The documentation test used a local binary
linked with a larger stack. Full web lint includes generated .open-next files.
No platform, CLI or web changes were made to conceal these results.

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
