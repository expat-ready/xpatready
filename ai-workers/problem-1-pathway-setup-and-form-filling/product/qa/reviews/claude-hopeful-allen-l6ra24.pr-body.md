Title: qa: after-merge 9 Dec — CS-98a #5845 ready on main 6247d5cb3; 3/3 merged checks green, 0 new bugs

**qa after-merge round for CS-98a (#5845, merged 9 Dec 19:44 UTC). Verdict: ready.** Records only (`product/qa/`). This PR carries the round that draft PR #6201 scored. #6201 could not merge: it is still a draft titled "in progress", and a cloud qa lane cannot retitle or undraft it.

* Round scored on main ed2432eb0, which contains 6f40450e4. 14 suites PASS. #5845's checks: check_cs98a_corporate_schema 33/33, csw4_walls 65/65, pf12_walls 111/111. 0 new bugs.
* Re-checked on today's main 6247d5cb3: the same three checks pass, 33/33 · 65/65 · 111/111. The graph is unchanged: G1, G2, G4 and G5 are 0, G3 is 419, G6 is 25.
* No capability row moves: CS-98a has no capability row.
* Report: `product/qa/reports/after-merge-20261209-2109.md` (questions for the tech lead: #6141/#6011 stale, the r1c 1 s budget on cloud copies, close #6201 after this merges).

Done when: this PR merges, so `qa-due.sh` counts from it and Enforcer C03 clears for #5845.
Duplicate check: origin/main 6247d5cb3; open after-merge PR #6201 holds the same round, unmergeable as a draft.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoHaJGHaUWRmfwCvjq
