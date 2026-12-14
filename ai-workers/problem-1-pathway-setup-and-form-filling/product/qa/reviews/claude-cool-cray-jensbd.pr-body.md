Title: qa: capability RETEST-MAJORS-D — QA-1112, QA-1120, QA-1121, QA-1081, QA-439 closed with proof on main 71280c0cf4 (R1.80)

Records only (R1.80): `qa/BUGS.md` (5 rows out, one summary line), `qa/BUGS-CLOSED.md` (5 rows), `history/qa-bugs-closed-2026-12-14.md` (the 5 rows word for word), the report `qa/reports/2026-12-14-capability-retest-majors-d.md`, and this body. No app code, no checks changed. Live AI off, US$0.

## Counts
**5 Majors closed · 0 reopened · 0 re-dated · 0 new bugs.** Main **71280c0cf4**, each check on a fresh isolated copy (never :4400):

| Bug | Fix PR | Check | Result |
|---|---|---|---|
| QA-1112 | #6880 | `studio/tests/check_qa1112_dead_link_browser.ts` | 38/38, exit 0 |
| QA-1120 | #6833 | `studio/tests/check_pl22_k5_plain_browser.ts` | 20/20, exit 0 (0 P-nnn; axe 0 at 1440, 1024, 375 px) |
| QA-1121 | #6833 | same run | 20/20, exit 0 (24 icon-only controls, the 18 "Actions for …" menus included: tooltip on hover and focus, ≥ 24×24 px) |
| QA-1081 | #6765 | `studio/tests/check_pl2_golden.ts`; `studio/tests/qa/check_demo_rehearsal_20261212.ts` | 32/32, exit 0; 12 of 12 scenes, exit 0 |
| QA-439 | #6758 | `studio/tests/qa/check_qa439_deciders_first.cjs` | 18/18, exit 0 (13 Dec: 5 PASS, 11 FAIL) |

QA-1121 was added mid-run by the Desk. A builder lane's 20/20 on the same commit was not used as proof; the run above is qa's own.

**PL-22-K5:** QA-1120 and QA-1121 are closed, so **qa should re-score PL-22-K5** (its UI score was held on them).

## Departures from the brief (said here, not silently)
* **QA-439 is closed before #7001 merges.** #7001 (QA-1140) does not fix QA-439; its own body says "fixed by #6758 … nothing left to build", and #6758 (f52a4a8d4) is an ancestor of main 71280c0cf4. The check's only change since the 13 Dec red (ec8ad0321b, test-only) follows part renames and loosens no ordering assertion. Question 1 below.
* **QA-1081 closes on the row's agreed end state (QA1081-FAMILY-READY, #6765).** No form copy is "Out of date", and only the 4th filing is open, waiting for Validate in Adobe (a person's step, P-46) and the representative. The Overview still reads "Not ready · 77%", by design; scenes 8 and 10 were re-worded on 12 Dec.
* The walks are by screens in Chromium, headless: the cloud copy has no display.

## Questions for the tech lead
1. Is QA-439 closed now, on #6758 and its own 18/18? Recommendation: yes; qa re-runs the check in #7001's after-merge round.
2. On the golden family case, the Overview's Next step says "Prepare the forms" while the only open filing waits for a validated copy. Recommendation: a *Later* Minor for screens to name the actual step. It is not logged as a bug here.

## Done when
* Each of the four (plus QA-1121) is closed with proof (main sha, check, exit code) in `BUGS-CLOSED.md`: done.
* `tools/check-docs.sh` passes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKKqHjQSbUoDY92znEm
