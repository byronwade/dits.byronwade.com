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
Offline fixtures exercise routing and usage contracts only. No live transport,
Codex auth change, provider trace, secret storage or inferred credit entitlement.

## Research promotion

Use prior measurements to motivate falsifiable questions only. No tuning after
observing outcomes. Protocol changes require a reviewed commit, rerun golden,
adversarial and independent tests, and retain superseded findings. No changes
to CLI defaults or public savings claims follow automatically from a result.
