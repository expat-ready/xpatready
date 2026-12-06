Title: qa: capability R1.106 re-walk — Partial, FO-15s is not the only gap: AS-1c (grids, release; AS-1x #4993) and CS-106c also missing (main 5b02ea8fa)

Records only (qa lane, desk for Lead 32). Report: `product/qa/reports/2026-12-05-capability-R1.106-rewalk.md`.

* **Ask:** confirm FO-15s is the only gap after AS-1c (#4946); re-walk when #5263 merges.
* **Found:** #4946 was AS-1c **part 1** (pass-mark ruling) and was already on main at the last walk (50787a2af). The cited FSW/CRS grids and the released Express Entry combination (AS-1c parts 2-4) are not on main; they wait on AS-1x #4993 (draft). CS-106c has no PR.
* **j_106 on 5b02ea8fa, isolated qa106d, twice: 4/10 both**, the same six FAIL (W1 x2, W2, W3, W4 empty list: AS-1c; W5: CS-106c). Merging #5263 alone moves no step.
* Clauses 1-2 `not` on 5b02ea8fa. No new bugs.
* **Next:** re-walk 2 when #5263 merges (this branch, a second commit).

Question for the tech lead: should Works wait on AS-1x → AS-1c (2-4) → CS-106c rather than #5263? I will still re-walk on #5263's merge, as asked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRGRz6r2Mx1UXzWf2J
