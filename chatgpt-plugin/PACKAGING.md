# Package and install Dits for ChatGPT desktop 0.1.0

**Maturity:** Experimental

This is a desktop-only candidate with a bundled local MCP server and one
operator skill. Start with the [Windows setup](README.md) and the
[grant and trust model](../integrations/dits-mcp/README.md). Keep credentials
and repository contents outside the distribution. Use the local executor in
a supported desktop thread.

## Rebuild from a clean checkout

Use PowerShell, a supported Node installation, Python 3.12 and the Rust MSVC
toolchain. The integration has a separate npm lock. Use an empty installation
prefix and retain the original ZIP if you are comparing releases.

```powershell
python -m venv target/plugin-verify
$py = (Resolve-Path target/plugin-verify/Scripts/python.exe).Path
& $py -m pip install jsonschema==4.23.0 PyYAML==6.0.1
npm.cmd --prefix integrations/dits-mcp ci --ignore-scripts --no-fund --no-audit
npm.cmd --prefix integrations/dits-mcp run build
& $py -B scripts/validate_plugin.py
& $py -B scripts/package_chatgpt_plugin.py
& $py -B scripts/validate_plugin.py --zip dist/dits-chatgpt-plugin.zip
& $py -B scripts/test_plugin_packaging.py -v
& $py -B -E scripts/test_desktop_prompts.py -v
cargo install --locked --path apps/cli --root target/desktop-cli --bin dits
$env:DITS_TEST_CLI = (Resolve-Path target/desktop-cli/bin/dits.exe).Path
npm.cmd --prefix integrations/dits-mcp test
Get-FileHash dist/dits-chatgpt-plugin.zip,dist/dits-mcp-0.1.0.zip
```

Stop on any failed command. The SDK tests use `rustc`, Node and `python` from
the operator's PATH. They extract a fresh ZIP and use disposable Dits roots.
No model or API credential is necessary.

On Windows, the following integration test uses the installed ChatGPT
app's bundled plugin host. It creates its own temporary profile and
marketplace, installs the candidate, checks registration and discovery,
runs the native CLI through the host and removes the temporary profile.
The signed-in profile is left alone.

```powershell
$app = Get-AppxPackage -Name OpenAI.Codex
$hostExe = Join-Path $app.InstallLocation 'app/resources/codex.exe'
& $py -B scripts/test_desktop_plugin.py $hostExe $env:DITS_TEST_CLI
```

## Signed-in Windows host acceptance

Keep the read-only check above as a separate control. Use a native install
outside the repositories. Cargo can hard-link the executable in its build
directory. Enrollment rejects hard links. Use `cargo install` as above or
copy the exact release executable to a new empty installation directory,
compare the SHA-256 values, then enroll the single-link copy.

With the operator present and already signed in to the Windows desktop app,
run from the repository root in the same terminal as the previous steps.
Select that app's actual profile. The example uses the default profile.
Never copy an authentication file or provide a key to the script.

```powershell
$desktopProfile = Join-Path $HOME '.codex'
& $py -B -E scripts/test_desktop_interactive.py $hostExe $env:DITS_TEST_CLI --profile $desktopProfile --read-only
if ($LASTEXITCODE) { throw 'Signed-in read checks failed' }
& $py -B -E scripts/test_desktop_interactive.py $hostExe $env:DITS_TEST_CLI --profile $desktopProfile
if ($LASTEXITCODE) { throw 'Signed-in operator check incomplete' }
```

The second command temporarily disables classic Windows console QuickEdit
to keep mouse selection from freezing the test. It restores the original
input mode on exit. It waits up to ten minutes for Enter before opening a
temporary installation. It creates two disposable repositories, enables
reference creation only for this test and relays native host confirmation
forms to the terminal. Inspect the repository, action, name and full commit
on each form. Exercise one `accept` and one `decline` within 90 seconds of
each prompt. Input queued before a form appears, a blank answer or
inactivity through the 90-second deadline cancels the check. A failed,
expired or interrupted prompt requires inspection before a new run. Never automate the human
response. No checkout, model turn, directory upload or persistent plugin
installation is involved.

The driver verifies the installed files against the ZIP, stages a unique
temporary cache entry, selects ChatGPT login for this process and disables
unrelated configured integrations there. It checks for a registered skill,
17 tools, correct repository selection, safe errors and unchanged reads.
A successful edit requires a matching on-disk ref and a fresh MCP listing.
A decline must leave the fixture unchanged. Check for the final cleanup
message and exit zero. The host can contact its normal account service.
Record the host version and outcomes without recording account data.
This checks the desktop host protocol. The visible app's installation
flow and conversation presentation require a separate UI check.

## Archive contract

The plugin ZIP has these eight regular members at the stated paths.

```text
LICENSE
LICENSE-MIT
README.md
mcp.json
plugin.json
server/dist/THIRD_PARTY.txt
server/dist/dits-mcp.cjs
skills/dits-operator/SKILL.md
```

The standalone MCP ZIP contains the same bundle, third-party notices,
licenses and README. It omits both manifests and the desktop skill. Node and
a trusted native Dits binary are operator prerequisites. The bundle includes
the server's JavaScript dependencies. Never upload an entire checkout, a
personal grant file, the research catalog, build caches or a native binary
as the plugin ZIP.

`scripts/plugin-schemas` pins the [portable plugin schema](https://agent-plugins.org/schemas/1.0.0/plugin.schema.json)
and [MCP schema](https://agent-plugins.org/schemas/1.0.0/mcp.schema.json)
for offline validation. The build stamp binds normalized source bytes, the
lockfile, bundle and notices. Preflight checks manifest fields, desktop-only
execution, exact stdio launch, skill frontmatter and the release allowlist.
The packager normalizes order, timestamps, modes and line endings. It checks
every archive member against the approved bytes before replacing the local
build output. Rebuilding the same checkout without a dependency change is
the supported way to refresh stale output.

## Manual desktop acceptance

Use an empty test profile and a disposable repository. Configure the grant
before connecting the plugin. For local marketplace testing, prepare a
fresh directory, extract the ZIP to `plugins/dits` and create
`.agents/plugins/marketplace.json` at its root with the following contents.

```json
{
  "name": "dits-local",
  "plugins": [{
    "name": "dits",
    "source": {"source": "local", "path": "./plugins/dits"},
    "policy": {"installation": "AVAILABLE", "authentication": "ON_INSTALL"},
    "category": "Developer Tools"
  }]
}
```

In that test profile, the host commands exercised by the test are
`codex plugin marketplace add <absolute-marketplace-directory>` followed by
`codex plugin add dits@dits-local`. Restart the local client session.
Confirm that the skill and stdio tools appear in a local thread. Verify
selection, status, a short history and a file comparison. Never provide
automatic answers to prompts in an interactive client. If confirmed
writes are needed, opt in separately, decline one test request, then
authorize exactly one new reference in the disposable root. Verify its
target and confirm the active branch did not change. Without a host form
the adapter must refuse the write.

The [test record and remaining checks](VALIDATION.md) distinguish native
host verification from a live conversation. The package has no publication
command. Keep version 0.1.0 until the owner completes the applicable
[desktop submission checks](https://developers.openai.com/plugins/deploy/desktop-only).
