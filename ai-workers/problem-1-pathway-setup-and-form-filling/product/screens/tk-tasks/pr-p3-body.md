# Part p3 (PF-29e + CS-T1): the draft PR this lane could not open

GitHub refused this cloud session's `POST repos/expat-ready/xpatready/pulls`. For the tech lead: open a draft PR from `claude/elegant-ramanujan-6vxx42` into `main` with the title and body below.

Title: runtime: R1.75 — PF-29e + CS-T1 (part p3): task hand-over on deactivation, Unassigned cases, Take it, case hand-over

Body (everything below the line):

---

**permissions (deactivation request body, two new staff routes); no migration; no shared contract changed.** R1.75 "My Tasks, Unassigned and handover on screen and API", part p3 of the shape (`product/screens/tk-tasks/shape-r175.md`): PF-29e and CS-T1's queue, Take it and hand-over. API only; the screens are p4 and p5.

**What and why.** When someone leaves the firm, their open tasks must not be stranded (AG-13-63), and cases with no officer need a queue someone can take from (CS-T1, AG-7-43).

In plain words:
* **Before deactivating** someone, an Owner or Admin can read their open tasks: how many, the first 10, and who can receive them (active colleagues whose role sees tasks; never the leaver or a suspended person).
* **Deactivate** now takes a choice: give the open tasks to one colleague, or leave them unassigned. It happens in the same step as the deactivation: either everything happens or nothing does. Finished and cancelled tasks keep their old owner. Each moved task gets its own line in the activity log. With no choice, nothing moves (as today); the old owner shows as inactive on them.
* **A suspended person's tasks stay with them**; nothing moves on its own (AG-13-64). A suspended colleague, or someone from another firm, cannot receive them.
* **Unassigned cases:** open cases with no case officer, the nearest government deadline first. For people who can change or assign cases.
* **Take it on a case:** you become its case officer. If two people click at once, the first wins and the second reads "<name> already has this case". You can take a case only for yourself.
* **Case hand-over** (firm admin): first a preview count, then one move of a person's open cases to a colleague; closed cases keep their team; the representative of record is never moved (a new one needs a new IMM 5476).

**Explainer** (permissions)
* What changed: the deactivate request may carry `tasks`; new `GET /api/platform/staff/:id/open-tasks` (agent/staff:manage), `GET /api/platform/cases/unassigned` (agent/case:edit or :assign), `POST /api/platform/cases/:id/take` (agent/case:edit), `POST /api/runtime/team/hand-over` (x-actor firm admin, as the other team routes).
* Why: PF-29e and CS-T1 (shape p3; AG-13-62, -63, -64, AG-7-43, BR-19).
* What could break: nothing for callers that send no `tasks` (the deactivation answers as before, plus `tasksMoved: 0`); a `tasks` value naming an invalid person refuses the whole deactivation with 422 on `tasks`, by design.

**Plan (done).**
1. `api/src/platform/tasks/handover.ts`: `handOverOnDeactivate(tx, …)` (the choice checked in the deactivation's transaction, target row held for share, the leaver's open tasks locked and moved, one `plat.task.handover` audit line each) and `TaskHandover` / `GET staff/:id/open-tasks`.
2. One call in PF-6's deactivation (`platform/identity/service.ts`), and the deactivate body schema (`identity/routes.ts`, `IdentityInput.deactivate`: `reason` + optional `tasks`).
3. `api/src/case-queue.ts`: the queue (one SQL read over `caseVisibleSql`, `case_milestone` for the deadline) and Take it (the case row `FOR UPDATE`, one officer row, one audit line, 409 TAKEN naming the winner).
4. `api/src/team.ts`: `POST team/hand-over` with `preview` and `expected` (a changed count moves none, 409).
5. Registration: one controller/provider line each in `features/platform-tasks.ts` and `features/case-tasks.ts`; module rows `platform/MODULE.rows/PF-29e.md`, `MODULE.cases.rows/CS-T1.md` (row files; the card itself untouched, so no clash with the CS-D1 lane).

**Done when** `tests/check_tk5_task_handover.ts` and `tests/check_cst1_queue.ts` pass with a pass and a fail for each p3 line (5 open + 2 done moved correctly; unassign; suspended or other-firm target refused; a failure midway moves none; the second Take it names the first; hand-over moves only open cases), and ci is green; stop after 3 tries on any one failing check.

**Checks and results**
* `tests/check_tk5_task_handover.ts`: 12 passed, 0 failed, exit 0 (TK5-1 read and who may receive; TK5-2 5 open + 2 done to B; TK5-3 unassign / no choice; TK5-4 suspended, other-firm, self, malformed → 422, nothing moved; TK5-5 a suspended person's tasks stay; TK5-6 a trigger failing on the 3rd task → none moved, person still active, then the retry moves 5).
* `tests/check_cst1_queue.ts`: 17 passed, 0 failed, exit 0 (after review rounds: 10 at first) (CST1-1 queue contents and deadline order; CST1-2 gate; CST1-3 two Take it at once; CST1-4 self only, closed 409, unknown 404; CST1-5 preview 3 open / 1 closed kept, move 3, stale count 409, non-admin 403).
* run-suites `--changed` selected ALL (a shared file); per `/next` §4 the suites of the touched files ran here: `check_tk1_tasks` 42/0 exit 0, `check_tk3_task_queues` 32/0 exit 0, `check_tk3c_task_part2c` 27/0 exit 0, `check_pf6m2_invite_recheck` 19/0 exit 0, `check_pf12_walls` 110/0 exit 0; `check_pf4_identity` 111/112 (the one failure is its part B, which needs an isolated copy on :4541, not started here; CI runs it); `check_tk4_task_hosts` 23/1, the same TK7 "localtime zone" line fails on plain origin/main c2ed00c1e in this container (pre-existing, not this PR). The PR's GitHub check runs the rest.
* `node graph.mjs --check` exit 0; `count-any --against origin/main` exit 0 (415 = base).
* Size (after the review rounds): see the PR's Files tab; about 15 files, +700 lines.

**Mutation:** TK5-6 fails if the hand-over runs outside the deactivation's transaction; TK5-2's fail half fails if the open-status filter is dropped; CST1-3 fails if the case row lock is removed (two officer rows).

**Not in this PR (said, not cut silently):** the FO-12b line of PF-29e ("a recipe whose assignee is deactivated makes an Unassigned task"): no automation on `main` makes tasks yet (`git grep platTask.create` outside `platform/tasks/`: none), so it waits for that recipe's row. The "(Inactive) <name>" label is the screens' (p4/p5); the API already gives the assignee's `status`. No notice to the receiver of handed-over tasks (one per task would flood; the deactivate toast names the count, BR-13).

On the demo: nothing visible yet (API only; the Deactivate dialog and the Unassigned cases tab are p4/p5).
Cost: US$0 (no model call).
Docs read: none (no new library API).
Duplicate check: searched BACKLOG*.md, open PRs, `main` (c2ed00c1e: `git grep` open-tasks / hand-over / case-queue / handOver), `qa/BUGS.md`; none (Lead 6's brief: PF-4b and PF-29c on main; no open PR on PF-29e or CS-T1).
Card unchanged: MODULE.md and MODULE.cases.md themselves (row files added instead, P-712).

**Questions for the tech lead**
1. The FO-12b line above: recommend it moves to the automation row that first makes tasks.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnxR7JXxM4DseGfxad
