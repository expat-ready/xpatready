# PR #4470 title and body for part 2b (GitHub refused this lane's PR edit; for the tech lead to paste)

Title: runtime: R1.75 — PF-29c part 2b: My Tasks, Unassigned, home and badge queues, and bulk actions (API)

Body (everything below the line):

---

**What and why.** R1.75 "My Tasks, Unassigned and handover on screen and API", part 2b of the shape (`product/screens/tk-tasks/shape-r175.md`, p2): **PF-29c, the task queues and bulk actions**, API only. Staff get their own task list in due order (My Tasks), the people who hand out work get the list of tasks nobody has (Unassigned) and a count of unassigned work (the badge), Home gets "due today or overdue", and managers can act on up to 200 tasks at once. Taken over from the previous lane at its context limit (Lead 11's ask); the first commit holds #4421's (part 2a) review and break reports, kept out of #4421 so its reviewed head did not move.

**Plain-words explainer (permissions, LR-141).** Who sees what: My Tasks lists only my own tasks (given to me, or made by me for someone else). A task on a record I can no longer open still shows to me, titled but marked "Restricted" with no record name; nobody else sees it. Unassigned opens only for people who can see everyone's tasks or hand tasks out; it never shows a lead's task (leads have their own list) and never a task on a record the reader cannot open. The badge counts unassigned work only for people who can reassign it; everyone else sees no number. Bulk needs the bulk key and is all or nothing: one task the person cannot touch (another firm's, hidden, closed, or not theirs to change) and nothing changes.

**What changed (API only).**
* `GET /api/platform/tasks/mine` — `who=to` (default, assigned to me) or `who=by` (made by me for someone else); filters `status`, `priority`, `window` (overdue, today, week, later, none), `hostType`, `hostId`; each item carries `window` and `windowWord`; `total`; keyset pages (`next` → `cursor`), due first and no date last, which is also window order. Never filtered by the Individual / Corporate view (AG17-D6).
* `GET …/unassigned` — `agent/task:view.all` **or** `agent/task:assign` (AG-13-62), else 403; open, no assignee, no lead task; only tasks whose host the reader can see; read in batches until the page is full; `total` (counted over at most 2,000 rows, `totalCapped` past that).
* `GET …/home` — mine, open, due by the end of today in my zone; urgent or overdue first (oldest due first), then by due time; at most 20, with `total` (AG-11-115, BR-11).
* `GET …/badge` — `{tasks, cases}`: unassigned tasks for `agent/task:assign` holders, unassigned cases (open cases in my case scope with no current officer) for `agent/case:assign` holders, `null` otherwise (P-806 (2), BR-12). The case count is registered by the case side (`case-tasks-host.ts`, `TaskHosts.registerCaseQueue`); CS-T1's Unassigned-cases queue (p3) must list the same set.
* `POST …/bulk` — `{action: reassign | reprioritise | reschedule | complete | archive, ids, …}`; `agent/task:bulk`; at most 200 ids (201 → 400); rows locked, then each checked as its single action would be (BR-8); not readable → 404 naming the ids, refused → 403, wrong state → 409, nothing changed; one audit line per changed task (`plat.task.bulk.<action>`); reschedule keeps each task's zone (BR-2); archive is soft and only for a closed task (AG-13-6).
* `windows.ts` — one function for My Tasks and Home: day ends from the zone's calendar, so a 25-hour DST day keeps its real end; zone = my office's, else the firm's, else UTC (P-806 (3)).
* The list routes are declared before `GET :id` (p1 review).

**Plan, as built.** Requirements from `task-spec.py PF-29c` and the shape's p2 row. **Split (the previous body's own rule, "past 800, split along the carried items"):** this PR is PF-29c whole; the shape's other p2 items move to **part 2c**, one PR: today's `CaseTask` after-filing items read-only in My Tasks (P-806 (1)), the "task assigned" notice through `NotificationPort`, `Idempotency-Key` on `POST /api/platform/tasks` (migration), N2-N4 from review-p1-r3.md, and #4421's carried items (merge chain to 64 steps, merged-away person refused, blank-looking padding rule, savepoint for a host error, emoji-safe name cut).

**Done when** (`tests/check_tk3_task_queues.ts`, a pass and a fail each, on a fixed clock in America/Toronto; 32 checks):
* TK3-1: a task due 23:30 local is "Today" at 23:00 and "Overdue" at 00:01; the window filter agrees.
  * Mutation: windowOf's Overdue test `dueAt < e.now` made `dueAt < e.endOfToday` -> TK3-1 fails (exit 1)
* TK3-2: across the 1 Nov DST change the order stays right (01:30 EDT before 01:15 EST) and the 25-hour Sunday's 23:30 task is still Today at 23:00 EST.
  * Mutation: `endOfToday` as today's midnight + 24 h -> TK3-2 fails (exit 1)
* TK3-3: a Case Manager without `view.all` and `:assign` → 403 on Unassigned; with `:assign` only → 200, and they open, take and bulk-assign what it lists (a task assigned to someone else stays 404).
  * Mutation: `|| s.keys.includes(KEY.assign)` dropped from `gateUnassigned` -> TK3-3 fails (exit 1)
  * Mutation: `canRead` without its `:assign` branch for open unassigned tasks -> TK3-3 fails (exit 1)
  * Mutation: `canRead`'s `:assign` branch without the lead exclusion -> TK3-3 fails (exit 1)
* TK3-4: a task on a case its assignee cannot see shows to the assignee as "Restricted", absent for another officer (and 404); the record filters (`hostType`, `hostId`) never list it; a forged page link is 422.
  * Mutation: `views()` without `mine ||` (host-visible rows only) -> TK3-4 fails (exit 1)
  * Mutation: the record filters without the visible-record restriction -> TK3-4 fails (exit 1)
* TK3-5: bulk with one id of another firm → 404, nothing changed; on the firm's own two → 200, two audit lines.
  * Mutation: the bulk `unseen` refusal skipped -> TK3-5 fails (exit 1)
* TK3-6: 201 ids → 400; 200 ids are read.
  * Mutation: `BULK_MAX = 201` -> TK3-6 fails (exit 1)
* TK3-7: 10,000 tasks in the firm (2,500 for one officer, 2,143 open): My Tasks' first page in under 300 ms (median of 3), EXPLAIN shows `plat_task_firm_id_assignee_staff_id_status_due_at_idx`; reading every page gives each task once, with and without a record filter (past 2,000 matches the filtered total says `totalCapped`); another firm sees none.
  * Mutation: the cursor's same-due `id` tie-break dropped -> TK3-7 fails (exit 1; 842 of 858 tasks read, at 1,000 tasks)
  * Mutation: the filtered scan ignores the caller's page link -> TK3-7 fails (exit 1)
* Extras from the shape: TK3-8 a lead task is not in Unassigned, a firm task and a prospect task are; TK3-9 a Case Manager's badge names both numbers, a Case Officer's is `null`; TK3-10 Home's order, cap and total, bulk without the key 403, archive of an open task 409, soft archive of a done one, bulk reschedule in the task's zone, and to the same time changes nothing.
  * Mutation: lead tasks no longer left out of Unassigned -> TK3-8 fails (exit 1)
  * Mutation: the badge's `:assign` test dropped -> TK3-9 fails (exit 1)
  * Mutation: Home's urgent-first tier without URGENT -> TK3-10 fails (exit 1)

Stop after 3 tries on the same test, then a "Question for the tech lead" comment. No `Completes:` line: p5 completes R1.75.

**Rules settled:** AG-13-5 (My Tasks; P-806 (3) my office zone over "firm TZ"), AG-13-6 (bulk, soft archive), AG-13-62 (Unassigned: view.all **or** assign; leads left out; visible hosts only), AG-13-67 (Restricted), AG-11-115 (Home), BR-3 (DST), BR-14 (audit per task), P-806 (2) (badge).

**Checks and results.**
* `tsx tests/check_tk3_task_queues.ts`: 32 passed, 0 failed (exit 0).
* `typecheck.mjs` (CI's, 12 GB heap): no new type errors (15 known), exit 0.
* `run-suites.sh --changed origin/main..HEAD` selected ALL (a shared feature file), so per `/next` §4 I ran the task suites: `check_tk1_tasks.ts` 42/0 (exit 0), `check_tk3_task_queues.ts` 32/0 (exit 0), `check_tk4_task_hosts.ts` 23/1 (exit 1): **Pre-existing, environment**: TK7's `localtime` zone row gets 22023 instead of 23514 in this cloud container, and `origin/main` 5d3f8dd71 fails the same line here; untouched by this PR (CI's runner decides).
* Mutations: 14 run, 14 killed (lines above).

**Review round 1 (b333057ee):** reviewer Changes (`screens/tk-tasks/review-p2b-r1.md`), breaker Changes (`break-report-p2b-r1.md`); all fixed in c4975c07b. I1 / M1 and P1: one read rule, `Tasks.canRead` — assignee or maker; else the record visible and `view.all`, or `:assign` for an open unassigned task (AG-13-62) — used by one task's read, the lists and bulk. I2 / m2: a record filter keeps only tasks whose record the reader can see, total included. I3 / m1: page links only for due years 2000-2100, else 422. m3: Unassigned reads up to 2,000 rows (batches of at least 200) before giving a short page. m4: a bulk reschedule to the same time is no change. N1: the firm's zone is read only when the office's is not usable. N2: bulk runs under `FIRM_TX` (12 s). Review Q2: the prospect task is now tested (TK3-8).

**Review round 2 (08efbe5ec):** reviewer Approve (`review-p2b-r2.md`, one nit); breaker Changes (`break-report-p2b-r2.md`); fixed in 86f04205a's parent. r2 M1 and the reviewer's nit: a record filter now reads page by page like Unassigned (`scan`), so every task is reachable; its total says `totalCapped` past 2,000. r2 m1: `canRead`'s `:assign` branch leaves out a lead's task. r2 m2: page links accept UTC years 1999-2101, so the server's own link after a task due 31 Dec 2100 local still pages. r2 m3: bulk answers `changedIds` (every task changed) beside `items` (those still readable). **Kept, with reason:** r2 m4 (an `:assign`-only person who cancels an unassigned task cannot reopen it): a closed task is not in Unassigned, so it is `view.all`'s (AG-13-62 lists open tasks); the same holds for one task's read. r1 m3's remainder: when over 2,000 hidden-record tasks come first, a page can still be empty with a `next` link and `totalCapped`; the screen (p4) follows `next`.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 415, unchanged.
* Walk at 1440 px (P-352): not applicable, API only (no screen until p4); the queues' journey is walked through the routes in TK3.

**On the demo:** nothing visible yet (API only). With the demo running: `GET /api/platform/tasks/mine` and `…/badge` as the Sample Owner.

**Docs read:** none (no new library API; `@date-fns/tz` TZDate and Prisma `orderBy` `nulls` as already used in this module and repo).

**Cost:** US$0 (no model call). Context share: fresh takeover session.

**Card:** `MODULE.rows/PF-29c.md` in `platform/`, `features/` and `MODULE.cases.rows/`.

**Questions** (each with my recommendation):
1. **Unassigned's gate: `view.all` or `:assign`, not both.** PF-29c's Done when says "a Case Manager without `:view.all` → 403", but AG-13-62 says visible to holders of `view.all` **and to** holders of `:assign` (SA6-D6), and the approved concept and shape say "or". Requirements come first (AGENTS rule 2), so I built "or" and tested both sides. Recommend the Lead corrects the row's Done when line.
3. **"Assigned by me" means "made by me"** (`createdBy`), the maker who always sees a Restricted task (AG-13-67). Concept BR-1's test says "a task I assigned"; counting whoever last assigned it would also widen who sees a Restricted task. Recommend keeping "made by me" here and a row for the assigner if the founder wants it (review Q3).
2. **Part 2c for the rest of the shape's p2 row** (list above). Recommend yes: it keeps this PR under 800 lines of code and tests, as the previous body planned; I can take it next in this session.

Duplicate check: searched open PRs ("PF-29c", "tasks/mine", "unassigned", "bulk"), BACKLOG.md's PF-29c row and main's code (`git grep tasks/mine`, `TaskQueries`); main has no task queue routes; the only PF-29c PR is this one. None.

---
_Generated by [Claude Code](https://claude.ai/code)_
