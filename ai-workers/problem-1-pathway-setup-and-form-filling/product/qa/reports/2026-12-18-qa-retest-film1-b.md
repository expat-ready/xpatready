# qa retest Film 1, lane B, 18 Dec (QA-RETEST-FILM1-B, item R1.80)

Brief: `night/briefs/2026-12-18-18.md` on `lead/2026-12-18-l21b` (Lead 21, 18:48 IST). Cloud qa lane, branch `claude/qa-retest-film1-b-1218`. Opus 5.5 medium. Live AI off, US$0. Fresh isolated copies only, never :4400. Started 20:07 IST.

**Duplicate check (20:08 IST):** origin had no branch `claude/qa-retest-film1-b*`; no open PR for this lane (the open retest PR, https://github.com/expat-ready/xpatready/pull/7756, is the first lane's, on `claude/qa-retest-1218-1547`). The first lane's branches (`claude/qa-after-merge-20261218-n1`, `-n2`) are not pushed to.

## State of the four PRs (20:08 IST, main 05a5c7bc13)
| PR | Bugs it names | Merged? |
|---|---|---|
| https://github.com/expat-ready/xpatready/pull/7751 | QA-393, 1344, 1346, 1347, 1423 | not yet (open) |
| https://github.com/expat-ready/xpatready/pull/7748 | QA-311, 330, 407, 613, 813, 922, 1129, 1310, 1365 | not yet (open) |
| https://github.com/expat-ready/xpatready/pull/7753 | QA-248, 284, 313, 433 | not yet (open) |
| https://github.com/expat-ready/xpatready/pull/7749 | QA-1313, 1431 | not yet (open) |

None had merged, so the round began with the six rows the PRs themselves say are **already fixed on main** (#7748: QA-311, QA-922, QA-1365 by #7449; #7753: QA-433, QA-284, QA-313 by MINOR-BATCH-B). Main is checked every 20 minutes for the rest.

## Verdict, round 1 (main 05a5c7bc13)
* **Closed (6):** QA-311, QA-922, QA-1365, QA-433, QA-284, QA-313. Rows moved to `qa/BUGS-CLOSED.md`.
* **Waiting for their PR to merge (14):** QA-393, QA-1344, QA-1346, QA-1347, QA-1423 (#7751); QA-330, QA-407, QA-613, QA-813, QA-1129, QA-1310 (#7748); QA-248 (#7753); QA-1313, QA-1431 (#7749).
* No new bug (0 Blocker · 0 Critical · 0 Major · 0 Minor).

## Commands and exit codes (main 05a5c7bc13)
| # | Command (from `ai-workers/problem-1-pathway-setup-and-form-filling/`) | Exit |
|---|---|---|
| 1 | `COPY_PREFIX=qb AI_LIVE=off bash product/tools/run-suites.sh --only "check_c76_readiness.ts check_bulk_minor_d_dates.ts check_minor_batch_b.ts"` | **0**: 92/92, 15/15, 42/42 |
| 2 | `cd prototype/studio && zsh tools/isolated.sh qa_rb1 4472 start --ttl 60 AI_LIVE=off && trap '… stop' EXIT && npx tsx tests/qa/check_qa_retest_film1b_1218.ts 4472 case product/qa/reports/2026-12-18-qa-retest-film1-b` | **0**: 12/12 |
| 3 | `cd prototype/studio && zsh tools/isolated.sh qa_rb2 4473 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local && trap '… stop' EXIT && bash tools/demo-golden.sh 4473 && npx tsx tests/qa/check_qa_retest_film1b_1218.ts 4473 firm <same folder>` | **0** (golden 0): 10/10 |
| 4 | `cd prototype/studio && npx tsx tests/qa/check_qa920_922_clock_words.ts` (the row's own check) | **1**: QA-922 PASS; its QA-920 line FAILs. That line reads `check_ir6_case_overview_browser.ts`, not an app screen, and #7748 already lists it as failing on main, files untouched. QA-920 is not in this lane's split. |

Command 2 and 3 are `tests/qa/check_qa_retest_film1b_1218.ts`, new in this branch: the rows' own steps, walked by screens (Open a case, Add spouse/sponsor, the row's menu Remove filing… / Add filing back…, Settings › Terms, Settings › Team), at 1440 and 390 px, a shot at each decision point. Shots stay local (new screenshots are git-ignored).

## Per bug
| Bug | Steps walked | Result | Evidence |
|---|---|---|---|
| QA-433 | Visitor visa case › Add spouse or partner (travelling) › a name › Add; then look at the button | **Closed.** Disabled, with "The release allows at most 1 spouse or partner (travelling) on a case; this case has 1." under it, before any click; 1440 and 390 px | cmd 2; cmd 1 (minor_batch_b QA-433 lines) |
| QA-284 | Spouse or common-law partner case › Add sponsor › a name › Add; then look at Add sponsor | **Closed.** Disabled, with "The release allows at most 1 sponsor on a case; this case has 1." | cmd 2 |
| QA-313 | The spouse's row › Actions › Remove filing… (reason) › Actions › Add filing back… (reason) | **Closed.** The row reads "Added back Dec 18 by <the Sample Case officer>: “Travelling after all 1440”", and still after a reload | cmd 2; cmd 1 (QA-313 lines) |
| QA-922 | Sign in as the Sample firm's Owner › Settings › Terms | **Closed.** Accepted reads "18 Dec 2026, 09:45"; "Times in Toronto time" | cmd 3; cmd 1; cmd 4's QA-922 line |
| QA-1365 | Same sign-in › Settings › Team | **Closed.** Last sign-in reads "18 Dec 2026, 09:50" for the Owner, "Never" for the others; "Times in Toronto time" | cmd 3; cmd 1 |
| QA-311 | Out-of-date warning for a change between 19:00 and 24:00 Toronto time | **Closed on the check.** `readiness.ts:208` writes the day with `dayWords` (Toronto); c76's line for the row's own instant (03:32 UTC 8 Nov → "7 Nov 2026", never "2026-11-08") PASSes. Not walked by screen: the run was at 09:xx Toronto, outside the hours that show the bug | cmd 1 |

Seen on the way, not new: QA-313's row writes its day "Dec 18", a shape QA-1310 already lists (open, #7748 part).

## Round 2 (23:25 IST): #7748 merged, main d6d24e54d1 (merged 22:57 IST), branch `claude/qa-retest-film1-b-1218-n2`
My watcher missed the merge (it looked for "(#7748)"; the merge commit reads "Merge pull request #7748"); fixed after Lead 21's message, so this retest started about 28 min after the merge. Web rebuilt for the commit (`zsh studio/tools/web-fresh.sh build`).

| # | Command (from `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/`) | Exit |
|---|---|---|
| 5 | `studio/node_modules/.bin/tsx --tsconfig studio/web/tsconfig.json studio/tests/check_one_formatter.ts` | **0**: 14/14 |
| 6 | `zsh studio/tools/isolated.sh qa_rg1 4474 start --ttl 45 AI_LIVE=off PLATFORM_IDENTITY=local && trap '… stop' EXIT && tsx studio/tests/check_cluster_g_one_formatter.ts 4474 xr_studio_qa_rg1` | **0**: 33/33 |
| 7 | the same on a second fresh copy, `qa_rg2` :4475 | **0**: 33/33 |

Command 6 and 7 walk by screens in a browser set to Tokyo (the Sample firm is in Toronto) at 1440 and 390 px: the lead page, a prospect, Team, the case page's Agent view; axe 0, no sideways scroll.

| Bug | Result | Evidence |
|---|---|---|
| QA-330 | **Closed.** Ready to file reads "changed on 9 Nov 2026 … Generate a new copy under Prepare application.", never "Make a new copy". A barcode form's validated-copy words still say "Make a new copy …, validate it" (outside the row's walk; #7748 put it to the tech lead) | cmd 6, 7 |
| QA-613 | **Closed.** The lead's Arrived reads the firm's "1 Dec 2026, 22:30", never Tokyo's 2 Dec. The retainer pages by code read only: `retainer-page.tsx:32`, `declined.tsx:18`, `templates-page.tsx:42` write through `lib/format.ts` | cmd 5, 6, 7 |
| QA-1129 | **Closed.** The Agent view reads "416 555 0100" at both widths | cmd 6, 7 |
| QA-407 | **Still open.** The prospect page is fixed (Engaged and timeline both "18 Dec 2026, 12:53"), but the case page's Agent view still writes the browser's time ("19 Dec, 02:55" in Tokyo for Toronto's 12:55) | cmd 6 output |
| QA-1310 | **Still open.** Captions are one way now ("Toronto time", "UTC"); the case page's shapes stay ("19 Dec, 02:55"; the add-back row's "Dec 18"), outside #7748 by its brief | cmd 6 output |
| QA-813 | **Still open.** Not in #7748's diff; `client-money/trust/party.tsx:39` still writes en-CA "Dec 1, 2026" beside the statement's "1 Dec 2026" | code read |
| QA-311, QA-922, QA-1365 | Closed in round 1; still pass through the one formatter ("QA-311 pass (kept)", "QA-922 and QA-1365 pass (kept)") | cmd 6, 7 |

No new bug: the Agent view's browser-zone time is QA-407's and QA-1310's own instance.

## Round 3 (00:05 IST 19 Dec): #7751 merged, main a400eeae2f (merged 23:44 IST), branch `claude/qa-retest-film1-b-1218-n3` (rule B193 refused the push to `-n2`: its PR https://github.com/expat-ready/xpatready/pull/7818 is queued)
Retest started at 23:54 IST, 10 min after the merge. Main merged into the branch to test it; web rebuilt (`zsh studio/tools/web-fresh.sh build`).

| # | Command (from `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/`) | Exit |
|---|---|---|
| 8 | `zsh studio/tools/isolated.sh qa_rbb1 4477 start --ttl 45 AI_LIVE=off PLATFORM_IDENTITY=local && trap '… stop' EXIT && tsx studio/tests/check_cluster_b_not_found_state.ts 4477 xr_studio_qa_rbb1` | **0**: 33/33 |
| 9 | the same on a second fresh copy, `qa_rbb2` :4478 | **0**: 33/33 |
| 10 | `cd studio && zsh tools/isolated.sh qa_rbc 4479 start --ttl 45 AI_LIVE=off && trap '… stop' EXIT && npx tsx tests/qa/check_qa393_qa1423_left_parts.ts 4479 <report folder>` (new: the rows' parts #7751 left, by screens at 1440 and 390 px) | **1**: 2 passed, 8 failed (the open parts, as expected) |

| Bug | Result | Evidence |
|---|---|---|
| QA-393 | **Still open, part fixed.** Fixed: (a) an unknown review round reads "This review round was not found" (h1), Back to the case; (b) the round's failed read and a Studio page as the case officer have an h1; a case address that names no case has the h1 "Page not found" (from #7627). Still failing: the case page as Client A has no heading, and (c) it still reads "This page is for the case officer" (`runtime/cases.tsx:537`, which #7751 could not touch) | cmd 8, 9, 10 |
| QA-1423 | **Still open, part fixed.** Team is fixed ("Your team could not be loaded" h1, plain words, Try again re-reads). Cases with a failed read still shows "Cases could not be loaded · 500 Internal Server Error" and no Try again (`runtime/cases.tsx:269`) | cmd 8, 9, 10; shot `qa1423-cases-500-1440.png` |
| QA-1344, QA-1346, QA-1347 | **Not retested here:** not in #7751's diff. #7749 holds QA-1344 and QA-1346; QA-1347 (a) was fixed on main by #7494 and (b) waits on a tech-lead question (#7749's body) | — |

No new bug.

## Round 4 (01:05 to 01:40 IST 19 Dec): #7749 merged, main 904105d638 (merged 01:02 IST), branch `claude/qa-retest-film1-b-1218-n3`
Retest started at 01:04 IST. Main merged into the branch to test it; web rebuilt.

| # | Command (from `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/`) | Exit |
|---|---|---|
| 11 | `studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bug_batch_b.ts` | **0**: 26/26 |
| 12 | `zsh studio/tools/isolated.sh qa_rbd1 4474 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local && trap '… stop' EXIT && (cd studio && bash tools/demo-golden.sh 4474) && tsx studio/tests/check_bug_batch_b_browser.ts 4474 xr_studio_qa_rbd1` | **0** (golden 0): 29/29 |
| 13 | the same on a second fresh copy, `qa_rbd2` :4475 | **0** (golden 0): 29/29 |
| 14 | `zsh studio/tools/isolated.sh qa_rbg 4477 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && trap '… stop' EXIT && tsx studio/tests/qa/check_qa_gj10_portal_screens.ts 4477 xr_studio_qa_rbg` | **0**: 51/51 |
| 15 | `cd studio && zsh tools/isolated.sh qa_rbs 4476 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local && trap '… stop' EXIT && bash tools/demo-golden.sh 4476 && node tests/qa/check_stray_addresses_1216.cjs 4476` | **0**: COUNTED 0 of 659; 110 of 659 show a fault (16 Dec: 252) |
| 16 | `cd studio && npx tsx tests/qa/check_qa1313_first_look.ts 4478 <report folder>` on a fresh golden copy `qa_rbq` (new check), then once more on :4476 after a fix to its own place-line reading | **1** (my check read the place line wrongly: "Content › Retail" was on screen, see the shot), then **0**: 8/8 |

| Bug | Result | Evidence |
|---|---|---|
| QA-1344 | **Closed.** As the Configuration author, the row's 14 addresses each read "Page not found" with the area's way back, no demo or reset words, 1440 and 390 px | cmd 12, 13 |
| QA-1431 | **Closed.** From the portal the signing page names "Engagement agreement (Sample)" under its heading and in the tab; its foot is "Back to your portal"; the emailed link keeps its own foot | cmd 12, 13, 14 |
| QA-1313 | **Closed.** Whole card paths, "Content › Retail › …" place line, none of the row's demo or loader words on the Visitor visa page, "Founder's answer · Sample" in Forms library. "Smart questionnaire (SQR)" stays as the product's name (P-271) | cmd 11, 16 |
| QA-1346 | **Still open, part fixed.** Offices, conflict checks and a booking with a UUID id read "<Thing> not found" with a way back; `/front-office/bookings/zz-not-real-1` and `…/zz-unknown` still open the Bookings frame with no word (2 addresses; 16 Dec: 7) | cmd 12, 13, 15 |
| QA-1347 | **Not retested:** #7749 left it out ((a) fixed on main by #7494; (b) waits on the tech lead's question there). The replay still lists 9 addresses under a firm that does not exist | cmd 15 |

Question for the tech lead (recommendation first, taken since it can be undone): the replay lists 53 addresses under QA-1344, all as the firm's **Owner**, who now reads "Content is not one of your firm's pages" for any Content address. That is a no-access state with words and a way on, not the row's ten messages, so I closed QA-1344 on its own steps (as the Configuration author). **Recommended:** the replay's QA-1344 rule accepts that state for the Owner. Otherwise it needs a row of its own. The rule is in `tests/qa/check_stray_addresses_1216.cjs`; I have not changed it.

## Round 5 (01:45 IST 19 Dec): #7753 merged, main 6694f31dad (merged 01:34 IST), branch `claude/qa-retest-film1-b-1218-n3`
Retest started at 01:42 IST. Main merged into the branch (round 4's merge); web rebuilt.

| # | Command (from `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/`) | Exit |
|---|---|---|
| 17 | `zsh studio/tools/isolated.sh qa_rbe1 4474 start --ttl 45 AI_LIVE=off && trap '… stop' EXIT && tsx studio/tests/check_cluster_s_add_person_limits.ts 4474` | **0**: 24/24 |
| 18 | the same on a second fresh copy, `qa_rbe2` :4475 | **0**: 24/24 |
| 19 | `cd studio && zsh tools/isolated.sh qa_rbf 4476 start --ttl 30 AI_LIVE=off && trap '… stop' EXIT && npx tsx tests/qa/check_qa_retest_film1b_1218.ts 4476 case <shots>` (round 1's closes, again on this main) | **0**: 12/12 |

| Bug | Result | Evidence |
|---|---|---|
| QA-248 | **Closed.** Add spouse or partner and Add child each say "Biometrics waits for the date of birth" under the one Name field, and the box's description includes it; Add sponsor does not; 1440 and 390 px. A date of birth field is #7753's follow-up | cmd 17, 18 |
| QA-433, QA-284, QA-313 | Still closed: cluster S's lines and round 1's walk pass on this main | cmd 17, 18, 19 |

## Final result (all four PRs merged; 01:50 IST 19 Dec)
| Bug | PR | Result | Main |
|---|---|---|---|
| QA-311, QA-922, QA-1365 | #7748 (fixed by #7449) | Closed (round 1) | 05a5c7bc13 |
| QA-433, QA-284, QA-313 | #7753 (fixed by MINOR-BATCH-B) | Closed (round 1) | 05a5c7bc13 |
| QA-330, QA-613, QA-1129 | #7748 | Closed (round 2) | d6d24e54d1 |
| QA-407, QA-1310 | #7748 | Still open: the case page's Agent view writes the browser's time | d6d24e54d1 |
| QA-813 | #7748 | Still open: not in its diff; trust ledger en-CA | d6d24e54d1 |
| QA-393, QA-1423 | #7751 | Still open, part fixed: Client A's case page; Cases' failed read | a400eeae2f |
| QA-1313, QA-1344, QA-1431 | #7749 | Closed (round 4) | 904105d638 |
| QA-1346 | #7749 | Still open, part fixed: 2 booking addresses | 904105d638 |
| QA-1347 | (none of the four) | Not retested: (b) waits on a tech-lead question | — |
| QA-248 | #7753 | Closed (round 5) | 6694f31dad |

**13 closed, 6 still open, 1 not retested.** No new bug. New checks in this branch: `tests/qa/check_qa_retest_film1b_1218.ts`, `check_qa393_qa1423_left_parts.ts` (fails today on the open parts), `check_qa1313_first_look.ts`.

## Prepared at 20:10 IST, before the merges (kept as written)
* #7751: run `tests/check_cluster_b_not_found_state.ts`, walk the review-round address, a Studio page as the Case officer, and Team with a failed read (QA-393 (a)(b), QA-1423 Team). The PR itself says QA-393 (b) case-not-found, (c) and QA-1423's Cases list stay open (in `runtime/cases.tsx`); QA-1344, 1346, 1347 are not in its diff (#7749 fixes QA-1344 and 1346; QA-1347 (a) was fixed on main by #7494, (b) waits on a tech-lead question).
* #7748: `tests/check_cluster_g_one_formatter.ts`, `check_one_formatter.ts`; walk the lead's Arrived (QA-613), Ready to file's out-of-date line (QA-330), the case page's phone (QA-1129), a prospect's timeline (QA-407), the Times-in caption (QA-1310 part). QA-813 is not in its diff ("#7005 had it").
* #7753: `tests/check_cluster_s_add_person_limits.ts` (QA-248's dialog line).
* #7749: `tests/check_bug_batch_b.ts`, `check_bug_batch_b_browser.ts`, `tests/qa/check_stray_addresses_1216.cjs` (QA-1344, QA-1346), `tests/qa/check_qa_gj10_portal_screens.ts` c9 (QA-1431).

## Questions for the Lead
* None blocking.

## Suggestions
* None.
