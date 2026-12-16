Title: qa: after-merge 14 Dec — PASS 11 of 11 (a151b853c..fbca96724), QA-1110, QA-274, QA-332 closed, 1 new UX Minor QA-1212

qa after-merge round, a151b853c..fbca96724: 14 merges. It covers the tech lead's list (#6832, #7038, #6837, #7031, #7013, #7051, #7082, #7037, #7015), then #6805 and #6883 (app code) and #6881, #7093, #7116 (records), which merged while the round ran. Two sessions worked it. The scheduled session tested #7015 on 8570518f3. The Lead's session (Lead 2, through the Founder desk) tested the rest on fbca96724.

**Verdict: PASS, per merge:**

| Merge | Verdict |
|---|---|
| #6832 SEC-2c | PASS (dd1a 45/45) |
| #7038 | PASS (records) |
| #6837 | PASS (w1 154/154) |
| #7031 | PASS (42/42) |
| #7013 | PASS (qa274 4/4) |
| #7051 | PASS (GJ14 check 25/27; the 2 FAILs are the open QA-1210/1211 lines) |
| #7082, #7037 | PASS (records) |
| #7015 | PASS (c614 33/33, C6.14 35/35 on the checkpoint, qa332 browser 14/14) |
| #6805 CP1-PORTAL-Q | PASS (39/39, 18/18, to-do 20/20 and 14/14, csw3 166/166) |
| #6883 type scale | PASS (pl10 70/70; qa audit on 5 screens: only 12/14/16/18/24 px) |

Every check ran twice, each run on a fresh isolated copy, exit 0. The all-screens sweep passed 9/9 ×2.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 1 Minor. New: QA-1212 (UX, C6.14). Closed with proof: QA-1110 (Major), QA-274 and QA-332. R1.62 stays Works: CP1-PORTAL-Q is re-scored and its `qa/built` file deleted.

**Carried from the superseded #7022, #6855 and #6721** (tech lead, comment 7706423368): their three reports (unchanged) and two qa checks; QA-1087, QA-1088 and QA-1089, plus QA-1280 (was #6721's QA-1086, renumbered because the number is taken on main), all open Minors; QA-1131, filed closed (fixed by #6861); the R1.92 and R1.75 notes; the `qa/built` deletions of HUMAN-REVIEW-1 and RQ-07-P2. QA-1212 now carries the tech lead's fix wording.

**Questions for the tech lead:** in the report. They cover:
* 30 merges between ceed1f1e7 and #6832 that have no after-merge verdict
* whether CP1-PORTAL-Q becomes R1.62 clause 4
* P-1025, which has no row in DECISIONS.md
* QA-1212

Records only: `qa/reports/after-merge-20261214-1608.md`, `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, `history/qa-bugs-closed-2026-12-14.md`, `qa/CAPABILITIES.md` (R1.62 note), `qa/GRAPH.md`, `qa/built/CP1-PORTAL-Q.md` (deleted), and one qa check with its README line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGeDPPST9un3cfBNCw
