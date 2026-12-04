# Review: PF-29f part p4 (the Tasks screens), fresh reviewer (REVIEW.md §6)

4 Important, 3 Nit, 0 Pre-existing

Head reviewed: b7fe96fddeb65140bf89251352f8196eebf7c5b5. I read the whole change against main (`git diff origin/main...b7fe96fdd`) and nothing from the earlier p4 review or break reports. Concept r2.1 and shape-r175 part p4 (BR-1 to BR-8, BR-10 to BR-12). App: isolated copy :4801, as user-O and user-T. Journey score: **9/10, pass** (`journey-test-reviewer-2026-12-03-fresh.md`). This PR is **risky**: it adds a permission-gated route, `GET /api/platform/tasks/people` (`agent/task:assign`), so each Important below needs a fix or an accepted one-line reason before Approve (LR-133, risky PR rule).
Verdict (screen skill): **Ship after fixes.**

## Important
1. **The bulk bar's controls have no accessible name.** Bug class: unlabelled control. `web/src/modules/platform/tasks/tasks-page.tsx:93,95,97`: each `Field` wraps `<span className="flex gap-1"><Select…/><Button/></span>`, so `Field` clones its `id` onto the span (`components/ui/controls.tsx:60`). Assign to, Priority and Due date are therefore unlabelled. axe with the bar open reports `select-name`×2 and `label`×1, all serious. That breaks concept §6 "axe 0 serious" and STANDARDS WCAG 2.2 AA. The test misses it: TK6-10 runs axe only with no bar and no panel open (`tests/check_tk6_tasks_browser.ts:247-252`). Fix: pass the control as `Field`'s direct child and put the button beside the `Field`, or give each control an `aria-label`. Then run axe with the bar open and with the task panel open.
2. **The list is silently capped at 100 rows.** Bug class: truncated list. `tasks-page.tsx:41-43` asks for `limit=100` and never reads `Page.next`. `:227` then says only "Showing 100." and offers no way to the rest. Above 100 rows, an officer's own tasks (BR-1) or the Unassigned queue (BR-4, Take it) cannot be reached from the screen. Fix: a "Show more" that passes `cursor=next` and appends the rows, with "Showing N of total". Add a test with more rows than the limit, which fails today.
3. **The "By" column is missing, and the reason given no longer holds.** Bug class: concept mismatch. Concept S1 draws "Task · On · Due · Priority · **By**". `tasks-page.tsx:58,220` shows "Assigned to" instead. In "Assigned to me" (the default) every row repeats the reader's own name, at 1024 px over 3 lines (the journey's screenshot). The PR body explains the change by "the task answer carries `createdBy` as an actor id, not a name". This same PR adds `createdByPerson` to every list answer (`api/src/platform/tasks/service.ts:159-165`, `queries.ts:149`), so the stated reason is gone. Fix: show By (`createdByPerson`) under "Assigned to me" and on Unassigned, and keep "Assigned to" under "Assigned by me". Then drop deviation and question 1 from the PR body.
4. **The new permission-gated route has no test.** Bug class: untested permission check (risky). `api/src/platform/tasks/routes.ts:24-25` and `queries.ts:166` add `GET /platform/tasks/people`, and `handover.ts` lets `receivers()` run with a null leaver. No test calls the route: `grep tasks/people tests/` finds nothing, and `graph.json` lists it with `testedBy: []`. By hand it behaves correctly: user-T gets 200 with 5 active people; user-O (Case Officer) gets 403 MISSING_PERMISSION. But the PR proves neither the gate nor the list's limits (suspended, deactivated, another firm, a role without `view.own`). Fix: in `check_tk3_task_queues.ts` or TK6, check that a Case Manager gets 200 and the list excludes suspended, deactivated and other-firm people, and that a Case Officer gets 403. Removing `@PermissionKeys(KEY.assign)` must make it fail.

## Nit (3)
* `tasks-page.tsx:176,218,227`: "Assigned by me" counts as a filter, so an empty by-me list reads "No tasks match these filters." and a full one says "N tasks match these filters". Say the switch's own words instead, for example "You have given no one a task." (wording).
* `tasks-page.tsx:203-211`: the concept's single "Filter" menu (status, priority, On) is built as three separate selects. That still meets UXL-06 (5 controls), but the PR's deviation list does not mention it (undeclared deviation).
* `task-panel.tsx:412` and `badge.tsx:246`: the "Restricted" and count tooltips are `title` attributes only, so they cannot be opened from the keyboard (BIC-14 asks for hover and focus). The count does have screen-reader text (hover-only tooltip).

## What held (with evidence)
* BR-1: to me and by me are both right. BR-2: one zone, named once under the table. BR-5: race J6, "Case officer (Sample) already has this task". BR-6: bulk 2 → HIGH in the API. BR-8: the officer has Take it and no ticks; the panel shows Cancel but not Reassign without `:assign`. BR-10: the panel shows On, Due, Priority, Assigned to, "Created by … , 3 Dec 2026". BR-11: Home 6 = see-all 6. BR-12: T's count "14 unassigned tasks", O has none.
* The server reads makers and assignees in one query per page, with no request per row. `receivers()` is still firm-scoped; with a leaver, `check_tk5` is reported green. 409 → Reload; focus goes back after Escape and moves to the next row after Done. No sideways scroll at 375, 720, 1024 or 1440 px.

## D1-D20 (D17, D20: simulated only)
D1 requirement fit 3/4 (By column, cap) · D2 data integrity 4 (race, version on every change, bulk all or nothing) · D3 reuse 4 (`receivers`, `Field`, `Panel`) · D4 rule integrity N/A · D5 stability and recovery 4 (reload, 409, double click busy) · D6 freshness N/A · D7 AI trust N/A · D8 orientation 4 (breadcrumb, tabs with counts) · D9 flow 4 (one action per row) · D10 language 3 (by-me empty line) · D11 feedback 4 · D12 visual 3 (repeated "Assigned to") · D13 accessibility 2 (bulk bar unlabelled) · D14 team look 4 · D15 speed 4 (520 ms Home, 141 ms Done) · D16 testability 2 (people route and axe states untested) · D17 3 simulated · D18 provenance 4 (zone, maker) · D19 closure 3 (p5 brings Add a task and hand-over) · D20 3 simulated.

## BIC scorecard (concept §4c: 01-09, 12, 15-17 N/A)
| Check | Score | Evidence |
|---|---|---|
| BIC-10 task list | Met | due windows, calculated, no stepper (o-mine-1024.png) |
| BIC-11 one primary | Met | panel: Take it filled, Done outline when both; rows all outline |
| BIC-13 errors at the field | Met | J7 "Give a reason for cancelling" on the field, aria-invalid |
| BIC-14 tooltips | Partly | Nit 3 |
| BIC-18 states | Met | empty, filtered-empty, error + Try again (TK6-10), loading |
| BIC-19 cognitive load | Partly | Important 3: a repeated column at 1440 and 1024 px |
| BIC-20 keyboard and zoom | Partly | J10 complete; 200 % with no scroll; Important 1 |

## Questions (work left out, for the tech lead's rows)
* BR-7: no **Assign…** on Unassigned cases, and no Stage or Type columns (declared: `team.ts` acts as the simulated person; CS-T1's answer has neither field). Needs an X-row.
* **Edit…**, Add a task, the Tasks panel on records and the hand-over: part p5 (declared). The ⋯ row menu is replaced by the side panel (declared).
* BR-2's fixed-clock check and BR-3's "another person does not see it" stay server-side (tk3, tk4). TK6 stands them in.
* Not checked: a real screen reader, Read-only and Owner walks (people off limits), and a rerun of TK6 (it signs in as user-R).

Fresh reviewer: Changes b7fe96fddeb65140bf89251352f8196eebf7c5b5

## Re-check on bd1d2c3d0 (round 2 of this count, diff only: `git diff b7fe96fdd 8c834c7bc`, plus a merge of origin/main)
0 Important, 0 Nit, 0 Pre-existing (new). The merge brings `web/src/modules/platform/notifications/contract.ts` from main. This PR does not touch that file, so the merge changes none of the PR's own files.
Evidence: my own isolated copy (tk6r :4802, from bd1d2c3d0, stopped after). `tsx tests/check_tk6_tasks_browser.ts 4802 xr_studio_tk6r`: **19/19 passed**, TK6-12 and TK6-13 included, no page error.

| Earlier finding | Status | Where it is fixed, and what proves it |
|---|---|---|
| I1 bulk controls unlabelled | **Fixed** (root cause) | `tasks-page.tsx` BulkBar: each Select and Input is `Field`'s direct child, and the Set buttons are named ("Set the priority", "Set the due date"). TK6-12 reads the labels "Assign to\|Priority\|Due date" and runs axe with the bar open and with the panel open: 0 serious. |
| I2 list capped at 100 | **Fixed** (root cause) | `useQueue` is now `useInfiniteQuery`, following `next` with `cursor`; "Showing N of total" and **Show more**, with focus on the first added row. The tab counts read `limit=1` under their own query key. TK6-13: 101 rows → 100, then "Show more" → 101, the button goes, focus on row 101. |
| I3 "By" column | **Fixed** | `byColumn`: "By" (`createdByPerson`, "—" when none) on Assigned to me and Unassigned; "Assigned to" under Assigned by me. TK6-12 checks the heading and that the cell names the maker. |
| I4 people route untested | **Fixed** | TK6-12: a Case Manager gets 200; the list equals the count of active people with `view.own`, and the suspended, deactivated and other-firm people are excluded. A Case Officer gets 403, so removing the gate fails the check. |
| Nit 1 by-me counted as a filter | Fixed | `who` is dropped before `filtered` is decided; an empty by-me list reads "No open task you gave someone." |
| Nit 2 Filter menu, Nit 3 title tooltips | Open, declared in the PR body | These are Nits, so they do not block. |

Also in the diff, checked and correct:
* The panel says "Overdue" in words and red, as the row does.
* A field error moves focus to the field.
* "Task assigned." when the task had no assignee before.
* A case item's By cell reads "The case filing".

Noted, not a finding: with three pages shown, "Select all shown" can tick more than 200 tasks. The server then refuses the bulk with a 400 in words and changes nothing (BR-6, `bulk.ts:15`), so no tasks are lost.
Every Important is fixed, so the risky-PR rule (LR-133: on a risky PR each Important is fixed or resolved) is met.

Fresh reviewer: Approve bd1d2c3d0cf6d229153e96e53926e50073b858db
