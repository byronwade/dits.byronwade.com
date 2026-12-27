"""Copy one pinned, closed EXCLUDED ledger to a fresh, owner-protected scratch area."""
import argparse
import io
import os
from pathlib import Path
import sys
import zipfile


def main():
    if not sys.flags.isolated:
        sys.exit("Run this software-only drill with python -B -I.")
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from recovery import Evidence, PINS, PREFIX, checked_bytes, physical_path, require, sha

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", type=Path, required=True)
    parser.add_argument("--scratch", type=Path, required=True, help="Existing, empty, private local directory")
    args = parser.parse_args()
    physical_path(args.scratch, directory=True)
    require(not (set(part.casefold() for part in args.scratch.parts) &
                 {".state", ".git", "operator", "adaptive", "mirror"}), "private scratch only")
    require(args.backup != args.scratch and not args.scratch.is_relative_to(args.backup)
            and not args.backup.is_relative_to(args.scratch), "backup and scratch must be disjoint")
    require(not list(args.scratch.iterdir()), "scratch must be empty, preserve previous restores")
    source = Evidence(args.backup)
    name = "excluded-software.zip"
    data = checked_bytes(args.backup / name, PINS[name])
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        body = archive.read(PREFIX + "operator/assisted.sqlite")
    require(sha(body) == source.ledger_sha and len(body) == 6848512, "wrong archived copy")
    target = args.scratch / "excluded-ledger"
    target.mkdir(mode=0o700, exist_ok=False)
    physical_path(target, directory=True)
    output = target / "assisted.sqlite"
    with output.open("xb") as file:
        file.write(body)
        file.flush()
        os.fsync(file.fileno())
    checked_bytes(output, source.ledger_sha)
    print("Excluded restore staged, no activation. Verify with recovery.py.")
    print(source.ledger_sha)


if __name__ == "__main__":
    main()
