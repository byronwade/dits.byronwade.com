<div align="center">
  <a href="https://github.com/byronwade/dits">
    <img src=".github/assets/dits-readme-hero.png" alt="Dits: Git-native version control for huge binary and media files. A 4.8 GB ProRes clip is split into content-defined chunks, and a commit that changes one section stores only the one changed chunk." width="100%" />
  </a>
</div>

<h1 align="center">Dits</h1>

<p align="center"><strong>Open, local-first version control for large media and asset pipelines.</strong></p>

<p align="center">
  Version control for huge binary files (video, audio, 3D, design, and datasets)
  that works alongside Git, without Git LFS pain.
</p>

<p align="center">
  <a href="https://github.com/byronwade/dits/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/byronwade/dits/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <a href="https://www.npmjs.com/package/@byronwade/dits"><img alt="npm" src="https://img.shields.io/npm/v/@byronwade/dits?logo=npm&label=npm" /></a>
  <a href="https://www.npmjs.com/package/@byronwade/dits"><img alt="npm downloads" src="https://img.shields.io/npm/dm/@byronwade/dits?logo=npm&label=downloads" /></a>
  <a href="LICENSE"><img alt="License: Apache-2.0 OR MIT" src="https://img.shields.io/badge/license-Apache--2.0%20OR%20MIT-97a927" /></a>
  <a href="https://github.com/byronwade/dits/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/byronwade/dits?style=flat&logo=github" /></a>
  <a href="https://github.com/sponsors/byronwade"><img alt="Sponsor Dits" src="https://img.shields.io/badge/sponsor-Dits-ea4aaa?logo=githubsponsors" /></a>
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> ·
  <a href="#what-dits-is-for"><strong>What it is for</strong></a> ·
  <a href="docs/STATUS.md"><strong>What works</strong></a> ·
  <a href="https://dits.byronwade.com"><strong>Website</strong></a> ·
  <a href="ROADMAP.md"><strong>Roadmap</strong></a> ·
  <a href="RESEARCH.md"><strong>Research</strong></a> ·
  <a href="CONTRIBUTING.md"><strong>Contribute</strong></a> ·
  <a href="https://github.com/sponsors/byronwade"><strong>Sponsor</strong></a>
</p>

> [!WARNING]
> **Alpha, v0.1.5.** Evaluate Dits on disposable or independently backed-up
> projects, not as the only copy of important data. The local engine works;
> Internet repository sync, P2P, hosted services, and official SDKs do not.
> See the [authoritative implementation status](docs/STATUS.md).

## What Dits is for

Git is excellent at code and poor at big binary files. Every time a multi-gigabyte
file changes, Git stores another whole copy, and Git LFS moves that problem to a
separate store with pointer files, bandwidth quotas, and file locking. Most
creative teams end up with folders named `final_v7_really_final` instead of a
real history.

Dits is built for the files Git struggles with:

- **Video and film**: 4K/8K footage, ProRes and RAW clips, graded masters, audio stems
- **3D and games**: Blender and other 3D scenes, models, textures, and game assets
- **Design**: PSD, Figma exports, and Affinity project files
- **Machine learning**: datasets and model checkpoints

It is for filmmakers, editors, game developers, 3D artists, designers, and ML
researchers who want commits, branches, diffs, and history for those files, on
their own machine, next to the code Git already tracks.

<p align="center">
  <img src="docs/assets/readme/05-industry-leaps.svg" alt="Five industries that produce large binaries Dits can version locally: film and VFX footage and EXR plates; game maps, textures, and builds; ML checkpoints and datasets; CAD, BIM, and LiDAR; audio stems and scientific rasters. All share one FastCDC plus BLAKE3 object store in .dits/objects. Dits is a local CLI, not a studio, engine, CAD, or ML product." width="100%" />
</p>
<p align="center"><em>The same local object model covers the files these trades already make. Unchanged bytes can share chunks. A re-encode usually cannot. No vertical plugin is shipping.</em></p>

What that changes in practice:

| The problem | What Dits does |
|---|---|
| Editing a 10 GB video, scene, or PSD stores another 10 GB on every commit | Splits the file into content-defined chunks and stores only the chunks that actually changed |
| Binary assets end up outside version control, or locked behind Git LFS | Keeps Git-style local history for binaries: `add`, `commit`, `log`, `diff`, branches, tags, and checkout |
| Code and assets live in separate histories | Routes text-like files through embedded Git objects and large binary files through the Dits chunk store, in one local repository |
| A corrupted or truncated object can go unnoticed | Verifies every stored object against its content-derived BLAKE3 identifier before trusting it |

How much a commit saves depends on the edit. Inserting, trimming, or changing
part of an otherwise identical file usually reuses most chunks. Re-encoding,
recompressing, or exporting a file again can change most or all of its bytes,
and then most chunks are new.

<p align="center">
  <img src="docs/assets/readme/03-storage-models.svg" alt="Four storage models for the same large binary: Git stores another whole blob per version; Git LFS keeps a pointer in Git and the whole object in a separate store; Perforce and cloud folders keep file-level copies on a server or drive; Dits is local-first, with FastCDC chunks named by BLAKE3 in .dits/objects and reused by Git-shaped commits." width="100%" />
</p>
<p align="center"><em>Architecture, not a benchmark. Chunking and content-addressed storage already exist in other systems. Dits composes them as local, verifiable, Git-shaped history for mixed text and large binaries.</em></p>

## How it works

<p align="center">
  <img src="docs/assets/readme/01-content-defined-chunking.svg" alt="Streaming FastCDC splits shot_010.mov into variable-size chunks A through E, each named by BLAKE3. A later edit inside former chunk C writes only new chunks F and G; chunks A, B, D, and E are reused from .dits/objects/chunks, while C is kept for the first commit." width="100%" />
</p>
<p align="center"><em>Streaming FastCDC chooses boundaries from the bytes themselves. BLAKE3 names each chunk. A later edit writes only the chunks whose bytes changed.</em></p>

1. **Chunk.** FastCDC content-defined chunking splits each large binary file at
   boundaries determined by the content itself. When bytes are inserted or
   changed in one place, the boundaries elsewhere stay the same, so unchanged
   regions still produce the same chunks. Large classified binaries stream
   through the chunker so peak buffers track `max_size`, not the whole file.
2. **Address.** Each chunk is hashed with BLAKE3. That hash is the chunk's
   identity, so identical chunks are stored once and reads can be verified.
3. **Record.** A commit records a manifest of the chunks that make up each file,
   plus the embedded Git objects for text. Checking out a commit rebuilds each
   file byte for byte from its chunks.
4. **Work locally.** The repository lives in a `.dits` directory. Commands follow
   the Git shape you already know, and everything runs offline.

<p align="center">
  <img src="docs/assets/readme/02-snapshot-history.svg" alt="HEAD points at refs/heads/main, then commit c2. Commit c1 and commit c2 each name a manifest. Both manifests list shot_010.mov as ordered Dits chunks and notes.txt as an embedded Git object. The shared .dits/objects store holds commits, manifests, chunks A through G, and the Git object for notes.txt, so identical chunks live once." width="100%" />
</p>
<p align="center"><em>A commit names a manifest, the snapshot tree. File entries point at ordered chunks in <code>.dits/objects</code>. Two versions share identical chunks on disk. Text-like files can use embedded Git objects in the same local repository.</em></p>

<p align="center">
  <img src="docs/assets/readme/07-hybrid-workflow.svg" alt="One Dits commit stores text-like files such as engine.cpp, shade.glsl, export.py, and project.toml as embedded Git objects, and large binaries such as shot_010.mov, sky.exr, weights.safetensors, and wing.sldasm as FastCDC chunks. Checkout reconstructs both sides from the same HEAD." width="100%" />
</p>
<p align="center"><em>Hybrid storage is current. Text can keep line-oriented Git history. Large binaries use chunked BLAKE3 objects. One commit names both, so code and assets are snapshotted together.</em></p>

<p align="center">
  <img src="docs/assets/readme/06-revision-compounding.svg" alt="Side-by-side structural comparison: whole-file copies accumulate another complete object at revision 1, 10, and 50, while a Dits chunk store keeps identical FastCDC chunks once and writes new chunks only for changed byte ranges. Footer states this is scaling behavior, not a savings percentage." width="100%" />
</p>
<p align="center"><em>Whole-file copies grow with the revision count. A chunk store grows by changed regions. This is architecture, not a measured percentage. Re-encoding still writes mostly new chunks.</em></p>

<p align="center">
  <img src="docs/assets/readme/04-verified-byte-recipes.svg" alt="Experimental research diagram of RecipeV1: an immutable source file stays as chunks; a small verified program pins the source manifest and path, copies ranges, applies a bounded edit, and records the output length and BLAKE3; readers reconstruct the exact result and check the full-file digest. Ordinary FastCDC chunks remain the fallback." width="100%" />
</p>
<p align="center"><em>Experimental research, not a shipped default. A RecipeV1 program can describe an exact new file from an immutable source. Imported masters stay restorable. If no recipe fits, Dits stores ordinary FastCDC chunks. See <a href="docs/adr/0005-verified-byte-recipes.md">ADR 0005</a> and <a href="docs/STATUS.md">implementation status</a>.</em></p>

## Quick start

The published v0.1.5 npm artifact contains Apple-silicon macOS and Windows x64
binaries. Other targets can [build from source](docs/user-guide/getting-started.md#build-the-source).
The release workflow already builds the full platform matrix for future
publishes.

```bash
npm install -g @byronwade/dits

mkdir dits-demo && cd dits-demo
dits init
printf 'first version\n' > notes.txt
dits add notes.txt
dits commit -m "First exact snapshot"
dits log
```

Then edit `notes.txt`, run `dits diff`, and commit again. The same commands
apply to a large binary file: `dits add shot_010.mov`, `dits commit`, edit the
file, and commit again.

Branches work the way you expect:

```bash
dits branch experiment
dits switch experiment
dits checkout HEAD
dits fsck
```

The full [safe evaluation guide](docs/user-guide/getting-started.md) covers
restore and hash verification. The npm launcher uses a binary already contained
in the package. Dits is not currently published to crates.io or Homebrew, and
there is no `curl | sh` installer.

## What you can use today

The current Rust workspace provides a local, offline alpha:

- Git-shaped `init`, `add`, `status`, `commit`, `log`, `diff`, `checkout`,
  branch, tag, merge, rebase, stash, worktree, sparse-checkout, and recovery
  workflows;
- FastCDC chunking, BLAKE3 content IDs, byte-identical chunk reuse, verified
  reads, and byte-exact reconstruction paths;
- hybrid text and binary storage in one repository;
- local filesystem clone, integrity inspection, read-only GC reporting, locks,
  audit, metadata, dependency, lifecycle, and repository-inspection tools;
- bounded MP4/ISOBMFF handling plus experimental FACR video/photo, proxy, and
  feature-gated local FUSE paths.

The exact command-by-command boundary lives in
[`docs/STATUS.md`](docs/STATUS.md) and the generated
[`CLI reference`](docs/user-guide/cli-reference.md).

## Status: alpha v0.1.5

Dits is an alpha. Local history, chunked storage, and verification work today.
Network `push`, `fetch`, and network clone are disabled; experimental source
builds can exchange one branch with a trusted local path or HTTP(S) source.
Treat the repository format as unstable, and keep independent backups.

| Layer | Status | Goal |
|---|---|---|
| Exact source history | **Current alpha** | Verifiable local history and reconstruction for mixed text and binary projects |
| Media-aware storage | **Current + experimental** | Preserve exact masters while representing supported structure and derived renditions separately |
| Reproducible asset graph | **Research** | Make edits, dependencies, timelines, and provenance explicit and interoperable |
| Verified collaboration | **Roadmap** | Exchange missing objects and update refs safely over an open, transport-independent protocol |

The longer-term direction is closer to **Git plus a reproducible build graph for
media** than another cloud drive or Git LFS wrapper: being able to ask which
exact sources, edits, tools, and settings produced a final render, and to verify
that answer on another machine. Dits does not claim that today. Read the
[roadmap and acceptance gates](ROADMAP.md).

<p align="center">
  <img src="docs/assets/readme/08-future-frontier.svg" alt="Roadmap and experimental direction: send only missing objects over a verified protocol, switch branches by reconstructing from shared local objects, and describe exact edits with RecipeV1. Local history is current. Network push, fetch, hosted services, P2P, packfiles, and instant or petabyte claims are not current." width="100%" />
</p>
<p align="center"><em>Direction, not a shipped team product. Experimental source builds can fast-forward one branch from a trusted local or HTTP(S) source. Network <code>push</code>, <code>fetch</code>, and network clone remain disabled.</em></p>

## Evidence, not adjectives

The latest checked-in [benchmark artifact](benchmarks/latest.json) was recorded
on an Intel Xeon Linux runner at commit `15a8bda`. It includes both component
microbenchmarks and a bounded 32 MiB repository scenario:

| Measurement | Observed result |
|---|---:|
| BLAKE3 hashing, 1 MiB blocks | 6,713.14 MB/s |
| FastCDC chunking, 32 MiB input | 1,086.61 MB/s |
| Streaming add of a 32 MiB binary | 213.21 ms · 150.09 MB/s |
| Commit after the 32 MiB add | 3.10 ms |
| Checkout of the 32 MiB binary | 22.47 ms |
| Append-like 33 MiB revision | 428 existing chunks reused · 5 new chunks |

In that synthetic append-like mutation, about **98.8% of the resulting chunk
set was already present**. That is a concrete example of content-defined
chunking resynchronizing around unchanged bytes, not a promise that every media
edit will deduplicate similarly.

These results are not claims about production-scale repositories, network
performance, memory use, or universal storage savings. See the
[benchmark policy](docs/performance/benchmarks.md), raw
[artifact](benchmarks/latest.json), and
[performance engineering plan](docs/performance/engineering-plan.md).

## Help shape the open format

The most valuable alpha contributions are concrete and reproducible:

- reduce a failure to a regression test;
- contribute a redistributable real-media fixture and provenance record;
- test an actual game, virtual-production, or post workflow;
- define deterministic format vectors or review an ADR;
- reproduce a benchmark and publish the raw method;
- make installation, documentation, or recovery clearer.

Start with [`CONTRIBUTING.md`](CONTRIBUTING.md), browse the
[`good first issue`](https://github.com/byronwade/dits/labels/good%20first%20issue)
and [`help wanted`](https://github.com/byronwade/dits/labels/help%20wanted)
queues, or open the appropriate
[`issue form`](https://github.com/byronwade/dits/issues/new/choose).

If this is a problem you want solved, **[star Dits](https://github.com/byronwade/dits)**
to follow its progress and help the right builders find it.

## Architecture and local development

The product boundary is deliberately small:

| Path | Responsibility |
|---|---|
| `packages/dits-core` | Deterministic chunking and hashing shared by CLI and playground |
| `apps/cli` | The Rust library and `dits` command-line product |
| `packages/dits-wasm` | Standalone browser wrapper around the same core |
| `apps/web` | TanStack Start documentation, marketing, and local WASM playground |
| `legacy/backend-crates` | Historical research, outside the active workspace |

The [website](apps/web/README.md) runs as one Cloudflare Worker,
`dits-byronwade-com-origin`, using TanStack Start, Vite, React, and Tailwind CSS v4.
Its 107 page URLs retain the documentation layouts, research boundaries, and
redirects. Routes split their JavaScript automatically; the playground and syntax
highlighter load on demand. Benchmark pages render committed evidence through
server functions. The website does not provide a hosted repository service.

For web development, use Node.js **22.12 or newer** and npm from the repository root:

```sh
npm ci
npm --workspace apps/web run dev
```

The committed WASM artifact means ordinary website builds need no Rust toolchain.
After changing the engine, regenerate it with `npm --workspace apps/web run build:wasm`
(requires Rust, the `wasm32-unknown-unknown` target, and `wasm-pack`). For CLI work,
start with `cargo build --locked -p dits` and the [contributing guide](CONTRIBUTING.md).

```sh
npm --workspace apps/web run test:ci
npm --workspace apps/web run lint
npm --workspace apps/web test
npm --workspace apps/web run build
npm --workspace apps/web run preview
# In another terminal, with the preview running:
npm --workspace apps/web run test:smoke
```

Stop preview with Ctrl+C. See the [web guide](apps/web/README.md) for Worker output,
cache and CSP policy, route checks, and deployment after review.

## Project map

| Start here | Purpose |
|---|---|
| [Implementation status](docs/STATUS.md) | What is Current, Experimental, Design, or Historical |
| [Getting started](docs/user-guide/getting-started.md) | Install, evaluate, restore, and verify safely |
| [Core concepts](docs/concepts.md) | Objects, manifests, commits, refs, and repository vocabulary |
| [Active architecture](docs/architecture/active-architecture.md) | Live workspace and dependency boundaries |
| [Roadmap](ROADMAP.md) | Dependency-ordered delivery gates and linked issues |
| [Product direction](REVIEW-AND-VISION.md) | Audience, positioning, competitive context, and decisions |
| [Research agenda](RESEARCH.md) | Open questions, evaluation rules, and affiliation limits |
| [Contributing](CONTRIBUTING.md) | Newcomer paths, setup, checks, and pull-request expectations |
| [Security](SECURITY.md) | Alpha limitations and private vulnerability reporting |
| [Code of Conduct](CODE_OF_CONDUCT.md) | Community standards and how to raise a conduct concern |
| [Citation](CITATION.cff) | How to cite this repository |
| [Website](https://dits.byronwade.com) | Project site |

## Research, governance, and license

Dits is maintained as an independent open-source project. The research agenda,
including content-defined chunking for large media, verification and provenance,
hybrid text and binary history, reproducible evaluation, and the limits of the
current alpha, is in [`RESEARCH.md`](RESEARCH.md). That document does not claim
an academic affiliation or unpublished results. Capability claims remain
governed by [`docs/STATUS.md`](docs/STATUS.md).

Community and project governance live in [`CONTRIBUTING.md`](CONTRIBUTING.md),
[`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), and [`SECURITY.md`](SECURITY.md).
To cite Dits, use [`CITATION.cff`](CITATION.cff).

Dits is dual-licensed under [Apache-2.0](LICENSE) OR
[MIT](LICENSE-MIT), at your option.
