# DITS engine V1 working record

**Maturity:** Experimental

- Baseline commit 93d79a02, docs/RESEARCH_BASELINE.md. Existing golden test
  passed with cargo test --locked -p dits-core --test golden.
- Development branch research/dits-engine-v1. No authorization for live costs.
  Keep release blocked until every row in V1_ACCEPTANCE_TESTS passes.

- Local prototype in packages/dits-core/examples/research_probe.rs and
  research/{science,worker,ledger,engine,review}.py with protocol and example
  policy. Isolated Windows test exposed access denied on a sandbox-created
  directory with mode 0700. Use inherited ACLs on Windows and a private parent.
  Fresh test state retrieved USENIX metadata, refused unapproved start,
  completed 11 checkpoints, replayed exported job and disabled local policy.
  Remaining work includes adversarial tests, documentation and provider gates.

- Added research/{advisory,knowledge,test_engine}.py, scope in AGENTS.md,
  docs/DECISION_LOG.md and docs/RESEARCH_ENGINE_ARCHITECTURE.md.
  Pinned the USENIX paper and added cache, independent review references,
  challenge propagation, budget race tests and crash fencing. The first ten
  tests passed. A new process test detected the difference between mock and
  actual publisher hashes. Kept integrity checks, created the mock job within
  the fixture context and verified a genuine child exit and separate CLI resume.
  Dits-core tests, scoped fmt and Clippy passed. Web typecheck and build
  passed after network retry. CLI docs passed after a local larger-stack link.
  Broader check failures are recorded in KNOWN_LIMITATIONS.
