# Known limitations and unresolved work

**Maturity:** Experimental

## Mandatory release blockers

- No verified organization, project binding, eligible models or services,
  credits, live usage reporting, approved financial limits or paid integration.
  Offline fixture advice has no scientific authority. No provider transport,
  production billing reconciliation or live planning and review has been tested.
- Independent scientific review remains outstanding. A second calculation or
  matching replay shares assumptions and solver code. Operator-supplied review
  hashes are references only. The application does not authenticate reviewers.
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

## Verification constraints

On Windows the repository-wide Rust test build fails at the existing Unix-only
symlink import in apps/cli/src/store/remote_server.rs. All-feature workspace
Clippy requires unavailable FUSE development libraries. Nightly workspace
formatting reports pre-existing CLI differences. The default Windows debug CLI
overflowed its stack during --help. The documentation test used a local binary
linked with a larger stack. Full web lint includes generated .open-next files.
No platform, CLI or web changes were made to conceal these results.

## Initial scientific roadmap

1. Independently review the recorded study and repeat it on a separate build.
   In particular, challenge seed independence and the file-length selection.
2. Preregister a DITS-only suffix sensitivity study varying distance to fixed
   boundaries and final chunk lengths. Check when the tail explanation fails.
3. If justified, validate on a separately licensed, checksum-pinned media corpus.
   Measure actual repository growth separately from chunk reuse. Retain negative
   re-export and full-grade controls from the comparative benchmark history.

Keep this backlog unexecuted until reviewed. No V1.1 work or unlimited execution.
