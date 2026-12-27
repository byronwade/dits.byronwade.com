"""Offline registration checks. This module never materializes a corpus or opens a provider."""
from __future__ import annotations

from datetime import datetime, timezone
from importlib.metadata import version
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import time
import tomllib
import zlib

from publication import authority, records as r
from .. import HERE, ROOT, roles
from . import archive as a, corpus

BASELINE = "d38c869da910331901da0d35c83a00f75813398c"
PROTOCOL = "9eef2d70628dfb9e20697a27f6422641ff2ac70a"
CATALOG_PATH = "benchmarks/media/public-inputs.json"
CORE = "packages/dits-core/src/chunk.rs"
REVIEW = "docs/operations/research-engine/investigation-0004-review.md"
REQUIREMENTS = HERE / "assisted/requirements-lab.txt"
PHASES = ("inventory", "controls", "development", "prediction-lock", "test", "transfer", "tail",
          "timing", "verification", "replication", "adjudication")
SECTIONS = ("predecessors", "prior_art", "arms", "lineage", "analysis", "resources", "preservation", "assignment")
NAMES = ("author", "reviewer", "implementation_reviewer", "custodian", "verifier", "operator")
APPROVAL = "dits-custody-v1"
PAGE = "1482f9bb8899479cf6a2ba671ec076f2c5f3d93fccf6bd1a1fe183707af254d6"
COMMAND = ["python", "-B", "-E", "-m", "research.assisted", "run-phase"]
RUST = "1.97.1"
BUILD = ["cargo", "+"+RUST, "build", "--frozen", "-p", "dits-core", "--no-default-features",
         "--release", "--example", "adaptive_probe", "--example", "research_probe"]
EXE = ".exe" if os.name == "nt" else ""


def state_path(db):
    return Path(db.execute("PRAGMA database_list").fetchone()[2]).parent


def tool(name):
    return ROOT / "target/release/examples" / (name+EXE)


def versions():
    packages = dict(line.split("==") for line in REQUIREMENTS.read_text().splitlines()
                    if line.strip() and not line.startswith("#"))
    result = {name: version(name) for name in packages}
    r.require(result == packages and platform.python_version() == "3.12.10" and
              platform.python_implementation() == "CPython" and zlib.ZLIB_RUNTIME_VERSION == "1.3.1",
              "use the pinned offline analysis toolchain")
    return dict(python=platform.python_version(), zlib=zlib.ZLIB_RUNTIME_VERSION, packages=result,
                interpreter=a.file_digest(Path(sys.executable).resolve()))


def static(code):
    registry = r.registry(code)
    entry = registry[roles.DRAFT]
    r.require(entry["parents"][0] == roles.ADAPTIVE and
              set(roles.ARCHIVE).issubset(registry[roles.ADAPTIVE]["parents"]), "unbound history")
    pins = []
    for artifact in entry["artifacts"]:
        path = artifact["locator"]
        if path.startswith("research/experiments/adaptive-chunking/"):
            r.require(artifact["git_commit"] == PROTOCOL, "protocol revision changed")
            data, _ = r.evidence(entry, path)
            r.require(r.blob(code, path) == data and
                      (ROOT / path).read_bytes().replace(b"\r\n", b"\n") == data.replace(b"\r\n", b"\n"),
                      "protocol digest drift")
            pins.append(dict(artifact, media_type="application/json" if path.endswith(".json") else "text/markdown"))
    r.evidence(entry, "research/RECORDS.md")
    r.require(len(pins) == 6 and r.blob(code, CORE) == r.blob(BASELINE, CORE), "baseline drift")
    catalog = r.blob(BASELINE, CATALOG_PATH)
    r.require(r.sha(catalog) == corpus.CATALOG and r.blob(code, CATALOG_PATH) == catalog,
              "catalog not registered")
    media = {k: r.parse(catalog)[k] for k in corpus.MEDIA}
    r.require(sum(f["size"] for f in media.values()) == 18624304, "media volume mismatch")
    a.validator()
    return pins, media


def preflight(code):
    pins, media = static(code)
    suffix = roles.source(roles.ARCHIVE[2], code)
    r.require(suffix["result"]["verdict"] == "rejected", "lost negative finding")
    # Arithmetic on the registration only. No draw, feature, fit, outcome or trial.
    latent = 5*64*3 + 5*16 + 16*3
    pairs = latent*(31+34)+8*31+4*3
    timed = 5*2*4*(8+9)*16*6
    r.require((pairs, timed, pairs*12+34*12*4*2) == (70980, 65280, 855024), "count error")
    return {"code": code, "round": roles.ADAPTIVE, "state": "review required",
            "protocol": {p["locator"]: p["sha256"] for p in pins}, "draft": roles.DRAFT,
            "predecessors": list(roles.ARCHIVE), "prior_suffix": suffix["result"],
            "catalog_sha256": corpus.CATALOG, "required_media": list(media),
            "tools": {name: a.file_digest(tool(name)) if tool(name).exists() else "missing"
                      for name in ("adaptive_probe", "research_probe")},
            "environment": versions(), "phases": PHASES, "review_items": SECTIONS,
            "panels": {"latent": latent, "pairs": pairs, "tail": 1632, "profile_evaluations": pairs*12+3264,
                       "processes_with_warmups": timed}, "execution": False, "provider_requests": 0}


def limits(phase):
    tail = phase == "tail"
    return dict(core_seconds=7200 if tail else 86400, wall_seconds=129600, workers=1,
                ram_bytes=(2 if tail else 8)*a.GIB, storage_bytes=(4 if tail else 128)*a.GIB,
                max_attempts=2 if phase in PHASES[:4] else 1, api_requests=0, external_spend_usd=0,
                stop_conditions="First deadline, cap, cancellation, discrepancy or end of signed phase.")


def template(code, phase, parent):
    base = preflight(code)
    return dict(phase=phase, predecessor=parent, revision=code, protocol=base["protocol"],
                engineering_response=a.source(REVIEW, code),
                tools=base["tools"], environment=base["environment"], public_key="", round=roles.ADAPTIVE,
                names={k: "" for k in NAMES}, independent=False, conflicts="", objections="", resolution="",
                review={k: "" for k in SECTIONS}, verdict="pending", record_id="", recorded_utc="",
                expires=0, core=0, bounds=limits(phase), power_mode="", storage_estimate_bytes=0,
                rights=False, isolated=False, blind=False, backup_checked=False, source_retrieved_utc="",
                source_bundle_sha256="", history_sha256="", lineage_review_sha256="", release_sha256="",
                prior_knowledge="", paper_sha256=r.PAPER, catalog_sha256=corpus.CATALOG)


def check_consent(info, code, phase, parent, keys):
    r.require("implementer" in keys, "adaptive execution needs a separate implementation reviewer")
    expected = template(code, phase, parent)
    r.require(info.keys() == expected.keys(), "unexpected custody fields")
    for k in ("phase", "predecessor", "revision", "protocol", "engineering_response", "tools", "environment",
              "round", "paper_sha256", "catalog_sha256"):
        r.require(r.encode(info[k]) == r.encode(expected[k]), "custody pin mismatch: "+k)
    r.require("missing" not in info["tools"].values(), "build both probes")
    r.require(info["verdict"] == "approve" and type(info["core"]) is int and info["core"] >= 0 and
              all(info[k] is True for k in ("independent", "rights", "isolated", "blind", "backup_checked")),
              "pending or adverse custody disposition")
    r.require(set(info["names"]) == set(NAMES) and all(re.fullmatch("[A-Za-z0-9_. -]{2,72}", v)
              and any(ch.isalnum() for ch in v)
              and v.strip().casefold() not in {"pending", "unknown", "unassigned", "tbd", "none"}
              for v in info["names"].values()) and
              len({v.strip().casefold() for v in info["names"].values()}) == len(NAMES),
              "named independent participants required")
    r.require(re.fullmatch("[A-Za-z0-9][A-Za-z0-9_-]{5,55}", info["record_id"]) and
              set(info["review"]) == set(SECTIONS) and all(
                isinstance(v, str) and 24 <= len(v.strip()) <= 2000 for v in info["review"].values()),
              "all eight findings required")
    r.require(all(isinstance(info[n], str) and 1 <= len(info[n].strip()) <= 2000 for n in
                  ("conflicts", "objections", "resolution", "power_mode", "prior_knowledge")),
              "unresolved review fields")
    for k in ("source_bundle_sha256", "history_sha256", "lineage_review_sha256", "release_sha256"):
        r.clean_hash(info[k])
    for key in ("recorded_utc", "source_retrieved_utc"):
        a.validate(info[key], "timestamp")
        r.require(datetime.fromisoformat(info[key]) <= datetime.now(timezone.utc), "future custody timestamp")
    r.require(type(info["expires"]) is int and time.time()+60 < info["expires"] <= time.time()+129600,
              "choose an explicit deadline within 36 hours")
    b = a.validate(info["bounds"], "bounds")
    r.require(all(type(b[k]) is int and b[k] <= v for k, v in limits(phase).items() if isinstance(v, int))
              and type(info["storage_estimate_bytes"]) is int and
              4096 <= info["storage_estimate_bytes"] <= b["storage_bytes"], "resource limit")
    authority.validate_keys(dict(keys, custodian=info["public_key"]))


def roots(state):
    raw = os.environ.get("DITS_RESEARCH_BACKUP", "")
    mirror = Path(raw)
    primary = state / "adaptive"
    r.require(raw and mirror.is_absolute() and mirror.resolve() == mirror and mirror.is_dir()
              and not mirror.is_relative_to(ROOT) and not ROOT.is_relative_to(mirror),
              "provide a separate protected offline backup root")
    r.require(primary.is_dir() and primary.resolve() == primary and primary.stat().st_dev != mirror.stat().st_dev,
              "independent backup volume required")
    return primary, mirror


def toolchain():
    """Identify the local toolchain without asking rustup to download or update it."""
    try:
        binary = Path(subprocess.run(["rustup", "which", "--toolchain", RUST, "rustc"], capture_output=True,
                                    check=True, timeout=10, text=True).stdout.strip())
        compiler = subprocess.run([str(a.safe(binary)), "-vV"], capture_output=True, check=True,
                                  timeout=10, text=True).stdout.splitlines()
    except (OSError, subprocess.SubprocessError):
        raise r.Invalid("reviewed offline rustc is missing") from None
    r.require("release: "+RUST in compiler, "compiler version drift")
    lock = (ROOT/"Cargo.lock").read_bytes()
    relevant = ("dits-core", "fastcdc", "blake3")
    versions = {x["name"]: x["version"] for x in tomllib.loads(lock.decode())["package"] if x["name"] in relevant}
    r.require(len(versions) == len(relevant), "missing dependency pins")
    return dict(build=BUILD, compiler=compiler, compiler_sha256=a.file_digest(binary),
                lock_sha256=r.sha(lock), packages=versions)


def environment(info):
    import psutil
    clock = {k: vars(time.get_clock_info(k)) for k in ("perf_counter", "process_time")}
    return dict(os=platform.platform(), cpu=platform.processor() or platform.machine(),
                memory=psutil.virtual_memory().total, clock=clock, affinity=info["core"],
                power_mode=info["power_mode"], tools=info["tools"], versions=versions(),
                features="release --frozen --no-default-features -p dits-core", profiles=12, rust=toolchain())


def check_bundle(path, code):
    """Prove the approved commit can be recovered without the local object store."""
    bundle = str(a.safe(path))
    try:
        # The empty repository has no remotes, alternates, templates or checkouts.
        # A hash alone would accept an incremental or truncated archive.
        with tempfile.TemporaryDirectory(dir=path.parent, prefix="verify-") as folder:
            r.git("init", "--bare", "--template=", "--quiet", folder)
            r.git("-C", folder, "bundle", "verify", bundle)
            heads = r.git("-C", folder, "bundle", "unbundle", bundle).decode("ascii")
            r.require(heads.splitlines() == [code+" HEAD"], "single reviewed HEAD bundle required")
            r.git("-C", folder, "fsck", "--strict", "--no-dangling", code)
    except (subprocess.SubprocessError, UnicodeError):
        raise r.Invalid("source bundle failed offline recovery verification") from None


def package(db, path, code, parent, keys):
    state = state_path(db)
    r.require(path.absolute() == state/"intake/custody.json", "fixed offline intake required")
    data = a.read_file(path.absolute(), 64000)
    info = r.parse(data)
    phase = info["phase"]
    r.require(not info["record_id"].casefold().startswith("excluded-"), "software test records cannot enter custody")
    r.require(phase in PHASES, "unknown phase")
    check_consent(info, code, phase, parent, keys)
    signature = a.read_file(state/"intake/custody.json.sig", 4096)
    authority.verify_signature("custodian", info["public_key"], APPROVAL, data, signature)
    primary, mirror = roots(state)
    for directory in (primary, mirror):
        r.require(shutil.disk_usage(directory).free > info["storage_estimate_bytes"] + 1024**2,
                  "reserve storage and backup space")
    vault = a.Vault(primary, mirror, info["bounds"]["storage_bytes"])
    pins, media = static(code)
    retained = {"media": {}, "prior": {}}
    for filename, ref in media.items():
        body = a.read_file(state/"intake/media"/filename, corpus.MAX_BYTES)
        r.require(r.sha(body) == ref["sha256"] and len(body) == ref["size"], "catalog mismatch")
        retained["media"][filename] = vault.put(body, filename+" · "+ref["license"], a.BLOB)
    refs = {}
    for name, key in (("publisher.html", "publisher"), ("paper.pdf", "paper"), ("source.bundle", "source_bundle"),
                      ("prior.json", "history"), ("lineage.json", "lineage_review"), ("access.json", "release")):
        payload = a.read_file(state/"intake"/name)
        digest = PAGE if key == "publisher" else info[key+"_sha256"]
        r.require(r.sha(payload) == digest, "intake digest mismatch")
        refs[key] = vault.put(payload, "Approved intake · "+name, a.JSON if name.endswith(".json") else a.BLOB)
        if key == "source_bundle":
            check_bundle(primary / refs[key]["locator"], code)
    historical = vault.load(refs["history"])
    r.require(historical.get("coverage") and historical.get("sources") and type(historical.get("files")) is list,
              "prior inventory required before intake")
    for source in historical["files"]:
        digest = source["sha256"]
        r.clean_hash(digest)
        r.require(source["provenance"], "missing prior provenance")
        if digest in retained["prior"]:
            continue
        prior = a.read_file(state/"intake/prior"/digest, corpus.MAX_BYTES)
        r.require(r.sha(prior) == digest, "prior input checksum mismatch")
        retained["prior"][digest] = vault.put(prior, "Historical screening input "+digest, a.BLOB)
    refs["source_inventory"] = vault.seal(retained, "Protected source files linked to catalog and history")
    refs["custody"] = vault.put(data, "Custodian release for "+phase)
    refs["signature"] = vault.put(signature, "Detached custodian signature", "application/ssh-signature")
    refs["hardware"] = vault.seal(environment(info), "Pinned environment")
    refs["tools"] = [vault.put(a.read_file(tool(name)), "Serial release build "+name, a.BLOB)
                     for name in ("adaptive_probe", "research_probe")]
    refs["catalog"] = a.source(CATALOG_PATH, code)
    return info, refs, pins, vault
