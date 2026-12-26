"""Offline compatibility check for two Dits builds with per-call telemetry opt-out."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import tempfile
import zipfile
from pathlib import Path


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def shared_fixture(home, first, second):
    root = home / "work"
    root.mkdir(parents=True)
    env = {k: os.environ[k] for k in ("SystemRoot", "COMSPEC", "PATHEXT") if k in os.environ}
    env.update(HOME=str(home), USERPROFILE=str(home), USERNAME="fixture", USER="fixture",
               APPDATA=str(home), LOCALAPPDATA=str(home), TMP=str(home), TEMP=str(home),
               NO_COLOR="1", GIT_CONFIG_NOSYSTEM="1", GIT_ALLOW_PROTOCOL="file")

    for cli in (first, second):
        help_text = subprocess.run([cli, "--help"], cwd=root, env=env, timeout=15,
                                   capture_output=True, check=True).stdout
        require(b"--no-telemetry" in help_text, "both builds must support --no-telemetry")

    def run(cli, *args):
        p = subprocess.run([cli, "--no-telemetry", *args], cwd=root, env=env, timeout=45,
                           capture_output=True, stdin=subprocess.DEVNULL)
        require(p.returncode == 0, f"{args[0]} exited with {p.returncode}")
        return p.stdout

    def snapshot():
        return {p.relative_to(root): hashlib.sha256(p.read_bytes()).digest()
                for p in (root / ".dits").rglob("*") if p.is_file()}

    def record(cli, subject, files):
        for name, data in files.items():
            (root / name).write_bytes(data)
        run(cli, "add", *files)
        run(cli, "commit", "-m", subject)
        return (root / ".dits/refs/heads/main").read_text().strip()

    def verify(cli, revision, files, label):
        before = snapshot()
        require(b"healthy" in run(cli, "fsck"), "integrity failure")
        require(revision[:7].encode() in run(cli, "log", "--oneline"), "missing history")
        name = label + ".zip"
        run(cli, "archive", revision, "--format", "zip", "-o", name)
        with zipfile.ZipFile(root / name) as archive:
            require(archive.testzip() is None, "ZIP checksum failure")
            require(sorted(archive.namelist()) == sorted(files), "missing or duplicate member")
            for item, data in files.items():
                require(archive.read(item) == data, "changed archived bytes")
        require(before == snapshot(), "reading a previous revision modified repository metadata")

    run(first, "init")
    base = {"cut.txt": b"First cut\n", "take.mov": bytes(range(256)) * 1600}
    edited = {"cut.txt": b"Second cut\n", "take.mov": base["take.mov"] + b"!"}
    prior = record(first, "Before", base)
    verify(second, prior, base, "initial")
    log_path = root / ".dits/logs/HEAD"
    original_log = json.loads(log_path.read_bytes())["entries"]
    require(original_log, "original reflog missing")
    current = record(second, "After", edited)
    require(current != prior, "second revision missing")
    verify(first, prior, base, "parent")
    verify(first, current, edited, "updated")
    updated_log = json.loads(log_path.read_bytes())["entries"]
    require(updated_log[-len(original_log):] == original_log, "reflog rewrite changed previous timestamps")

    scratch = root / "cut.txt"
    draft = b"Uncommitted text for timestamp compatibility\n"
    scratch.write_bytes(draft)
    run(first, "stash", "push")
    require(scratch.read_bytes() == edited["cut.txt"], "stash did not restore the base")
    before = snapshot()
    for cmd in [("stash", "list"), ("stash", "show"), ("reflog",), ("log",), ("show", current)]:
        output = run(first, *cmd)
        require(output and output == run(second, *cmd), f"cross-reader output mismatch for {cmd[0]}")
    require(before == snapshot(), "reading stash or history changed repository metadata")
    run(second, "stash", "pop")
    require(scratch.read_bytes() == draft, "cross-reader stash lost bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous", type=Path)
    parser.add_argument("candidate", type=Path)
    args = parser.parse_args()
    old, new = (p.resolve(strict=True) for p in (args.previous, args.candidate))
    require(not old.samefile(new), "two separate builds are required")
    with tempfile.TemporaryDirectory(prefix="dits-compatibility-") as scratch:
        shared_fixture(Path(scratch, "upgrade"), old, new)
        shared_fixture(Path(scratch, "rollback"), new, old)
    print("Both directions passed. Six ZIPs, text and media bytes, stash, reflog, history, integrity and metadata checked.")
