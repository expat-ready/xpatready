**qa capability R1.75 (Tasks), lane F: Partial, one part missing, PF-29f (the screens). No score out of 10 (P-606).** For Lead 7. Main tested: fd6df055d (the merge of #4745). Report: `product/qa/reports/2026-12-03-capability-R1.75-qaF.md`.

* **R1.75:** the row's Done when is "on screen and API". The API is proven twice each on the checks' scratch databases and an isolated copy:
  * hand-over `check_tk5_task_handover` 12/12;
  * Unassigned cases and Take it `check_cst1_queue` 17/17;
  * task queues `check_tk3_task_queues` 32/32;
  * `check_tk1_tasks` 42/42;
  * `check_tk3c_task_part2c` 27/27;
  * qa's HTTP probe `qa_r175_r134_probe` 19/19.
* **Missing: PF-29f.** Nothing is on screen. There is no `web/src/modules/platform/tasks/`, no `check_tk6_tasks_browser.ts` and no open PR for it.
* `check_tk4_task_hosts` is 23/24 here: the TK7 "localtime" zone is refused with 22023 instead of 23514, because of this container's time-zone data. It is 24/24 on GitHub's runners (nightly 46923983014). Not a product bug.

Changes: the R1.75 row in `qa/CAPABILITIES.md`; the R1.75 clause stays `not` and now cites this report; the report and its run logs. Records only.

Bugs: 0 new.

Done when: the row is scored; `python3 product/tools/clauses.py check` exits 0; `ci` and `pr-rules` are green.

Duplicate check: no other open PR scores R1.75.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnmvL9bKf2gSDDpXWg
