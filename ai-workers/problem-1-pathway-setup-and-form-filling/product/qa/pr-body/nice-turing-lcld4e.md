**qa milestone M3-UI: ADOPT-03, ADOPT-28, ADOPT-19 and PL-16c-1 scored on main e57e8e959, plus lane 1's counts rewritten under P-1012 (1).** Records and qa checks only: `qa/ui-proven-2026-12-13-m3.md` (new scorecard), `qa/ui-proven-2026-12-13.md` (lane 1's counts), `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, `studio/tests/qa/` (a walk script and one failing check). No app code.

## Scores (skill journey-test, out of 10; a row counts at 8+ with no criterion at 0 and no Must failed, P-1009)

| Row | PR | Score /10 | Lowest criteria | Musts failed | Counts |
|---|---|---|---|---|---|
| ADOPT-03 | #6811 | **9.0** | plain words ½ (QA-1164), a11y ½ (40 px buttons at 375) | none | **yes** |
| ADOPT-28 | #6816 | **9.0** | recovery ½ (QA-1160), a11y ½ (36 px Next at 375) | none | **yes** |
| ADOPT-19 | #6812 | **9.0** | next step ½ (QA-1162), plain words ½ (QA-1161) | none | **yes** |
| PL-16c-1 | #6835 (QA-1124 fix) | **9.0** (was 8.5) | plain words ½ (QA-1163), a11y ½ (QA-1122) | none (BIC-13 now Met) | **yes** |

No criterion is 0. axe-core WCAG 2.2 A/AA found 0 violations of any impact on every state at 1440, 1024 and 375 px. Nothing scrolls sideways at 1440, 1024, 720 (200 % zoom) or 375 px.

**Counts line (M3 UI proven, P-1009 / P-1012):** **scored 20 of 28** (lane 2: 10 · lane 1: 7 of its 8, PL-6 not scored · this round: 3 new, ADOPT-03, ADOPT-28, ADOPT-19, plus PL-16c-1 re-scored) · **counting 18 of 28** (lane 2: 8 · lane 1: 6 under P-1012 (1), PL-20, PL-16b, PL-1, PL-5, PL-14, PL-10 · this round: 4, ADOPT-03, ADOPT-28, ADOPT-19, PL-16c-1) · **total 28**. Scored but not counting: PL-13 (waits on QA-1112), PL-22-K5 (waits on PL22-K5-PLAIN). Lane 1's file (`qa/ui-proven-2026-12-13.md`) now reads 6 of 8, matching STATE's 14 before this round.

**Lead 7's answers (13 Dec, on this PR):** QA-1162 stays a Should. QA-1160 gets the fix row **QA1160-STEP-FRAME** (screens). The qa copy may not edit `BACKLOG.md` (P-314), so the row is ready to paste in `qa/reviews/claude-nice-turing-lcld4e.pr-comments.md`, step 3. The branch name and the ready PR are fine; no label is needed.

## Checks and results (isolated copy qa_m3 on :4471, live AI off)
* `tsx studio/tests/check_adopt03_error_boundary_browser.ts 4471 xr_studio_qa_m3` → 88/88, exit 0 (×3 on fresh copies, plus 2 more runs)
* `tsx studio/tests/check_adopt28_step_frame_browser.ts …` → 19/19, exit 0 (×5)
* `tsx studio/tests/check_adopt19_no_access_browser.ts …` → 23/23, exit 0 (×5)
* `tsx studio/tests/check_pl16c1_field_error.ts …` → 10/10, exit 0 (×5)
* `node studio/tests/qa/m3-ui-1213/walks.cjs 4471 xr_studio_qa_m3 <out> r1|r2` → both runs exit 0 (person-like walks, 4 widths, data read underneath)
* `node studio/tests/qa/check_qa1160_qa1164_m3_ui.cjs 4471 xr_studio_qa_m3` → 6 lines, 6 FAIL today, exit 1 (as intended: each passes when its bug is fixed)

## Bugs
0 Blocker · 0 Critical · 0 Major · **5 Minor** new: QA-1160 (a double-click on Next closes the merge dialog), QA-1161 (Trust's NoAccess names "Invoice: show" under "Money"), QA-1162 (the feature-off state has no next step and no page name), QA-1163 (the client wording preview "The client reads:" shows refused words; the date reads 12/13/2026), QA-1164 (the not-found crumb under /platform/ reads "My account"). **QA-1124 closed** on retest. Numbers QA-1160 and up are a block clear of the open qa PRs (highest QA-1146).

**Not done in this round:** suites, c8 coverage and the graph were not rerun (the Lead's message named four rows). The shared demo :4400 is not walked: it does not run in this cloud container. Main has moved past e57e8e959 since the scoring; of the changed web files, only `modules/platform/frame.tsx` (the settings menu) touches a scored frame, and it was not re-walked.

## Questions (answered by Lead 7, above)
1. QA-1162 is scored a Should, not a Must: the menus keep every way on, and AG-6-59 limits the words. **Recommend:** keep it a Should; fix it with QA-1161 in one small `components/ui` PR. If you read it as a Must, ADOPT-19 waits (17/28).
2. QA-1160: ADOPT-28 claimed no behaviour change; I did not check the dialog before #6816. **Recommend:** a small screens row on the step frame (ignore a second click while the step changes).

**Cost:** US$0. **Risk:** low (records and qa scripts only). **How to revert:** revert this PR.

Card unchanged: records and qa checks only

Duplicate check: searched `qa/BUGS.md`, `qa/BUGS-CLOSED.md` and open qa PR titles and bodies for the merge-dialog double-click, NoAccess/FeatureOff wording, the client-words preview and the not-found crumb: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov77Px8F2VNus1CgFG
