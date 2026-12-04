**new screen (staff pages: /tasks, the menu, Home); one new read route; no migration; no shared contract changed.** R1.75 "My Tasks, Unassigned and handover on screen and API", part p4 of the shape (`product/screens/tk-tasks/shape-r175.md`): PF-29f (1), the queues and Home. Part p5 (the Tasks panel on records with Add a task, the Deactivate dialog with the hand-over, journey j_75, `Completes: R1.75`) is the next PR.

**What and why.** qa scored R1.75 Partial (#4788): the task and case APIs are proven, but nobody can use them without a screen. This PR is the screen people work from every day.

In plain words:
* **Tasks** is now the second entry in the staff menu, after Home. People who can reassign work (Owner, Admin, Case Manager) see a count on it: unassigned tasks plus unassigned cases, with the words in its tooltip ("3 unassigned tasks · 1 unassigned case"). Nobody else sees a count (P-806 (2)).
* **My Tasks:** the tasks given to me (or, switched, the ones I gave someone), overdue first and said in words, then by due time; times in my office's zone, named once under the table; a task in another zone names its own. "Due today or overdue", priority, On (leads and prospects, clients, cases, the firm) and status filters; each tab counts its whole list, and with a filter on a line under the table says how many match. **Done** on each row. Today's after-filing case items show read-only with "Open the filing" (P-806 (1)).
* **Unassigned tasks** (for people who see everyone's tasks or assign them): **Take it**; if two people click at once, the first wins and the second reads "<name> already has this task". With the bulk key: tick up to a page of tasks, then Assign, Priority, Due date or Mark done, all or nothing. Read-only people read "You can view these tasks" and have no buttons.
* **Unassigned cases** (for people who can change or assign cases): open cases with no case officer, nearest government deadline first; **Take it** makes me the case officer ("<name> already has this case" for the second).
* **One task** opens in a side panel: what it is on (or "Restricted": no record name, number or link), due, priority, who has it, who made it and when, and the actions my keys allow (Done, Reopen, Take it, Assign / Reassign, Cancel task with a reason).
* **Home:** a "My Tasks" section after "Needs you": my open tasks due by the end of today, urgent and overdue first, at most 20, with "N due today or overdue · see all"; "see all" opens My Tasks with that filter on, so the numbers match. Not drawn when nothing is due.

**Explainer** (new screen)
* What changed: the task answer gains an optional `createdByPerson` (the maker by name, read with the assignees in the same one query); new `web/src/modules/platform/tasks/` (`contract.ts`, `tasks-page.tsx`, `task-panel.tsx`, `home-section.tsx`, `badge.tsx`); one route line (`/tasks`), one menu line (with an optional `count` on `AccountSection`, drawn by `PlatformFrame`), one section line on Home; `GET /api/platform/tasks/people` (`agent/task:assign`: active colleagues whose role sees tasks, for the Assign and Reassign pickers; PF-29e's `receivers` with no leaver).
* Why: PF-29f (concept r2.1 BR-1 to BR-8, BR-10 to BR-12; AG-13-5, -62, -67, AG-11-115; P-806).
* What could break: the staff menu gains one entry for everyone (all six starter roles hold `agent/task:view.own`); Home gains one section only when something is due. No route or answer changed shape.

**Plan (done).**
1. `contract.ts`: the answers read at the edge (zod) and the rules as pure functions (tabs per key, actions per key and Restricted, badge words, due words and zones), so the test reads them in Node.
2. `tasks-page.tsx`, `task-panel.tsx`: the page, the tabs (address-kept, arrow keys), filters, table, bulk bar, case tab, the side panel.
3. `home-section.tsx`, `badge.tsx`; the menu entry, route and Home line.
4. `GET /api/platform/tasks/people` for the pickers.
5. Round 2 (073acf221): review r1 I1-I5 and break r1 B1, M1-M4, m1-m5 (below).
6. Round 3 (b7fe96fdd): break r2 M1 (the table folds below 1024 px, not 640: 640–1023 px overflowed), M2 (focus after a bulk action), m3 (Reload re-reads the task in place), m4 ("No tasks match these filters." when a filter hides all), m5 (`GET /api/platform/tasks/:id` names the maker too).
7. Round 4 (8c834c7bc, then main merged in bd1d2c3d0): the fresh reviewer's I1-I4 and the fresh breaker's M1, M2, m2-m4, m7: the bulk bar's controls named by their labels; lists read 100 at a time with **Show more** on the server's cursor (tab counts read one row for the total); the concept's **By** column on Assigned to me and Unassigned (Assigned to under Assigned by me); a test for `GET /platform/tasks/people`; the panel says Overdue, puts focus on the field in error and says "Task assigned." for a task nobody had.
8. `tests/check_tk6_tasks_browser.ts`; module rows `web/src/MODULE.rows/PF-29f.md`, `api/src/platform/MODULE.rows/PF-29f.md`.

**Done when** `tests/check_tk6_tasks_browser.ts` passes with a pass and a fail for each p4 rule (BR-1 to BR-8, BR-10 to BR-12: concept §6) plus keyboard, axe-core 0 serious and 375/1024/1440 px, on an isolated copy, and ci is green; stop after 3 tries on any one failing check.

**Checks and results**
* `tests/check_tk6_tasks_browser.ts` on an isolated copy (`isolated.sh tk6 4801`) of 8c834c7bc: 19 passed, 0 failed, exit 0 (TK6-12 axe 0 serious with the bulk bar and with the side panel open, By / Assigned to columns, `GET /platform/tasks/people`: a Case Manager gets the active colleagues who see tasks, no suspended, deactivated or other-firm person, a Case Officer 403; TK6-13 a list of 101: 100 shown, "Showing 100 of 101", Show more reads the rest, focus on row 101; fail-first: on b7fe96fdd TK6-12 failed (axe `label`, `select-name` with the bar open) and TK6-13 had no Show more; TK6-11 round 2: a tick a filter hid is dropped and never sent, a task taken after it was ticked stops the bulk with nothing moved, the On filter, focus after Take it, unknown address filters ignored; TK6-10 also asserts every row action on screen and 44 px tall below 1024 px; TK6-11 also asserts focus returns to the list after a bulk action; TK6-P1..P5 pure: tabs, actions, badge words, zones, menu; TK6-1 BR-1; TK6-2 BR-11 Home = My Tasks "Due today or overdue"; TK6-3 BR-5 the Take it race names the winner; TK6-4 BR-6 bulk 3 moved / a refusal moves none; TK6-5 BR-7 Unassigned cases and its race / no tab without case keys; TK6-6 BR-8; TK6-7 BR-10 panel and cancel reason; TK6-8 BR-12; TK6-9 BR-3 Restricted (stood in); TK6-10 error state, axe on each tab and Home at 375/820/1024/1440, no sideways scroll, arrow keys).
* run-suites `--changed` selected ALL (a shared file); per `/next` §4 the suites of the touched files ran here: `check_tk1_tasks` 42/0, `check_tk3_task_queues` 32/0, `check_tk3c_task_part2c` 27/0, `check_tk5_task_handover` 12/0, `check_tk4_task_hosts` all but its TK7 "localtime zone" line, which fails on plain `main` too (not this PR's), `check_cst1_queue` 17/0, `check_pf1_module_routes` 28/28, `check_pf6a_frame_browser` 52/52 exit 0, `check_pf18h_home_browser` 25/25 exit 0, `check_pf28_inputs` 51/51 exit 0 (each browser suite on its own isolated copy).
* `typecheck.mjs`: no new type errors (15 known, web 0) · `graph.mjs --check` exit 0 · `count-any --against origin/main` exit 0 (415 = base) · `utc-day-check.py origin/main` ok · eslint on the changed files: 0.

**Review rounds.** Round 1 on 26adfafcb: reviewer Changes (5 Important: stale ticks in bulk, no phone layout, the cancel reason's field error lost, "created by" missing, the On filter missing), breaker Block (the same bulk bug as a Blocker; bulk over a Take it made meanwhile, focus lost after actions). All fixed in 073acf221 (`screens/tk-tasks/review-p4-r1.md`, `break-report-p4-r1.md`). Round 2 on 073acf221: reviewer Approve (`review-p4-r2.md`, one nit fixed in 0d1823b44), breaker Changes (`break-report-p4-r2.md`: M1 640–1023 px overflow, M2 focus after bulk, m3-m5), all fixed in b7fe96fdd. Round 3 on b7fe96fdd: a fresh reviewer and a fresh breaker on the whole head (REVIEW.md §6): reviewer Changes (I1 bulk controls unnamed, I2 lists capped at 100, I3 the By column, I4 no test for the people route), breaker Changes (the same M1, M2; minors m1-m8) (`review-p4-fresh.md`, `break-report-p4-fresh.md`). Fixed in 8c834c7bc; re-check on bd1d2c3d0 (appended to the same files): **Fresh reviewer: Approve bd1d2c3d0** (every Important fixed at the cause; its own copy ran tk6 19/19) and **breaker: Approve bd1d2c3d0** (M1, M2, m2-m4, m7 fixed; 230 unassigned tasks paged 100/200/230 with a Take it race on page 3; one new Minor, below). tk6 19/19 on the merged head too. Round 5 on 94afa879a (a new lane's own reviewer, whole head, `review-p4-r5-whole-head.md`, journey 9.5/10): reviewer **Changes**, 1 Important: focus lost after **Show more** (TK6-13 failed 18/19 on its copy: the row was focused one frame after the fetch, before it was drawn). Fixed at the cause in the next commit: the first new row is focused by an effect once it is drawn; tk6 19/19 twice on a fresh isolated copy. Nits: the after-filing item's links are in-app `Link`s; the bulk bar's Assign to is drawn only for `agent/task:assign`; "Opened" on Unassigned cases stays in the browser's zone (the case queue answer carries no zone: with the CS-T1 follow-up in question 2).

**Mutation:** with Unassigned cases drawn for everyone and Take it offered without `:assign` or `view.all`+`:edit` (contract.ts), TK6-P1 and TK6-P2 fail (14/16).

**Said, not cut silently (deviations from the concept, for the reviewer and the tech lead):**
* Under **Assigned by me** the last column reads **Assigned to** (every row's maker is me there); elsewhere it is **By**, as drawn.
* The concept's one Filter menu is three labelled selects (Priority, On, Status) beside the switch and the Due checkbox: each is one click, and each is in the address.
* The "Restricted" explanation and the badge's words are `title` tooltips (the badge also says its words to screen readers); a keyboard-reachable tooltip needs a shared component the app does not have yet.
* The bulk due date is the browser's date field; the people pickers show names only (two people with one name are not told apart: a PF-29e question for the people answer).
* **Unassigned cases** rows show Case · Client · Next deadline · Opened: CS-T1's queue answer has no stage or type. No **Assign…** on cases: `team.ts`'s routes act as the Studio's simulated person, not the signed-in staff member (the case pages' known gap).
* **Edit…** (title, due, priority) moves to p5 with **Add a task**: one form for both.
* No ⋯ menu on rows: Reassign… and Cancel task… are in the task's side panel, one click from the row's title.
* Below 1024 px On, Due and Priority fold under the title and "Assigned to" is left out (the side panel shows it).
* No toast component exists in the app: a status notice says what happened ("You have this task now.", "Assigned (3 tasks).").

On the demo: Tasks in the staff menu after sign-in; Home shows My Tasks when something is due.
Cost: US$0 (no model call).
Docs read: none (no new library API).
Duplicate check: searched BACKLOG*.md, open PRs (`claude/screens-r175-tasks` holds only the merged shape), `main` (3167f1d87: no `/tasks` route, no `modules/platform/tasks/`), `qa/BUGS.md`; none.
Card unchanged: web/src/MODULE.md and api/src/platform/MODULE.md themselves (row files added instead, P-712).

**Questions for the tech lead**
1. Stage and type on Unassigned cases: recommend a CS-T1 follow-up (the queue answer adds the current stage and the type label).
2. Assign… on cases: `team.ts` acts as the Studio's simulated person; recommend a CS-T1 follow-up that gives it the staff token, then the case queue gets Assign….
3. Bulk sends no version per task (PF-29c's route takes ids only): the page re-reads the ticked tasks first and stops if one changed, which narrows the race to one round trip (the fresh breaker still won it by holding the request: a bulk Mark done closed a task someone took in that gap). Recommend a PF-29c follow-up: `items: [{id, version}]`, all or nothing on a stale one.
4. Edit… (title, due, priority) comes in p5 with Add a task (one form): agreed?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnxR7JXxM4DseGfxad
