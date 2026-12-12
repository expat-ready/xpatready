# Review: AG11-DEACT (R1.75, focus area) — round 1

Commit reviewed: `7c9e20ca6a6178914bf4b81a27d2babab6e5c270` on `claude/serene-tesla-nx953s`, against `origin/main` (`git diff origin/main...7c9e20ca6a`).
The change is API-only (no screen), so the screen-review and journey-test skills do not apply and no journey score is given.
This review follows root `REVIEW.md`: round 1, full diff.

**0 Important, 2 Nit, 1 Pre-existing**

## What I ran
All runs were from `ai-workers/problem-1-pathway-setup-and-form-filling/prototype` with `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/<t>.ts`, against postgres on 127.0.0.1:54329:
* `check_ag11_deact.ts`: **13 passed, 0 failed**
* `check_pf18n_notifications.ts`: **34 passed, 0 failed** (no regression; the port contract still passes with random ids, design choice 2)
* `check_tk5_task_handover.ts`: **12 passed, 0 failed** (the `audit_write_failed` lines come from TK5-6's deliberate failure)

## The Done when lines, one by one
| Line | Proved by | Fails without the change? |
|---|---|---|
| A reminder for a deactivated officer sends nothing and records "skipped: deactivated" | D1 pass and D1 fail (no id in the log line) | Yes. Before the change, `notify` returned nothing and logged nothing, so the checks on `r1.skipped` and the `notification_skipped` line fail |
| The same for a suspended officer | D2 pass. D2 fail: once reinstated, the person gets the next one (status read when the send runs) | Yes, same reason |
| An automation task for a suspended assignee is created unassigned and appears in Unassigned | D3: checked through the routes (Unassigned list and home badge), the database row (assignee and assigned_by empty) and the spy (no notice). Also checked for a deactivated assignee, that BR-19's 422 still applies to a person choosing the assignee, and that an active assignee is still assigned and told | Yes. Without `opts.automation`, `activeStaff` refuses with 422, so the test errors and counts a failure |
| A role target "Owner" after the Owner changes reaches the new Owner | D4 pass. D4 fail twice: the former Owner gets nothing, and a deactivated Owner does not count as a holder | Yes. `currentHolders` does not exist before the change |
| An active person still gets theirs | D5 pass and D5 fail | It is a guard against over-blocking, so it passes with or without the change, as intended |

## The design choices
1. **The skip is an info log line `notification_skipped` {reason, kind}.** Accepted. The row allows no migration. The line holds no id: `store.ts:28` sends only reason and kind, and D1 fail checks this.
2. **A person not on the firm's staff list falls through to the preference check.** Accepted. That check's `holderOf` (`settings/notifications/prefs.ts:15`) already returns null for anyone not active in this firm, so nothing is written, as before. This keeps the shared port contract test (random ids) passing.
3. **Automation is opt-in through `create(..., { automation: true })`.** Accepted. BR-19's 422 for a person choosing an assignee stays (D3 fail proves it). The idempotency hash is taken from the original body (`service.ts:262`), so the in-transaction change to `b.assigneeStaffId` (`service.ts:276`) does not affect replays. `inactive` takes a share lock on the staff row, as `activeStaff` does, so the status cannot change before the insert commits. No production caller uses the flag yet (see Questions).
4. **`currentHolders` is a new helper and existing callers are untouched.** Accepted. The callers I checked (`scan-job.ts:269`, `to-move-reminder.ts:80`, `connections.ts:275`) already read owners when the job runs. Any inactive holder they pass is now stopped by the port's check.
5. **`reminders.ts` still returns the number of recipients.** This is outside the touch list. It was already wrong before this PR, because a send refused by the preference check was counted too. It is logged as Pre-existing P1.

## Findings
**N1 — Nit (test names a path it does not run).** `studio/tests/check_ag11_deact.ts:72-79`: D1 and D2 are labelled "a deadline reminder" and the row says "a reminder job", but the test calls `PrismaNotificationPort.notify` directly, not `CaseDeadlineJobs.runReminder`. The claim still holds by composition: `reminders.ts:216-226` (`recipients`) does not filter by status, so the job does reach the port; and pf18n DW6 shows the app's port is `PrismaNotificationPort`. Fix: rename D1 and D2 to "the notification port, as the reminder job calls it", or drive one case through `runReminder`.

**N2 — Nit (duplicate locked read).** `studio/api/src/platform/tasks/service.ts:195-198` repeats the share-locked `select status` from `activeStaff` (`:188-189`). On an automation create the same row is read twice. Fix: have one helper return the status and branch on it.

**P1 — Pre-existing (count reports recipients, not sends).** `studio/api/src/case-deadlines/reminders.ts:204` and `:226` return `staff.length`, documented as "how many people were told". People refused by the preference check were already counted before this PR; people skipped as deactivated or suspended are now counted too. Fix in a later row: sum `NotifyOutcome.sent`. (Design choice 5: outside the touch list.)

## Questions (left-out work, P-582)
* No production caller passes `{ automation: true }` or uses `currentHolders` yet. AG13-DATEDTASK is named as the first caller. The Lead should confirm that row lists both as dependencies, so AG-11-46 does not stay only a test until then.
* `told()` sends nothing when there is no assignee, so there is no Unassigned alert to managers. The row asks for none ("no alert email"), so this is noted, not raised.
* `MODULE.rows/AG11-DEACT.md` is outside the row's touch list. It is the module's entry-point convention and belongs to this row (rule 12: stage paths by name, every file in the diff belongs to the row).

Not risky under REVIEW.md §5 (no money, permissions, schema, migration, CI or merge rules).

Reviewer: Approve 7c9e20ca6a6178914bf4b81a27d2babab6e5c270

---

# Round 2 (diff only, P-277): `git diff 7c9e20ca6a..4453011ed9`

Commit reviewed: `4453011ed9c06eea94d8408597237fa44270f807`. I read only the diff since round 1 (c882987166 and 4453011ed9). Nothing outside it is raised.

**0 Important, 0 Nit, 0 Pre-existing** (no new findings)

## What I ran on 4453011ed9
* `npm run typecheck` in studio: `PASS no new type errors (15 known, 0 fixed)` (api has 15 known errors, web has 0)
* `check_ag11_deact.ts` 13/0, `check_pf18n_notifications.ts` 34/0, `check_pf18np_port.ts` 11/0, `check_tk5_task_handover.ts` 12/0

## Round-1 findings and the breaker's finding
* **N1 (test names a path it does not run): fixed.** D1 and D2 now say they test the notice through the port the reminder job calls. A comment points to pf18n DW6 and to `recipients` not filtering by status.
* **N2 (duplicate locked read): partly fixed, and it stays a Nit.** The duplicated SQL is now the single `statusOf` helper, used by both `activeStaff` and `inactive`. On an automation create with an active assignee, though, `inactive` and then `activeStaff` still each call `statusOf`, so the same row is read twice. That makes the comment "one read for both checks" (`tasks/service.ts`, `statusOf`) inaccurate. It is harmless: both reads are share-locked in the same transaction. This is not a new finding.
* **Breaker M1 (TS2416: `notify` returning `Promise<NotifyOutcome>` against the port's `Promise<void>`): fixed at the root cause.** `notify` returns `Promise<void>` again and delegates to the new `send`, which returns the outcome. The port contract is unchanged, the test uses `send`, and the spy now awaits instead of returning. The type check is back to the known baseline. **Reviewer miss:** round 1 wrongly judged this return-type change "TS-compatible" and did not run the type check. In future rounds I run `npm run typecheck` on any change to a port signature.
* The MODULE.rows line now names `send`. Correct.

P1 (Pre-existing) and the Questions from round 1 stand as written.

Reviewer: Approve 4453011ed9c06eea94d8408597237fa44270f807
