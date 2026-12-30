# Dits Research Agenda

**Maturity:** Design

DITS is the only research program. Its scientific goal is to find fundamentally
better ways to represent, store, reconstruct, verify and distribute digital
information. This agenda governs research priorities. [Implementation status](docs/STATUS.md)
governs product claims. The [V1 engine](research/README.md) currently evaluates
a bounded byte-reuse protocol. Changing priorities does not activate workers,
authorize spending or add new capabilities.

Dits is maintained by Byron Wade as an independent open-source project at
<https://github.com/byronwade/dits>. It is dual-licensed under
[Apache-2.0](LICENSE) OR [MIT](LICENSE-MIT). The project does not claim an
academic affiliation, institutional sponsorship, peer review, or unpublished
benchmark results.

## Standing priorities

| Direction | An open question | Evidence that would matter |
| --- | --- | --- |
| Fundamental information representation | What information must a reader retain to reconstruct a particular version exactly? | An explicit model and decoder, total description size including shared state, and independent byte-exact reconstruction. |
| Novel compression and structural reuse | Where does structure reduce total storage beyond existing compression and deduplication? | Matched baselines, including full rewrites, with payload, metadata, compute and retrieval costs counted. |
| Distributed storage and reconstruction | How little data must move to reconstruct a verified version when parts are unavailable? | A stated failure model, bytes exchanged, recovery cost, integrity checks and failure cases. |
| Mathematical identity and verification | What can a reader verify about the bytes, their representation and their provenance? | Precise equivalence conditions, explicit trust assumptions and reproducible conformance tests separating exact identity from similarity. |
| Intelligent information retrieval and reuse | Can a reader find useful existing material efficiently without confusing candidates with verified matches? | Recall, false positives, lookup latency, index cost and exact checks on every reused result. |

These directions leave the choice of method open. The media and repository
questions below provide concrete DITS workloads.

## Selecting investigations

1. Review prior DITS results, including failures, and the closest published
   methods. State the specific new question and what would distinguish an
   advance from an established result. Repeat only for a documented reason
   such as independent replication, a contradiction or a new boundary case.
2. Favor scientific novelty, defensible mathematics and a feasible experiment.
   Define the baseline, expected improvement, resource costs, controls,
   falsification rule, reproducibility requirements and stopping limit in
   advance. Consider practical implementation and the potential impact across
   real workloads. Ambitious language carries no weight.
3. Evaluate feasibility, measurement quality, novelty and comparative advantage
   separately. Report regressions and uncertainty. Require independent
   verification before accepting a claim. If a hypothesis fails, retire it
   within its tested scope, preserve the negative result and revisit dependent
   claims. Leave unresolved questions open when evidence is insufficient.

Use eligible, explicitly approved research resources only for DITS under the
[budget policy](docs/operations/research-engine/budget-policy.md). Select few
high-value investigations. Neither document volume nor feature count measures
scientific progress.

The [ranked investigation roadmap](docs/research/investigation-roadmap.md)
applies these priorities. The [readiness assessment](docs/operations/research-engine/readiness.md)
identifies what the current protocol can actually run. All proposed questions
remain unstarted.

## What Dits is

Dits is an alpha, local-first version-control system for projects that mix
source code with large binary and media assets. It gives those projects
Git-shaped local history. Supported text workflows are stored through embedded
Git objects (libgit2). Large binary content is split with FastCDC
content-defined chunking and stored as immutable objects addressed by BLAKE3
hashes. Unchanged chunks are reused across revisions, and objects are verified
against their content-derived identifiers when they are read.

One application of this research is an open creative history that can
connect an exact master to the edits, dependencies, tools, settings, and
derived renditions that produced a result, and that another implementation can
verify.

## Current boundary

The root workspace builds two crates: `packages/dits-core` (FastCDC chunking
and BLAKE3 addressing, also compiled to WebAssembly for the web playground) and
`apps/cli` (the `dits` library and command-line binary). Version 0.1.5 is an
alpha. The local, offline engine is the current product.

The following are **not** current capabilities, and research claims must not
treat them as shipped:

- Network `push`, the separate `fetch` command, and network clone are disabled
  and fail without changing repository state. Local filesystem clone is the
  current way to copy a repository.
- One-way receive (`sync` and `pull`) from trusted local or HTTP(S) sources is
  experimental and requires a matching source build.
- P2P transfer fails closed. Hosted DitsHub, REST APIs, webhooks, and official
  SDK packages are not shipped.
- The full semantic edit, rendition, and provenance graph is design work.
- Destructive garbage collection is disabled; `dits gc --dry-run` only reports.
- The early repository-encryption experiment is disabled and is not a privacy
  guarantee.
- `dits serve` has no authentication or authorization. It binds to
  `127.0.0.1` by default and must not be exposed to the public Internet.

See [`docs/STATUS.md`](docs/STATUS.md) for the command-level boundary and named
limitations.

## Recorded investigations

The [experimental application](research/README.md) tested one-byte insertions
under a [fixed protocol](research/experiments/byte-insertion.md). The
[separately reproduced results](research/evidence/independent-review.md) favor
content-defined chunking on the prefix and middle synthetic panels. The
suffix panel favors the fixed blocks on average. The photo behaves differently.
These are workload-specific byte counts. Disk savings, general media behavior
and transfer costs remain separate questions. Follow the [engineering review
process](docs/development/contributing.md#research-to-product) for any proposed change.

## DITS workloads and open questions

### 1. Content-defined chunking for large media

How well does FastCDC reuse chunks across real revisions of large binary and
media files, and where does it stop helping?

Byte-identical reuse helps when an edit leaves most encoded bytes unchanged,
such as an append or a localized change in an uncompressed or lightly
structured file. Re-encoding, encryption, compression, color transforms, and
nondeterministic exports can change most or all bytes, so chunk reuse is not a
general property of media edits. The open questions are which edit classes
preserve chunk boundaries, how chunk-size parameters trade metadata overhead
against reuse, and how loose-object storage behaves as object counts grow.
Packfiles and indexes are not implemented yet.

Relevant material: [`docs/algorithms/fastcdc.md`](docs/algorithms/fastcdc.md),
[`docs/adr/0002-exact-cas-semantic-media-graph.md`](docs/adr/0002-exact-cas-semantic-media-graph.md).

### 2. Cryptographic verification and provenance

Can a stored history prove which exact bytes were recorded, and can a later
graph connect masters to edits, renders, and AI-generated components without
confusing similarity with identity?

The current alpha verifies immutable objects against BLAKE3 content
identifiers and provides read-only `fsck` checks over commits, manifests,
refs, referenced chunks, Git blobs, and MP4 structural blobs. That establishes
integrity of recorded bytes. It does not establish who created a file, whether
a render is faithful, or whether content was generated by a model.

Dits deliberately separates three identities: encoded bytes, canonical decoded
media, and perceptual similarity. A provenance graph that links exact masters
to edits, dependencies, tools, render recipes, renditions, and generated parts
is a research direction. [`docs/architecture/provenance-injection.md`](docs/architecture/provenance-injection.md)
records that Dits does not currently inject self-describing provenance into
arbitrary media containers. Experimental verified byte recipes
([ADR 0005](docs/adr/0005-verified-byte-recipes.md)) keep an immutable source
and describe an exact result; readers validate sizes, limits, and the full file
digest. They are experimental, and a re-encode may still require a full new
payload.

### 3. Hybrid text and binary history

Can one local history serve both line-oriented source files and large binary
assets without losing useful text behavior or weakening binary integrity?

The current alpha routes supported text workflows through embedded Git objects
and large binary content through Dits manifests and chunks. Open questions
include the boundary used to classify files, how text diffs and binary chunk
manifests should appear together in review, and what compatibility contract a
third-party reader can rely on before 1.0. Public repository encoding and
cross-version compatibility are not yet a stable third-party contract
([ADR 0003](docs/adr/0003-pre-1.0-repository-compatibility.md)).

### 4. Structure-aware media versions

For prepared or structured media, can a small verified description reproduce an
exact result that would otherwise rewrite a large file?

Experimental work on verified byte recipes, seekable versions, and
receiver-driven one-way transfer is recorded in
[`benchmarks/media/evidence/Research-record.md`](benchmarks/media/evidence/Research-record.md)
and ADRs 0005 through 0014. Those experiments are source-build evidence on
synthetic or public fixtures. They do not replace imported masters, define a
universal decoded-frame identity, or make arbitrary independent encodes
byte-deduplicable. The research record itself notes negative results, including
early time-based seek failures, and states that there is no evidence sufficient
to claim priority over prior work.

### 5. Reproducible evaluation

How should storage, integrity, and media-version claims be measured so that
another person can repeat them?

The evaluation rules used by this project are:

1. Separate measured, modeled, projected, and example figures.
2. Tie a performance number to a machine-readable artifact and a commit.
3. Report the machine, the fixture, and whether the run used a published
   package or a source build.
4. Report negative results and cases that required a full new payload.
5. Do not generalize a synthetic fixture to production repositories, networks,
   or arbitrary media.

Checked-in evidence includes [`benchmarks/latest.json`](benchmarks/latest.json)
(component and local repository timings, recorded 2026-12-29 on a shared
Windows workstation with an AMD Ryzen 9 5950X at commit `52c8df5c`), the comparison with other
tools under [`benchmarks/comparative/`](benchmarks/comparative/), and the
media experiment record cited above. Those numbers are observations for a
specific commit, machine, and fixture. They are not production-scale,
network, memory, or universal storage-savings claims. The benchmark policy is
[`docs/performance/benchmarks.md`](docs/performance/benchmarks.md).

### 6. Safety, transparency, and privacy

What must remain true before collaboration, hosting, or encryption can be
offered?

Data safety comes before remote features. Current safeguards include digest
verification on read, fail-closed local clone checks, atomic index publication,
and disabled destructive garbage collection. Known limits that research must
respect:

- Alpha software should be evaluated on disposable or independently backed-up
  projects.
- Local locks and audit records are not multi-user authorization.
- Convergent encryption leaks content equality and the experiment is disabled.
- An unauthenticated local object server is not a collaboration protocol.
- Fixtures and benchmarks should use synthetic or redistributable media. The
  media research record states that no user media was uploaded for those runs.

Transparency means publishing the maturity of a claim (Current, Experimental,
Design, or Historical) next to the claim, and keeping design documents from
being cited as shipped behavior. See [`docs/research/README.md`](docs/research/README.md).

## Open-source licensing and reuse

Dits is available under Apache-2.0 OR MIT, at the recipient's option. Both are
OSI-approved. The workspace manifest and the maintained package manifests
declare `Apache-2.0 OR MIT`. Contributions are accepted under the same dual
license; see [`CONTRIBUTING.md`](CONTRIBUTING.md).

Researchers may inspect, build, test, and cite the repository. Citation
metadata is in [`CITATION.cff`](CITATION.cff).

## How to reproduce the current checks

```bash
git clone https://github.com/byronwade/dits.git
cd dits
cargo build --locked -p dits
cargo test --locked --workspace
```

Documentation claim checks:

```bash
bash scripts/check-product-truth.sh
node scripts/check-markdown-links.mjs
bash scripts/check-cli-docs.sh
```

Benchmark reproduction is described in
[`docs/performance/benchmarks.md`](docs/performance/benchmarks.md). See the
[media experiment record](benchmarks/media/evidence/Research-record.md)
for assumptions and results. The [offline checks](research/README.md#verify-offline)
audit the V1 insertion trials separately.

## Affiliation and results statement

Dits is an independent open-source project maintained by Byron Wade. This
agenda does not assert a university, laboratory, or other research-organization
affiliation. It does not report unpublished results, and it does not treat
roadmap items, design documents, or experimental source builds as released
product capabilities. Program eligibility, including any affiliation
requirement, is determined by each funding program, not by this repository.
