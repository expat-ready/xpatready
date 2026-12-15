# qa capability MINOR-SWEEP-E3 — 15 Dec 2026 (close by evidence; records and checks only, no app code)

**Asked by:** the tech lead (Lead 3), through the Founder desk. **Main:** 72ddc35cc0. **Where:** cloud qa copy, branch `claude/beautiful-newton-fyq73r`. **Cost:** US$0, AI_LIVE=off, isolated copies only (never :4400).

**Merged with main 8c5272cbe5 (after #6898, sweep A):** main's `qa/BUGS.md` kept and this sweep's changes applied again; the 44 rows read the same; the 49 commits change none of the files cited below (`git diff --stat 72ddc35cc0 8c5272cbe5`: document validity, submission, engine only).

## Verdict
44 open Minor rows checked (QA-523..QA-854 on main, less QA-600, QA-602, QA-644 and QA-645, which #6898 closes; #6885, #6897 and #6938 close no row in this range). **2 closed with proof** (QA-612, QA-798), **42 still open** (each with a one-line "Sweep E3" note in its row), **1 new** (QA-1292 · Bug · Minor, j_10 W5). The tech lead's "PR at 25 closed" rule did not trigger: one records PR.

## Method
For each row: `git log origin/main` for a merged change naming it, then main's code read at the lines the row names. Where code alone could not decide (or a fix looked present), the row's own check was run twice: suites through `tools/run-suites.sh --only`, walks on fresh isolated copies started and stopped in the same command.

## Closed (2)
| # | Fixed by | Proof on 72ddc35cc0 |
|---|---|---|
| QA-612 | #7008 QA612-EXPIRED-CHECK (merge ea474b1c44, P-1025) | `check_qa612_expired_check.ts` 9/9 twice; `check_fo13s_identity_browser.ts` 39/39 twice (QA-612 pass and fail cases PASS) |
| QA-798 | changes since 26 Nov (allow-list and routes) | `tests/journeys/j_10.ts` on fresh copies qa_e3 :4471 and qa_e3b :4472: W2 platform 1019 probes 0 off, W3 805 fields PASS, W8 PASS, both runs |

## New (1)
QA-1292: j_10 W5 case side FAIL on both runs: `POST /api/runtime/clients/:id/corporate/{locations,stream-proposal,lmia-files}` and `PATCH /api/runtime/cases/:id/corporate/job` answer 400 to a malformed id (expected 404). CS-98b part 1, merged 13 Dec. j_10 20/21, exit 1, twice.

## Still open, run (3)
* QA-841: `run-suites.sh --only check_tk4_task_hosts.ts` FAIL twice, TK7 `"localtime":"22023"`.
* QA-845, QA-846: `tests/qa/qa_r160_explore.ts` on fresh copies qa_e3w1 :4473 and qa_e3w2 :4474: 11/13 both runs; T (QA-845) said nothing; W (QA-846) "400px: sideways false, actions visible 1, total shown true".

## Still open, code read (39)
Each row's E3 note names the file and line on main. All 39 unchanged at the cited place; QA-813's dates were changed by QA881-FIRM-DAY-MONEY but its Balance cut-off and word breaks stay.

## Class tags (the tech lead's; notes only, nothing moved on them)
* QA-523 · COSMETIC-OFF-JOURNEY · code read on main
* QA-541 · REAL · code read on main
* QA-571 · REAL · code read on main
* QA-592 · COSMETIC-OFF-JOURNEY · code read on main
* QA-603 · REAL · code read on main
* QA-607 · REAL · code read on main
* QA-609 · REAL · code read on main
* QA-613 · REAL · code read on main
* QA-614 · REAL · code read on main
* QA-615 · REAL · code read on main
* QA-618 · REAL · code read on main
* QA-623 · REAL · code read on main
* QA-625 · REAL · code read on main
* QA-626 · REAL · code read on main
* QA-627 · COSMETIC-OFF-JOURNEY · code read on main
* QA-656 · REAL · code read on main
* QA-657 · REAL · code read on main
* QA-695 · REAL · code read on main
* QA-696 · REAL · code read on main
* QA-697 · COSMETIC-OFF-JOURNEY · code read on main
* QA-744 · COSMETIC-OFF-JOURNEY · code read on main
* QA-755 · REAL · code read on main
* QA-759 · REAL · code read on main
* QA-775 · REAL · code read on main
* QA-796 · REAL · code read on main
* QA-800 · REAL · code read on main
* QA-802 · REAL · code read on main
* QA-804 · REAL · code read on main
* QA-809 · REAL · code read on main
* QA-810 · REAL · code read on main
* QA-811 · REAL · code read on main
* QA-812 · REAL · code read on main
* QA-813 · COSMETIC-OFF-JOURNEY · code read on main
* QA-832 · REAL · code read on main
* QA-840 · REAL · code read on main
* QA-841 · REAL · suite run twice
* QA-845 · REAL · walked twice
* QA-846 · REAL · walked twice
* QA-847 · COSMETIC-OFF-JOURNEY · code read on main
* QA-852 · COSMETIC-OFF-JOURNEY · code read on main
* QA-853 · COSMETIC-OFF-JOURNEY · code read on main
* QA-854 · COSMETIC-OFF-JOURNEY · code read on main

## What I could not test
QA-755 (needs the shared demo database on the Mac). QA-656, QA-657 (need the cloud account). QA-592, QA-696 (wait on rulings).

## Questions for the tech lead
1. QA-1292 keeps j_10 red on main since CS-98b (13 Dec). Recommendation: the runtime lane fixes the four routes so a malformed id is 404 (as every other case-side route), not an allow-list line.
2. `lane.sh bind qa` on this cloud copy again checked out another qa branch (`claude/qa-golden-journeys-gj3-rewalk`); this copy moved to its own branch before any commit (sweep C's suggestion, still open).

## Suggestions
* *Later · Scaffolding:* j_10 cannot run twice on one copy (W4's control banner stays: `plat_banner_one_at_a_time`); a second run needs a fresh copy. Clear the control row at the end of W4.
