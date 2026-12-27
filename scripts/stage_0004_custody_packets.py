"""Stage blind DITS-INV-0004 R01 custodian packets from immutable Git blobs.

Reads only pinned Git commits via `git --no-replace-objects cat-file blob`
and never touches `.worktrees/` or excluded operational directories.
Writes reproducible, fixed-timestamp ZIP bundles into the gitignored
`research/artifacts/custody-staging-0004-r01/` folder.
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "research" / "artifacts" / "custody-staging-0004-r01"

REV_REVIEW = "1ff91d850e8a4d5721d18eec46aae0a56b00c5c4"
REV_PROTOCOL = "9eef2d70628dfb9e20697a27f6422641ff2ac70a"
REV_BASELINE = "d38c869da910331901da0d35c83a00f75813398c"
REV_CANDIDATE = "24d9113e6a1c5fa54c3564714ce822dafddf474d"

FIXED_DATE = (2026, 12, 26, 0, 0, 0)

FORBIDDEN_IN_FIRST_READING = (
    "science.md",
    "implementation.md",
    "operations.md",
    "objections.md",
    "handoff-0004-r01/",
    "0004-windows-timing-and-budget-supplement.md",
)

SUPPLEMENT_PATH = "docs/operations/research-engine/0004-windows-timing-and-budget-supplement.md"


def git_blob(commit: str, path: str) -> bytes:
    safe_env = {
        k: v
        for k, v in os.environ.items()
        if k.upper()
        in (
            "PATH",
            "SYSTEMROOT",
            "WINDIR",
            "TEMP",
            "TMP",
            "HOME",
            "USERPROFILE",
            "LOCALAPPDATA",
            "APPDATA",
            "LANG",
            "PATHEXT",
            "COMSPEC",
        )
    }
    safe_env.update(
        GIT_NO_LAZY_FETCH="1",
        GIT_ALLOW_PROTOCOL="file",
        GIT_OPTIONAL_LOCKS="0",
    )
    proc = subprocess.run(
        ["git", "--no-replace-objects", "cat-file", "blob", f"{commit}:{path}"],
        cwd=ROOT,
        env=safe_env,
        capture_output=True,
        check=True,
        timeout=30,
    )
    return proc.stdout


def git_commit_exists_with_path(path: str) -> tuple[bytes, str]:
    """Return committed HEAD blob if tracked & clean, else working-tree bytes."""
    try:
        head = subprocess.check_output(
            ["git", "--no-replace-objects", "rev-parse", "HEAD"],
            cwd=ROOT,
            text=True,
        ).strip()
        blob = git_blob(head, path)
        disk = (ROOT / path).read_bytes()
        if disk.replace(b"\r\n", b"\n") == blob.replace(b"\r\n", b"\n"):
            return blob, head
    except (subprocess.CalledProcessError, OSError):
        pass
    return (ROOT / path).read_bytes(), "working-tree"


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def verify_pin(pin: dict) -> bytes:
    data = git_blob(pin["git_commit"], pin["locator"])
    actual_sha = sha256_hex(data)
    if actual_sha != pin["sha256"] or len(data) != pin["bytes"]:
        raise ValueError(
            f"Pin mismatch for {pin['locator']}@{pin['git_commit']}: "
            f"got {actual_sha} ({len(data)} B), expected {pin['sha256']} ({pin['bytes']} B)"
        )
    return data


def write_deterministic_zip(dest: Path, entries: list[tuple[str, bytes]], check_blinding: bool) -> dict:
    dest.parent.mkdir(parents=True, exist_ok=True)
    seen: set[str] = set()
    members = []
    with zipfile.ZipFile(dest, mode="w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for arcname, data in sorted(entries, key=lambda item: item[0]):
            if arcname in seen:
                raise ValueError(f"Duplicate archive member: {arcname}")
            seen.add(arcname)
            if check_blinding:
                for forbidden in FORBIDDEN_IN_FIRST_READING:
                    if forbidden in arcname:
                        raise AssertionError(
                            f"Blinding violation: {arcname} forbidden in {dest.name}"
                        )
            info = zipfile.ZipInfo(filename=arcname, date_time=FIXED_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            zf.writestr(info, data)
            members.append(
                {
                    "path": arcname,
                    "bytes": len(data),
                    "sha256": sha256_hex(data),
                }
            )
    zip_bytes = dest.read_bytes()
    return {
        "file": str(dest.relative_to(OUT_DIR)).replace("\\", "/"),
        "bytes": len(zip_bytes),
        "sha256": sha256_hex(zip_bytes),
        "member_count": len(members),
        "members": members,
    }


def main() -> int:
    pins_raw = git_blob(REV_REVIEW, "docs/operations/research-engine/review-0004-r01/pins.json")
    pins = json.loads(pins_raw.decode("utf-8"))

    # Load and cryptographically verify the 6 frozen protocol files + RECORDS.md.
    reg_entries: list[tuple[str, bytes]] = []
    for pin in pins["registered_files"]:
        reg_entries.append((pin["locator"], verify_pin(pin)))
    rec_pin = pins["record_policy"]
    reg_entries.append((rec_pin["locator"], verify_pin(rec_pin)))

    # Reviewer A: blind first reading — scientific methodology only.
    a_entries = list(reg_entries)
    for name in ("assignment-a.md", "decisions.md", "pins.json", "opinion-a.pending.json"):
        rel = f"docs/operations/research-engine/review-0004-r01/{name}"
        a_entries.append((rel, git_blob(REV_REVIEW, rel)))
    for rel in (
        "docs/research/investigation-roadmap.md",
        "benchmarks/media/public-inputs.json",
        "research/evidence/insertion-1.json",
        "research/evidence/insertion-2.json",
        "research/evidence/insertion-3.json",
        "research/evidence/replay-1.json",
        "research/evidence/independent-review.md",
    ):
        a_entries.append((rel, git_blob(REV_BASELINE, rel)))

    # Reviewer B: blind first reading — implementation correctness only.
    b_entries = list(reg_entries)
    for name in ("assignment-b.md", "decisions.md", "pins.json", "opinion-b.pending.json"):
        rel = f"docs/operations/research-engine/review-0004-r01/{name}"
        b_entries.append((rel, git_blob(REV_REVIEW, rel)))
    seen_b = {arc: data for arc, data in b_entries}
    for pin in pins["review_material"]:
        blob = verify_pin(pin)
        if pin["locator"] in seen_b:
            if seen_b[pin["locator"]] != blob:
                raise ValueError(f"Conflicting bytes for {pin['locator']}")
            continue
        b_entries.append((pin["locator"], blob))
        seen_b[pin["locator"]] = blob

    # Stage 2 challenge & addendum: withhold until both signed first readings are verified.
    challenge_entries: list[tuple[str, bytes]] = []
    for name in (
        "README.md",
        "science.md",
        "implementation.md",
        "operations.md",
        "objections.md",
        "evidence.md",
        "authorization.md",
    ):
        rel = f"docs/operations/research-engine/review-0004-r01/{name}"
        challenge_entries.append((rel, git_blob(REV_REVIEW, rel)))

    handoff_files = subprocess.check_output(
        [
            "git",
            "--no-replace-objects",
            "ls-tree",
            "--name-only",
            REV_REVIEW,
            "docs/operations/research-engine/handoff-0004-r01/",
        ],
        cwd=ROOT,
        text=True,
    ).splitlines()
    for rel in handoff_files:
        challenge_entries.append((rel, git_blob(REV_REVIEW, rel)))

    supplement_source = "missing"
    if (ROOT / SUPPLEMENT_PATH).exists():
        supp_bytes, supplement_source = git_commit_exists_with_path(SUPPLEMENT_PATH)
        challenge_entries.append((SUPPLEMENT_PATH, supp_bytes))

    if OUT_DIR.exists():
        for p in sorted(OUT_DIR.rglob("*"), reverse=True):
            if p.is_file():
                p.unlink()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    a_info = write_deterministic_zip(OUT_DIR / "A" / "A-first-reading.zip", a_entries, check_blinding=True)
    b_info = write_deterministic_zip(OUT_DIR / "B" / "B-first-reading.zip", b_entries, check_blinding=True)
    c_info = write_deterministic_zip(
        OUT_DIR / "after-both" / "challenge-and-addendum.zip",
        challenge_entries,
        check_blinding=False,
    )

    issue_a = (
        "DITS-INV-0004 R01 — Blind First-Reading Packet (Reviewer A: Scientific Methodology)\n"
        f"Packet: A-first-reading.zip\n"
        f"SHA-256: {a_info['sha256']}\n"
        f"Bytes: {a_info['bytes']}\n"
        f"Members: {a_info['member_count']}\n"
        f"Protocol commit: {REV_PROTOCOL}\n"
        f"Review prep commit: {REV_REVIEW}\n\n"
        "Instructions:\n"
        "1. Verify the ZIP SHA-256 out of band before opening.\n"
        "2. Read docs/operations/research-engine/review-0004-r01/assignment-a.md first.\n"
        "3. Complete and detach-sign opinion-a.pending.json under your own private key.\n"
        "4. Do NOT discuss or compare notes with Reviewer B or request Stage 2 challenge\n"
        "   materials until the custodian verifies both signed first readings.\n"
        "5. Execution of DITS-INV-0004 remains DISABLED.\n"
    )
    issue_b = (
        "DITS-INV-0004 R01 — Blind First-Reading Packet (Reviewer B: Implementation Correctness)\n"
        f"Packet: B-first-reading.zip\n"
        f"SHA-256: {b_info['sha256']}\n"
        f"Bytes: {b_info['bytes']}\n"
        f"Members: {b_info['member_count']}\n"
        f"Protocol commit: {REV_PROTOCOL}\n"
        f"Candidate commit: {REV_CANDIDATE}\n"
        f"Review prep commit: {REV_REVIEW}\n\n"
        "Instructions:\n"
        "1. Verify the ZIP SHA-256 out of band before opening.\n"
        "2. Read docs/operations/research-engine/review-0004-r01/assignment-b.md first.\n"
        "3. Complete and detach-sign opinion-b.pending.json under your own private key.\n"
        "4. Do NOT discuss or compare notes with Reviewer A or request Stage 2 challenge\n"
        "   materials until the custodian verifies both signed first readings.\n"
        "5. Execution of DITS-INV-0004 remains DISABLED.\n"
    )
    custodian_readme = (
        "DITS-INV-0004 R01 — Custodian Staging Directory (PRIVATE / GITIGNORED)\n\n"
        "Freshly staged from immutable Git blobs pinned in review-0004-r01/pins.json.\n"
        "If an earlier sealed operations-r01-ab15d96c archive exists under separate ACLs,\n"
        "preserve it unmodified and do not mix source_packet_sha256 values.\n\n"
        "Stage 1 (send separately, private return channels):\n"
        f"  Reviewer A: A/ISSUE-A.txt + A/A-first-reading.zip ({a_info['sha256']})\n"
        f"  Reviewer B: B/ISSUE-B.txt + B/B-first-reading.zip ({b_info['sha256']})\n\n"
        "Stage 2 (WITHHOLD UNTIL BOTH SIGNED FIRST READINGS ARE VERIFIED):\n"
        f"  after-both/challenge-and-addendum.zip ({c_info['sha256']})\n"
        f"  Supplement source: {supplement_source}\n\n"
        "No human opinion, signature, or execution approval is included here.\n"
        "Execution of DITS-INV-0004 remains LOCKED.\n"
    )

    (OUT_DIR / "A" / "ISSUE-A.txt").write_text(issue_a, encoding="utf-8", newline="\n")
    (OUT_DIR / "B" / "ISSUE-B.txt").write_text(issue_b, encoding="utf-8", newline="\n")
    (OUT_DIR / "CUSTODIAN-README.txt").write_text(custodian_readme, encoding="utf-8", newline="\n")

    manifest = {
        "schema": 1,
        "round": "DITS-INV-0004-R01",
        "staging_note": "Freshly extracted from immutable Git blobs; zero ACL bypass; execution disabled.",
        "commits": {
            "review_prep": REV_REVIEW,
            "protocol": REV_PROTOCOL,
            "baseline": REV_BASELINE,
            "candidate": REV_CANDIDATE,
            "timing_supplement": supplement_source,
        },
        "bundles": {
            "reviewer_a_first_reading": {k: v for k, v in a_info.items() if k != "members"},
            "reviewer_b_first_reading": {k: v for k, v in b_info.items() if k != "members"},
            "after_both_challenge_and_addendum": {k: v for k, v in c_info.items() if k != "members"},
        },
        "members": {
            "reviewer_a_first_reading": a_info["members"],
            "reviewer_b_first_reading": b_info["members"],
            "after_both_challenge_and_addendum": c_info["members"],
        },
    }
    (OUT_DIR / "contents.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    print(
        json.dumps(
            {
                "output_dir": str(OUT_DIR),
                "bundles": manifest["bundles"],
                "supplement_source": supplement_source,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
