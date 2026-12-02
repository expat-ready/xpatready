# Fresh review (round 1): PR #4421, R1.75 part 2a (PF-29d, CS-T1's hosts, #3635's carried fixes)

Head reviewed: 66caad832d0ee6581aded136f33dcffa37fc04bf (`git diff origin/main...66caad8`). API, schema and test only; no screen, so the screen-review UI steps and the journey test were skipped, as the brief says. Risky PR (permissions and a migration, REVIEW.md §5).

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `tests/check_tk4_task_hosts.ts` on 66caad8: 18 passed, 0 failed (re-run; matches the PR).
* A scratch probe in the scratchpad, not in the repo. It is the TK4 set-up plus N concurrent `PATCH /api/platform/tasks/:id {title}` by the case officer on N different tasks of each host type, each task assigned to the officer and in their reach:

| N at once | firm | fo_person (LEAD) | case |
|---|---|---|---|
| 5 | 5 x 200, 91 ms | 5 x 200 | 5 x 200 |
| 10 | 10 x 200, 153 ms | **10 x 500, 5.1 s** | **10 x 500, 5.1 s** |
| 20 | 20 x 200 | **20 x 500, 5.1 s** | **11 x 500**, 5.2 s |
| 40 | 40 x 200 | **40 x 500, 5.2 s** | **31 x 500**, 10.2 s |

* A second probe for the visibility edge cases: a lead whose owner is then deactivated, a prospect with no owner, and a client whose file owner is on no case team. Results are under "Visibility" below.

## Important

**I1. Every task change on a real host now waits on a second pool connection inside its transaction. At 10 concurrent changes they deadlock for 5 s and return 500.** Bug class: second pool connection inside a transaction (#3635's N1 class). This PR makes it worse.
* Where: `api/src/platform/tasks/service.ts:283`. `change()` calls `readable(s, id, tx)` inside `$transaction`. `readable` calls `hostsOf` at `:145`, which calls `this.deps.hosts.see(...)` at `:115` and never passes `tx`. The new hosts then query on the root client:
  * `api/src/front-office/tasks-host.ts:36-44`: `visibilityOf`, `foLead`, `foProspect`, `platformStaff`, `foPerson`.
  * `api/src/case-tasks-host.ts:30-53`: `caseScope`, `case`, `caseClient`.
* Before this PR, only the firm host was registered. It makes no query, so the path was harmless. Now edit, assign, complete, reopen and cancel on every `fo_person`, `case` and `case_client` task hold one connection and ask for 2 to 5 more. The table above shows the result: firm tasks stay at 200, real-host tasks fail from N=10 (pool max 10, 4 CPUs).
* On the N1 fix: it treats the symptom, not the root cause. It moves `zoneOf` out of the transaction, but the same class comes back through the hosts.
* The test proves less than it claims. TK8's "reviewer's measure" (`tests/check_tk4_task_hosts.ts:155`) edits only `{ type: "firm" }` tasks, so it cannot see this.
* Fix: give `TaskHost` the reader's client, as `(reader, refs, db)` with `db: PrismaClient | Tx`. Pass `tx` from `hostsOf`/`readable`, and have both hosts and `visibilityOf`/`caseScope` (which already take a `Reader`/`Tx`) query on it. The other route is to resolve the host before the transaction and re-check the version inside it, as the N1 fix does. Failing test first: TK8's 20-at-once title edit run on 20 `fo_person` tasks and 20 `case` tasks, all 200 in under 4 s.

## Nit
1. **The lead and prospect host gates on `view.own`/`view.all`, not on the read routes' `agent/prospect:show`.** `api/src/front-office/tasks-host.ts:17,34`. Bug class: key gate differs from the record's route. `GET leads/:id` and `GET prospects/:id` declare `@PermissionKeys("agent/prospect:show")` (`front-office/sales/routes.ts:86,110`); `@OwnOrAll` is metadata only. The finder (`front-office/find.ts:46`, its review m3) and the lead labeller (`sales/lead-notification-labels.ts:31`) both gate on `show`. Today nobody can reach the difference, because `platform_role_permission` is global and every seeded role holds all three keys. The row spec's literal wording ("canSee by view.own/view.all") explains the choice. Fix: require `agent/prospect:show`, and keep the view keys only as the rule's inputs, as `visibilityOf` already uses them.
2. **Two TK checks prove less than their names say.** Bug class: test proves nothing.
   * The TK8 check "who-may first, 403 before any zone is read" (`tests/check_tk4_task_hosts.ts:163`) would also pass with the old order. A firm task's zone resolves without a 422, and the old `decide` returned 403 too.
   * TK7 m1 (`:147`) checks EXECUTE only on `plat_task_assignee_in_firm()` and `plat_task_write()`, not on the new `plat_task_archive_once()` that the same REVOKE names.
   * Fix: add `plat_task_archive_once()` to the `has_function_privilege` query. For the 403 order, either drop the claim from the check's name or make `offices.zoneFor` throw for that call.
3. **The deactivated-owner rule has no test.** `api/src/front-office/tasks-host.ts:42,51`. The code is right: my probe made a lead owned by Officer Two, then deactivated them. The officer read the task as 404 before and 200 "Dee Sample · Lead L-…" after, as `leads.ts:116` does. But a mutation that drops `active.has(...)` passes TK4. Fix: one pass and fail pair in TK4.

## Pre-existing
* **The client read routes do not apply AG-7-88's scope.** `api/src/features/clients.ts:18-27` and `api/src/clients.ts:120-125` show every firm client to any `agent/case:show` holder. No code reads `agent/client:view.own`/`view.all` (AG-7-88 rules 2-3). So the `case_client` host (file owner, or a case in `caseScope`, keyed on `agent/case:view.*`) is narrower than the client page's own rule, which is the safe side. Neither one is exactly AG-7-88. That is for a later row (the client routes' AG-7-88 scope), not this PR.

## Visibility (focus 1): what I checked and found right
* **LEAD:** `visibilityOf` + `sees` with an inactive owner counted as Unassigned, the same as `leads.ts:109-118`. The person must be the lead's person, and the firm is applied on every read. Probe: deactivated owner gives Unassigned, seen by a `view.all` holder.
* **PROSPECT:** `vis.seesAll || owner === me`, the same as `prospects.ts:137-139`. Subject or primary contact only. Probe: a prospect with no owner is no host even for the Owner while "everyone sees all" is off, as `seer`.
* **Case:** `caseScopeWhere` plus `agent/case:show`, the same as the case search. Another firm's case is no host (TK6).
* **Client:** `firmScope`; `s.member && s.own`; then all, file owner, or a case in scope. Probe: a file owner on no team gets both the client and the case.
* No leak found beyond Nit 1's unreachable key gap.

## Migration (focus 2)
* **Additive:** eight new CHECKs, one trigger, and grants. No column, row or old rule changes. The ADD CONSTRAINTs validate existing rows. The service has always written rows that meet them, so this is safe on the demo.
* **Every service write against each new check:**
  * Title and category: `tidy` is JS `trim`, which removes U+00A0, U+3000 and U+FEFF. U+200B is refused by `HIDDEN`, and a title needs a letter (`HAS_WORD`).
  * Zone: the service's `ZONE_NAME` is a subset of the DB regex.
  * `completed_pair`: complete sets both fields; reopen clears both; cancel only runs from an open status.
  * `assigned_pair`: create, assign, take and reopen-with-inactive all set or clear assignee and who-assigned together.
  * `archived_closed`: excludes IN_PROGRESS correctly. The service does not archive yet.
  * `archive_once`: `readable` and Take's `updateMany` already filter `archivedAt: null`.
  * Question, not a finding: a future erase or anonymise pass, or any ON DELETE SET NULL, that updates an archived task will be refused by `plat_task_archive_once`. Name it where the erase row is written.
* **Hand-over (focus 3):** it follows p1's pattern at `20261130045200…/migration.sql:93-97`: GRANT CREATE, then SECURITY DEFINER with search_path pinned, then OWNER TO xr_wall_reader, then REVOKE CREATE. The REVOKE ALL FROM PUBLIC on the three functions leaves the triggers firing (TK4-TK6 write through them).

## N1 and Take it (focus 4)
* **N1 order:** a body-shape 422 comes first (parse, unchanged), then 404 or 403 from `readable` and the edit key, then `zoneOf`'s 422. That is right.
* **The version re-check (`row.version !== pre.row.version`):** it is needed only when the client sends a version newer than the pre-read and the row reaches it in between. Otherwise `change()`'s own check already gives 409. It is correct, and the zone is never computed from a stale row.
* **Take nit 1:** `activeStaff(tx, …)` runs inside the transaction, with `for share` and `holdsKey` on `tx`. Right.
* **Take nit 2:** the holder's repeat Take on an open task (OPEN or IN_PROGRESS) is 200, with no write and no audit line. Right.
* The N1 fix itself is right, but see I1: the same class remains through the hosts.

## Test soundness (focus 5)
* Pass and fail are present for TK4, TK5, TK6, TK7 m2/m3 and the TK8 Take check. "Client request" (TK4) and TK7 m1 have only one side.
* **Flake risk is low.** Lead and prospect numbers are random 5-digit values (about 1 in 10^4 chance of a clash per run). TK8 has a 4 s threshold, against about 230 ms measured.
* The test deletes a row from the global `platform_role_permission`, but only in its own scratch database.

## Questions (P-582: left-out work named)
1. Add AG-7-88 scope to the client read routes (the Pre-existing finding above): an X-row for the Lead.
2. Who makes the "Client request" task: no client privacy-request intake exists yet (the PR's own challenge). It needs a row.
3. Whether erase or anonymise may touch archived tasks (the `archive_once` note above).

## List to fix
1. I1: the task hosts read on `tx` (or the host is resolved before the transaction), with TK8's concurrency check run on `fo_person` and `case` tasks.

Important: I1 service.ts:283/145/115: task hosts query the root pool inside change()'s transaction; 10 concurrent edits on fo_person or case tasks deadlock 5 s and return 500
Fresh reviewer: Changes 66caad832d0ee6581aded136f33dcffa37fc04bf
