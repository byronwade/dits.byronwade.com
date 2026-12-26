#!/usr/bin/env python3
"""Offline preflight of the portable desktop plugin and exact ZIP contents."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import stat
import zipfile
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

REPO = Path(__file__).resolve().parents[1]
ROOT = REPO / "chatgpt-plugin"
MCP = REPO / "integrations/dits-mcp"
SKILL = "skills/dits-operator/SKILL.md"
SERVER = "server/dist/dits-mcp.cjs"
SCHEMAS = {
    "plugin": "0a4aad95ce337878ad38802ebf0daa3fde76abe3f65400c86bcbb1ec0b3ab883",
    "mcp": "6539175bfcdf43085855183e86da40ea94b166547a72b47ae9a0a390516d3acb",
}
LAUNCH = {"type": "stdio", "command": "node",
          "args": ["${PLUGIN_ROOT}/" + SERVER], "cwd": "${PLUGIN_ROOT}"}


def require(condition, msg):
    if not condition:
        raise ValueError(msg)


def strict(data):
    def unique(pairs):
        require(len(pairs) == len(dict(pairs)), "duplicate JSON property")
        return dict(pairs)
    return json.loads(data.decode("utf-8"), object_pairs_hook=unique)


def read(path):
    require(path.is_relative_to(REPO), "file outside package sources")
    for p in (path, *path.parents):
        if p == REPO:
            break
        require(not p.is_symlink() and not p.is_junction(), "linked package source")
    require(path.is_file() and path.stat().st_nlink == 1 and path.stat().st_size <= 8_000_000,
            "invalid package source")
    return path.read_bytes().replace(b"\r\n", b"\n")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def validate(data):
    for name, sha in SCHEMAS.items():
        raw = read(REPO / "scripts/plugin-schemas" / f"{name}.schema.json")
        require(digest(raw) == sha, "schema digest mismatch")
        obj = strict(data[name + ".json"])
        require(Draft202012Validator(strict(raw)).is_valid(obj), f"{name}.json violates Agent Plugins 1.0")
    manifest = strict(data["plugin.json"])
    require(manifest.get("name") == "dits" and manifest.get("version") == "0.1.0", "invalid name or version")
    require(isinstance(manifest.get("description"), str) and manifest["description"].strip(), "missing description")
    require(manifest.get("$schema") == "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json" and
            strict(data["mcp.json"]).get("$schema") == "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
            "unexpected package schema")
    author = manifest.get("author")
    require(isinstance(author, dict) and isinstance(author.get("name"), str) and author["name"].strip()
            and len(author["name"]) <= 80, "missing or invalid developer name")
    require(manifest.get("repository") == "https://github.com/byronwade/dits.byronwade.com", "repository mismatch")
    extensions = manifest.get("extensions", {})
    require(set(extensions) == {"com.openai"}, "unsupported extensions")
    local = extensions["com.openai"]
    require(set(local) == {"requires_local_executor", "interface"} and local["requires_local_executor"] is True,
            "desktop-only execution is required")
    ui = local["interface"]
    limits = {"displayName": 30, "shortDescription": 30, "longDescription": 4000,
              "developerName": 80, "category": 30}
    require(isinstance(ui, dict) and set(ui) == set(limits) | {"capabilities"}, "unexpected interface")
    for field, limit in limits.items():
        require(isinstance(ui[field], str) and ui[field].strip() and len(ui[field]) <= limit, f"invalid {field}")
    require(ui["category"] == "Developer Tools" and ui["capabilities"] == ["Read", "Write"]
            and ui["developerName"] == author["name"] and "\n" not in ui["shortDescription"]
            and "\r" not in ui["shortDescription"], "interface mismatch")
    require(set(strict(data["mcp.json"])) == {"$schema", "mcpServers"}
            and strict(data["mcp.json"])["mcpServers"] == {"dits": LAUNCH}, "unexpected MCP launch")
    text = data[SKILL].decode("utf-8")
    match = re.fullmatch(r"---\n(name: dits-operator\ndescription: [^\n]{1,1024})\n---\n(.+)", text, re.S)
    require(match, "invalid skill frontmatter")
    fields = yaml.safe_load(match[1])
    require(isinstance(fields["description"], str) and fields["description"].strip(), "missing skill description")
    for term in ("dits_capabilities", "dits_repositories", "dits_select_repository", "explicit confirmation",
                 "Never retry a write", "untrusted data"):
        require(term in match[2], "missing skill safety guidance")
    for body in data.values():
        require(body and not re.search(rb"(?:sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{30,}|gh[pousr]_[a-zA-Z0-9]{32,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)", body),
                "empty file or credential-like material in package")
    require(b"// Dits MCP 0.1.0." in data[SERVER][:100] and b"dits_capabilities" in data[SERVER],
            "missing MCP runtime")


def sources():
    names = ["build.mjs", "package.json", "package-lock.json", "tsconfig.json",
             *sorted("src/" + p.name for p in (MCP / "src").iterdir()),
             "dist/dits-mcp.cjs", "dist/THIRD_PARTY.txt"]
    stamp = strict(read(MCP / "dist/build.json"))
    require(stamp == {name: digest(read(MCP / name)) for name in names},
            "stale bundle, run npm --prefix integrations/dits-mcp run build")
    data = {name: read(ROOT / name) for name in ("plugin.json", "mcp.json", SKILL, "README.md")}
    data[SERVER] = read(MCP / "dist/dits-mcp.cjs")
    data["server/dist/THIRD_PARTY.txt"] = read(MCP / "dist/THIRD_PARTY.txt")
    for name in ("LICENSE", "LICENSE-MIT"):
        data[name] = read(REPO / name)
    validate(data)
    return data


def check_zip(file, expected):
    require(file.stat().st_size <= 100_000_000, "ZIP too large")
    with zipfile.ZipFile(file) as z:
        require(sorted(z.namelist()) == sorted(expected) and not z.comment, "unexpected or duplicate entry")
        for entry in z.infolist():
            require(entry.file_size == len(expected[entry.filename]) and
                    stat.S_ISREG(entry.external_attr >> 16) and not entry.extra and not entry.comment and
                    not (entry.flag_bits & 1), "bad ZIP member")
        data = {name: z.read(name) for name in expected}
    require(data == expected, "ZIP differs from audited package sources")
    if "plugin.json" in data:
        validate(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zip", type=Path)
    args = parser.parse_args()
    try:
        files = sources()
        if args.zip:
            check_zip(args.zip, files)
    except (KeyError, ValueError, OSError, TypeError, yaml.YAMLError, zipfile.BadZipFile) as exc:
        raise SystemExit(f"FAIL offline desktop preflight ({type(exc).__name__}). Check manifests, skill and MCP build.")
    print(f"PASS offline desktop preflight ({len(files)} files). OpenAI review remains separate.")
