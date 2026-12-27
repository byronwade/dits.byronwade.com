"""Exercise the installed Windows desktop app's bundled plugin host in a clean profile.

No model turn, production login, GUI manipulation or persistent installation.
Run scripts/package_chatgpt_plugin.py first. Supply the signed desktop package's
app/resources/codex.exe and a compatible native dits.exe as absolute paths.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import queue
import shutil
import subprocess
import tempfile
import threading
import zipfile
from pathlib import Path

from validate_plugin import REPO, check_zip, require, sources


class AppServer:
    def __init__(self, host, profile, env, *, options=(), elicitation=None):
        self.elicitation = elicitation
        self.process = subprocess.Popen(
            [host, "app-server", "--listen", "stdio://", *options], cwd=profile, env=env,
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        )
        self.inbox = queue.Queue()
        self.seq = 0
        threading.Thread(target=self.read, daemon=True).start()

    def read(self):
        for line in self.process.stdout:
            self.inbox.put(json.loads(line))
        self.inbox.put(None)

    def send(self, msg):
        self.process.stdin.write(json.dumps(msg).encode() + b"\n")
        self.process.stdin.flush()

    def call(self, method, **params):
        self.seq += 1
        self.send({"id": self.seq, "method": method, "params": params})
        while True:
            msg = self.inbox.get(timeout=45)
            require(msg is not None, "desktop host exited")
            if "method" in msg:
                if "id" in msg:
                    if self.elicitation and msg["method"] == "mcpServer/elicitation/request":
                        self.send({"id": msg["id"], "result": self.elicitation(msg["params"])})
                    else:
                        # Unattended tests never approve a request.
                        self.send({"id": msg["id"], "error": {"code": -32601, "message": "unavailable"}})
                continue
            if msg.get("id") == self.seq:
                if "error" in msg:
                    raise RuntimeError(f"{method} failed ({msg['error'].get('code')})")
                return msg["result"]

    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(10)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()


def exercise(host: Path, cli: Path, home: Path, *, interactive=None):
    stage = home / "workspace"
    marketplace = home / "market"
    plugin = marketplace / "plugins/dits"
    file = marketplace / ".agents/plugins/marketplace.json"
    codex = home / ".codex"
    for p in (stage, plugin, file.parent, codex, home / "local", home / "roaming", home / "tmp"):
        p.mkdir(parents=True)
    node = Path(shutil.which("node")).resolve()
    env = {k: os.environ[k] for k in ("SystemRoot", "COMSPEC", "PATHEXT") if k in os.environ}
    env.update({
        "HOME": str(home), "USERPROFILE": str(home), "CODEX_HOME": str(codex),
        "APPDATA": str(home / "roaming"), "LOCALAPPDATA": str(home / "local"),
        "TEMP": str(home / "tmp"), "TMP": str(home / "tmp"), "NO_COLOR": "1",
        "USERNAME": "fixture", "USER": "fixture",
        "PATH": os.pathsep.join([str(node.parent), str(Path(os.environ["SystemRoot"]) / "System32")]),
        "GIT_ALLOW_PROTOCOL": "file", "GIT_TERMINAL_PROMPT": "0", "GIT_CONFIG_NOSYSTEM": "1",
        "DO_NOT_TRACK": "1", "CODEX_DISABLE_UPDATE_CHECK": "1",
        "HTTP_PROXY": "http://127.0.0.1:1", "HTTPS_PROXY": "http://127.0.0.1:1",
        "ALL_PROXY": "http://127.0.0.1:1", "OPENAI_BASE_URL": "http://127.0.0.1:1/v1",
    })
    (codex / "config.toml").write_text('[analytics]\nenabled = false\n[feedback]\nenabled = false\n')
    archive = REPO / "dist/dits-chatgpt-plugin.zip"
    check_zip(archive, sources())
    with zipfile.ZipFile(archive) as z:
        z.extractall(plugin)
    file.write_text(json.dumps({"name": "dits-local", "plugins": [{
        "name": "dits", "source": {"source": "local", "path": "./plugins/dits"},
        "policy": {"installation": "AVAILABLE", "authentication": "ON_INSTALL"},
        "category": "Developer Tools",
    }]}))

    def run(*args):
        result = subprocess.run(args, env=env, cwd=stage, capture_output=True, timeout=45)
        require(result.returncode == 0, f"failed {Path(args[0]).name} {args[1]} ({result.returncode})")
        return result.stdout

    def dits(*args):
        run(cli, "--no-telemetry", *args)

    def atom(name, payload):
        return (8 + len(payload)).to_bytes(4, "big") + name + payload

    def inventory():
        return {p.relative_to(stage): hashlib.sha256(p.read_bytes()).digest()
                for p in stage.rglob("*") if p.is_file()}

    dits("init")
    (stage / "clip.mp4").write_bytes(atom(b"ftyp", b"isom\0\0\0\0isom") +
                                     atom(b"moov", b"") + atom(b"mdat", bytes(256)))
    (stage / "fixture.txt").write_bytes(b"First cut\n")
    (stage / "take.bin").write_bytes(bytes([7]) * 300000)
    dits("add", "fixture.txt", "take.bin", "clip.mp4")
    dits("commit", "-m", "First desktop cut")
    first = (stage / ".dits/refs/heads/main").read_text().strip()
    (stage / "fixture.txt").write_bytes(b"Second cut\n")
    (stage / "take.bin").write_bytes(bytes([8]) * 300001)
    dits("add", "fixture.txt", "take.bin")
    dits("commit", "-m", "Revised desktop cut")
    (stage / "fixture.txt").write_bytes(b"Private local change\n")
    # A copied or stale cache must stay byte-identical during desktop reads.
    (stage / ".dits/stat-cache").write_bytes(b"stale fixture cache")
    other = home / "separate"
    other.mkdir()
    subprocess.run([cli, "--no-telemetry", "init"], env=env, cwd=other, capture_output=True,
                   timeout=15, check=True)
    (other / "separate.txt").write_bytes(b"separate\n")
    writable = interactive is not None and not interactive.read_only
    flags = ["--allow-create-refs"] if writable else []
    run(node, plugin / "server/dist/dits-mcp.cjs", "setup", *flags, cli,
        f"desktop={stage}", f"audio={other}")
    run(host, "plugin", "marketplace", "add", marketplace)
    run(host, "plugin", "add", "dits@dits-local")
    print("Desktop runtime installed the verified local marketplace ZIP in a clean profile.")
    app = interactive.open(host, stage, env, marketplace, codex) if interactive else AppServer(host, stage, env)
    try:
        app.call("initialize", clientInfo={"name": "dits_test", "version": "0.1.0"},
                 capabilities={"experimentalApi": True})
        app.send({"method": "initialized"})
        installed = app.call("plugin/installed", cwds=[str(stage)])
        plugin_id = interactive.plugin_id if interactive else "dits@dits-local"
        require(plugin_id in json.dumps(installed), "missing desktop registration")
        if interactive:
            interactive.verify_account(app)
        skills = app.call("skills/list", cwds=[str(stage)], forceReload=True)
        require("dits-operator" in json.dumps(skills), "missing desktop skill")
        print("Plugin registration and skill discovery passed.")
        thread = app.call("thread/start", ephemeral=True, cwd=str(stage),
                          sandbox="read-only", approvalPolicy="on-request" if writable else "never")
        tid = thread["thread"]["id"]
        status = app.call("mcpServerStatus/list", threadId=tid,
                          detail="toolsAndAuthOnly" if interactive else "full")
        matches = [s for s in status["data"] if "dits_status" in s["tools"]]
        require(len(matches) == 1 and len(matches[0]["tools"]) == 17, "desktop MCP discovery failed")
        server = matches[0]["name"]

        def invoke(tool, **arguments):
            out = app.call("mcpServer/tool/call", threadId=tid, server=server, tool="dits_" + tool, arguments=arguments)
            require(not out.get("isError"), f"desktop tool failed: {tool}")
            return out["structuredContent"]

        caps = invoke("capabilities")
        expected = 14 if writable else 12
        require(caps["telemetryOptOut"], "The test CLI must support --no-telemetry.")
        operations = caps["operations"]
        require({"dits_status", "dits_file_diff"}.issubset(operations),
                "Status or file comparison unavailable. Check the installed CLI's SHA-256. "
                "Both status --help and diff --help must advertise --no-refresh. "
                "Older 0.1.5 builds lack this flag.")
        require(len(operations) == len(set(operations)) == expected,
                f"Expected {expected} distinct operations. Check the CLI and repository grants.")
        before = inventory()
        require(invoke("repositories")["repositories"] == [{"id": k, "available": True}
                                                           for k in ("desktop", "audio")], "bad grants")
        require(invoke("select_repository", repository="audio")["selected"], "selection failed")
        require("separate.txt" in invoke("status", repository="audio")["result"], "wrong secondary tree")
        require(invoke("select_repository", repository="desktop")["selected"], "selection failed")

        def read(tool, **params):
            result = invoke(tool, repository="desktop", **params)
            require(result["repository"] == "desktop", "repository selection mismatch")
            return result["result"]

        require("fixture.txt" in read("status") and "separate.txt" not in read("status"), "wrong worktree")
        history = read("history")
        require(history.index("Revised desktop cut") < history.index("First desktop cut"), "history mismatch")
        require("Revised desktop cut" not in read("file_history", path="clip.mp4"), "bad file history")
        require("main" in read("branches") and "No tags" in read("tags"), "ref mismatch")
        require(read("compare", **{"from": first})["addedLines"] == 1, "incorrect revision comparison")
        diff = read("file_diff", path="fixture.txt")
        require(diff["deletedLines"] == 1 and "Private" not in json.dumps(diff), "unsafe text diff")
        require("payload" in read("storage").lower(), "storage summary mismatch")
        require("Distinct chunks" in read("chunks", path="take.bin"), "missing chunk stats")
        require("Payload absent" in read("compare_asset", path="take.bin", **{"from": first}), "bad asset delta")
        require("MP4 Structure" in read("media", path="clip.mp4"), "media inspector mismatch")
        require("Repository is healthy" in read("integrity"), "repository integrity failure")
        require(before == inventory(), "a read changed files in the fixture")
        print("17 tools discovered. Two grants and all 12 read operations passed. Inputs unchanged.", flush=True)
        if interactive:
            interactive.check_actions(app, tid, server, stage, other, inventory)
    finally:
        app.close()


if __name__ == "__main__":
    arguments = argparse.ArgumentParser(description=__doc__)
    arguments.add_argument("desktop_runtime", type=Path)
    arguments.add_argument("cli", type=Path)
    args = arguments.parse_args()
    with tempfile.TemporaryDirectory(prefix="desktop-profile-", dir=REPO / "target") as directory:
        exercise(args.desktop_runtime.resolve(strict=True), args.cli.resolve(strict=True), Path(directory))
