Title: qa: after-merge 15 Dec — PASS #6885, #7146 (6a468ca45..e295204b5); 7 rows closed; 1 new Minor QA-1293

qa after-merge round (scheduled), main 6a468ca45..e295204b5 (16 merges).

DUE 528b6008e #6885 screens: MINOR-BATCH-S1 — QA-118, QA-123, QA-136, QA-140, QA-141, QA-147, QA-158 fixed; QA-142 closed with proof (after qa 6a468ca45 #7119)

**Verdict: PASS.** Both merges that touch app code pass:
- #6885 MINOR-BATCH-S1: check_minor_batch_s1 19/19 ×2, plus qa's own edge probe for QA-118 16/16 ×2.
- #7146 CP1-PORTAL-SWITCH-UI: 27/27 ×2.

The other 14 merges change tests, tools or records only. The smoke check (every route, five roles, axe) passed 9/9 ×2. Main's push CI on e295204b5 is green.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 1 Minor.
- New: **QA-1293**, a test-tooling bug. Since ADOPT-04 (#6866), graph.mjs sees only 1 of 30 pages, so G4 reads 0 and G3 is overstated.
- Closed with proof: QA-118, QA-123, QA-136, QA-140, QA-141, QA-147 and QA-158. Their rows are in `qa/reports/after-merge-20261215-0608-closed-rows.md`. BUGS-CLOSED.md is not touched.

R1.62 stays Works. `qa/built/CP1-PORTAL-SWITCH-UI.md` is re-scored and deleted.

Report: `qa/reports/after-merge-20261215-0608.md`. Its 3 questions for the tech lead are also posted as a PR comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTQN3UxiVkrJ5EXmpF
