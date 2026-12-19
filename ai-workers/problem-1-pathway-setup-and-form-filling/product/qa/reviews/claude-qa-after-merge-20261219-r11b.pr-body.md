qa: after-merge 19 Dec round 11: #7785, #7800, #7787, #7808 PASS; check_c95 2 of 5 fail (QA-1491, unsteady test); #7788 finishing

**What.** qa after-merge round 11 for Lead 21, on main 31b19f3b83: each merged PR's own checks twice, a person's walk of each "Done when" at 1440 and 390 px twice on fresh isolated copies, one screen per side-menu group, journey j_52 once, and `check_c95_release_update_browser.ts` five times. Report: `product/qa/reports/after-merge-2026-12-19-0558.md`. Walk: `prototype/studio/tests/qa/walk_after_merge_1219_r11.ts`.

**Results so far.**
* #7785 (UI-1b), #7800 (UI-8b), #7787 (R1.82), #7808 (CL-C): **PASS**. Their Done-when checks pass twice, exit 0. The walk passes 59/59 twice. j_52 passes 15/15.
* #7788 (ELIG-OFF-CASE): its own check passes 20/20 twice and the walk's lines pass; its regression checks are still running.
* check_c95, five complete runs: 3 PASS, 2 FAIL, each failure only the axe target-size line on "How this is worked out" at 1024 px. The pictures show the link scrolled out of sight under the sticky tab row, never covered while in view. Logged as an unsteady test, not a product bug: **QA-1491** (Minor), with the READINESS-STATE lane's measured cause.
* No Blocker or Major.

**Not in this round.** #7779 (it left the queue with a fault), #7809 and #7810 (merged after 05:00; round 12).

Item: none (qa). Cost: US$0, live AI off, never :4400. The machine restarted twice; a check a restart stopped counts as not run and was run again.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
