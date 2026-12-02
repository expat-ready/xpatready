# PF-20f round 2 review: the automation engine's part-1 follow-ups (R1.36 "Simple automation, message many with consent")

**0 Important, 0 Nit, 0 Pre-existing.** Round 2, diff only (P-277 "round 2 is diff only"): `git diff 0073ec6a3..8ee49372c`, which touches `engine.ts` and `tests/check_pf20_engine.ts`. Not a risky PR (no money, permissions, schema or CI).

Reviewed head `8ee49372c86a568a7f5cb36566887e63413e7c0c` (branch `claude/nifty-heisenberg-kfm66t`). The round-1 report is `review-pf20f-round1.md` on `review/claude/nifty-heisenberg-kfm66t`.

**What I ran:** `run-suites.sh --only "check_pf20_engine.ts"` gave 62 passed, 0 failed, exit 0. HEAD was 8ee49372c before and after the run. The builder briefly checked out the review branch in the shared tree. An earlier run of mine could have overlapped that window, so I stopped it and ran the suite again; only the clean run counts. I did not re-run the builder's mutation that restores the early return. The new "I1 fail" check requires `offI1.cancelledSteps === 1` and the message SUPPRESSED, and the old early return gives 0 and SENT, as my round-1 probe showed. So the mutation result (61/1) is consistent with the code.

## Round-1 findings
| # | Fixed? | Where | Notes |
|---|---|---|---|
| I1 (Important: a switch-off misses a held last-step message) | Yes, root cause | `engine.ts:228`, `:237-240`, `:122` | A switch-off no longer returns early when no run is running. It reads SUCCESS steps that have an outbox row, across every run of the recipe whatever its state, limited by `doneAt >= now - HELD_WINDOW_DAYS`. `doneAt` is set on every finish (`:273`), so the window applies. It passes them to `withdrawQueued`, which leaves sent rows alone, so a repeated off counts nothing twice. The cancel step and the run update are skipped when there are no runs. The audit line is written when only a withdrawal happened (`:122`). Tests: "I1 fail" covers both cases, a switch-off during the send (endedRuns 0, cancelledSteps 1, SUPPRESSED, never sent) and a switch-off after the run ended "last step done", and checks the audit summary. "I1 pass" shows that another recipe's switch-off leaves the message QUEUED. `HELD_WINDOW_DAYS = 14` is labelled Sample with a reason. |
| N1 (`setOn` cancelled only one job key) | Yes | `engine.ts:131` | Now uses `cancelJobs` (both keys). Test "fail (review N1)" checks that the `:due` job is cancelled. |
| N2 (`endRunsFor`'s reason was unchecked) | Yes | `engine.ts:35`, `:190-193` | `ExitReason` accepts one line of 1-200 characters with no control characters and throws a named RangeError before any SQL. The audit summary (max 600) can no longer throw. Tested with 700 characters and with a two-line reason. |
| N3 (an unclear quiet answer read as "not quiet") | Yes | `engine.ts:209-211` | Only an explicit `false` sends, `true` is quiet, and anything else is unknown (fail closed). Tested with a check that returns `undefined`. |

Round-1 question 4 (whether a goal met should also withdraw a held last message, AG-2-31 rule 8) remains a question for the Lead. `endRunsFor` still looks only at the runs it ends, as the builder says. It is not a finding.

## Journey score (reviewer; engine journeys, no screen)
**7 of 8 applicable = 8.75/10, passes.** With I1 fixed, correct data now scores in full. Error recovery stays at half, because the lost-job sweep is still deferred to part 2 (round-1 question 3).

**Could not check:** pg-boss's real retries (fake jobs only) and any screen or HTTP route (none in this diff).

Reviewer: Approve 8ee49372c86a568a7f5cb36566887e63413e7c0c

**Verdict: Approve** 8ee49372c86a568a7f5cb36566887e63413e7c0c
