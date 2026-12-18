# What is the real problem, and which bulk tactics fix it (Lead 19, 18 Dec 2026, 15:2x IST)

The founder's ask (typed to Founder desk 6, 15:2x IST): "what is the real problem, and what bulk tactics fix it". Every number below was measured from GitHub's API and origin/main at 15:0x-15:2x IST. Window: 17 Dec 15:10 IST to 18 Dec 15:10 IST (24 h). Where a number is a judgement, it says so.

## The real problem in one line
**Main keeps going red, and every red stops the whole merge line.** 16 of the 20 failed merge batches in 24 h failed on a test that was red on main for every PR. Each failure also closes the batches stacked behind it. No product PR has merged since 13:04 IST. Meanwhile 18 approved PRs wait a median of about 7 h. Lanes keep starting, so finished work piles up in the queue instead of reaching the founder.

## (B) Pipeline, last 24 h (tools/flow-measure.py --since 2026-12-17T09:40:00Z, plus merge-queue PRs and job logs)
| Measure | Value | Source |
|---|---|---|
| Merged PRs | 62: 39 code, 23 records (37%) | flow-measure `merged`, `records_merged` |
| Code merges per hour | 1.6 | 39 / 24 h |
| Merge-queue batch runs | 71, of which 20 failed (28%) | flow-measure `queue_runs`, `queue_failed` |
| Batch machine hours | 1,061 h, of which 372 h thrown away (35%) | `queue_hours`, `queue_thrown_hours` |
| PR-check machine hours | 48.7 h, of which 26% thrown away | `pr_check_hours`, `thrown_share` |
| Approved to merged (merged PRs) | median 169 min, P90 272 min, 12.5% under 1 h (n=16) | `approved_to_merged_min` |
| Approved now, not merged | 18 PRs, median age about 7 h (oldest 8.3 h: #7627, #7630, #7631) | issue events, 15:1x IST |
| Review rounds | 39 PRs: mean 2.0, 12 PRs (31%) over 2 rounds, 45 extra rounds | `review_rounds` |
| Hours lost to Approve resets | **not measured**: the time of each round is not logged. 45 extra rounds is the count. | (Unconfirmed) |

**Failed batches by cause** (22 batch PRs closed with a failed job; job logs read one by one):
| Cause | Batches | Evidence (run ids) |
|---|---|---|
| Main red: `check_pf11_firm_export.ts` DW8 (same assertion on every PR), 17 Dec 15:35-17:49 IST | 8 | runs 50027529441, 50028003790, 50031828910, 50031882858, 50041156471, 50041167559, 50050204883, 50050850241 |
| Main red: `check_launch_options.ts` S1 (the basics-audit scripts, #7670, merged 12:33 IST), fixed by #7725 at 14:51 IST | 8 | runs 50231557588, 50245918902, 50249201816, 50251010527, 50254371514, 50256139395, 50260561898, 50260958458 |
| The PR's own red | 2 | 50145822204 (`check_basics_roles_words.ts`: "passes on main, fails with this change"), 50168861325 (`check_pl15_one_name.ts`; own red, Unconfirmed) |
| Flaky (timing) | 1 | 50142461573 (`check_ir2a_sample_ribbon_browser.ts`: the finished story was still "running") |
| Runner or network | 1 job (inside a main-red batch) | 50245918902 shard 43: the Chrome download timed out |
| Unknown (no FAIL line in the log) | 1 | 50227859463 shard 47 |
| Closed with no failed job (closed when the batch ahead failed, or by a hand merge) | 11 | merge-queue PRs #7574 #7575 #7628 #7629 #7660 #7661 #7672 #7673 #7675 #7676 #7709-#7711 |

**Time main was red:** about 2.2 h on 17 Dec (pf11) plus about 2.3 h on 18 Dec (launch options): **about 4.5 h of 24 h.** These are the edges of the failed batches. main-smoke does not run these two suites, so it stayed green (Unconfirmed edges).

## (A) Bugs by root cause (`reports/2026-12-18-bug-clusters.md`, every row placed once, checked by script)
233 open rows (9 Major, 224 Minor, 0 Blocker; 16 film-path) fall into **44 root-cause clusters**. **21 clusters (90 rows) close with one PR each** (or one qa run). Largest one-PR clusters:
- A, shell route guard: 6 rows, 3 Major.
- B, shared not-found state: 6 rows, 1 Major.
- C, shell frame: 8 rows.
- G, one date/time formatter: 8 rows.
- P, library change lifecycle: 7 rows.
- AK, records rulings: 13 rows, Lead only.

**Proposed R1 bar (rows labelled, never deleted):**
- **Before Film 1:** 14 clusters, 65 rows (all 9 Majors, all 16 film-path rows, and the faults on filmed steps).
- **Before R1:** 23 clusters, 135 rows (what a buyer meets in a first demo, plus security and data fixes, e.g. Y cross-firm read and W 521 file safety).
- **After R1:** 7 clusters, 33 rows (cosmetic, tests/tools only, or Could). Two of these go early anyway: QA-1426 (Leads stops silently at 500 rows) and QA-1348 (dead link).
- The cluster file names the rows it could not place with confidence (Unconfirmed).

## (C) Top 3 changes (established practice; nothing built before the founder says yes)
1. **Stop the line on a red main, revert first.** Practice: trunk-based development's "fix or revert within minutes" and the andon cord. Evidence: 16 of 20 failed batches came from main reds, main was red about 4.5 h, and nothing merged for 2 h+ today. Mechanism already built: https://github.com/expat-ready/xpatready/pull/7698 MAIN-GREEN-3 (only new reds block a PR; a revert workflow; quarantine). **From the founder:** (a) merge #7698 (on his click list); (b) a standing yes that a merge which turns main red is reverted by the revert workflow within 30 min, with no ask. Today the Lead's hand merge of the fix was refused, so without a bot path a red stays until he clicks.
2. **Finish before starting (WIP limit).** Practice: Kanban WIP limits and Little's law (wait time = work in progress ÷ throughput). Evidence: 18 approved PRs wait a median of about 7 h. About 20 open product PRs against 1.6 code merges an hour is about 12 h of queue before anything new lands. **From the founder:** a number. Recommendation: no new build lane while more than 8 PRs are approved and not merged; qa, review and fix-own-red lanes are exempt. #7690-#7692 (ENFORCE-FINISH-FIRST) enforce it; #7690 is on his click list.
3. **Fix by root cause, one PR per cluster.** Practice: defect clustering and Pareto, fixing the cause rather than the symptom. Evidence: 44 clusters for 233 rows, and 90 rows close in 21 PRs. **From the founder:** yes or edits to the R1 bar above. Then the bug lanes take clusters, not file-area batches. BB-B is already running and is not stopped.
(Flaky-test quarantine is not in the top 3: only 1 of 20 batch failures was flaky. #7698 already carries a quarantine.)

## Forecast method from now on (founder, P-1110 (4))
Each forecast takes three measured inputs from the last 24 h: throughput (code merges per hour), batch success rate (1 − failed ÷ batch runs) and the qa retest lag (merge to closed row). It gives P50 = the date at the median rate and P90 = the date at the slowest 4-hour window of the last 24 h. Every check adds one line: forecast vs actual.
Today's inputs: 1.6 code merges/h; batch success 72% (51 of 71); qa retest lag not yet measured, because no row closed today. Example: the 18 approved PRs drain in about 11 h at P50 (18 ÷ 1.6). At P90 (1.5/h in the slowest window, 10:20-14:20 IST, Lead 18's measure) it is about 12 h, **if nothing new is approved**.
