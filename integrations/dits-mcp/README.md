# Dits local MCP server 0.1.0

**Maturity:** Experimental

The optional server uses the [MCP TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/v2/)
over [stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio).
A desktop client launches one local Node process. No HTTP listener, daemon,
shell interface, AI account, research access or remote connection is required.
The Dits CLI and core have no dependency on this package.

## Install on Windows

Use disposable data or independent backups. Work from a trusted checkout of
the integration revision. Run commands from the root unless stated otherwise.
Use Node 20.9 or newer, npm, Python 3.12 and the Rust MSVC toolchain.
Install the CLI into a fresh directory you control.

```powershell
cargo install --locked --path apps/cli --root C:\Tools\Dits
& C:\Tools\Dits\bin\dits.exe --help
```

Check for `--no-telemetry`. Run `dits status --help` and `dits diff --help`
to confirm `--no-refresh`. This flag prevents optional file cache writes
and status index repair. The version string alone cannot distinguish an
older build. A JavaScript launcher, command shim or untrusted executable is
unsuitable. Skip the build if you have the compatible native executable.

Extract `dits-mcp-0.1.0.zip` into `C:\Tools\DitsMCP` or build from source with
`npm.cmd --prefix integrations/dits-mcp ci --ignore-scripts` followed by
`npm.cmd --prefix integrations/dits-mcp run build`. For a source build
substitute `integrations\dits-mcp\dist\dits-mcp.cjs` below. The desktop plugin
includes the same bundle. Install only one copy in a given client.

1. Choose short labels for one to sixteen existing, non-overlapping local
   roots on a trusted disk. Keep configuration, Node, the adapter and native
   binary outside them. Directories must have a regular `.dits` directory,
   index and refs. Exclude mapped drives, linked worktrees, network roots,
   sync placeholders, redirected stores and repositories open to other writers.
2. Register the roots in a trusted terminal, outside any model session.

   ```powershell
   node C:\Tools\DitsMCP\server\dist\dits-mcp.cjs setup "C:\Tools\Dits\bin\dits.exe" "film=C:\Projects\Film" "audio=C:\Projects\Audio"
   ```

   The one-time setup refuses to replace an existing configuration. It records
   native executable SHA-256 and filesystem identities. Protect the default
   `$HOME\.config\dits\mcp.json` with user-only permissions. An operator may
   set `DITS_MCP_CONFIG` to one local absolute file in both terminal and host.
   Keep this file private. To revoke, stop the client and move the grant file
   into protected storage. Re-enroll only after verifying the new paths and
   binary independently. Never accept a grant or CLI from the repository.
3. Configure the desktop host to use its native stdio launcher. For clients
   accepting an `mcpServers` object, adapt the verified absolute Node path.

   ```json
   {
     "mcpServers": {
       "dits": {
         "type": "stdio",
         "command": "C:\\Program Files\\nodejs\\node.exe",
         "args": ["C:\\Tools\\DitsMCP\\server\\dist\\dits-mcp.cjs"],
         "cwd": "C:\\Tools\\DitsMCP"
       }
     }
   }
   ```

4. Start with `dits_capabilities` and `dits_repositories`. Select an available
   grant using `dits_select_repository` with `{"repository":"film"}`. Every
   subsequent command takes the label again. No mutable working directory
   or filesystem search selects a repository.

## What the adapter can do

Consult the negotiated tool schemas, the returned operation set and
[implementation status](../../docs/STATUS.md). Discovery checks the pinned
binary and probes help flags. Advertised operations can differ on older
installations. Each adapter invokes a fixed subcommand and arguments with
`--no-telemetry`. There is no passthrough. If a CLI lacks `--no-refresh`
on a command, the matching status or file comparison tool is unavailable.
An unreadable index fails inspection. Keep the original files for local
diagnosis before using an ordinary CLI command that can recover the index.

| Tool after `dits_` | Native operation | Bounds |
| --- | --- | --- |
| `status` | `status --no-refresh` | Staged and working tree summary without index repair |
| `history`, `file_history` | `log --oneline --limit` | 1–50 entries, optional specific recorded file |
| `branches`, `tags` | `branch`, `tag` | Ref listings |
| `compare` | `diff --commit FROM..TO` | Optional path, changed files and line counts |
| `file_diff` | `diff --no-refresh` with optional `--staged` | Index or working comparison, no text patch |
| `storage` | `repo-stats --source` | Snapshot payload, excludes filesystem overhead |
| `chunks` | `inspect-file --source --chunks` | Recorded chunk metadata, some paths have none |
| `compare_asset` | `inspect-file --source --compare` | Missing payload relative to an earlier revision |
| `media` | `inspect` | Existing local MP4 structure, no general decoding |
| `integrity` | `fsck` | Current CLI coverage, no certification of every Git object |
| `create_branch`, `create_tag` | `branch NAME HASH`, `tag NAME HASH` | One new reference at committed HEAD |

Paths are forward-slash relative asset names. Hidden paths, parent traversal,
device names, special files, metadata redirection, hard links, symlinks and
common secret-file names are rejected. Scope the request to one small file.
The server allows up to four concurrent child processes, 30 seconds and
256 KiB of combined output per process, and 150,000 entries per inspection.
Use the trusted CLI directly outside the assistant for larger operations.
Stdio EOF and cancellation abort outstanding child processes.

## Optional writes and trust

Setup defaults to read-only. To opt in, place `--allow-create-refs` immediately
after `setup` in a new enrollment. A capable host must present a new form
showing the operation, label, reference and exact commit. Eight challenges
may be pending. A challenge expires after 90 seconds and is consumed once.
Decline, missing elicitation or changed target closes the attempt. No force,
delete, checkout, sync or server command exists. After interruption inspect
refs before deciding whether a fresh attempt is needed.

Only use a trusted interactive client that asks the person and accurately
relays their answer. The server cannot authenticate the person behind a
client response. Use read-only grants if that guarantee is unavailable.
The process is a policy boundary within the operator account. Local
administrators, concurrent filesystem replacement and hostile clients remain
outside its protection. Tool results can reveal file names, commit subjects
and sensitive metadata to a host and its provider. Treat them as untrusted
data and never enroll confidential repositories. Pattern checks cannot
guarantee arbitrary text is free of secrets.

[Packaging and tests](../../chatgpt-plugin/PACKAGING.md) cover the bundle,
clean installation and optional reference creation. No distribution decision
or public plugin approval is implied.
