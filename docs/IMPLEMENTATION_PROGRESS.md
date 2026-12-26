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

## Verification on Windows 11

- Implementation commit 5c71f67fda951135580bacc6f6517547d6e43352.
  Completed the engineering contract documents and linked developer status,
  concepts, architecture and roadmap. Preserved original benchmark files.
- research/evidence contains three insertion manifests, a prefix replication,
  a separately labeled injected-failure trace and internal review. USENIX HTML
  and pinned PDF were retrieved live. Three fresh database replays completed.
  All test databases checked with SQLite integrity_check returned ok.
  No policy remained enabled. No paid request or background worker remains.
- research/test_engine.py passed 12 tests, including UTC rollover, crash and
  stale-worker fencing. research/test_fault_record.py preserved original and
  corrected evidence plus the terminal timeout. research/verify-evidence.mjs
  independently regenerated inputs and checked means, sensitivity, suffix
  accounting and replay. It shares recorded cuts with the original study.
- cargo test --locked -p dits-core passed 11 unit tests and one golden test.
  Scoped nightly formatting and all-feature Clippy passed. Whole-workspace
  formatting, all-feature Clippy and tests failed for the separate issues in
  KNOWN_LIMITATIONS.md. No unrelated fixes applied.
- Git Bash check-cli-docs passed for 90 commands after a local debug rebuild
  with cargo rustc --locked -p dits --bin dits -- -C link-arg=/STACK:16777216.
  check-product-truth passed after adding maturity labels to the new docs.
  Web test:ci and production build passed. Build required network access for
  Google Fonts. Full lint failed on generated .open-next code. A second lint
  run excluding .open-next/** passed with five warnings.
- Release remains blocked on provider, financial and scientific review
  requirements in V1_ACCEPTANCE_TESTS.md. No release tag, merge or push.

- Both ignored 32 MiB FastCDC release benchmarks passed sequentially.
  research/evidence/fastcdc-benchmark.json retains raw output, exact command,
  hardware, commit, method and independently regenerated dataset checksum.
  No comparison of speeds across machines. See research/evidence/review.md.
  Acceptance tally is 13 passed, 5 partial and 2 blocked. Remain experimental.
