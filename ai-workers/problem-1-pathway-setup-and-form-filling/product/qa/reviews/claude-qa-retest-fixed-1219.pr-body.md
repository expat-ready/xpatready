qa: retest of fixed rows, 19 Dec — 7 closed on run evidence; film-path rows 0 of 5 close (QA-1305 narrowed)

**What.** qa QA-RETEST-FIXED for Lead 21 (the founder's "Yes, do all four", desk 7): open rows retested on main 24a94e2083 on an isolated golden copy, each check twice, at 1440 and 390 px. Reports: `product/qa/reports/after-merge-2026-12-19-0650.md` (round 1), `after-merge-2026-12-19-0700.md` (round 2). New walks: `prototype/studio/tests/qa/walk_retest_fixed_1219.cjs`, `walk_retest_signin_codes_1219.ts`.

**Results.**
* Round 1, film-path: QA-1304, QA-1305 (narrowed), QA-1306, QA-1309, QA-1310 stay open with evidence. QA-1303 and QA-1314 are left to the QA-AFTER-MERGE lane (#7808 names them).
* Round 2, #7429's rows: **closed** QA-541, QA-603, QA-618, QA-869, QA-914 (API checks twice), QA-832, QA-840 (checks twice and a sign-in walk by screens twice at 1440 and 390). Narrowed, still open: QA-188 (part b), QA-759 (the hint).
* No new row. No Blocker or Major.

**Questions for the tech lead.** In the reports (the QA-1305 check's place-line half; whether recording-off chips count for QA-1304; the Cognito door's words after Cognito's own wrong-code limit).

Item: none (qa). Cost: US$0, live AI off, never :4400, no app code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRAa1jUW2nZa89eziH
