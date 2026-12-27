# Package and install Dits for ChatGPT desktop 0.1.0

**Maturity:** Experimental

This is a desktop-only candidate with a bundled local MCP server and one
operator skill. Start with the [Windows setup](README.md) and the
[grant and trust model](../integrations/dits-mcp/README.md). Keep credentials
and repository contents outside the distribution. Use the local executor in
a supported desktop thread.

## Verify the signed 0.1.0 candidate

Verify the [public fingerprint and report](../docs/testing/desktop-0.1.0.md)
through a trusted channel. From a trusted checkout run
`node scripts/verify_desktop_release.mjs` with the seven candidate files in
`dist/desktop-0.1.0/` or supply their folder as its argument. Keep the two
ZIPs, public key, checksum list and three detached signatures together.
Verify before extracting either ZIP. Stop on any mismatch. The signatures
cover the original archives and list. Do not insert a signature, native CLI
or verification file into a plugin archive.

After rebuilding from source, run
`node scripts/verify_desktop_release.mjs --rebuilt` against `dist/`.
This compares both rebuilt ZIPs with the original
[public signature record](../docs/testing/desktop-0.1.0-proof.json).
It does not issue signatures or approve a new package. For a repeat test
of the delivery set, point `DITS_TEST_ZIP` and `DITS_TEST_MCP_ZIP` at the
two signed archives before running the SDK tests.

## Rebuild from a clean checkout

Use PowerShell, a supported Node installation, Python 3.12 and the Rust MSVC
toolchain on Windows x64. Use the default Cargo target directory and
a fresh shell without compiler overrides. The integration has a separate
npm lock. Retain the original ZIP if you are comparing releases.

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
& $py -I -B scripts/build_windows_release.py x86_64-pc-windows-msvc
if ($LASTEXITCODE) { throw 'Windows build failed' }
$built = (Resolve-Path 'target/x86_64-pc-windows-msvc/release/dits.exe').Path
foreach ($command in 'status', 'diff') {
    $helpText = & $built $command --help
    if ($LASTEXITCODE -or -not ($helpText -match '--no-refresh')) { throw 'Read guard unavailable' }
}
$install = New-Item -ItemType Directory -Path "target/desktop-cli-$([guid]::NewGuid())" -ErrorAction Stop
$env:DITS_TEST_CLI = Join-Path $install.FullName 'dits.exe'
Copy-Item -LiteralPath $built -Destination $env:DITS_TEST_CLI -ErrorAction Stop
if ((Get-FileHash -LiteralPath $built).Hash -ne (Get-FileHash -LiteralPath $env:DITS_TEST_CLI).Hash) {
    throw 'Staged executable differs from the release build'
}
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
directory. Enrollment rejects hard links. The steps above copy the
exact release executable to a new installation directory and compare
the SHA-256 values before the test enrolls the single-link copy.
Check the [release requirements](../docs/operations/production-release-checklist.md#check-the-artifacts)
before considering distribution.

With the operator present and already signed in to the Windows desktop app,
run from the repository root in the same terminal as the previous steps.
Select that app's actual profile. The example uses the default profile.
Never copy an authentication file or provide a key to the script.

```powershell
$desktopProfile = Join-Path $HOME '.codex'
& $py -B -E scripts/test_desktop_interactive.py $hostExe $env:DITS_TEST_CLI --profile $desktopProfile --read-only
if ($LASTEXITCODE) { throw 'Signed-in read checks failed' }
& $py -B -E scripts/test_desktop_interactive.py $hostExe $env:DITS_TEST_CLI --profile $desktopProfile --click
if ($LASTEXITCODE) { throw 'Signed-in operator check incomplete' }
```

If the check reports missing status or file comparison, compare the
enrolled CLI's SHA-256 to the [tested executable](../docs/testing/release-readiness.md#deliverable-checksums).
Some earlier `0.1.5` builds lack `--no-refresh`. Confirm the flag with
both help checks above and stage the corrected single-file installation.
Do not override the capability checks or reuse an expired answer.

The second command runs a local operator test. It uses Windows Python
with Tk and a separate [dialog process](../scripts/desktop_prompt.py)
for each choice. Click **Begin checks** within ten minutes. Allow the
read checks to finish. Inspect the action, full commit, repository
`desktop` and name on each request. The targets are the disposable
`desktop-check` branch and `desktop-review` tag. Exercise one **Accept**
and one **Decline**. The buttons become active after one second. Each
request expires after 90 seconds. Escape or closing the dialog cancels.
A crash, timeout or invalid reply cannot authorize a write.

For the keyboard-only alternative, omit `--click`. Press Enter to begin.
Wait for each request before typing `accept` or `decline` in the same
terminal. Queued input, blank answers and timeouts cancel the request.
The driver temporarily disables classic Windows console QuickEdit and
restores the prior mode on normal or handled exit.

Inspect any failed, expired or interrupted test before starting another.
Never automate the operator's answers. The test enables only reference
creation on its disposable repositories. It does not check out a branch,
call a model, upload a directory or leave a permanent plugin installation.

The driver verifies the installed files against the ZIP, stages a unique
temporary cache entry, selects ChatGPT login for this process and disables
unrelated configured integrations there. It checks for a registered skill,
17 tools, correct repository selection, safe errors and unchanged reads.
A successful edit requires a matching on-disk ref and a fresh MCP listing.
A decline must leave the fixture unchanged. Check for the final cleanup
message and exit zero. Two identical choices leave the acceptance check
incomplete even if each worked. Review the result before starting a fresh
session. The host can contact its normal account service.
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
selection, status, a short history and a file comparison. In the tested
Windows GUI the equivalent installation was **Plugins → Add → Add a
marketplace**, the local marketplace folder, then **Dits → Connect**.
Confirm the installed version and open **Try now**. Use a private fixture
containing no sensitive data. A desktop conversation can send prompts
and tool results to the host provider even when the CLI runs locally.

For an approved disposable write test, opt in separately at enrollment.
Record the original permission mode. Choose **Ask for approval** before
requesting one branch and one tag. Full access skipped the interactive
forms in this host build and the server rejected both actions. Never
automate a human response. Check the full hash, granted label, kind,
name and no-checkout effect before responding within 90 seconds.
Accept one requested action with **Yes**. Refuse the other with **No**.
In the tested GUI both submitted forms showed **Accepted**, including the
one containing No. Verify both lists, target and checkout independently.
On an error inspect the actual references before any new authorization.

Revoke the disposable grant and end the fixture sessions. Use **Dits →
Settings → Remove**. If the client cannot disconnect, close the affected
local sessions and release their installation handles first. Never stop
all Node processes or force-delete the plugin cache. Confirm the Connect
button returns, the test file and cached installation disappear, and the
test processes exit. For a marketplace created solely by this guide use
`codex plugin marketplace remove dits-local` in the same profile. Never
remove an existing shared marketplace. Restore the original permission
mode with the operator present. Verify the original plugin, marketplace
and server settings. Preserve unrelated settings and report unexplained
drift. Use a disposable signed-in profile for repeat certification.

The [test record and remaining checks](VALIDATION.md) distinguish native
host verification from a live conversation. The package has no publication
command. Keep version 0.1.0 until the owner completes the applicable
[desktop submission checks](https://developers.openai.com/plugins/deploy/desktop-only).
