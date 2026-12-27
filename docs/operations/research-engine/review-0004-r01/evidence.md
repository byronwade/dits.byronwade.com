# Evidence register and offline checks

**Scope** Documentation review only, 2026-12-27 UTC. Raw source hashes are
in [pins.json](pins.json). Paths below are relative to the candidate checkout
unless an archive custodian supplies a protected copy. Keep earlier signed
records, software fixtures and review responses in distinct stores.

## Originals

| Retained reference | SHA-256 | What it authenticates when independently matched |
| --- | --- | --- |
| `review-24d9113e/contents.json` | `e703dd4f42684f640689e09633fc8dbd2036fca65821865e3a70416503ea9a23` | Original private 27-file review packet index |
| `review-24d9113e/review-source.bundle` | `58aeab749aace85a8a1a0f8e72382fd72a2546039741e780e0668b82874b3366` | Original candidate history ending at `24d9113e` |
| `e712df67-source/source.bundle` | `10ea0259358664d5bb8ebaa4522d28b6a879a8ad5bc1f52646de98d451761239` | Code used by the excluded rehearsal |
| `e712df67-32b8a8c191604a262be456e46939bc96/receipt.json` | `cb1c87f3f09bafddea09c682a223fbb105848aeb742f709bac1b6b877e991a47` | Original software receipt |
| Same directory, `excluded-software.zip` | `25dc5779ecc01a1fb7e7045575881622e3abacffa6d988841efb7b5a33908c99` | 11,544 archived members from the excluded test |
| Same directory, `result.json` | `2184e9604fcf91f9f4d06e3eac17c9b5de5d6a5efbeea0170f5eadd57ca7fc58` | Tested commit, plan/action receipts, host counters, software domain, no approval |
| Historical custodian's `dits-history-20261226-01/receipt.json` | `a1e6cbb7d45dca0f3d6f4416f525c89c2c13d71a778d3fd75fdaac5450e811e0` | Nine protected historical files including five SQLite ledgers |

The first six rows use `research/artifacts/excluded-0004/`. The history
root is in the original DITS checkout under `research/artifacts/`, outside
this worktree. No ledger belongs in the reviewer handoff. The custodian
can present just the verified source materials under the existing
`DITS-V1-SOURCE-XIA` record. The page is 62,709 bytes with SHA-256
`1482f9bb8899479cf6a2ba671ec076f2c5f3d93fccf6bd1a1fe183707af254d6`.
The PDF is 1,185,556 bytes with SHA-256
`2a90f53dd58ccb9f2a19073f1ff8b9e96cd60c74686e08d809f5fafd4d013239`.
Check retained bytes and rights before sharing. Do not open an untrusted
HTML capture online.

## Checks performed for this package

- Read the existing register and compared the complete registered files
  with their Git objects. The six files, canonical chunk source and media
  catalog matched their pins. Rechecked all 27 original review-packet
  members. The paper and page bodies matched their separate index entries.
- All nine historical file digests and sizes matched. The five archived
  ledgers passed SQLite `quick_check` in immutable query-only mode, with
  14 jobs and 134 checkpoints. The Node check matched all three insertions
  and the replay, preserving the negative suffix result.
- Four targeted software assertions passed. The first two check planned
  descriptors with artificial size placeholders. The other two use mocked
  clocks and an excluded seed namespace. They neither build a corpus nor
  measure one. The earlier full test history is in the [execution
  record](../0004-execution.md#final-excluded-regression).
- Reopened the prior excluded ledger through the existing `--verify`
  branch. All twelve plan and outcome pairs checked, including the interrupted
  first attempt. Earlier software results were left intact.
- Rechecked SHA-256 of the archived ZIP, the separate current fixture
  database against its archived member, and the timing catalogs and raw
  counters against both object copies. The local SQLite WAL sidecar was
  empty. An initial check conservatively stopped on its presence. Confirming
  zero byte length and the archived database match allowed immutable
  inspection without deleting the sidecar. No registered 0004 dataset was generated or opened.
- The private software evidence includes the 384 original batch-counter
  projections with raw record digests. Filter out batch zero for 160
  measured records per pass. Count a section resolved when its CPU ns
  reach ten times `tick_ns`. Compare `selector_cpu` and `cpu` separately.
  Include all 192 per pass for setup and duration arithmetic. See
  [operational assessment](operations.md) for the calculations and
  limits of extrapolation.

Hosted services, production hardware qualification, signatures
by human experts, actual custody, scientific calculations and external
publication are outside these checks.

## Custodian replay of existing checks

Use the [pinned candidate read-only procedure](README.md#verify-what-is-being-reviewed)
first. The last command below requires the intact, excluded fixture in its
original location, trusted offline dependencies and normal Windows OpenSSH
system paths. Never omit `--verify`. A missing fixture is a hold, with
[restore instructions](../0004-execution.md#local-recovery) under separate custody.

```powershell
python -B -E -m unittest -v `
  research.assisted.test_allocation.AllocationTests.test_registered_membership_and_workload_without_draws `
  research.assisted.test_recheck.IndependentTests.test_second_enumeration_matches_recipe `
  research.assisted.test_recheck.IndependentTests.test_clock_units_are_not_evidence_of_resolution `
  research.assisted.test_recheck.IndependentTests.test_second_timing_schedule_and_precision
if ($LASTEXITCODE) { throw 'Metadata checks failed' }
python -B -E -m research.assisted.fixtures.walkthrough --verify 32b8a8c191604a262be456e46939bc96
if ($LASTEXITCODE) { throw 'Preserve and investigate the receipt discrepancy' }
```
