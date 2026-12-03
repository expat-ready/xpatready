**new screen part (record pages: lead, prospect, client, case); one new read route; one optional field on the prospect answer; no migration.** R1.75 "My Tasks, Unassigned and handover on screen and API", part p5a of the shape (`product/screens/tk-tasks/shape-r175.md` p5): PF-29f (2), the **Tasks panel** on records with **Add a task**, and **Edit…** (moved here from p4). Stacked on p4 (#4799, base `claude/elegant-ramanujan-6vxx42`): this PR's own change is `94afa879a..` this head. The Deactivate dialog with the hand-over (BR-13), journey j_75 and `Completes: R1.75` are the next PR (p5b), on the Lead's ask to continue p5 with the Tasks panel and Add a task.

**What and why.** p4 gave people the Tasks page; they still could not add a task where the work is. This PR puts the tasks on the record itself.

In plain words:
* **Tasks** is now a section on every lead, prospect, client and case page: that record's open tasks, the most urgent first, each with **Done** if it is mine (or I can change tasks); done and cancelled ones folded under "Done and cancelled (n)". A prospect shows every task on its person, so the ones made while it was a lead are still there, each saying which lead it was on.
* **Add a task** (for people who can add tasks): what needs doing, an optional due date typed as people write it ("22 Nov", "2026-11-22", "22/11/2026") with the day read back ("Fri 22 Nov 2030"), an optional time in the record's office zone (named), who has it (me by default; anyone who sees tasks, or no one, for people who can assign), priority (Medium by default), an optional category ("Client request", "Call" suggested) and details. A mistake is said on its field, with the cursor there.
* **Edit…** in the task's side panel (people who can change tasks): the same form with the task as it is; the change is sent with the version read, so two people never overwrite each other silently.
* On the case pages, which run as the Studio's simulated person, the panel uses the firm staff sign-in and offers it inline when there is none, as the Decision panel does.

**Explainer** (new screen part)
* What changed: `GET /api/platform/tasks/on?type&id[&contextType&contextId]` (view.own; the record must be one the reader can see now, else 404, never confirming a hidden record; the tasks on it the reader may read, open first, at most 200 with `more`; a lead its own tasks, a prospect, case or client every task on it); the prospect answer gains optional `contactPersonId` (the person its tasks are on: the subject, or a company's primary contact); new `web/src/modules/platform/tasks/tasks-panel.tsx`, `add-task-dialog.tsx`; `contract.ts` gains `parseDay` (UXL-13), `OnRecord`, `splitOpen`; `task-panel.tsx` gains Edit… (`onEdit`); one panel line in `lead-page.tsx`, `prospect-page.tsx`, `runtime/cases.tsx`, `runtime/clients.tsx`.
* Why: PF-29f (concept r2.1 BR-9, BR-8's Edit…, BR-3; AG-13-1, AG-13-67; UXL-13).
* What could break: four record pages gain one section each (below their own panels); no answer changed shape but the prospect read's one optional field.
* Two p4 gaps found by this PR's data (record tasks and a real case listed, which p4's own run never had), fixed here: record links in the folded row line were under 24 px (axe `target-size` at 375 and 820 px), and the Unassigned cases table ran off a 375 px screen (the client and dates now fold under the case number below 1024 px).

**Plan (done).**
1. `GET /platform/tasks/on` (queries.ts, routes.ts) and the prospect's `contactPersonId`.
2. `tasks-panel.tsx`, `add-task-dialog.tsx`, Edit… in the task panel and on /tasks; the four page lines.
3. Round 2 (5cac4324a), review r1: a person merged into another keeps its tasks on the lead (the panel reads every id merged into the person, as messages do); a calendar beside the typed due date; Edit sends only what changed; two more date spellings; the 200 cap counts only readable tasks.
4. Round 3 (01c834035), break r1: Edit… over someone else's change offers **Reload** (reads the task again, the next Save sends its version); focus goes to the panel's heading when a done task folds away; a Restricted row says Restricted; "9:30" accepted and only month names read as months; Enter while saving sends nothing more.
5. Round 4 (2c5fc434c), break r1 re-check: Reload only reads the task (it no longer re-sends the old save); the 200 cap is filled from readable tasks, read in batches (tasks a reader may not read never push out theirs; past 2,010 rows read it says "Showing the first 200"); the calendar beside the typed date is for the pointer only (out of the tab order; the typed field is the keyboard's way).
6. `tests/check_tk7_record_tasks_browser.ts`; module rows `web/src/MODULE.rows/PF-29f.md`, `api/src/platform/MODULE.rows/PF-29f.md`.

**Done when** `tests/check_tk7_record_tasks_browser.ts` passes with a pass and a fail for BR-9 on each record page, Edit… and the route's refusals, plus keyboard, axe-core 0 serious and 375/1440 px, on an isolated copy; `check_tk6` still passes; ci is green; stop after 3 tries on any one failing check.

**Checks and results**
* `tests/check_tk7_record_tasks_browser.ts` on an isolated copy (`isolated.sh tk7 4805`) of 2c5fc434c: 10 passed, 0 failed, exit 0 (TK7-P1 typed dates and times, and refusals ("22 Mayonnaise", "24:00"); TK7-1 BR-9 lead: Add with typed date, time, High, given to the Case Officer → panel, database (person, lead context, zone), the officer's My Tasks; a 201-character title and a server-refused "①" stopped on the field, nothing saved; TK7-2 prospect lists its lead-time task naming the lead, not another person's; a lead whose person was merged still lists its task; TK7-3 client and case pages, Add by Enter, no staff sign-in → inline sign-in, nothing listed; TK7-4 Edit… opens as stored and saves with the version, the calendar fills the typed date, Save with nothing changed sends nothing, Read-only has no Add or Edit…; TK7-7 Edit… over someone else's change → "This task changed" with Reload → Save keeps both changes, and focus on the heading after Done (failed on 5cac4324a); Reload sends no PATCH and says "Reloaded" (failed on 01c834035); TK7-8 without view.all, 205 sooner tasks the Case Officer cannot read do not push out theirs, and Tab from the date goes to the time (failed on 01c834035); TK7-5 the route: 404 hidden lead, 404 other firm, 422 bad id and the firm type; TK7-6 keyboard Add with focus on the new task, axe 0 serious on panel and dialog and on /tasks and its cases tab at 375 and 1440 px, every row action on screen).
* `tests/check_tk6_tasks_browser.ts` on the same copy after tk7: 19 passed, 0 failed (TK6-11's On = Cases now counts only its own task, so another suite's case tasks on a shared copy do not fail it).
* **Mutation:** with `on()`'s visibility check removed (queries.ts), TK7-5 fails (a hidden lead and another firm's client answer 500, not 404) and TK7-1 fails: 6/8.
* `typecheck.mjs`: no new type errors (15 known, web 0) · eslint on the changed files: 0 new (the lead and prospect pages' two `set-state-in-effect` errors are on lines this PR does not touch).

**Review rounds.** Round 1 on f7d3cbf3b: reviewer Changes (I1 a merged person's lead lost its tasks, I2 no date picker; nits 1-3), breaker Changes (M1 the same merge, M2 Edit… after a 409 could not be saved without reloading the page, M3 focus lost after Done; m1-m6) (`screens/tk-tasks/review-p5a-r1.md`, `break-report-p5a-r1.md`). Fixed in 5cac4324a and 01c834035. Round 2 on 01c834035: **Reviewer: Approve 01c834035** (`review-p5a-r2.md`; its own copy ran tk7 9/9 and tk6 19/19; one Nit left: past 200 open tasks on one record the server reads 201 before leaving out the unreadable ones, so a reader could see part of their tasks with nothing saying so: a batched read as Unassigned does, recommended as a follow-up). Breaker re-check on 01c834035: **Changes** (R1 Major: Reload submitted the form and re-sent the old save; R2 the cap's crowding, now silent; R3 the calendar a keyboard trap; `break-report-p5a-r1.md` "Re-check"); all three fixed in 2c5fc434c (also the reviewer's Nit). **The reviewer's Approve was on 01c834035: a fresh review and break of 2c5fc434c are owed before this PR leaves draft.**

**Said, not cut silently (deviations from the concept, for the reviewer and the tech lead):**
* The due date is typed (with the day read back) or picked from the browser's calendar beside it (UXL-13).
* No record type gives its office zone yet (every task host answers `zone: null`), so Add a task uses my office's zone, and names it on the form (review r1 pre-existing 1, break m2).
* A prospect's panel lists every task on its person; for a company, its primary contact's. A lead's panel lists only that lead's tasks.
* Edit… does not change who has the task: Reassign… in the side panel does (one control per job).
* The panel shows at most 200 tasks with "Showing the first 200 tasks."; past that /tasks lists them. It looks through at most 2,010 task rows on one record for the reader's 200.

On the demo: a Tasks section on each lead, prospect, client and case page after sign-in.
Cost: US$0 (no model call).
Docs read: none (no new library API).
Duplicate check: searched BACKLOG*.md, open PRs, `main`: no record task panel, no `/tasks/on` route; none.
Card unchanged: web/src/MODULE.md and api/src/platform/MODULE.md themselves (row files updated instead, P-712).

**Questions for the tech lead**
1. BR-9 says a prospect lists its lead-time tasks; BR-3 says a task whose record I cannot see is not mine to see. With "everyone sees all" off and the lead owned by someone else, the prospect's owner does not see the lead-time tasks (break r1 m6). The code follows BR-3 (no leak). Recommend keeping that; the alternative is a rule that a prospect's owner sees its lead's tasks.
2. p5b (the Deactivate dialog with the hand-over, j_75, `Completes: R1.75`) as the next PR after this one: agreed?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnxR7JXxM4DseGfxad
