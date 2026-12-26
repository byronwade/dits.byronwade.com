#!/usr/bin/env python3
"""Deterministic local archives with a closed set of files. No upload."""
import os
import tempfile
import zipfile
from pathlib import Path

from validate_plugin import REPO, check_zip, digest, sources


def package(path, files):
    path.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        staging = Path(temp.name)
    try:
        with zipfile.ZipFile(staging, "w") as z:
            for name, data in sorted(files.items()):
                info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                z.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        check_zip(staging, files)
        os.replace(staging, path)
    finally:
        staging.unlink(missing_ok=True)
    print(f"{path.name}  {len(files)} entries  SHA-256 {digest(path.read_bytes())}")


if __name__ == "__main__":
    plugin = sources()
    output = REPO / "dist"
    package(output / "dits-chatgpt-plugin.zip", plugin)
    standalone = {name: data for name, data in plugin.items()
                  if name.startswith("server/dist/") or name in {"README.md", "LICENSE", "LICENSE-MIT"}}
    package(output / "dits-mcp-0.1.0.zip", standalone)
