Title: runtime: R1.75 AG11-DEACT — no notice to a deactivated or suspended person; automation tasks for one go Unassigned

No migration; no shared contract changed (`ports/notifications.ts` untouched: the port's `notify` keeps `Promise<void>`; the adapter's new `send` returns a `NotifyOutcome` (break M1)).

## Explainer
What changed: a notice, a deadline reminder or an automation's task never reaches a person who is deactivated or suspended. A notice for one is skipped and the skip is recorded (an info log line `notification_skipped` with the reason and the kind, no ids). A task an automation makes for one is created Unassigned, so it shows in the Unassigned list and the badge and nobody gets a "task given to you" notice. A role target such as "the Owner" is read when the send runs, so it reaches whoever holds the role now.
Why: R1.75 (staff off-boarding), row AG11-DEACT (S3 batch 4; AG-11-45, AG-11-46). PF-29e already moves a leaver's open tasks at deactivation, but nothing checked later sends or creates.
What could break: (1) every module's in-app notice now reads the recipient's status once more in its transaction (one indexed read per notice). (2) A person-facing task create still refuses an inactive assignee with 422 (BR-19); only the opt-in `automation` path unassigns, and nothing calls it yet (AG13-DATEDTASK will). (3) A recipient not on the firm's staff list at all still falls to the preference adapter as before (nothing written, no skip line), so the shared NotificationPort contract is unchanged.

## What and why
Row AG11-DEACT (R1.75 staff off-boarding; GJ13: IJ-1, IJ-2 merged, IJ-3 waits on SELECT-FOLDER-EXACT; this row waits on nothing). It also covers AG1-LEAVER's AG-1-47 automation clause (BACKLOG amendment, batch 4).
* `api/src/platform/notifications/store.ts`: `PrismaNotificationPort.notify` reads the recipient in the firm (`firmScope`) inside the caller's transaction; DEACTIVATED or SUSPENDED → nothing written, `notification_skipped` {reason, kind} logged at info (not a failure); `send` (which `notify` calls) returns `{ sent: false, skipped }`, otherwise as before and `{ sent: true }` (or `not_allowed` when the preference is off). New `currentHolders(db, firmId, role)`: the firm's ACTIVE staff with an open grant of the role, read when called.
* `api/src/platform/tasks/service.ts`: `create(s, body, key, { automation: true })` makes the task Unassigned (no assignee, no `assignedBy`, no notice) when the named assignee is deactivated or suspended (share-locked read, as `activeStaff`). A suspended person keeps their open work and seat (nothing else changes).
* `api/src/platform/MODULE.rows/AG11-DEACT.md`: the row's entry points and test (P-712). Card unchanged otherwise.

Not R1.75's last PR (IJ-3 and AG1-LEAVER remain), so no `Completes:` line.

## Plan
1. The skip in the notification adapter and the role resolver (done). 2. The automation create path (done). 3. `tests/check_ag11_deact.ts`, a pass and a fail per Done when line (done, 13/13). 4. Mutations (below). 5. Reviewer and breaker (permissions) on the exact head.

## Done when; stop after 3 tries
`tests/check_ag11_deact.ts`, each with a pass and a fail:
* D1: a reminder for a deactivated officer writes nothing and records "skipped: deactivated" (pass); the record holds no id (fail case).
* D2: the same for a suspended one (pass); reinstated, the same person gets the next one: read at send time (fail case).
* D3: an automation task for a suspended (and a deactivated) assignee is created Unassigned, listed in `GET /api/platform/tasks/unassigned` and counted in `GET /api/platform/tasks/badge`, no notice (pass); a person choosing a suspended assignee still gets 422, and an active assignee is still assigned and told (fail cases).
* D4: a role target "Owner" after the Owner changes reaches the new Owner (pass); the former Owner, and a deactivated Owner, are not holders (fail cases).
* D5: an active officer still gets theirs, no skip recorded (pass); nothing written for the inactive people across the run (fail case).
Plus the breaker run (permissions).

Mutation: store.ts status check removed -> D1 pass and D2 pass fail (exit 1)
Mutation: tasks/service.ts automation does not unassign -> D3 fails (the create is refused 422; exit 1)
Mutation: store.ts currentHolders without the ACTIVE filter -> D4 "a deactivated Owner is not resolved" fails (exit 1)
Mutation: store.ts the skip line carries the staff id -> D1 "the skip line names no staff or item id" fails (exit 1)

## Checks
* `tests/check_ag11_deact.ts`: 13 passed, 0 failed (exit 0).
* `run-suites.sh --changed origin/main..HEAD` chose 862 suites (in effect ALL: `store.ts` is behind every notice); per `/next` §4 only the suites that import the touched files ran here, the PR's check runs the rest. Each exit 0: check_csnt1_timeline 36/0, check_fo7s3n_trust_request_label 17/0, check_pf18n2_lead_notices 32/0, check_pf18n_notifications 34/0, check_pf18np_port 11/0 (the shared contract), check_pf19mi_inbound 147/0, check_pff3_guardduty 58/0, check_pff3_quarantine_notice 23/0, check_pff3_scanner_down 27/0, check_r160_deposit_catch_up 56/0, check_tk1_tasks 42/0, check_tk3_task_queues 32/0, check_tk5_task_handover 12/0.
* `npm run typecheck`: PASS, no new type errors (15 known, 0 fixed).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* Walk at 1440 px: none (no screen changes; API only).

Duplicate check: searched BACKLOG*.md, open PRs and remote branches naming AG11-DEACT or "deactivated" (found #6564, IJ-3, a different row: x-actor and case-work lock-out), `main`'s code (`grep DEACTIVATED|SUSPENDED` in notifications and task create: none); none.
Docs read: none (no new library API).

On the demo: nothing visible changes at :4400; a deactivated person simply gets no new notices.
Cost: US$0 (no live AI). Context share: about 30%.
Rules settled: AG-11-45, AG-11-46 (row text); decisions P-967. Mine (said here): the skip is recorded as a log line, not a table row, because the row allows no migration.

## Questions
Question for the tech lead: `case-deadlines/reminders.ts` still returns the number of recipients, not of notices written (a skipped person is counted). It is outside this row's touch list; recommend a one-line follow-up there (count `sent`), or fold it into AG11-MINDER / AG13-DATEDTASK, which touch that file.

## Reviews
* Round 1 at 7c9e20ca6a: reviewer Approve (0 Important; N1 test labels, N2 a repeated locked read; P1 pre-existing reminders count); breaker (permissions) Changes, M1 Major: the adapter's `notify` returned `Promise<NotifyOutcome>` against the port's `Promise<void>` (TS2416, 12 new type errors). Fixed: N1, N2 in c882987166; M1 in 4453011ed9 (`notify` back to `Promise<void>`, new `send`). Everything else the breaker tried held (another firm's staff reveal nothing, no ids in the log, the race is held by the share lock, repeats by key, assign/take still refuse, no HTTP way to set `automation`).
* Round 2 at 4453011ed9: reviewer Approve (diff-only; 0 new findings).
* After it, records-only pushes (the review files, this body, moved to product/qa/reviews/ for the opener): the reviewer's confirmation of the final head counts as round 3 (REVIEW.md §6), so it waits on `Lead allows round 3:`.
* Files: product/qa/reviews/AG11-DEACT-review.md, product/qa/reviews/AG11-DEACT-break.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTUsQaNHxjFvFkVjoZ
