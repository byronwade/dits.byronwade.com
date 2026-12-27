# Frontier 08: Creative pipeline DCC integration, Git LFS migration, and `gitoxide` evaluation

**Maturity:** Design

Domain monograph supporting Part II of the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md)
for [ROADMAP.md](../../../ROADMAP.md) Milestones 4–6 and GitHub issues
[`#38`](https://github.com/byronwade/dits.byronwade.com/issues/38)–[`#39`](https://github.com/byronwade/dits.byronwade.com/issues/39).
Subordinate to [STATUS.md](../../STATUS.md), [active architecture](../../architecture/active-architecture.md),
and [nle-parsers.md](../../architecture/nle-parsers.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

Product builds, `packages/dits-core`, and `apps/cli` stay offline, Python-free, and license-clean (`Apache-2.0 OR MIT`).
Exact byte identity, canonical decoded identity, derived renditions (cooked DDC / XML side-indexes), and
perceptual similarity remain strictly disjoint.

## 1. Immediate build hygiene and security fixes (`Adopt`)

| Location (`apps/cli/...`) | Verified local defect (incl. Wave-3 catches) | Required fix |
| --- | --- | --- |
| `Cargo.toml:42,115,128` | `git2 = "0.22"` has `default = []` **[external]**, yet non-Windows targets enable `vendored-openssl` for unused network code; `[profile.release]` (`:115`) is ignored by Cargo (non-root manifest). | Remove Unix `vendored-openssl`; move `[profile.release]` to workspace root `Cargo.toml`. |
| `src/dependency/parser.rs:211,351,361,466,577-580` | Unbounded `read_to_string`/`read_to_end` across `PremiereParser` (`:211`), `ResolveParser` (`:351,:361`), `FcpParser` (`:466`), **and `AfterEffectsParser` (`:577-580`, caught by Wave 3)** — gzip/zip/AEP RAM DoS. | Wrap readers in `.take(MAX_XML_BYTES + 1)` (`64 MiB`), cap total ZIP entry bytes, reject before UTF-8 conversion/regex scan. |
| `src/dependency/parser.rs:647,680-701` & `validator.rs:124` | `create_media_reference` (`:647`) calls `normalized.exists()` **before** `validator.rs:124` checks repo containment — creating a Windows UNC/SMB outbound-auth & existence oracle (**Wave 3**). `decode_file_url` (`:680-701`) pushes `byte as char` (corrupting UTF-8 `%C3%A9`). `starts_with` misses unnormalized `..`. | Pure-lexical `normalize_components` rejecting `..` escapes and UNC/drive switches **before** any `exists()` call; decode `%XX` into `Vec<u8>` before `String::from_utf8`. |
| `src/store/locks.rs:97,108,200-212` | `:97` `.unwrap_or_default()` silently wipes corrupt `locks.json` (**Wave 3**); `:108` truncates in place via `File::create`; `:209` skips saving when the final lock expires (`!self.locks.is_empty()`), dropping errors. | Quarantine corrupt `locks.json` and fail closed; write via `atomic::replace_file`; save whenever `expired_removed > 0` (`io::Result<usize>`). |
| `src/store/ingest.rs:723-735` & `core/storage_strategy.rs:294,371` | `is_unknown = extension().is_none()` skips probing unrecognized extensions (`.wgsl`, `.mdx`); known exts skip `max_line_len`, routing `<= 32 MiB` minified JSON into `GitText`; `take(8192)` splits UTF-8 scalars; `:294` mislabels `.drp` as SQLite (exports are ZIP+XML). | Trim 8 KiB probe to `valid_up_to()`, enforce `max_line_len <= 4096`, reject NUL / gzip (`1F 8B`) / zstd (`28 B5 2F FD`) / `BLENDER` magic on all `GitText` candidates (classifier ADR if routing changes). |
| `src/commands/dependency.rs` vs `commands/advanced/dependency.rs` | Duplicate CLI modules; `STATUS.md:119` marks `dependency` Current while `nle-parsers.md` marks it Experimental. | Deduplicate modules and align maturity labels. |

## 2. `StorageStrategy::Hybrid`: exact container + derived XML side-index (`Prototype`)

Because RFC 1951 ([DEFLATE](https://www.rfc-editor.org/rfc/rfc1951)) specifies only decoding (levels/heuristics differ across `zlib`, `zlib-ng`, `zlib-rs`, `miniz_oxide`), RFC 1952 ([GZIP](https://www.rfc-editor.org/rfc/rfc1952)) embeds wall-clock `MTIME`/`XFL`/`OS`/extra headers, and ZIP headers vary by DOS timestamp and extra fields, **no stateless re-encoder can reconstruct original `.prproj`/`.drp` bytes reliably**. Store exact `.prproj`/`.drp`/`.aep` bytes in `DitsChunk` (preserving Layer 1 byte identity) paired with a disposable derived canonical XML side-index (keyed by `source_content_blake3` + `parser_version`, excluded from sync/reachability). **Wave-3 downgrade (`Adopt -> Prototype`):** requires an accepted classifier/format ADR and Milestone 3 alignment with `nle-parsers.md`.

## 3. `git2` vs. `gix` and single-store `.dits/objects/git` consolidation (`Defer`)

- **Live `cargo info` `MSRV 1.95` cliff (Wave-3 downgrade `Prototype -> Defer`):** Latest `gix 0.91.0`, `gix-odb 0.88.0`, `gix-merge 0.24.0`, `gix-diff 0.71.0`, `gix-object 0.67.0`, and `gix-attributes 0.38.0` **all jumped to `rust-version = "1.95"`** **[external]**, failing both workspace `1.89` and installed `rustc 1.91.1`. Pinning the older `1.88`-MSRV wave (`gix-merge = "=0.23.0"`, `gix-odb = "=0.87.0"`, `gix-object = "=0.66.1"`, `gix-diff = "=0.70.0"`, `gix-attributes = "=0.37.1"`) freezes security/bugfix updates, and `gix-diff`'s `blob` feature pulls `Apache-2.0`-only `imara-diff 0.2.0` (note `apps/cli` already carries `similar 2.7.0`, `Apache-2.0`). Wait until workspace MSRV rises or an upstream LTS patch branch exists before cutting over from `git2 0.22.0` (`MSRV 1.87`, `MIT OR Apache-2.0`).
- **Retiring `.dits/objects/git` writes (`Defer` behind `#38` & `#39`):** Storing `<= 32 MiB` `GitText` payloads directly as `DITSOBJ1` `ObjectKind::Blob` (`MAX_BLOB_PAYLOAD = 64 MiB`) would eventually eliminate double `fsync`, `unsafe` `isolate_libgit2()`, and the disabled-encryption blocker (`STATUS.md:128-132`). However, Wave 3 downgraded it from `Prototype -> Defer` because changes touch `manifest.rs`, `index.rs`, `materialize.rs`, `fsck.rs`, `reachability.rs`, `receive.rs`, and `remote_server.rs`, spanning Milestones 1, 2, and 4.

## 4. Git LFS migration, remote `+l` leases, and OpenAssetIO (`Defer`, M4–M6)

- **Reversible Git + Git LFS interop (`.dits/interop/git-lfs-map.v1`, ADR-gated):** Map `BLAKE3 <-> LFS SHA-256` ([LFS v1 spec](https://github.com/git-lfs/git-lfs/blob/main/docs/spec.md), [Batch API](https://github.com/git-lfs/git-lfs/blob/main/docs/api/batch.md), [Locking API](https://github.com/git-lfs/git-lfs/blob/main/docs/api/locking.md)), raw Git commit envelopes (never rewrite signed commits), `.gitattributes`, and quarantined `120000`/`160000` tree entries. Parse `< 1,024 B` pointers strictly in-memory with **zero external clean/smudge filter execution**, neutralizing [CVE-2021-21300](https://nvd.nist.gov/vuln/detail/CVE-2021-21300) and [CVE-2025-26625 / GHSA-6pvw-g552-53c5](https://github.com/git-lfs/git-lfs/security/advisories/GHSA-6pvw-g552-53c5) **[external]** alongside `materialize.rs:327`'s regular-file-only writes.
- **Offline partition contract for `+l` locks (ADR-gated):** When `.ditsattributes` `lockable` (`FILE_ATTRIBUTE_READONLY` / `0444`) is active and the Milestone-4 lock server is unreachable, `dits unlock` fails closed. Explicit `--break-lease --reason "..."` records `local_quarantine`, forks `wip/<user>/<asset>-<utc>`, and blocks direct commits to tracked upstream branches until explicit resolution.
- **Zero-Python DCC integration (ADR-gated, M5–M6):** No `openassetio` crate exists on crates.io **[external]**. Keep `packages/dits-core` and `apps/cli` Python-free by shipping an optional out-of-tree native plugin speaking [OpenAssetIO](https://github.com/OpenAssetIO/OpenAssetIO)'s `extern "C"` ABI (`openassetio-core-c`, `Apache-2.0`) + [OpenAssetIO-MediaCreation](https://github.com/OpenAssetIO/OpenAssetIO-MediaCreation) + [`usdOpenAssetIOResolver`](https://github.com/OpenAssetIO/usdOpenAssetIOResolver) AR2, calling pinned `dits --no-refresh`. Strictly distinguish `dits://<repo>/cas/blake3:<hex>` (verified master) from `.../rendition/<blake3>?master=...` (derived output), rejecting perceptual sketches as locators. Pair with Unreal `ISourceControlProvider` (keeping Zen Server DDC separate as derived renditions) and read-only Blender asset libraries (`blender_assets.cats.txt` as `GitText`, uncompressed `.blend` for FastCDC reuse).

## 5. Summary verdicts (Frontier 08)

| Item | ADR gate | Crate / license / MSRV | Verdict |
| --- | --- | --- | --- |
| Remove Unix `vendored-openssl` (`Cargo.toml:128`) & move `[profile.release]` | None | Removes `openssl-sys` | **Adopt** |
| Fix `parser.rs` bounds (`:211,:351,:361,:466,:580`), UNC guard (`:647`), UTF-8 URL, `validator.rs:124`, `ingest.rs:723`, `locks.rs:97,108,209` | Classifier ADR for routing | Zero new crates | **Adopt** *(security)* |
| `StorageStrategy::Hybrid` exact `DitsChunk` + derived canonical XML side-index | Required | Zero new crates | **Prototype** *(downgraded)* |
| `gix-merge = "=0.23.0"` + `imara-diff 0.2.0` replacing `git2::merge_file` | None | `gix` `0.24+`=`1.95`; `imara-diff` `Apache-2.0` only | **Defer** *(downgraded)* |
| Unified `DITSOBJ1`/`DITSPACK` `ObjectKind::Blob` retiring `.dits/objects/git` | Required | `gix-odb = "=0.87.0"` (`0.88+`=`1.95`) | **Defer** *(downgraded)* |
| `git-lfs-map.v1`, remote `+l` leases (`--break-lease`), out-of-tree `openassetio-core-c` / UE5 | Required (3 ADRs) | Out-of-tree C/C++17 `Apache-2.0` | **Defer** (M4–M6) |

## Primary sources

- [RFC 1951 (DEFLATE)](https://www.rfc-editor.org/rfc/rfc1951) · [RFC 1952 (GZIP)](https://www.rfc-editor.org/rfc/rfc1952)
- [Git LFS v1 Spec](https://github.com/git-lfs/git-lfs/blob/main/docs/spec.md) · [Batch API](https://github.com/git-lfs/git-lfs/blob/main/docs/api/batch.md) · [Locking API](https://github.com/git-lfs/git-lfs/blob/main/docs/api/locking.md) · [CVE-2021-21300](https://nvd.nist.gov/vuln/detail/CVE-2021-21300) · [GHSA-6pvw-g552-53c5 / CVE-2025-26625](https://github.com/git-lfs/git-lfs/security/advisories/GHSA-6pvw-g552-53c5)
- [`gitoxide` crate status](https://github.com/GitoxideLabs/gitoxide/blob/main/crate-status.md) · [`OpenAssetIO`](https://github.com/OpenAssetIO/OpenAssetIO) · [`OpenAssetIO-MediaCreation`](https://github.com/OpenAssetIO/OpenAssetIO-MediaCreation) · [`usdOpenAssetIOResolver`](https://github.com/OpenAssetIO/usdOpenAssetIOResolver)
- [Unreal Source Control](https://dev.epicgames.com/documentation/en-us/unreal-engine/source-control-in-unreal-engine) · [Unreal Zen Server](https://dev.epicgames.com/documentation/en-us/unreal-engine/zen-server-in-unreal-engine) · [Blender Asset Libraries](https://docs.blender.org/manual/en/latest/files/asset_libraries/introduction.html) · [Blender Asset Catalogs](https://docs.blender.org/manual/en/latest/files/asset_libraries/catalogs.html)
- Crates (`cargo info`): [`git2`](https://crates.io/crates/git2/0.22.0) · [`gix-merge`](https://crates.io/crates/gix-merge/0.23.0) · [`gix-odb`](https://crates.io/crates/gix-odb/0.87.0) · [`gix-object`](https://crates.io/crates/gix-object/0.66.1) · [`gix-diff`](https://crates.io/crates/gix-diff/0.70.0) · [`gix-attributes`](https://crates.io/crates/gix-attributes/0.37.1) · [`imara-diff`](https://crates.io/crates/imara-diff/0.2.0)
