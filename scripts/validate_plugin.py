#!/usr/bin/env python3
"""Structural preflight for the Dits ChatGPT plugin package."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "chatgpt-plugin"
manifest_path = ROOT / "plugin.json"
skill_path = ROOT / "skills" / "dits-operator" / "SKILL.md"

errors: list[str] = []
warnings: list[str] = []

if not manifest_path.is_file():
    errors.append("Missing chatgpt-plugin/plugin.json")
if not skill_path.is_file():
    errors.append("Missing skills/dits-operator/SKILL.md")

if not errors:
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        errors.append(f"Invalid plugin.json: {exc}")
        manifest = {}

    if manifest:
        if manifest.get("$schema") != "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json":
            errors.append("Unexpected or missing portable plugin schema")
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", manifest.get("name", "")):
            errors.append("Plugin name must be lowercase kebab-case")
        if not isinstance(manifest.get("version"), str):
            errors.append("Missing string version")
        if not isinstance(manifest.get("description"), str) or not manifest["description"].strip():
            errors.append("Missing description")
        openai = manifest.get("extensions", {}).get("com.openai", {})
        if openai.get("requires_local_executor") is not True:
            errors.append("Desktop-only package must set requires_local_executor=true")
        interface = openai.get("interface", {})
        for field in ("displayName", "shortDescription", "longDescription", "developerName", "category"):
            if not isinstance(interface.get(field), str) or not interface[field].strip():
                errors.append(f"Missing interface.{field}")
        if len(interface.get("shortDescription", "")) > 30:
            errors.append("interface.shortDescription exceeds 30 characters")
        if "mcpServers" in manifest or (ROOT / "mcp.json").exists():
            errors.append("This skills-only package must not declare an MCP server")

if skill_path.is_file():
    skill = skill_path.read_text(encoding="utf-8")
    if not skill.startswith("---\n"):
        errors.append("Skill must begin with YAML frontmatter")
    else:
        parts = skill.split("---", 2)
        frontmatter = parts[1] if len(parts) > 2 else ""
        if not re.search(r"(?m)^name:\s*dits-operator\s*$", frontmatter):
            errors.append("Skill frontmatter name must be dits-operator")
        if not re.search(r"(?m)^description:\s*\S", frontmatter):
            errors.append("Skill frontmatter requires a description")
    if len(skill) < 1000:
        warnings.append("Skill instructions look unusually short; review before upload")

if errors:
    print("FAIL")
    for item in errors:
        print(f"- {item}")
    raise SystemExit(1)

print("PASS: Dits plugin package structural checks")
for item in warnings:
    print(f"WARNING: {item}")
print("Note: this does not replace OpenAI Platform validation or review.")
