Title: qa: capability RETEST-MAJORS-F — QA-1069, QA-1250, QA-1082, QA-1110, QA-1140 closed; QA-1080 narrowed to (b); QA-1127 still fails

Records and replayable checks only (no app code). Main 72ddc35cc0. Each step twice on fresh isolated copies, AI_LIVE=off, no model call, US$0. Report: `product/qa/reports/2026-12-15-capability-retest-majors-f.md`.

## What
* **Closed** (rows moved to `qa/BUGS-CLOSED.md` with run evidence): QA-1069 and QA-1250 (#6661, #7107: `qa_1069_case_import.ts` 6/6 at 1440 ×2, 1024, 400), QA-1082 (#6799: `check_pl2_golden.ts` 41/0 ×2 and by screens), QA-1110 (#6883: `check_pl10_tokens.ts` 70/0 ×2; computed sizes on 5 screens only 12/14/16/18/24), QA-1140 (#7001: 4/4 ×2 and the row's own check step PASS ×2).
* **Kept:** QA-1080 narrowed to (b), a saved AI review that replays (plan answers `replay_available: false` for all 4 family IMM 5257s, ×2); (a) passes ×2. QA-1127 still fails ×2 on the tech lead's bar (BIC-19: at most 5 boxes on every part): **35 of 105 parts** hold more than 5 boxes (most 16), the same both runs; no fix merged; the split is the QA-1127/1140/439/497 fix lane's.
* **Checks:** `studio/tests/qa/qa_1069_case_import.ts` updated for the merged screens (Client column; the Owner's attestation on Columns before Preview); new `studio/tests/qa/check_qa_demo_seed_1080_1082.ts` (scenes 5 and 9 by screens) and `studio/tests/qa/check_qa1127_client_parts.cjs` (opens every client part by address, counts its boxes).

## Questions for the tech lead
1. QA-1080 (b): record one live review (founder's go-ahead) or cut (b)? Scene 9 already films "Prepared by · Reviewed by".

Bugs: 0 Blocker · 0 Critical · 0 new; 2 Major kept (QA-1080, QA-1127).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGYJvp25nyLC1mWe9b
