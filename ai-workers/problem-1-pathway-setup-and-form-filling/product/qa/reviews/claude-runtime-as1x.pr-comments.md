# PR comments for the AS-1x PR (branch claude/runtime-as1x, stacked on #4946), for the Lead to post

Cloud runtime lane, 4 Dec (the desk's brief for Lead 18). GitHub GraphQL is refused here, and a read-only `gh api` call was refused too, so nothing was posted from this lane. The PR opener bot opens the draft from `claude-runtime-as1x.pr-body.md` (base `claude/peaceful-babbage-edawic`, i.e. #4946; Depends-On: #4946). Post each line as its own comment, in order.

1. Reviewer line (round 2, screen-reviewer in a fresh context; diff 6c851482f..bd02bd831f1f0a27ba0325b340a6a01ffb06d509, breaker findings included; 0 Important, 3 Nits; `product/screens/AS-1x/review.md`, `break-report.md`). It names the reviewed code head; the commit after it adds records only (review.md, the PR body, this file):

Reviewer: Approve bd02bd831f1f0a27ba0325b340a6a01ffb06d509

2. Evidence line:

AS-1x, 4 Dec, runtime lane (isolated copies only, live AI off, US$0). Suites, each exit 0:
- check_as1x_grid_language 22/22, including G8 on the database: stored and read back byte for byte; the database refuses uncited or negative cap groups and unlisted groups.
- check_as1g_score_grids 67/67, run after check_as1x on the same copy.
- check_as2a 74/74, check_as2d1 56/56, check_as2d2 65/65, check_as1m 52/52, check_as1s 34/34, check_as1c 14/14.

Walks: j_106 4/10 and j_107 22/23, equal to the baseline. j_106 W1-W3 wait on AS-1c's cited grids. Breaker: 1 Major and 8 minors, fixed or answered. tsc web exit 0; tsc api runs out of memory in this container (ci runs it). graph --check exit 0; count-any 413 = base.

3. Hand-over line:

Hand-over: AS-1x on claude/runtime-as1x (stacked on #4946 → #4747), code head bd02bd831f1f0a27ba0325b340a6a01ffb06d509. State: Lead 18's Q1 and Q4 built (grid inputs, SUM items, cap groups, the door's scores), review round 2 Approve. Next step: the bot opens the draft and the Lead posts lines 1-2. Then the Mac's browser read of the three IRCC pages and the ECA page (Q2/Q3) lets AS-1c load the cited FSW and CRS grids on this language; that PR also takes round 2's three Nits.

## Round 4, 5-6 Dec (cloud runtime lane, for Lead 32)

Lead 32's brief (6 Dec): merge origin/main, re-stamp the migration, re-run the suites on a fresh copy, diff-only re-review. Done:
- Merge of origin/main 7312709e44 (no conflict; main changed none of the PR's 13 files).
- Migration re-stamped 20261204140000 → 20261205223000 (main's newest 20261205213000); `migration-slots.py check origin/main..HEAD` PASS.
- Fresh isolated copy, each exit 0: check_as1x_grid_language 22/22 (G8 on the database), check_as1g 67/67, check_as2a 74/74, check_as2d1 56/56, check_as2d2 65/65, check_as1m 52/52, check_as1s 34/34, check_as1c 14/14. graph --check exit 0; count-any 413 = base. `run-suites --changed` selects every suite (a migration): CI runs the rest.
- Review round 4 (screen-reviewer, diff-only b0339aea67..a8d7527845): Approve, 0 findings (`screens/AS-1x/review.md`). The reviewer notes rounds 3 and 4 carry no `Lead allows round 3:` line; this round was asked by Lead 32's brief.

Lines to post, in order (a8d7527845 is the reviewed code head; the one commit after it adds only these records: review.md and this file, so if ready-opener needs the exact head, the Lead posts the Approve with the head shown on the PR after checking that only these two files changed):

Lead allows round 3: Lead 32's brief of 6 Dec asked for the diff-only re-review after the merge of main (rounds 3-4).

Reviewer: Approve a8d75278457064129550663620f522369d4b7c15

## Round 5, 6 Dec 02:0x UTC (pr-suites part 1 on the stacked #5296)

pr-suites part 1 on #5296 (head 891403a5d9) failed B164, check_b164_no_engine_keys.ts. It reported "grid.with_spouse" as a combination key at engine/eligibility/scores.ts:94 and :182, api/src/configurator/eligibility.door.ts:58, and api/src/library-score-grids.ts:111. Those strings are this PR's grid-language inputs. keyLike() reads any head of 2 to 5 letters with one dot as a new program's key. #4993's own suites have not run yet, because it is a draft, so this PR fails the same way.

Fixed in b94f574b3f, test file only: "grid" joins NOT_KEYS. The exact-key and known-prefix checks run first, so a structure key under "grid" is still caught. A new pass line keeps "ee.fsw" caught. B164 now gives 68/68. The same reviewer did a diff-only round 5 and approved, with 0 Important and 1 Nit answered (`screens/AS-1x/review.md`). The Nit says the grid.lowest_clb half of the new pass line was already false before the fix. It stays, as a guard for the input's other form. Only records follow b94f574b3f.

Lines to post, in order:

Lead allows round 3: round 5 fixes B164's false positive on the grid inputs (grid.with_spouse), test file only; diff-only review, 0 Important.

Reviewer: Approve b94f574b3fe83b867d50b865884cf8445eb4d623
