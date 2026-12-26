"""Rebuild historical timestamp fixtures from two pinned writers, offline.

Run with Python 3.12 from a trusted full clone with the historical crates
cached. Only the disposable verifier builds the old dependency. Never
updates the repository, the live lockfile, or expected fixture bytes.
"""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import tomllib

REPO = Path(__file__).resolve().parents[1]
FIXTURES = REPO / "apps/cli/tests/fixtures"
WRITERS = {"legacy": "ca4cd8921e3739d73b0ee9c859c52128088767e2",
           "v2": "7482030dd3f6a893fce0e248f63e88e416210fe7"}
ENV = {k: v for k, v in os.environ.items() if k.upper() in {
    "PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME", "USERPROFILE", "CARGO_HOME",
    "RUSTUP_HOME", "PATHEXT", "LOCALAPPDATA", "APPDATA", "COMSPEC", "PROGRAMFILES",
    "PROGRAMFILES(X86)", "PROGRAMDATA", "SYSTEMDRIVE", "NUMBER_OF_PROCESSORS"}}
ENV.update(CARGO_NET_OFFLINE="true", CARGO_PROFILE_DEV_DEBUG="0")

# The driver is appended inside each old module to call its private compute_hash.
DRIVER = r"""
pub fn sample(i: usize, iso: &str) -> (String, String, String, String) {
    let author = Author::new("Ada", "ada@example.invalid");
    let manifest = Hash::from_bytes([42; 32]);
    let mut c = if i % 2 == 0 {
        Commit::new(None, manifest, "draft", author)
    } else {
        Commit::new_merge(Hash::from_bytes([1; 32]), vec![Hash::from_bytes([2; 32])],
                          manifest, "merge", author)
    };
    c.timestamp = iso.parse().unwrap();
    c.hash = c.compute_hash();
    (c.hash.to_hex(), c.to_json(), c.timestamp.to_rfc3339(),
     c.timestamp.format("%a %b %d %H:%M:%S %Y %z").to_string())
}
"""
MAIN = r"""#![allow(dead_code)]
mod legacy;
mod v2;
mod timestamp;

// Exercise the reader and both spellings on every day in a Gregorian
// cycle beginning 1900-01-01. Rotate offsets across local date boundaries.
fn check_calendar() {
    use chrono::{DateTime, FixedOffset, Utc};
    use timestamp::UtcTimestamp;
    let offsets = [0, -1439, -210, 330, 345, 720, 1439];
    let fractions = [0, 1, 1_000, 123_456_700, 120_000_000, 999_999_999];
    for day in 0..146_097 {
        let nanos = fractions[day % fractions.len()];
        let offset = FixedOffset::east_opt(offsets[day % offsets.len()] * 60).unwrap();
        let old = DateTime::<Utc>::from_timestamp(-2_208_988_800 + day as i64 * 86400, nanos).unwrap();
        let local = old.with_timezone(&offset).to_rfc3339();
        let new = local.parse::<UtcTimestamp>().unwrap();
        assert_eq!(new.to_rfc3339(), old.to_rfc3339(), "{local}");
        let stored = serde_json::to_string(&old).unwrap();
        assert_eq!(serde_json::to_string(&new).unwrap(), stored, "{local}");
        assert_eq!(serde_json::from_str::<UtcTimestamp>(&stored).unwrap(), new, "{local}");
        assert_eq!(new.log_date(), old.format("%a %b %d %H:%M:%S %Y %z").to_string(), "{local}");
    }
}

fn main() {
    check_calendar();
    for (i, iso) in std::io::stdin().lines().enumerate() {
        let iso = iso.unwrap();
        let pair = (legacy::sample(i, &iso), v2::sample(i, &iso));
        println!("{}", serde_json::to_string(&pair).unwrap());
    }
}
"""


def blob(writer, path):
    return subprocess.check_output(["git", "show", WRITERS[writer] + ":" + path],
                                   cwd=REPO, env=ENV, timeout=20)


def build(folder, inputs):
    lock = blob("v2", "Cargo.lock")
    versions = {p["name"]: p["version"] for p in tomllib.loads(lock.decode())["package"]}
    (folder / "Cargo.lock").write_bytes(lock)
    manifest = ['[workspace]', '[package]', 'name="archived-timestamps"', 'edition="2021"',
                'version="0.0.0"', '[[bin]]', 'name="freeze"', 'path="main.rs"', '[dependencies]']
    features = {"serde": "derive", "chrono": "serde", "time": "large-dates"}
    for name in ("chrono", "serde", "serde_json", "blake3", "hex", "regex", "time"):
        feature = f', features=["{features[name]}"]' if name in features else ""
        manifest.append(f'{name} = {{ version="={versions[name]}"{feature} }}')
    (folder / "Cargo.toml").write_text("\n".join(manifest), encoding="utf-8")
    for writer in WRITERS:
        directory = folder / writer
        directory.mkdir()
        (directory / "hash.rs").write_bytes(blob(writer, "packages/dits-core/src/hash.rs"))
        source = blob(writer, "apps/cli/src/core/commit.rs").decode()
        source = source.replace("use crate::core::hash::", "mod hash;\nuse self::hash::")
        (directory / "mod.rs").write_text(source + DRIVER, encoding="utf-8")
    (folder / "timestamp.rs").write_bytes((REPO / "apps/cli/src/core/timestamp.rs").read_bytes())
    (folder / "main.rs").write_text(MAIN, encoding="utf-8")
    raw = subprocess.check_output(["cargo", "run", "--offline", "--quiet"], cwd=folder,
                                  env=ENV, timeout=300, input=inputs.encode())
    return [json.loads(row) for row in raw.splitlines()]


def verify():
    def fixture(name):
        return [json.loads(row) for row in (FIXTURES / name).read_bytes().splitlines()]

    cases = fixture("commit-timestamps.jsonl")
    objects = fixture("commit-objects.jsonl")
    with tempfile.TemporaryDirectory(prefix="dits-history-") as scratch:
        pairs = build(Path(scratch), "".join(row[0] + "\n" for row in cases))
    if len(cases) != 14 or len(pairs) != 14 or len(objects) != 4:
        raise ValueError("incomplete reference corpus")
    for i, (row, pair) in enumerate(zip(cases, pairs, strict=True)):
        for j, (identity, pretty, field, label) in enumerate(pair):
            if [json.loads(pretty)["timestamp"], field, label, identity] != [*row[1:4], row[4+j]]:
                raise ValueError(f"writer {j}, vector {i} did not match")
            if i < 2 and objects[j*2+i] != pretty:
                raise ValueError(f"writer {j}, object {i} changed")
    print("Both archived writers matched all 28 IDs, 14 timestamp cases and four full commit objects.")
    print("The candidate matched the archived calendar on 146097 days with rotating UTC offsets.")


if __name__ == "__main__":
    verify()
