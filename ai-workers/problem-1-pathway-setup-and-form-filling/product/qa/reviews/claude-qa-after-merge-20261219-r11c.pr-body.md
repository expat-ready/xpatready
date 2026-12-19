qa: after-merge 19 Dec round 11 final: #7785, #7800, #7787, #7808, #7788 all PASS; check_c95 2 of 5 fail (QA-1491, unsteady test)

**What.** The final part of qa after-merge round 11 for Lead 21, on main 31b19f3b83. The first part merged in https://github.com/expat-ready/xpatready/pull/7849. Report: `product/qa/reports/after-merge-2026-12-19-0558.md`.

**Results.**
* #7785 (UI-1b), #7800 (UI-8b), #7787 (R1.82), #7808 (CL-C) and #7788 (ELIG-OFF-CASE): **all PASS**. 23 checks ran twice on fresh isolated copies, exit 0, with no failures. The walk passed 59/59 twice at 1440 and 390 px. j_52 passed 15/15.
* check_c95_release_update_browser.ts, five complete runs: 3 PASS, 2 FAIL. Both failures were only the axe target-size line on "How this is worked out" at 1024 px. The pictures show the link scrolled out of sight under the sticky tab row. Logged as **QA-1491**, Minor, flaky test, not a product bug, with the READINESS-STATE lane's measured cause.
* No Blocker or Major.

**Not in this round.** #7779 (it left the queue with a fault) and round 12 (#7809, #7810, next).

Item: none (qa). Cost: US$0, live AI off, never :4400.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
