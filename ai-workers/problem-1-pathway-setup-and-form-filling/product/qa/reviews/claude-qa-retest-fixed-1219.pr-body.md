qa: retest of fixed rows, 19 Dec — 19 closed on run evidence; film-path rows 0 of 5 close (QA-1305 narrowed)

**What.** qa QA-RETEST-FIXED for Lead 21 (the founder's "Yes, do all four", desk 7): open rows retested on main 24a94e2083 on an isolated golden copy, each check twice, at 1440 and 390 px. Reports: `product/qa/reports/after-merge-2026-12-19-0650.md` (round 1), `after-merge-2026-12-19-0700.md` (round 2), `after-merge-2026-12-19-0715.md` (round 3), `after-merge-2026-12-19-0750.md` (round 4). New walks: `prototype/studio/tests/qa/walk_retest_fixed_1219.cjs`, `walk_retest_signin_codes_1219.ts`, `walk_retest_batch_b_1219.cjs`.

**Results.**
* Round 1, film-path: QA-1304, QA-1305 (narrowed), QA-1306, QA-1309, QA-1310 stay open with evidence. QA-1303 and QA-1314 are left to the QA-AFTER-MERGE lane (#7808 names them).
* Round 2, #7429's rows: **closed** QA-541, QA-603, QA-618, QA-869, QA-914 (API checks twice), QA-832, QA-840 (checks twice and a sign-in walk by screens twice at 1440 and 390). Narrowed, still open: QA-188 (part b), QA-759 (the hint).
* Round 3, #7450 and #7433: **closed** QA-571, QA-626, QA-811, QA-915 (checks twice), QA-1320, QA-413, QA-1141, QA-357 (checks twice and browser checks twice). Still open: QA-288 (narrowed: 4 repeated Download names), QA-386 (its state is not on any copy we can load). QA-627 left alone (its fix was taken out).
* Round 4, #7487, #7449, #7474: **closed** QA-1086, QA-625, QA-841, QA-1280 (test-tooling rows, their suites twice). 12 screen rows (QA-213, 243, 429, 873, 1251, 353, 368, 435, 436, 800, 847, 1212) keep a dated note: rule checks green twice, walk by screens owed.
* **Not done** (hand-over in the round 4 report): QA-1061, 615, 282, 845, 912, 1190, 190, 1290, 1291, 1347, 217, 238, 1144, and the 12 walks.
* Skipped: QA-1303, QA-1314 and the other rows named by #7785–#7810 (the QA-AFTER-MERGE lane); QA-1340 (the Lead rules); QA-627, QA-351 (no fix claim stands).
* No new row. No Blocker or Major.

**Questions for the tech lead.** In the reports (the QA-1305 check's place-line half; whether recording-off chips count for QA-1304; the Cognito door's words after Cognito's own wrong-code limit; QA-386's unreachable state; a stale set-up script; walk the 12 rule-proven screen rows before closing). The Lead could not be messaged from this cloud session (cross-session message refused), so these reports are the hand-back.

Item: none (qa). Cost: US$0, live AI off, never :4400, no app code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRAa1jUW2nZa89eziH
