# DITS scientific research engine V1

**Maturity:** Experimental

This local Python application studies bounded questions from the
[DITS agenda](../RESEARCH.md). The [acceptance record](../docs/testing/research-engine-v1.md)
remains open. Execution starts disabled. No worker, live provider call or
approval is needed to inspect the evidence. The product runs independently.

For the [private dashboard and signed research commands](../docs/operations/research-engine/assisted.md),
run `python -B -E -m research.assisted status` at the checkout root.
The original V1 worker keeps its own ledger. All assisted checks used
mocked providers. [Protocol 0004](../docs/operations/research-engine/investigation-0004-review.md)
has an offline implementation awaiting independent review and authorization.

## Scientific record

Start with the [permanent record policy and recovery guide](RECORDS.md)
and [searchable index](index.jsonl). The three completed investigations,
prefix replay, negative suffix finding and reviews retain their original
evidence. [DITS-INV-0004](experiments/adaptive-chunking/README.md) proposes
a predictive FastCDC comparison. The [offline laboratory](../docs/operations/research-engine/0004-execution.md)
implements its bounded phases in `research.assisted`. The registration
remains pending, with no scientific run or launch authority. The original
`worker.py` remains limited to the three one-byte insertion conditions.

## Where to work

| Concern | Owner |
| --- | --- |
| Commands and scheduling | [engine.py](engine.py) and [worker.py](worker.py) handle the queue, leases, controls, retries and reproduction. |
| State and limits | [ledger.py](ledger.py) owns SQLite transactions, reservations and suspension. [local.example.json](local.example.json) is a sample local policy. |
| Scientific inputs | [protocol.json](protocol.json) fixes the DITS experiment. [science.py](science.py) validates sources and calls the [Rust probe](../packages/dits-core/examples/research_probe.rs). |
| Method and fixtures | [Byte insertion](experiments/byte-insertion.md) links the experiment configuration, primary source, controls, pinned inputs and historical runs. |
| Reasoning and findings | [advisory.py](advisory.py) uses offline fixtures. [review.py](review.py) challenges results. [knowledge.py](knowledge.py) links conclusions and disputes to evidence. |
| Outputs | [Evidence index](evidence/README.md) lists original envelopes, replay, faults, benchmark and separate [computational review](evidence/independent-review.md). |
| Provider check | [Isolated adapter](release/openai_check.py) and [mock tests](release/test_openai_check.py). The approved one-shot check has already been consumed. |

Keep the entry point, imports and protocol together. Their paths are part of
historical source fingerprints. The schema is enforced by the existing export
and replay code. The core [golden vectors](../packages/dits-core/tests/golden.rs)
and the [comparative photo](../benchmarks/comparative/media/photo.png) remain
in their original homes. Use [architecture](../docs/architecture/research-engine.md)
for dependency details and [operations](../docs/operations/research-engine/README.md)
for authorized execution, recovery and shutdown.

## Publish a reviewed result

The [publication console](../docs/operations/research-engine/publication.md)
records events privately and projects only approved versions into website
files. It uses the existing index and Git evidence. Keep original exports,
signatures and live state out of the website. Website delivery has no
authority over scientific conclusions, budgets or execution.

## Verify offline

From the repository root use Python 3.12.10, Node and a cached locked Rust
toolchain. Run these commands without credentials. The unit tests use their
own disposable databases and mocked network responses.

```sh
cargo build --frozen -p dits-core --example research_probe
python -E -m unittest discover -s research -v
python -I -m unittest discover -s research/release -v
node research/verify-evidence.mjs
python -I research/evidence/independent-review.py
```

The Node audit checks the saved traces. The last command also requires local
Git history containing `5c71f67fda951135580bacc6f6517547d6e43352` and cached
Rust 1.97.1 dependencies. It compiles that revision's core under `target/review-v1`.
A missing revision or mismatched study input stops verification. For a full
engine replay use the [recorded checkout procedure](../docs/operations/research-engine/README.md#recovery-and-reproduction).

## What belongs in Git

Track reviewed, small, redistributable fixtures, source metadata, protocol,
method, manifests, raw traces, decisions and validation records. Preserve failed
runs and counterexamples. Export to a fresh private file, validate the digest,
inspect provenance and remove private material before publishing a new reviewed
record. Never edit a historical result in place. Link a correction or challenge
to the original digest and identify dependent claims for reassessment.

Keep SQLite and sidecars, policy state, downloaded papers, credentials,
private datasets and disposable outputs under a protected external directory
or the ignored `.state/`, `private/`, `datasets/` and `outputs/` paths. Ignore
rules cannot replace filesystem access controls. For a large retained input
or output, store the bytes in approved immutable storage. Record a stable
artifact ID and version, byte length, SHA-256, provenance, access conditions
and run ID in the reviewed manifest or companion record. Verify size and hash
before use. Keep signed URLs and authentication material private. Never
replace the bytes behind an existing reference.

See the [budget policy](../docs/operations/research-engine/budget-policy.md),
[limitations](../docs/operations/research-engine/known-limitations.md) and
[proposal rules](../docs/development/contributing.md#research-to-product)
before acting on any result.
