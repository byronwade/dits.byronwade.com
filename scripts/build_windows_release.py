"""Build and verify the native Windows candidate without changing the parent shell."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def check_paths(binary, roots):
    folded = binary.lower()
    for path in roots:
        for spelling in (path, path.replace("\\", "/"), path.replace("\\", "\\\\")):
            if any(spelling.encode(codec).lower() in folded for codec in ("utf-8", "utf-16le")):
                raise ValueError("private build path found in Windows executable")


def build(target):
    if os.name != "nt":
        raise RuntimeError("native Windows and MSVC required")
    env = os.environ.copy()
    if any(env.get(k) for k in ("CL", "_CL_", "RUSTFLAGS", "CARGO_ENCODED_RUSTFLAGS")):
        raise RuntimeError("release build needs a clean compiler environment")
    home = str(Path.home())
    # Use Cargo's unit separator so a space in the user or checkout path
    # cannot split one compiler option into two.
    env["CARGO_ENCODED_RUSTFLAGS"] = "\x1f".join((
        "-C", "target-feature=+crt-static", "-C", "link-arg=/Brepro",
        f"--remap-path-prefix={home}=/build/home",
        f"--remap-path-prefix={ROOT}=/build/dits",
    ))
    # Native dependencies can also include __FILE__. This MSVC switch is
    # toolchain-specific. Always check the resulting bytes independently.
    env["CL"] = f'"/d1trimfile:{home}"'
    # Separate checkouts produced different static-data ordering under
    # /Brepro alone. Use a single codegen unit only for the final CLI.
    subprocess.run(
        ["cargo", "rustc", "-p", "dits", "--locked", "--release", "--target", target,
         "--bin", "dits", "--", "-C", "codegen-units=1"],
        env=env, cwd=ROOT, check=True,
    )
    directory = ROOT / env.get("CARGO_TARGET_DIR", "target")
    binary = (directory / target / "release/dits.exe").read_bytes()
    check_paths(binary, [home, str(ROOT)])
    print("Windows release passed local path checks. SHA-256", hashlib.sha256(binary).hexdigest())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", choices=("x86_64-pc-windows-msvc", "aarch64-pc-windows-msvc"))
    build(parser.parse_args().target)
