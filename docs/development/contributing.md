# Contributing to Dits

**Maturity:** Current

Dits is an alpha local-first version-control system for large media and asset
pipelines. The highest-value contributions improve correctness, format evidence,
recovery, representative fixtures, and documentation truth.

All participation is governed by the repository
[`CODE_OF_CONDUCT.md`](../../CODE_OF_CONDUCT.md).

## Read first

Follow the [authority order](../../AGENTS.md#authority-order) and use the
[repository map](../architecture/repository.md) to locate the owning code.
Keep the product independent of the quarantined backend, research worker,
API credentials and databases. The optional research probe depends on the core.

## Research to product

Use separate branches such as `feat/<topic>` or `fix/<topic>` for product work,
`research/<engine-change>` for the engine, `experiment/<question>` for trials
and `chore/<maintenance>` for repository work. Preserve historical tips.
Keep `main` behind review and CI. Never force-push shared history, commit live
state or merge speculative findings automatically.

1. **Scientific question and hypothesis.** Link the [agenda](../../RESEARCH.md),
   prior evidence and primary sources. Preregister competing hypotheses,
   controls, acceptance bounds, failure handling, budget and stopping rules.
2. **Experiment.** Pin code, dependencies, configuration, seeds and input
   hashes. Record raw outputs, failures and negative results under a fresh ID.
3. **Verification and finding.** Reproduce independently. Review uncertainty,
   assumptions, contradictions and counterexamples. Publish the scope, verdict,
   evidence digest and limitations. Revisit dependent claims if results conflict.
4. **Engineering proposal.** In a separate review, link the finding to a concrete
   product problem, alternatives, risks, acceptance tests and rollback plan.
   No change is a valid decision. Require the [persistent-format gate](../../AGENTS.md#persistent-format-gate)
   before changing identities, chunking profiles, manifests, storage or protocols.
5. **Product implementation.** Use a separate product branch. Require an accepted
   or updated ADR where applicable, compatibility and migration rules, canonical
   encodings and limits, positive, malformed and cross-version vectors and
   negotiation for interacting readers.
6. **Benchmark and release decision.** Compare against the prior product on the
   same workloads, including adverse cases. Retain raw evidence, hardware, inputs,
   commands and commits. Reviewers record a release, deferral or rejection and
   the reason. Only verified product behavior can change maturity or public copy.

An example is the [suffix counterexample](../../research/evidence/independent-review.md).
It constrains a byte-reuse claim. It gives no authority to change a chunking
profile or promise a reduction in disk use.

## Setup

Prerequisites:

- Rust stable for builds/tests and nightly rustfmt for the repository formatting check;
- Node.js 20 and npm for the website;
- Git;
- platform FUSE development libraries only when testing the optional `fuser` feature.

```bash
git clone https://github.com/YOUR_USERNAME/dits.git
cd dits

cargo build --locked -p dits
npm ci

cargo test --locked --workspace
npm --workspace apps/web run test:ci
```

## Good first contribution types

- Reduce a corruption, crash-safety, or recovery failure to a regression test.
- Add a generated or redistributable real-media fixture with documented provenance.
- Define deterministic test vectors for an object or manifest format.
- Extend streaming ingest beyond large classified binaries (text/MP4 paths still
  buffer whole files) and measure peak RSS against the chunker `max_size`.
- Reconcile a command page with actual `dits --help` output.
- Label a historical or design document so it cannot be mistaken for current behavior.
- Reproduce a competitor workload fairly and publish the method and raw results.

Discuss new persistent formats, protocol changes, or broad features in an issue
before implementation.

## Correctness rules

- Preserve exact source bytes unless the command explicitly creates a derived asset.
- Keep cryptographic identity separate from perceptual similarity.
- Verify digests and lengths on untrusted reads and imports.
- Make object and ref visibility atomic.
- Version persistent formats and use deterministic encodings where IDs depend on bytes.
- Reject unsupported media layouts safely.
- Keep large-file operations bounded-memory.
- Add failure tests, not only happy-path tests.

## Documentation rules

Every product claim must be clearly Current, Experimental, Design or
Historical. A placeholder command, demo, type definition, or design page does
not make a feature current.

Measured claims require a committed artifact with the corpus, command, commit,
hardware, environment, sample count, and raw output. Never invent test counts,
customer results, capacity limits, storage savings, prices, or delivery dates.

Follow the [change order](../../AGENTS.md#change-order) for product claims.
For research or shared-core changes also run the [offline verification](../../research/README.md#verify-offline).
Do not start a listener, approve a budget or contact a provider for CI.

## Dependency license policy

Dits is licensed under `Apache-2.0 OR MIT` (`Cargo.toml`). Keep dependency
licenses aligned with that boundary and verify changes with
`cargo deny check licenses` against [`deny.toml`](../../deny.toml):

- `packages/dits-core` must stay pure permissive (`Apache-2.0 OR MIT`, `MIT`,
  `CC0-1.0`, `BSD-2-Clause`, or `Unicode-3.0`), offline, and free of copyleft,
  native C FFI, OpenSSL, or Python dependencies.
- In `apps/cli`, single-license (`Apache-2.0`-only) and compound `AND`
  (`MIT AND BSD-3-Clause`, `BSD-3-Clause`, etc.) crates require review against
  `deny.toml` so attribution notices remain accurate.
- `GPL-*`, `AGPL-*`, and `LGPL-*`-only crates are forbidden in product binaries
  and may only live in separate out-of-tree conformance harnesses.

## Before opening a pull request

Run the proportionate subset while developing and the complete relevant suite
before handoff:

```bash
cargo +nightly fmt --all -- --check
cargo +stable clippy --locked --all-targets --all-features -- -D warnings
cargo test --locked --workspace

npm --workspace apps/web run lint
npm --workspace apps/web run test:ci
npm --workspace apps/web run build

bash scripts/check-cli-docs.sh
bash scripts/check-product-truth.sh
node scripts/check-markdown-links.mjs
git diff --check
```

The optional all-features Rust check requires system FUSE development packages.

## Pull request shape

Use a focused branch and explain:

- the user or architectural problem;
- the current product boundary affected;
- persistent-format or compatibility impact;
- tests and fixtures added;
- commands run and any environment limitations;
- documentation or maturity labels changed;
- follow-up work deliberately left out.

Prefer reviewable changes with explicit evidence over a large speculative phase
implementation.

## Commit style

Conventional Commit prefixes are useful but not mandatory. Clear examples:

```text
fix(store): publish objects atomically after verification
test(mp4): add truncated co64 fixture
docs(status): clarify experimental receiver limits
perf(ingest): bound the read window for large assets
```

## Reporting problems

Use the structured [GitHub issue forms](https://github.com/byronwade/dits/issues/new/choose)
for reproducible bugs, evaluation questions, fixtures, and focused design
proposals. Include the Dits commit/version, OS, architecture, filesystem,
exact commands, smallest redistributable fixture, expected behavior, actual
behavior, and hashes when exact bytes are relevant.
