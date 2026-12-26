"""Negative preflight tests. Run with python -B scripts/test_plugin_packaging.py."""
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

from package_chatgpt_plugin import package
from validate_plugin import REPO, SERVER, SKILL, check_zip, sources, validate


class PackagingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.good = sources()

    def invalid(self, name, data):
        with self.assertRaises(ValueError):
            validate({**self.good, name: data})

    def test_falsy_nonobject_duplicate_and_wrong_version(self):
        for raw in (b"{}", b"[]", b"false", b"null", b"0", b'""', b'{"name":"x","name":"dits"}'):
            self.invalid("plugin.json", raw)
        for before, after in ((b"0.1.0", b"0.2.0"), (b"true", b"false"), (b'"Read"', b'"Run"')):
            self.invalid("plugin.json", self.good["plugin.json"].replace(before, after))

    def test_schema_author_and_listing_consistency(self):
        for name in ("mcp.json", "plugin.json"):
            value = json.loads(self.good[name])
            del value["$schema"]
            self.invalid(name, json.dumps(value).encode())
        for name in ("", "Other identity"):
            data = json.loads(self.good["plugin.json"])
            data["author"]["name"] = name
            self.invalid("plugin.json", json.dumps(data).encode())

    def test_http_shell_and_external_paths(self):
        for change in ({"type": "streamable-http", "url": "https://invalid.example"},
                       {"command": "cmd.exe"}, {"args": ["../other"]}, {"env": {"X": "test"}}):
            manifest = json.loads(self.good["mcp.json"])
            manifest["mcpServers"]["dits"].update(change)
            self.invalid("mcp.json", json.dumps(manifest).encode())

    def test_skill_and_runtime(self):
        self.invalid(SKILL, b"---\nname: empty\n---\n")
        self.invalid(SKILL, self.good[SKILL].replace(b"dits_capabilities", b"dits_anything"))
        self.invalid(SERVER, b"console.log('hello')")
        self.invalid("README.md", b"sk-" + b"z" * 50)

    def test_stable_bytes_reject_extras_and_substitution(self):
        with tempfile.TemporaryDirectory(dir=REPO / "target") as folder:
            path = Path(folder) / "plugin.zip"
            package(path, self.good)
            original = path.read_bytes()
            package(path, dict(reversed(self.good.items())))
            self.assertEqual(original, path.read_bytes())
            check_zip(path, self.good)
            with self.assertRaises(ValueError):
                check_zip(path, {**self.good, SERVER: b"!" * len(self.good[SERVER])})
            for name in ("credentials.json", "../plugin.json", "PLUGIN.json", "nested/.env"):
                path.write_bytes(original)
                with zipfile.ZipFile(path, "a") as z:
                    z.writestr(name, "excluded")
                with self.assertRaises(ValueError):
                    check_zip(path, self.good)


if __name__ == "__main__":
    unittest.main()
