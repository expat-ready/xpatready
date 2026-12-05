# Review: R1.75 part p3 (PF-29e task hand-over on deactivation + CS-T1 Unassigned cases, Take it, case hand-over), round 1

PR #4745 · head `751ef1e826aae7c1646cb47675178d08619e5c98` · base `c2ed00c1e` (merge-base; origin/main has moved on, so the diff
read is `git diff c2ed00c1e..751ef1e82`, 13 files) · shape `screens/tk-tasks/shape-r175.md` row p3 · reviewer: fresh context,
no earlier round. Risky PR (permissions): every Important must be fixed or resolved with a one-line reason before Approve (REVIEW.md §5).

**2 Important, 3 Nit, 1 Pre-existing**

## What was run
* `check_tk5_task_handover.ts`: 12 passed, 0 failed (PostgreSQL :54329 started with `product/tools/cloud-setup.sh`).
* `check_cst1_queue.ts`: 14 passed, 0 failed.
* Mutation: removed `FOR UPDATE` from Take it (`case-queue.ts:59`) → CST1-3 fails (the lock claim holds).
* Mutation: removed both `c.firm_id = ${scope.firmId}` filters (`case-queue.ts:39`, `:59`) → **14 passed, 0 failed** (finding 2).
* Repro script (scratchpad only, not committed): two `Team.handOver` calls at once for the same person (`from: user-O`, one
  `to: user-T`, one `to: user-R`) on one open case → both answer `moved: 1`; the case ends with **two active officers**
  (`user-R`, `user-T`) and two "handed from Case officer to …" audit lines. Same result on 3 of 3 runs (finding 1).

## Earlier review points (checked, they hold)
* Set-based writes: tasks `updateMany` (only padded rows one by one, `handover.ts:67-68`); cases `updateMany` + `createMany`
  (`team.ts:137-139`); audit one line per row through AuditPort. Holds.
* Take it refused 403 `NOT_AN_OFFICER` for staff the Sample team cannot hold (`case-queue.ts:75-76`, CST1-4). Holds.
* Queue route key `agent/case:show`, edit-or-assign in the service (`case-queue.ts:32`), CST1-2 checks every edit/assign role
  holds show. Holds.
* Hand-over over HTTP: preview, 403 and 400 through the route (CST1-5); the move itself is called on the service. Acceptable.

## Lock order and atomicity (checked, no finding)
Deactivation: firm row `FOR NO KEY UPDATE` → leaver row (update) → receiver `FOR SHARE` → leaver's open tasks `FOR UPDATE`
(ordered). Task changes take task row → assignee `FOR SHARE`; the only way they meet the leaver's row is assigning to the leaver,
which waits and is then refused (leaver deactivated); the task scan does not match that task, so no cycle. Staff changes on the
receiver serialise on the firm row; a receiver's sign-in waits on the share lock and holds nothing the deactivation needs.
TK5-6 proves a failure on the third audit line rolls back the moves and the deactivation. Take it locks the case row and then
re-reads the team in a new statement (correct). Hand-over locks cases `order by c.id` (no deadlock between two hand-overs) — but see 1.

## Findings

### 1. Important — `team.ts:129-141`: two hand-overs at once double-assign a case (bug class: stale read after lock, race)
The case set is chosen and locked in one statement (`select … where exists (officer row of from) … for update`). The case row
is only locked, never updated, by the first hand-over, so when the second one gets the lock PostgreSQL does not re-check its
`exists` (no EvalPlanQual on an unmodified row): it keeps the case from its old snapshot. Its `updateMany` (new statement) then
ends nothing, `createMany` still adds its `to`, and it writes "handed from <from> to <to>" and counts the case in `moved`.
Repro above: case left with two officers, two hand-over lines, both answers `moved: 1`. Same with an `endOfficer` (which takes
no case lock) committing between the lock and the `updateMany`. `expected` does not catch it (both previews saw the same count).
The comment at `team.ts:111-114` ("the cases are locked first, so … a team change waits") claims this cannot happen.
**Fix (root cause):** after the lock, take the moved set from the rows actually ended, e.g.
`update case_team_member set ended_at … where case_id = any($locked) and user_id = $from and role = 'OFFICER' and ended_at is null returning case_id, workspace_id`,
and create/audit/count only those (and check `expected` against that count). Add a CST1-5 line: two hand-overs of the same
person at once → one moves, the other moves 0 (or 409 with `expected`), one officer per case.

### 2. Important — `tests/check_cst1_queue.ts:91-132` (claim at `tests/check_csw3_firm_scope.ts:296-299`): firm isolation of the queue and Take it is not tested (bug class: test proves nothing)
The CS-W3 (firm walls census) allow-list entry for `case-queue.ts` says "another firm's or a hidden case is never named:
check_cst1_queue.ts CST1-4", but CST1-4's 404 uses a random UUID, and no test seeds a case of `sample-solo` or a case outside a
`view.own` reader's scope. Deleting both firm filters leaves all 14 checks green (mutation above). The code itself is right
today (`case-queue.ts:39`, `:59`; the row policies are a second fence in the deployed app), but on a permissions PR the wall
must have a check that fails without it.
**Fix:** in CST1-1 seed an open, officer-less `sample-solo` case and assert it is not listed (and not in `total`); in CST1-4
Take it on that case → 404 with no officer row; optionally a `view.own`-only reader whose queue omits a case they cannot see.

### 3. Nit — `case-queue.ts:62`: Take it reads the caller's own row without a share lock (bug class: missing lock)
Tasks' Take it holds the person's row `FOR SHARE` to the end (`platform/tasks/service.ts:304`, #3635 round-6 nit 1); here a
deactivation committing between this read and the insert leaves a deactivated person as case officer. Fix: `select … for share`
on `platform_staff` (after the case lock, as tasks do).

### 4. Nit — `team.ts:26`: `expected` is optional, so the move runs with no preview (bug class: weak contract)
The shape says "a preview count first". Fine for an API-only part if p5's dialog always sends it; otherwise make `expected`
required on a move (`preview` absent).

### 5. Nit — `screens/tk-tasks/pr-p3-body.md`: stale numbers (bug class: stale record)
"check_cst1_queue.ts: 10 passed" (it is 14 now) and "Size: 11 files, +539 / −10" (13 files, +643 / −13). Refresh before the
Lead opens the PR.

### 6. Pre-existing — `api/src/case-tasks-host.ts:53`: the Unassigned-cases badge count gates on `agent/case:show`, the queue on `:edit` or `:assign` (bug class: gate mismatch)
The badge comment says the queue "lists the same set", but a reader with show only (Read-only, if their role holds show) gets a
non-zero count for a list that answers 403. Not this diff's code (p2); log for p4, which draws the tab "only for its keys".

## Done-when lines (shape p3)
| Line | Test | Holds |
|---|---|---|
| 5 open + 2 done to B → 5 move, 2 keep | TK5-2 | yes |
| "unassign" → 5 Unassigned | TK5-3 | yes |
| suspended / other-firm target refused | TK5-4 | yes (no-task-keys receiver untested; not a shape line) |
| a failure midway moves none | TK5-6 | yes |
| no officer in queue; officer but no reviewer not | CST1-1 | yes |
| second Take it names the first | CST1-3 | yes (mutation-checked) |
| Take it for someone else refused | CST1-4 | yes (no body read) |
| hand-over moves only open cases | CST1-5 | yes; but concurrent hand-overs break it (1) |

## Journey score
Not applicable: API only, no screen (the journey j_75 walks in p5). The journey-test skill's "data underneath" and "break it"
steps were done instead (tests read the rows and audit lines; break-it = the mutations and the concurrency repro above).

## Questions (left-out work, REVIEW.md §1)
* FO-12b line of PF-29e (a recipe's deactivated assignee makes an Unassigned task) is out, named in the PR: needs its row.
* No notice to the receiver of handed-over tasks or cases: named in the PR; confirm with the Lead it is not a BR-13 gap.

**Verdict: Block** — fix 1 and 2 (both with a failing test first), then round 2 on `git diff 751ef1e82..HEAD`.

Reviewer: Changes 751ef1e826aae7c1646cb47675178d08619e5c98
