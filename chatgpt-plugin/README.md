# Dits for ChatGPT desktop 0.1.0

Use a local, trusted Dits repository on a local disk. This package includes the stdio MCP server and its JavaScript dependencies. It requires a trusted Node.js 20.9+ runtime on the desktop host and the native Dits CLI with the `--no-telemetry` option. For repository status and working or staged file comparisons the CLI must also list `--no-refresh` in `status --help` and `diff --help`. The adapter withholds these operations on older builds missing the safety flag. It leaves the file cache unchanged and reports damaged indexes without repairing them. No API key, HTTP service or account connection is required by Dits.

## Windows setup

1. Extract the ZIP into a new operator-owned directory. From a trusted Dits checkout build the CLI with `cargo install --locked --path apps/cli --root C:\Tools\Dits`. Verify `C:\Tools\Dits\bin\dits.exe --help` lists `--no-telemetry`. Keep the runtime, executable and configuration outside all enrolled repositories.
2. From the extracted package, use a terminal to grant a short label to each exact, trusted repository root. For example

   ```powershell
   node .\server\dist\dits-mcp.cjs setup "C:\Tools\Dits\bin\dits.exe" "film=C:\Projects\Film" "sound=C:\Projects\Sound"
   ```

   This creates `~/.config/dits/mcp.json` exclusively. On Windows `~` is the user profile. Protect it with your account permissions. It contains absolute paths, CLI digest and repository identities. Do not upload or commit it. For standalone use, the operator can set `DITS_MCP_CONFIG` to an absolute private file. Archive the old configuration privately before replacement. Recheck the binary and re-enroll after upgrades. Removing the file revokes future access. Restart the client after changes.
3. Load the extracted plugin through a supported local desktop marketplace. If you only need MCP, configure a local stdio client to launch `node` with an absolute path to `server/dist/dits-mcp.cjs`. Check available operations and select an enrolled label. An empty operation list means the pinned binary needs updating.
4. For optional reference creation, add `--allow-create-refs` immediately after `setup`. Use an interactive client that presents MCP form elicitation. Confirm only the displayed repository, name and exact commit. There is no shell, overwrite, checkout, deletion or arbitrary command tool. After an interruption check the refs before attempting another action.

Use ordinary local roots with a `.dits` directory. Redirected worktrees, links, special files, network paths and private metadata paths are outside this interface. Keep a backup. Enroll only repositories whose metadata, paths, history and statistics may be shared with the desktop client. The client may send results to its provider. Never grant access to confidential or untrusted content. Confirm the trustworthiness of the client, Node runtime, local executable and operating system. This server does not provide an OS sandbox or protect against a concurrent local attacker.
