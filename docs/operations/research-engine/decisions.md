# Research decisions

**Maturity:** Experimental

## 2026-12-26 · Local investigation boundary

Retain ADR 0001 and reuse dits-core through a bounded stdin example.
The engine has no write path into a DITS repository. SQLite stores private
research checkpoints, never DITS object representations. No persistent DITS
contract changes. Keep decisions, acceptance gates and source code in Git,
large artifacts in operator-controlled storage. No deployment or scheduled service
is created by installation.

## Computation

The target is a discrete byte accounting problem. Python 3.12.10 in an isolated
venv supplies SQLite, statistics, fractions, hashing, subprocesses and HTTP.
Cargo.lock pins the actual Rust solver. Integer arithmetic and Fraction avoid
cancellation and precision thresholds. NumPy and SciPy offer arrays and inference
we do not need for eight paired cases. SymPy, mpmath and SageMath add no precision
to exact byte counts. Julia would add a second numerical runtime. JAX, PyTorch,
PETSc and GPU solvers address workloads absent from this protocol. No extra
numerical packages or cloud compute. One sample per worker at a time.

## Provider assessment

Reviewed the [OpenAI runtime comparison](https://developers.openai.com/api/docs/guides/agents)
and [quickstart](https://developers.openai.com/api/docs/quickstart).
Agents API is the first option for managed execution. Project access and eligibility
are unverified. The Agents SDK adds orchestration for model-driven loops and handoffs.
The DITS workflow must control fixed numerical steps and reserve costs before work.
Prefer a bounded Responses request for each advisory role if that service becomes
eligible. No general agent loop. See [token accounting](https://developers.openai.com/api/docs/guides/token-counting)
and [prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching).
The initial implementation used offline fixtures. The isolated V1 verification
below supersedes the initial provider status. Worker routing remains offline.

## Research promotion

Use prior measurements to motivate falsifiable questions only. No tuning after
observing outcomes. Protocol changes require a reviewed commit, rerun golden,
adversarial and independent tests, and retain superseded findings. No changes
to CLI defaults or public savings claims follow automatically from a result.

## 2026-12-26 · V1 provider verification

The owner supplied the organization and DITS-Research project IDs and
confirmed eligible unexpired credits, standard rates, a free count, no
overages and one mini response capped at USD 0.01. Keep the
[Responses API check](../../../research/release/openai_check.py) separate from
worker scheduling so a release test cannot turn on ongoing spending.

Use [explicit scope headers](https://developers.openai.com/api/reference/overview)
on the fixed HTTPS origin. Pin the default key's project and organization
response label to their scoped counterparts. Reject project drift, a
conflicting ID-shaped organization value or changed response label.
The successful request echoed the project ID. The response organization
header differed from the supplied ID and matched across default and scoped
requests. This confirms consistent routing under the supplied scope. It
cannot establish the administration dashboard's name or grant terms.

Use dated [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)
and [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4) candidates.
Only mini was approved and invoked. Check the exact
[input token count](https://developers.openai.com/api/docs/guides/token-counting)
before dispatch. Keep unknown charges reserved. No retries. Compare the
independent [Costs record](https://developers.openai.com/api/reference/resources/admin/subresources/organization/subresources/usage/methods/costs)
to observed usage when supplied. Never equate model visibility with grant
eligibility or a computed cost with a settled bill.

## Integration with the updated local-first product

Keep the Python entry point, adjacent imports and protocol at their original
paths. They participate in source fingerprints. Keep the Rust example as
the only worker-to-core interface. Reusing existing benchmark fixtures and
golden data avoids diverging copies. See the [repository map](../../architecture/repository.md).

Compiled independent verification now reads a fixed list of historical Git
blobs from the original execution revision, builds with frozen dependencies
and compares input hashes to the evidence. This preserves reproducibility
when the product core advances. The full-engine source guard is unchanged.
The [archive](../../archive/README.md) preserves superseded plans. Research
review remains separate from product decisions and V1 release approval.

## 2026-12-26 — Publication and local tool boundaries

[ADR 0015](../../adr/0015-local-tools-and-publication.md) records the optional
stdio adapter and isolated publication CLI. A transactional event mirror
allows a disabled, mutable research ledger to opt in without changing
historical worker fingerprints. Private approval state is separate. The
owner's disclosure covers three sanitized computational reports and only the
fourth proposed question. Future decisions require separate signers. The
existing Next.js site consumes the generated catalog. A loopback
standalone build and local Worker acceptance gate protect against deployment
failures. Research execution and provider policy remain unchanged.

## 2026-12-27 · Assisted worker

Keep the original numerical worker, evidence, budget tests and locked
provider check intact. Use the original ledger schema and lease controls
in a dedicated instance for programmatically bounded roles. Model text
can inform a private review. Numerical results come from verified local
calculations. Each plan binds a specific provider, model, rate, digest
of credential scope, approval epoch, evidence and deadline. Ambiguous
dispatches cannot be replayed.

Use a private `apps/web` entry served by a loopback-only process.
A committed independent review can be projected to the existing private
publication register. Disclosure and production releases retain their
own signatures. The registered adaptive protocol permits no provider
traffic. Its custody and verification remain separate from role advice.
See [operations](assisted.md) and the [independent review materials](investigation-0004-review.md).
