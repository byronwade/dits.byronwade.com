"""Interactive Windows release check. No model turn, upload or account change.

The native desktop server uses an already signed-in profile and a process-only
plugin configuration. The test installs into a temporary profile first. Only
the verified plugin cache is staged in the signed-in profile. No credentials
are read by this driver. Only run this against your own trusted desktop host.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import tomllib
from contextlib import ExitStack, contextmanager
from pathlib import Path

from test_desktop_plugin import AppServer, REPO, exercise, require


@contextmanager
def operator_console():
    # A click in classic Windows QuickEdit can suspend the whole test while
    # the server continues to expire requests. Only change this input handle.
    import ctypes
    import msvcrt

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    handle = ctypes.c_void_p(msvcrt.get_osfhandle(sys.stdin.fileno()))
    original = ctypes.c_uint32()
    if not kernel.GetConsoleMode(handle, ctypes.byref(original)):
        raise ctypes.WinError(ctypes.get_last_error())
    quick_edit, extended = 0x0040, 0x0080
    if not original.value & quick_edit:
        yield
        return
    if not kernel.SetConsoleMode(handle, (original.value | extended) & ~quick_edit):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        yield
    finally:
        if not kernel.SetConsoleMode(handle, original.value):
            raise ctypes.WinError(ctypes.get_last_error())


def operator_ready():
    # Wait before installation. A human can start the 90-second challenge
    # locally even when the surrounding conversation is asynchronous.
    import msvcrt

    print("DITS 0.1.0 | Windows desktop confirmation test")
    print("Two disposable Dits repositories. No model calls or real project edits.")
    print("This will check the signed-in host, then ask about a branch and a tag.")
    print("Review each exact target. Test one acceptance and one decline.")
    print("Type only accept or decline at each prompt. Never enter credentials.")
    print("Press Enter when ready to begin or Escape to cancel (10 minutes).", flush=True)
    deadline = time.monotonic() + 600
    while time.monotonic() < deadline:
        if msvcrt.kbhit():
            key = msvcrt.getwch()
            if key == "\r":
                print("Starting local checks. Keep this window open for the two prompts.", flush=True)
                return
            if key == "\x1b":
                break
        time.sleep(0.1)
    raise SystemExit("Operator did not start the test. No installation or changes.")


def operator_decision(text, deadline):
    """Accept only a fresh line entered after the exact host form appears."""
    import msvcrt

    if msvcrt.kbhit():
        print("Input queued before the confirmation. Cancelled.", flush=True)
        return None
    print(text, flush=True)
    print("Respond within 90 seconds. Exercise one decline and one acceptance.", flush=True)
    print("Operator decision [accept/decline, anything else cancels] ", end="", flush=True)
    line = ""
    while time.monotonic() < deadline:
        if not msvcrt.kbhit():
            time.sleep(0.05)
            continue
        key = msvcrt.getwch()
        if key == "\r":
            print(flush=True)
            return line
        if key == "\b" and line:
            line = line[:-1]
            print("\b \b", end="", flush=True)
            continue
        line += key
        if not ("accept".startswith(line) or "decline".startswith(line)):
            print("\nCancelled.", flush=True)
            return None
        print(key, end="", flush=True)
    print("\nConfirmation expired.", flush=True)
    return None


def click_choice(text, deadline, *, start=False):
    # Tk objects must never reach a host reader thread, even via garbage
    # collection. A crashed or late dialog must leave the parent able to
    # cancel the request and restore the temporary installation.
    remaining = deadline - time.monotonic()
    if remaining <= 0:
        return None
    env = {k: os.environ[k] for k in ("SystemRoot", "TEMP", "TMP") if k in os.environ}
    try:
        form = subprocess.run(
            [sys.executable, "-I", "-B", Path(__file__).with_name("desktop_prompt.py").resolve()],
            input=json.dumps([text, deadline, start]).encode("ascii"),
            env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=remaining,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if form.returncode or time.monotonic() >= deadline:
        return None
    allowed = (b"begin",) if start else (b"accept", b"decline")
    return form.stdout.decode("ascii") if form.stdout in allowed else None


class Interactive:
    def __init__(self, profile: Path, stack: ExitStack, *, read_only: bool, click=False):
        self.click = click
        self.read_only = read_only
        self.cache = None
        self.profile = profile
        self.stack = stack
        self.pending = None
        self.decisions = []

    def open(self, host, stage, env, marketplace, codex):
        config = self.profile / "config.toml"
        before = config.read_bytes() if config.is_file() else b""
        settings = tomllib.loads(before.decode("utf-8"))
        self.original = hashlib.sha256(before).digest()
        del before
        # Use per-process overrides to avoid installing into a live user's config.
        options = ["--forced-login-method", "chatgpt", "--log-dir", str(stage.parent / "tmp"),
                   "-c", "analytics.enabled=false", "-c", "feedback.enabled=false",
                   "-c", "features.apps=false", "-c", "features.mcp_connection_sharing=false"]
        for category in ("plugins", "mcp_servers"):
            for label in settings.get(category, {}):
                require(re.fullmatch(r"[A-Za-z0-9_@-]+", label), "unexpected host configuration label")
                options.extend(["-c", f"{category}.{label}.enabled=false"])
        del settings
        cache = self.profile / "plugins" / "cache"
        for p in (self.profile, cache.parent, cache):
            require(p.is_dir() and not p.is_symlink() and not p.is_junction(), "unsafe plugin cache")
        self.cache = Path(self.stack.enter_context(
            tempfile.TemporaryDirectory(prefix="dits-acceptance-", dir=cache)))
        name = self.cache.name
        self.plugin_id = f"dits@{name}"
        path = marketplace / ".agents/plugins/marketplace.json"
        manifest = json.loads(path.read_bytes())
        manifest["name"] = name
        path.write_text(json.dumps(manifest), encoding="utf-8")
        installed = codex / "plugins/cache/dits-local/dits/0.1.0"
        files = {f.relative_to(installed): f for f in installed.rglob("*") if f.is_file()}
        source = marketplace / "plugins/dits"
        originals = {f.relative_to(source) for f in source.rglob("*") if f.is_file()}
        require(set(files) == originals, "unexpected installed plugin file set")
        for rel, f in files.items():
            require(not f.is_symlink() and f.read_bytes() == (source / rel).read_bytes(),
                    "plugin differs from verified ZIP")
            dest = self.cache / "dits/0.1.0" / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(f, dest)
        options.extend(["-c", f'marketplaces.{name}.source_type="local"',
                        "-c", f"marketplaces.{name}.source=" + json.dumps(str(marketplace)),
                        "-c", f"plugins.{self.plugin_id}.enabled=true"])
        # Only the host may resolve the signed-in account. Keep the fixtures'
        # isolated HOME, PATH and grant file. Pass no provider keys.
        signed = dict(env, CODEX_HOME=str(self.profile))
        for key in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "OPENAI_BASE_URL"):
            signed.pop(key, None)
        return AppServer(host, stage, signed, options=options, elicitation=self.answer)

    def check_cleanup(self):
        if self.cache is None:
            return
        config = self.profile / "config.toml"
        data = config.read_bytes() if config.is_file() else b""
        require(not self.cache.exists(), "temporary plugin cache retained")
        require(hashlib.sha256(data).digest() == self.original, "desktop configuration changed")
        print("Temporary installation removed. Desktop configuration unchanged.")

    @staticmethod
    def verify_account(app):
        account = app.call("account/read", refreshToken=False).get("account") or {}
        require(account.get("type") == "chatgpt", "signed-in desktop account required")
        print("Signed-in ChatGPT account confirmed by the desktop host. No model turn.", flush=True)

    def answer(self, params):
        expected = self.pending
        self.pending = None
        if self.read_only or not expected:
            return {"action": "cancel"}
        tid, server, text = expected
        schema = params.get("requestedSchema", {})
        properties = schema.get("properties", {})
        if not (params.get("threadId") == tid and params.get("serverName") == server
                and params.get("mode", "form") == "form" and params.get("message") == text
                and set(properties) == {"confirm"} and properties["confirm"].get("type") == "boolean"):
            print("Unexpected elicitation. Cancelled.", flush=True)
            return {"action": "cancel"}
        deadline = time.monotonic() + 90
        decision = click_choice if self.click else operator_decision
        answer = decision(text, deadline)
        if answer not in ("accept", "decline") or time.monotonic() >= deadline:
            return {"action": "cancel"}
        self.decisions.append(answer)
        if answer == "accept":
            return {"action": answer, "content": {"confirm": True}}
        return {"action": answer}

    def check_actions(self, app, tid, server, stage, other, inventory):
        def invoke(tool, **args):
            return app.call("mcpServer/tool/call", threadId=tid, server=server,
                            tool="dits_" + tool, arguments=args)

        before = inventory()
        for invalid in (invoke("status", repository="unknown"),
                        invoke("media", repository="desktop", path="fixture.txt")):
            require(invalid.get("isError") is True, "bad grant or media accepted")
        require(before == inventory(), "invalid read changed local files")
        print("Rejected unknown grant and unsupported media. No fixture writes.", flush=True)
        if self.read_only:
            return
        head = stage / ".dits/refs/heads/main"
        pointer = stage / ".dits/HEAD"
        initial = pointer.read_bytes()
        sha = head.read_text().strip()
        require(re.fullmatch("[0-9a-f]{64}", sha), "unexpected candidate commit")
        for kind, folder, label in (("branch", "heads", "desktop-check"),
                                    ("tag", "tags", "desktop-review")):
            ref = Path(".dits/refs") / folder / label
            before = inventory()
            require(not (stage / ref).exists(), "test reference already exists")
            self.pending = (tid, server,
                            f'Create {kind} "{label}" in Dits repository "desktop" at {sha}? No checkout.')
            count = len(self.decisions)
            result = invoke("create_" + kind, repository="desktop", name=label)
            if len(self.decisions) == count:
                require(before == inventory(), "cancelled confirmation changed the fixture")
                raise RuntimeError("no operator decision, fixture unchanged, interactive check incomplete")
            require(len(self.decisions) == count + 1, "duplicate operator decision")
            if self.decisions[-1] == "accept":
                require(not result.get("isError") and (stage / ref).read_text().strip() == sha,
                        "accepted operation did not create the expected reference")
                listing = invoke("branches" if kind == "branch" else "tags", repository="desktop")
                require(not listing.get("isError") and label in listing["structuredContent"]["result"],
                        "fresh desktop read did not confirm the new reference")
            else:
                require(result.get("isError") and before == inventory(), "decline did not fail closed")
            require(not (other / ref).exists() and pointer.read_bytes() == initial
                    and head.read_text().strip() == sha, "changed checkout or wrong repository")
            print(f"{kind} {self.decisions[-1]} verified on disposable fixture.", flush=True)
        require(set(self.decisions) == {"accept", "decline"}, "exercise one acceptance and one denial")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("desktop_runtime", type=Path)
    parser.add_argument("cli", type=Path)
    parser.add_argument("--profile", type=Path, required=True, help="existing signed-in ChatGPT profile")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--read-only", action="store_true", help="never enroll write capabilities")
    mode.add_argument("--click", action="store_true", help="use mouse-only Tk dialogs for local decisions")
    args = parser.parse_args()
    require(args.read_only or sys.stdin.isatty(), "human terminal required")
    stack = ExitStack()
    case = Interactive(args.profile.resolve(strict=True), stack, read_only=args.read_only, click=args.click)
    try:
        with stack:
            if not args.read_only:
                stack.enter_context(operator_console())
                if args.click:
                    intro = ("Run the signed-in checks on two disposable repositories. "
                             "Wait for two prompts after the read checks. "
                             "Review the targets and exercise one acceptance and one decline. "
                             "No checkout, model call or account change.")
                    if click_choice(intro, time.monotonic() + 600, start=True) != "begin":
                        raise SystemExit("Operator cancelled before installation.")
                    print("Starting local checks. Wait for the first dialog.", flush=True)
                else:
                    operator_ready()
            scratch = stack.enter_context(tempfile.TemporaryDirectory(prefix="dits-human-", dir=REPO / "target"))
            exercise(args.desktop_runtime.resolve(strict=True), args.cli.resolve(strict=True),
                     Path(scratch), interactive=case)
    finally:
        case.check_cleanup()


if __name__ == "__main__":
    main()
