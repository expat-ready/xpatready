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

## 6 Dec, runtime lane (Lead 37's ask): migration re-stamp, round 6

What changed: no conflict with main, so no merge (P-270). migration-slots.py (ci step "migration slots") refused the stamp 20261205223000: main now holds 20261205223000_shared__pf117_account_manager and 20261205230000_cases__cs106c_lead_assessment. 487e0eb16a renames the folder to 20261206062600_library-score-grids__as1x_grid_language as the check names (SQL unchanged; stamp comment only). Checks on 487e0eb16a: migration-slots check and --batch PASS; check_as1x_grid_language 22/22 on an isolated copy (migrations from scratch, started and stopped in the run); check_b164_no_engine_keys 68/68; check_as1s_scores, check_as1c_express_entry_cited, check_b148_words exit 0; typecheck.mjs PASS (no new type errors). Diff-only review round 6 (fresh screen-reviewer): Approve, 0 findings (screens/AS-1x/review.md). The PR's diff is AS-1x's 14 files only.

For the Lead (a lane cannot edit the PR body, P-911): sync the PR body from qa/reviews/claude-runtime-as1x.pr-body.md: its Storage line now names 20261206062600_library-score-grids__as1x_grid_language (the live body still says 20261204140000_…).

Lines to post, in order:

Lead allows round 4: round 6 is the migration re-stamp migration-slots.py asked for (main's newest is now 20261205230000), rename only; diff-only review, 0 Important.

Reviewer: Approve 487e0eb16acf8a1a14724d27e8400ad80ce7fc0e (records only after it: review.md round 6, this file, claude-runtime-as1x.handover.md)

## Round 7, 6 Dec 07:0x UTC (the AS-1c lane, after round 6's re-stamp 487e0eb16a)

Main gained CS-106c (20261205230000), and its test tests/check_cs106c_case_scores.ts fails once AS-1x is merged with it: 44/45, the "scores it carried" line. AS-1x's door now scores the sample grid, and the line compared the enriched case-side shape with the payload; on main both lists were empty. The mergify batch tests this PR with main, so this PR carries the fix.

fbc64c20b241f57ad09a4d22b5b7ee6600ab4e1a changes two things on top of 47455dc8c8: a merge of origin/main, and the test fix fbc64c20b2. The re-stamp 20261206062600 from round 6 is kept. Diff-only review: Approve, 0 Important (screens/AS-1x/review.md, Round 7). Only records follow.

Lines to post, in order (they replace round 6's Approve of 487e0eb16a):

Lead allows round 3: round 7 merges main (CS-106c) and fixes CS-106c's scores comparison, which AS-1x makes non-empty; diff-only review, 0 Important.

Reviewer: Approve fbc64c20b241f57ad09a4d22b5b7ee6600ab4e1a

## 6 Dec, runtime lane (Lead 38, P-933): merge of main with QA-887, round 8

What changed: f5a4509931 merges origin/main (ad77fe8202, holding #5389 QA-887), no conflicts; it changes none of the PR's 16 files (staff.ts, check_pf117_deactivate_handover.ts, BUGS.md and QA-887's review files only). On f5a4509931: migration-slots check and --batch PASS (20261206062600 after main's newest 20261205230000); check_as1x_grid_language 22/22 and check_cs106c_case_scores 46/46 on isolated copies (started and stopped in the run); check_b164 68/68, check_as1s_scores 34/34, check_as1c_express_entry_cited 14/14, check_b148_words 13/13, typecheck.mjs PASS. Merge-only diff-only review round 8 (fresh screen-reviewer): Approve, 0 findings (screens/AS-1x/review.md).

Lines to post, in order:

Reviewer: Approve f5a4509931ead1bf3ad191d218f5142d5e60f913 (records only after it: review.md round 8, this file, claude-runtime-as1x.handover.md)
