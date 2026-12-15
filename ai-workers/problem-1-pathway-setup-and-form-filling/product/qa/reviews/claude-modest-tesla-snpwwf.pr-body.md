Title: qa: capability RETEST-MAJORS-F — QA-1069, QA-1250, QA-1082, QA-1110, QA-1140, QA-1080 closed; QA-1127 still fails (35 of 105 parts over 5 boxes)

Records and replayable checks only (no app code). Main 72ddc35cc0. Each step twice on fresh isolated copies, AI_LIVE=off, no model call, US$0. Report: `product/qa/reports/2026-12-15-capability-retest-majors-f.md`.

## What
* **Closed** (rows moved word for word, with run evidence, to `qa/reports/2026-12-15-capability-retest-majors-f-closed-rows.md`; BUGS-CLOSED.md untouched, the tech lead's rule of 15 Dec): QA-1069 and QA-1250 (#6661, #7107: `qa_1069_case_import.ts` 6/6 at 1440 ×2, 1024, 400), QA-1082 (#6799: `check_pl2_golden.ts` 41/0 ×2 and by screens), QA-1110 (#6883: `check_pl10_tokens.ts` 70/0 ×2; computed sizes on 5 screens only 12/14/16/18/24), QA-1140 (#7001: 4/4 ×2 and the row's own check step PASS ×2).
* **QA-1080 closed** on part (a) (PASS ×2) after the tech lead cut part (b) (comment 7721169186).
* **Kept:** QA-1127 still fails ×2 on the tech lead's bar (BIC-19: at most 5 boxes on every part): **35 of 105 parts** hold more than 5 boxes (most 16), the same both runs; no fix merged; the split is the QA-1127/1140/439/497 fix lane's.
* **Checks:** `studio/tests/qa/qa_1069_case_import.ts` updated for the merged screens (Client column; the Owner's attestation on Columns before Preview); new `studio/tests/qa/check_qa_demo_seed_1080_1082.ts` (scenes 5 and 9 by screens) and `studio/tests/qa/check_qa1127_client_parts.cjs` (opens every client part by address, counts its boxes).

## Questions for the tech lead
None open (QA-1080 (b) and QA-1127's bar answered by the tech lead).

Bugs: 0 Blocker · 0 Critical · 0 new; 1 Major kept (QA-1127).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGYJvp25nyLC1mWe9b
