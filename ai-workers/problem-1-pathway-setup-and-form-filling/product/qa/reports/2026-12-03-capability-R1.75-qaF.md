# qa capability R1.75 — 3 Dec 2026 (qa lane F)

**Run.** Mode `capability`, for Lead 7 (14:4x IST), after #4745 (PF-29e and CS-T1: TK-5 hand-over, CST-1 queue) merged at 14:34 IST. Main tested: **fd6df055d** (the merge of #4745). Cloud qa, Opus 5.5 medium (P-788). Live AI off, US$0, no priced or vendor call. Isolated copy qaf175 :4475 (started and stopped in one command, `PLATFORM_IDENTITY=local`) and the checks' own scratch databases. The shared demo (:4400) was not touched.

## Verdict
**R1.75 Tasks: Partial. One part is missing: PF-29f (the screens). No verdict and no score out of 10 (P-606).**

The row's Done when is "My Tasks, Unassigned and handover **on screen and API**". The API is complete and proven twice. Nothing is on screen:
* `web/src/modules/platform/tasks/` does not exist;
* no web page says "My Tasks";
* PF-29f's own browser check, `tests/check_tk6_tasks_browser.ts`, does not exist;
* no open PR names PF-29f or R1.75.

So the "walk like a person" has nothing to walk: a staff member cannot see or take a task. Lead 7's message said the last parts had merged. BACKLOG's PF-29f row (screens: My Tasks, Unassigned with Take it and Assign, the Tasks panel on lead, prospect, client and case pages, the home section "Due today or overdue", and the deactivation step inside PF-6's dialog) is still to build.

## Evidence (underneath, twice each)
| What | Where (`2026-12-03-qaF-r175/`) | Result |
|---|---|---|
| `check_tk5_task_handover` (#4745, TK-5) | `check_tk5_task_handover_run{1,2}.txt` | 12/12 twice. Open and done tasks go to the new owner; "unassign" works; a suspended or other-firm target is refused; a suspended person's tasks stay; a failure midway moves none |
| `check_cst1_queue` (#4745, CST-1) | `check_cst1_queue_run{1,2}.txt` | 17/17 twice. Unassigned cases (no current OFFICER) and Take it |
| `check_tk3_task_queues` (#4470) | `check_tk3_task_queues_run{1,2}.txt` | 32/32 twice. My Tasks, Unassigned, home and badge queues, bulk actions |
| `check_tk1_tasks` | `check_tk1_tasks_run{1,2}.txt` | 42/42 twice |
| `check_tk3c_task_part2c` | `check_tk3c_task_part2c_run{1,2}.txt` | 27/27 twice |
| `check_tk4_task_hosts` | `check_tk4_task_hosts_run{1,2}.txt` | 23/24 twice here; 24/24 on GitHub's runners (nightly [46923983014](https://github.com/expat-ready/xpatready/actions/runs/46923983014), job 143613360245). See the note below |
| qa's `tests/qa/qa_r175_r134_probe.ts` over HTTP | `qa_r175_probe_run{1,2}.txt` | 19/19 twice. No sign-in: 401. A blank title, a 201-character title and 30 February are each refused on the field in words. A Persian or Japanese title is kept. Queues are scoped to the firm |

**Note on `check_tk4`, TK7:** the "localtime" due zone is refused here with 22023 (raised before the check constraint), where the check expects 23514. It is refused either way, and GitHub's runners give 23514 on the same Postgres 18.3. The difference is this container's time-zone data, so it is not a product bug and has no BUGS row.

## Bugs: 0 new · 0 Blocker · 0 Critical · 0 Major · 0 Minor

## Not tested
* No screen walk (nothing on screen), no j_75 (PF-29f's to write), no gate A recorded walk.
* No c8 coverage or full `run-suites.sh` (capability mode, one row).

## Questions for the Lead
1. Lead 7's message says R1.75's last parts merged. On main, PF-29f (the screens) is not built and has no open PR. Do you agree R1.75 stays Partial until PF-29f merges?

## Suggestions
* PF-29f next on screens: it is the only part between R1.75 and Works, and its concept (`screens/tk-tasks/`) exists. *Needed for the proof* · *Capability*.

## Done when
The R1.75 row is scored in `qa/CAPABILITIES.md`, its clause cites this report, `clauses.py check` exits 0, and `ci` and `pr-rules` are green. Records only.

Hand-over (3 Dec ~15:0x IST, qa lane F): branch `claude/qa-f-r175`. **Walked:** R1.75 underneath on fd6df055d (all API parts green twice). **Left:** once PF-29f merges, walk R1.75 by screens: headed, then headless at 400, 1024 and 1440 px, twice, plus j_75 and a walks run on GitHub. Then score it out of 10.
