# Build the upload ZIP

From the repository root, with Python 3.10 or newer:

```bash
python scripts/package_chatgpt_plugin.py
```

The script runs the structural validator first, then creates:

`dist/dits-chatgpt-plugin.zip`

The ZIP contains `plugin.json` and `skills/dits-operator/SKILL.md` at the archive root. It intentionally excludes the rest of the Dits source repository. Upload this ZIP, not the repository ZIP.

On Windows, the command is the same in PowerShell:

```powershell
py scripts/package_chatgpt_plugin.py
```

After packaging, inspect the ZIP contents once before uploading. The OpenAI Platform's import and eligibility checks remain authoritative.
