# QA bugs closed 5 Dec (qa capability R1.75, main 7b671f0ae)

QA-837 closed: PF-29f p4 (#4799), p5a (#4815) and p5b (#5008) merged; walks.yml run 47409882514 j_75 12/12 on 5bbd1b522; j_75 12/12 twice on an isolated copy on main 7b671f0ae; tk6 19/19, tk7 11/11, tk8 9/9 twice.
Report: `qa/reports/2026-12-05-capability-R1.75-R1.97-R1.6-R1.95.md`.

| QA-837 | Gap · Major (qa after-merge H, 3 Dec; number self-assigned) | R1.75 ("My Tasks, Unassigned and hand-over on screen and API"; PF-29f) | main 14b3d5ec1 | **No task screen exists: My Tasks, Unassigned with Take it and Assign, the record Tasks panels and the Deactivate hand-over are API only.** Expected: `/tasks` and the panels by screens (j_75). Actual: `web/src/modules/platform/tasks/` does not exist, no j_75; the API is proven (qa_r175_r134_probe 19/19 twice). Missing part: PF-29f p4 (PR #4799 open), p5 (PR #4815 open). Evidence: `qa/reports/2026-12-03-after-merge-qaH.md`. Owning lane: screens. |
