# Controlled byte insertion study

**Maturity:** Experimental

Recorded on Windows 11 AMD64, AuthenticAMD Family 25 Model 33 Stepping 0,
32 logical processors. Code at 5c71f67fda951135580bacc6f6517547d6e43352.
Each JSON envelope includes machine, build versions, inputs, hashes, controls,
raw traces, per-case timing, metrics, decision and provenance. Review the
[method](../experiments/byte-insertion.md) before interpreting results.
The exact quantity is the difference in reused bytes divided by edited length.
The eight deterministic pairs and one separate photo fixture support no
population estimate or general performance claim.

| Original evidence | Mean paired difference | Separate photo | Panel hypothesis |
|---|---:|---:|---|
| [Prefix](insertion-1.json) | 1681215/2400008 | 26058/96649 | Accepted |
| [Middle](insertion-2.json) | 110523/600002 | 26058/96649 | Accepted |
| [Suffix](insertion-3.json) | −66587/2400008 | 722/13807 | Rejected |
| [Prefix replay](replay-1.json) | 1681215/2400008 | 26058/96649 | Accepted |

For the suffix panel, six synthetic cases fail strict dominance. In these
traces both schemes retained all but the prior final chunk. The fixed control
retained 262144 bytes of each 300000-byte synthetic original. The DITS tail
varied by seed. For the photo the DITS tail was shorter and the sign reversed.
This is a reason to investigate file length and tail effects before generalizing.

Run node research/verify-evidence.mjs from the repository root to verify the
envelopes, regenerate inputs, recalculate byte matches and check the observed
suffix identity. The verifier uses the saved traces. Follow the
[operator guide](../../docs/operations/research-engine/README.md) to rerun the Rust probe.
The PDF is pinned and retrieved separately. Do not commit downloaded papers,
raw database files or confidential reviewer documents.

## Failure evidence

[faults.json](faults.json) is an injected validation exercise. It contains
the deliberately wrong checksum, preserved traces, correction decision,
successful regenerated result and a separate terminal pair of injected
timeouts. These are engineering tests excluded from scientific findings.
After retrieving literature, rerun with a new destination using

```powershell
& $py -E research/test_fault_record.py research/.state/research.sqlite research/.state/new-faults.json
```

The helper reads the source cache, creates a separate bounded test database
and revokes its temporary local policy on exit.

## Established benchmark

[The release benchmark record](fastcdc-benchmark.json) captures the original
memory and streaming workloads. It preserves the reported unit label and notes
that the implementation divides bytes by 2^20. Rerun on the recorded checkout
with the following command. It leaves the public benchmark history alone.

```powershell
cargo test --locked -p dits --release --test benchmarks -- bench_fastcdc_ --ignored --nocapture --test-threads=1
```

See the [internal challenge](review.md) for scope and residual uncertainty.

## Independent replication

The [separate review](independent-review.md) covers the protocol, sources,
raw case links, controls, omissions, suffix counterexample, alternate build
and limitations. It was performed by a separate AI reviewer using an
independently implemented computation. This records the procedural review
without claiming human attestation. The original envelopes are unchanged.
[Provider verification](provider-check.json) is operational evidence only.
