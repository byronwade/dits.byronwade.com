# Troubleshooting the local CLI

**Maturity:** Current

Check [status](../STATUS.md) and inspect the installed executable with
`dits --version`, `dits --help` and `dits <command> --help`. Published binaries
can predate the experimental commands available in source. This guide replaces
the former FAQ and common issues pages. Retired hosted, network, authentication,
cache and deployment procedures do not apply to a local repository.

## Expected behavior

- Copy a repository with a local filesystem clone. Network clone, network
  `push`, standalone `fetch` and P2P transfer are unavailable.
- On compatible source builds, experimental `sync` and `pull` receive one
  branch by fast-forward from a trusted local or HTTP(S) source. `push` takes
  a local destination only. Check ancestry, source versions and
  [receiver limits](../adr/0007-receiver-driven-sync.md) before retrying.
- `dits serve` is unauthenticated. Keep the default loopback address unless
  on a trusted or isolated network. Never expose it publicly.
- Destructive garbage collection is disabled. `dits gc --dry-run` reports candidates.
- Repository encryption setup and login fail closed. Check [security
  guidance](../security/security-privacy.md) before handling a legacy keystore.
- Check [installation status](../STATUS.md#installation-status) for the binary
  targets actually included in each npm artifact.

## Local diagnosis

Run `dits status` and `dits fsck`. Preserve a copy of the repository before
manual repair. Report reproducible defects through the project issue tracker.
Follow [SECURITY.md](../../SECURITY.md) for security reports.
[Research recovery](research-engine/README.md#recovery-and-reproduction)
applies only to the separate worker and its private state.
