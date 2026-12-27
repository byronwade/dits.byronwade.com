# Frontier 02: Receiver frontier, set reconciliation, and remote CAS protocols

**Maturity:** Design

Domain monograph supporting the [2026 recursive technology frontier synthesis](../recursive-technology-frontier-2026.md)
for GitHub issue [`#39`](https://github.com/byronwade/dits.byronwade.com/issues/39)
and draft experiment `DITS-INV-0006` (`research/experiments/receiver-frontier/README.md`).
Subordinate to [STATUS.md](../../STATUS.md) and [ADR 0007](../../adr/0007-receiver-driven-sync.md).
Labels: **[local]**, **[literature]**, **[external]**, **[modeled]**.

## 1. Verified local receiver pathologies (`apps/cli/src/store/receive.rs`, `peer.rs`)

| Pathology | Exact location **[local]** | Impact **[modeled]** |
| --- | --- | --- |
| Serial per-object HTTP GETs | `receive.rs:284-348,455-458` | `1 GiB` of `64 KiB` chunks (`16,384` objects) at `40 ms` RTT = **`~655 s`** latency vs **`~8.6 s`** transfer at `1 Gbit/s` (`~76×` penalty) |
| Serial commit-chain walk | `receive.rs:350-388` | `history()` pops commits, decodes parents, and stops early only in `Incremental` mode (`base = Some`); `Advance` walks to root every sync |
| Present-object full re-reads | `receive.rs:315-319`, `objects.rs:726-737` | Every unique already-present object is fully read and BLAKE3-rehashed (`O(unique reachable bytes)` I/O) |
| `Advance`-mode `verify()` replay | `receive.rs:528-548,690` | `unchanged()` is always `false` when `base = None`, replaying every distinct historical `(path, entry)` version logically (`100` versions × `1 GiB` = `100 GiB` replay **[modeled]**) |
| HTTP `bounded()` limits | `peer.rs:251-265` | Accepts `StatusCode::OK` only (rejects `206 Partial Content`) and buffers full bodies (`32 × 64 MiB` count semaphore = `2 GiB` worst-case RSS **[modeled]**) |
| No-query / no-redirect base rule | `peer.rs:170-189` | Blocks query strings and redirects on `Peer::http`, preventing accidental presigned-URL credential reuse |

Note: `c = 32` concurrent GETs still fails to saturate a high-BDP pipe unless `c >= RTT · BW / S`: **`~76`** at `40 ms` and **`~229`** at `120 ms` for `64 KiB` objects on `1 Gbit/s` **[modeled]**.

## 2. Near-term Milestone-4 protocol primitives (`Prototype`, `#39`)

1. **Sender-ordered commit list:** `GET v1/commits?have=<tip>&want=<tip>&limit` (`33 B/commit` or `38 B` with declared length) removes the `H`-RTT serial commit chain.
2. **Framed `ReadObjects` batching (`<= 4 MiB` frames) + byte-budget semaphore:** Fetch multiple small objects per HTTP response with a **`<= 256 MiB` in-flight byte budget** (never a naive count semaphore) and bounded per-object framing checks matching `Payload::limit()`.
3. **Per-commit delta lists (`38 B/new object`):** For ADR 0007's single-branch fast-forward sync (`H ⊆ G`), `Δ(c) = Reach(c) \ Reach(parent(c))` delivers exact missing objects at **`38 B/obj`**, beating every symmetric-difference reconciliation protocol.
4. **REAPI v2.13+ vocabulary correction:** GitHub issue `#39` mentions `SplitBlob`/`SpliceBlob`, which were introduced in Bazel REAPI **v2.12** and became **unsupported in v2.13**, replaced by `GetChunkMapping` and `RegisterChunkMapping` ([bazelbuild/remote-apis](https://github.com/bazelbuild/remote-apis)). Use REAPI as terminology only (`FindMissingBlobs`, chunk mappings) without pulling gRPC/`tonic` into the `reqwest` CLI.
5. **Store-generation-bound `closure` markers (`Prototype`, off by default):** Wave 3 flagged unauthenticated `closure/<commit>` files as CRITICAL because freeze/thaw tier moves (`objects.rs:75-77`), GC, `fsck` repair, backup restore, or repo copies make them stale, letting `Advance` publish refs over incomplete history. Required invariants:
   - Bind every marker to a monotonic `store_generation` incremented on **every** delete, tier move, or repair.
   - Still verify object **existence**; skip only payload re-hash.
   - For structurally shared `TreeNodeV2` manifests, key markers by **subtree node ID**, not only commit ID.
   - Keep disabled by default until fault-injection tests pass.

## 3. Four-regime reconciliation comparison (`[modeled]`)

Assumptions: `N = 10^6` objects, mean size `S = 64 KiB`, bandwidth `1 Gbit/s`, HTTP/2 `c = 32` for rows (b, d, e, f). **`FF`** = fast-forward (`H ⊆ G`); **`arb`** = arbitrary-subset holdings. Total wall clock (seconds) = discovery + fetch; payload transfer floor in header.

| Method | A: `d=10` FF, `40 ms` (`0.005 s`) | B: `d=5k` FF, `40 ms` (`2.62 s`) | C: `d=500k` arb, `40 ms` (`262 s`) | D1: `d=5k` FF, `120 ms` (`2.62 s`) | D2: `d=5k` arb, `120 ms` (`2.62 s`) |
| --- | ---: | ---: | ---: | ---: | ---: |
| **(a)** ADR 0007 serial GET | `0.45` | `202.7` | `20,262` *(5.6 h)* | `602.7` | `602.7` |
| **(b)** `c=32` + commit-delta list | `0.12` | `6.36` | `625.4` | `19.1` | `19.4` |
| **(c)** `4 MiB` framed batch (8 in flight) | `0.16` | `2.74` | **`262.3`** | **`2.98`** | **`2.98`** |
| **(d)** Prolly BFS (ID-keyed, `4 KiB` node) | `0.20` | `6.57` | `625.5` | `19.5` | `19.5` |
| **(e)** RBSR (`negentropy 0.5.3`, `B=16`) | `0.28` | `6.57` | `625.8` | `19.6` | `19.6` |
| **(f)** Batched RIBLT (`B₀=16,384`, `g=2`) | `0.13` | `6.37` | `625.4` | `19.1` | `19.1` |

Discovery bytes (excluding payload and per-object headers **[modeled]**):

| Method | A (`d=10` FF) | B (`d=5k` FF) | C (`d=500k` arb) | D1 (`d=5k` FF) | D2 (`d=5k` arb) |
| --- | ---: | ---: | ---: | ---: | ---: |
| **(b)** Commit-delta list (`38 B/obj`) | `0.4 KB` | **`190 KB`** | `38 MB` *(full closure)* | **`190 KB`** | `38 MB` |
| **(d)** Prolly ID-keyed worst case | `45 KB` | `16.3 MB` | `41 MB` | `16.3 MB` | `16.3 MB` |
| **(e)** RBSR (`16 B` fingerprint) | `20 KB` | `5.9 MB` | `65.6 MB` | `5.9 MB` | `5.9 MB` |
| **(f)** RIBLT (`47 B` sym, `ρ=1.35–1.72`) | `6 KB` *(B₀=128)* / `770 KB` | `770 KB` | `34.9 MB` | `770 KB` | `770 KB` |

Key lessons:

- **Batching bodies beats discovery cleverness:** rows (b, d, e, f) tie on wall clock because `c = 32` per-object fetch (`6.28 s` / `18.8 s`) dominates discovery; only `4 MiB` framed batches or pack `Range` GETs approach the transfer floor.
- **Structure-keyed Prolly beats ID-keyed Prolly:** random-ID keys scatter `d = 5k` edits across `~3,935` leaves (`16.3 MB` **[modeled]**). Keying by path/commit/manifest offset clusters edits (~`100` leaves ≈ `0.42 MB` **[modeled]**) and supports zero-compute static CDN caching ([DoltHub Prolly Tree](https://docs.dolthub.com/architecture/storage-engine/prolly-tree)).
- **Why RIBLT is `Rejected` for current Dits scope:** Yang, Gilad & Alizadeh (SIGCOMM 2024, [arXiv:2402.02668](https://arxiv.org/abs/2402.02668), reference Go oracle [yangl1996/riblt](https://github.com/yangl1996/riblt)) achieve `~1.35·d` coded symbols (`1.72·d` peak at `d = 4` **[literature]**). With `ℓ = 38 B` (`kind 1 + ID 32 + len 5`), an `8 B` checksum symbol is `~47 B` (`63–81 B/diff` **[modeled]**), strictly worse than `38 B/new object` commit-delta lists on fast-forward sync. Static unkeyed prefixes (`m = 2^16`, `16 B` truncated BLAKE3 checksum → `55 B/sym ≈ 3.6 MB`) are grindable into decode failure against a hostile committer (and `riblt 0.1.1` on crates.io has **unknown/non-standard license metadata**). Revisit only if Milestone 5+ introduces arbitrary-subset partial clones (`d* ≈ 0.47–0.60·N` vs full ID list, commit-ancestry-scoped `H_S` excluding stray local objects, hard `m_max` cap + automatic BFS fallback).
- **RBSR (`Defer`):** Meyer ([arXiv:2212.13567](https://arxiv.org/abs/2212.13567)) / [`negentropy 0.5.3`](https://docs.rs/negentropy/0.5.3/negentropy/) (`MIT`) requires an interactive multi-round responder (`~5–6` rounds) and does not suit static object buckets.

## 4. Zero-compute S3 / Cloudflare R2 static-pack CAS (`Defer`, Milestone 4–5)

Model inspired by Hugging Face Xet's `64 MiB` / `<= 8,192`-chunk immutable xorbs ([Xet docs](https://huggingface.co/docs/xet/index), [upload protocol](https://huggingface.co/docs/xet/upload-protocol)), keeping credentials and cloud SDKs strictly outside `packages/dits-core` (`AGENTS.md`).

- **Range lookup math **[modeled]** (`N = 10^6`, `64 KiB` avg → `~976` packs of `64 MiB`):** Binary searching flat `DITSIDX1` (`52 MB`, no fanout) takes `~14` sequential dependent `Range` GETs + tail (`~600 ms` @ `40 ms` RTT). A `256`-fanout `DITSMIDX` bucket (`~39 KB` after `1 KiB` cached fanout) takes **1 Range GET**, followed by `1` pack record `Range` GET (plus `DPK1` `48 B` header and full BLAKE3 verification; lengths come from manifests/delta lists because `10 B` flat midx omits `len`). On Cloudflare R2 ([pricing](https://developers.cloudflare.com/r2/pricing/) **[external]**), Class B GETs cost `~$0.36/M`: `500k` loose GETs `≈ $0.18` vs `~488` pack `Range` GETs `≈ $0.0002`.
- **Optional wire-only Bao for `>= 1 MiB` objects:** Small pack records already abort on failure at record size (`<= 64 KiB`) via `DPK1.content_hash`. Sub-chunk `16 KiB` Bao verification (`0.390625%` outboard **[modeled]**) only improves abort latency for `1–64 MiB` objects over slow links; keep it out of `DITSOBJ1` (`27 B` prefix) and outside persisted ADR 0008 indexes.
- **`refs.json` conditional-write CAS:** Single object `<= 1 MiB` (never multipart — multipart conditions apply per upload semantics, not atomically across parts; ETags are opaque version tokens, **never** content hashes under multipart or SSE-KMS: [S3 conditional writes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html), [S3 API Object](https://docs.aws.amazon.com/AmazonS3/latest/API/API_Object.html), [R2 S3 API](https://developers.cloudflare.com/r2/api/s3/api/), [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)). Write order: (1) `PUT packs/<id>` with `If-None-Match: *`, (2) `PUT midx/<id>`, (3) `PUT refs.json` with `If-Match: "<etag>"`. Handle `412` by re-reading and checking fast-forward divergence (never force), `409` with full-jitter retry, `5xx`/timeout by re-`GET` matching own `writer` nonce, and `501` by failing closed.
- **Wave-3 orphaned-pack GC race fix (CRITICAL):** Because ETag leases fence `refs.json` and **not** pack uploads, GC must delete only packs absent from **all** retained MIDX generations **and** older than a server-clock grace period (`max_upload_duration + safety margin`), checking whether `LastModified` reflects initiation or completion for multipart uploads on each provider. Writers re-`HEAD` newly referenced packs after CAS.
- **SSRF-hardened `PresignedPackTicket` / `PackClient`:** Separate `TicketUrl` type outside `Peer::http` (`peer.rs:170-189`) enforcing `https`-only, `redirect::Policy::none()` (blocking `reqwest`'s default 10-redirect chain), **zero** `Authorization`/cookie headers, pinned host allowlist, resolve-then-connect IP denylist blocking loopback, RFC1918, `169.254.169.254`, `0.0.0.0`, IPv4-mapped IPv6 `::ffff:a.b.c.d`, and NAT64 `64:ff9b::/96`, exact `/<bucket>/packs/<hex>.pack` path, `X-Amz-*` query key allowlist, and `X-Amz-Expires <= 900 s` ([R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [AWS SigV4](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv.html)).
- **Advisory leases (`Defer`):** Local `apps/cli/src/store/locks.rs` uses wall-clock `SystemTime` and non-atomic `File::create` (unsuitable for remote leases). Remote leases should use `locks/<name>.json` CAS judged by server `Date - Last-Modified` plus monotonic local renewal timers ([RFC 5905](https://www.rfc-editor.org/rfc/rfc5905)), treating the `refs.json` ETag chain (`fence = gen`) as the true correctness fence ([Kleppmann 2016](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html), [Chubby](https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/)).

## 5. Open verification items

Provider-specific S3/R2 `ConditionalRequestConflict` / `LastModified` behaviors, `riblt` license metadata remediation, and real `h`/`B_0`/`d` measurements remain unverified until `DITS-INV-0006` passes review and executes under [the permanent record policy](../../../research/RECORDS.md).
