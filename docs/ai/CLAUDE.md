# Coding assistant entry point

**Maturity:** Current

Start with [repository instructions](../../AGENTS.md) for the authority order,
maturity labels, change sequence and verification commands. Locate code with
the [repository map](../architecture/repository.md). Follow the
[contributor guide](../development/contributing.md) and any narrower directory
guidance, including [web rules](../../apps/web/AGENTS.md) for website work.

## Core implementation boundaries

| Area | Current responsibility |
|---|---|
| `apps/cli/src/core` | repository model, index, refs, commits |
| `apps/cli/src/store` | local objects and chunks |
| `apps/cli/src/mp4` | ISOBMFF/MP4 parsing and round-trip experiments |
| `apps/cli/src/facr` | experimental frame/photo representation |
| `apps/cli/src/proxy`, `segment`, `vfs` | experimental derived-media and access paths |
| `apps/cli/src/security` | local integrity/security-related behavior |
| `apps/cli/src/dependency`, `metadata`, `lifecycle` | asset metadata, graph, and lifecycle experiments |
| `apps/cli/src/p2p` | scaffolding only; no working peer transfer |
| `apps/cli/src/commands` | CLI handlers and presentation |

Keep storage identity, serialization, and verification rules in reusable library
code. Keep argument parsing and terminal presentation at the CLI boundary.

## Non-negotiable correctness rules

- Preserve exact source bytes unless a command explicitly creates a derived
  asset.
- Treat cryptographic identity and perceptual similarity as different concepts.
- Version persistent formats; use deterministic encodings where identifiers
  depend on bytes.
- Verify hashes and lengths on every untrusted read or import.
- Use atomic writes and ref updates; never expose partially written objects.
- Keep ingest bounded-memory for large inputs.
- Reject unsupported media layouts safely rather than guessing.
- Add golden fixtures and failure tests for format work.
- Never imply a placeholder command transfers or protects data.

Use the [research application guide](../../research/README.md) for offline
tests. Keep product work independent of research approvals, worker execution,
credentials and private state. Treat [archived plans](../archive/README.md)
as historical context.
