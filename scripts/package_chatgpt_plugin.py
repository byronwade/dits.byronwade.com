#!/usr/bin/env python3
"""Validate and package the Dits desktop ChatGPT plugin as an upload-ready ZIP."""
from __future__ import annotations

import subprocess
import sys
import zipfile
from pathlib import Path

repo_root = Path(__file__).resolve().parents[1]
plugin_root = repo_root / "chatgpt-plugin"
output = repo_root / "dist" / "dits-chatgpt-plugin.zip"
validator = repo_root / "scripts" / "validate_plugin.py"

check = subprocess.run([sys.executable, str(validator)], cwd=repo_root)
if check.returncode:
    raise SystemExit(check.returncode)

required = [
    plugin_root / "plugin.json",
    plugin_root / "skills" / "dits-operator" / "SKILL.md",
    plugin_root / "README.md",
    plugin_root / "VALIDATION.md",
]
missing = [str(p.relative_to(repo_root)) for p in required if not p.is_file()]
if missing:
    raise SystemExit("Missing required package files: " + ", ".join(missing))

output.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for path in sorted(plugin_root.rglob("*")):
        if path.is_file():
            # Package contents at ZIP root, not nested under chatgpt-plugin/.
            archive.write(path, path.relative_to(plugin_root).as_posix())

with zipfile.ZipFile(output, "r") as archive:
    names = archive.namelist()
    if "plugin.json" not in names or "skills/dits-operator/SKILL.md" not in names:
        raise SystemExit("ZIP root verification failed")
    if any(name.startswith("chatgpt-plugin/") for name in names):
        raise SystemExit("Unexpected nested plugin root in ZIP")

print(f"Created {output}")
print(f"Files: {len(names)}")
print("ZIP root and required files verified.")
