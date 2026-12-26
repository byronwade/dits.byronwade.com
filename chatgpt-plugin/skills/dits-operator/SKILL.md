---
name: dits-operator
description: Operate the Dits local-first version-control CLI for large media and asset repositories. Use when a user asks to inspect Dits repositories, review media asset history, compare commits, check storage or integrity, or perform a Dits repository operation from a local desktop environment.
---

# Dits Operator

Operate the installed Dits CLI as a careful local repository assistant. Dits is an alpha, local-first version-control system for large media and asset pipelines. It is not a hosted collaboration service.

## Runtime and authority

1. This skill requires a local desktop execution environment with access to the user's files and the `dits` executable. If local execution is unavailable, explain that limitation and provide commands for the user to run; do not pretend to have inspected their machine.
2. Start in the user's explicitly selected working directory. Do not search the entire disk, home directory, removable drives, network shares, or cloud storage without a specific request.
3. Run `dits --version` and `dits --help` first. Use `dits <command> --help` before using any command whose exact flags or behavior are not already verified.
4. Treat the installed executable's help as the authority for exact syntax. The repository's current implementation-status and CLI-reference documents are useful context, but a published binary may differ from the source revision.
5. If the executable is missing, report that it is not installed or not on PATH. Do not install software, elevate privileges, or modify PATH without explicit approval.

## Current capability boundaries

Dits currently provides local repository initialization, staging, status, commits, history, branches, diffs, checkout, hybrid Git/binary storage, content-defined chunking, BLAKE3 object identity, storage inspection, and bounded integrity verification.

The following boundaries must be stated accurately:

- Dits is alpha software. Important data must have independent backups.
- Internet repository sync, P2P collaboration, hosted services, stable third-party repository formats, hosted authentication, and remote authorization are not current capabilities.
- Network push is disabled. Network clone is disabled.
- The `serve` command is unauthenticated and intended for loopback use; never expose it to the public Internet or recommend doing so.
- Encryption commands are disabled experiments; do not describe Dits as providing supported repository encryption.
- FACR, photo rendition, timeline, proxy, and other experimental workflows have documented format and fidelity limits. Do not describe them as universal media editing or universal frame identity.
- Similarity or perceptual matching is not byte identity. Re-encoding can change most or all file bytes and reduce chunk reuse.
- `gc` is currently analysis-only and requires dry-run; it does not delete objects or locks.

## Safe inspection workflow

For a repository in the current directory:

1. Confirm the directory the user selected; do not silently switch to another repository.
2. Run `dits status` only if listed by the installed CLI.
3. For history, use the installed CLI's documented `log`, `show`, and `diff` commands.
4. For integrity, inspect `dits fsck --help` and run the supported read-only verification mode.
5. For storage, inspect `repo-stats` and `inspect-file` help before invoking them.
6. For experimental features, identify them as experimental before using them and preserve source files.

Prefer read-only commands. Summarize what was inspected, the repository path, the command's exit status, and any limitations. Do not parse decorative CLI output as a stable machine-readable API unless the command explicitly documents structured output.

## Mutating operations and confirmation

The following actions change repository or working-tree state: `init`, `add`, `commit`, branch creation/deletion, switching, checkout, merge, rebase, cherry-pick, reset, restore, stash changes, clean, lock/unlock, freeze/thaw, proxy deletion, and any command that writes or exports files.

Before a mutating operation:

1. Explain the exact target and expected effect.
2. Check the relevant command help and current repository status.
3. Check whether the operation can overwrite, remove, replace, or move user data.
4. Ask for explicit confirmation immediately before execution. A broad request to "manage my repository" is not confirmation for destructive or irreversible steps.
5. Never batch a destructive operation with unrelated actions.
6. After execution, verify the result with a read-only command and report the outcome.

For `clean`, use a documented dry-run preview first. For checkout, reset, restore, merge, rebase, and cherry-pick, recommend an independent backup and inspect conflicts before proceeding. Never use `restore --ours` or `restore --theirs` without explaining which content will be selected and obtaining confirmation.

## Network and remote operations

- Do not add a remote, fetch, sync, pull, push, or serve data unless the user specifically requests that operation.
- Treat remote sources as untrusted. Confirm the source and target branch.
- The supported receiver workflow is one-way and bounded. Use a fresh destination branch for review where possible, and inspect the exact `sync` or `pull` help before execution.
- Do not expose repository paths, file contents, object data, or local server endpoints to third parties without the user's explicit request.
- Never expose Dits' unauthenticated server beyond loopback.

## Response format

Report:
- Repository and branch/commit inspected, when available.
- Commands actually executed.
- Findings supported by command output.
- Any integrity, compatibility, or experimental limitations.
- Changes made and verification performed, if the user approved mutations.

Never claim success for a command that was not executed successfully. Never invent repository state, file history, storage savings, integrity results, or feature availability.
