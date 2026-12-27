# Evidence and reproducible checks

Private review supplement. Retain the first-reading embargo described in
[the custody instructions](README.md#distribution-under-custody). This
supplement is subsequent to the [original evidence register](../review-0004-r01/evidence.md).
All work here used existing records, descriptor algebra, higher-resolution
instrument controls and synthetic tests. No registered input was created.

## Origins and raw results

In the candidate's private `research/artifacts/excluded-0004/` area the
`operations-r01-ab15d96c-raw` store holds the first runs, revisions,
failures, portable tools and protected copies. Its sibling
`operations-r01-ab15d96c` holds the controlled packets. The custodian's
`raw-receipt.json` binds every raw relative locator to an immutable
`sha256:` ID, byte count, provenance and access. Verify the external
`contents.json` digest in [implementation progress](../implementation-progress.md)
before trusting any nested file. No signature is implied by a digest.
Use the exact Git blob bytes on transfer. Do not change line endings.

| Original result | Bytes | SHA-256 |
| --- | ---: | --- |
| `instrument-stdout.json` | 8,711 | `f2764c2a69642fa85a03f4830fc7656625519ab4944a3dc60a4f06aad792fa3d` |
| `portable-recovery.output` | 943 | `a3b479883e3ae904430f6cbe88a1ac710bdb5121e483d0b858e35baf43c9f9b0` |
| `portable-negative-tests.errors` | 1,448 | `2356bdb0404a628e32e7bbf31f9e868b3679f752b6c82cde132bb8fd7f915620` |
| `portable-readback.output` | 15,746 | `17620ea6857e567fcc62e472e8eeee245936857e1f49e4c6d0f0039712733883` |
| `host-indicators.json`, custodian only | 1,020 | `52ca66526d6b6a3ebd6645746f296a29a8d20d0a8dfd651f48eb6732e0d99724` |

The addendum contains only selected diagnostic results and attempt
receipts under `software-only/`. The complete raw archive, original test
database, host indicators, error paths and restore scratch remain with
the custodian. The material originates from the same computer. No
physical or independent authority can be inferred from the copies.

## Recorded sequence

1. The plan at `050d8c0b` preceded the new instrument run. Its invocation
   was `python -B -I scripts/review_0004/windows_clock.py --excluded-clock-control`.
   One run, 42 controls, 11 checks passed. See [host and method](timing.md).
   Keep the observed values. This line records provenance and does not
   request another trial. There was no ETW collection.
2. The initial excluded archive integrity check succeeded. At
   `57d97a22ca22bcf1b923373141cd5c843c2d6d2d`, `readback-01` stopped on the
   first condition discrepancy. That failure is retained. Subsequent
   diagnostic collection retained all condition differences, failed
   immediately for other errors and returned a hold on any alert.
3. The second readback also showed two differences on an attempted shared
   formula replay. It had used alternate vectors, up to 3.33e−16 away
   from the archived ones. The third used the original recorded vectors
   **only** for that shared diagnostic. The shared replay then agreed.
   The independent comparison continued using the alternate inputs.
   All three original SVD alerts persisted.
4. The fourth readback identified a prior digest with no standalone
   object. The excluded predecessor is [a literal screening sentinel](../../../../research/assisted/fixtures/matrix.py#L180).
   The final helper reconstructs the sentinel hash directly. It cannot
   validate an actual study predecessor this way. Both the earlier and
   corrected evidence remain available.
5. A sandbox restriction on temporary files caused two test setup errors.
   With writable isolated temporary space, 18 offline checks passed.
   Both PowerShell hosts passed all 40 synthetic host checks. Real local
   observations returned HOLD. No external probes or setting changes.
6. The final portable exercise used the four pinned archive files and
   the exact tools at `63204ff2`. CPython 3.12.10, NumPy 2.5.3 and
   threadpoolctl 3.6.0 ran with one numerical thread. Each readback
   was supervised for 180 s and a sampled 1 GiB working ceiling. Sampling
   cannot exclude shorter peaks between observations. See [command
   sequence and separate media procedure](recovery.md).

| Final portable step | Exit | Observed elapsed s | Sampled peak bytes | Evidence |
| --- | ---: | ---: | ---: | --- |
| Stage the closed ledger | 0 | 1.141 | 103,055,360 | Fresh file and expected hash |
| Stage again in occupied scratch | 1 | 0.219 | 18,583,552 | Expected refusal, original retained |
| Verify ledger and references | 0 | 1.625 | 84,729,856 | 12 outcomes, both object sets |
| Unit checks | 0 | 0.485 | 59,748,352 | 18 passed, standard unittest output on stderr |
| Calculation and schedule readback | 2 | 4.203 | 107,073,536 | [Three alerts retained](calculations.md), no success classification |

## Protected candidate checks

From the unmodified `24d9113e` checkout, the following read-only checks
verified the original prefix, middle, rejected suffix and prefix replay.
The metadata tests check allocation, alternate enumeration, a mocked
clock and the timing order. They do not create inputs. The focused tests
passed 4/4. The candidate reported `review required`, four registrations,
six registered objects, eight pending review topics, six human name slots,
zero jobs or provider entries and execution disabled. The suffix mean
remains −66,587/2,400,008 including the contrary photograph.

```powershell
node research/verify-evidence.mjs
python -B -E -m unittest -v research.assisted.test_allocation.AllocationTests.test_registered_membership_and_workload_without_draws research.assisted.test_recheck.IndependentTests.test_second_enumeration_matches_recipe research.assisted.test_recheck.IndependentTests.test_clock_units_are_not_evidence_of_resolution research.assisted.test_recheck.IndependentTests.test_second_timing_schedule_and_precision
python -B -E -m research.assisted preflight
python -B -E -m research.assisted dossier inventory
python -B -E -m research.assisted status
```

Only the protected custodian may inspect private outputs. Do not send
the checkout, history bundle or console logs to first readers. Compare
the [old archive pins](../review-0004-r01/evidence.md#originals) through
separate read-only inspection. No broad test discovery, registered data
generator, scientific job, research API request or launch command is part
of the verification procedure.
