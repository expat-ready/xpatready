# AG11-DEACT (R1.75, permissions change): break report

- **Tested:** commit `7c9e20ca6a6178914bf4b81a27d2babab6e5c270` on `claude/serene-tesla-nx953s` (diff `origin/main...7c9e20ca6a`: `platform/notifications/store.ts`, `platform/tasks/service.ts`, `tests/check_ag11_deact.ts`, the MODULE row). API only, no screen.
- **How:** the four named suites, the port contract suite, `npm run typecheck` (the CI "types" job), and a scratch attack script (`xr_studio_ag11atk_<pid>` on 127.0.0.1:54329, dropped afterwards; never :4400).
- **Verdict: Changes.** The behaviour holds on every angle tried. The PR fails the type check that CI runs, so it cannot merge as it is.

## Findings

### M1 (Major): the new `NotifyOutcome` return type breaks the port contract, and the CI type check fails with 12 new errors
- **What I did:** `cd prototype/studio && npm run typecheck`.
- **Expected:** no new errors. `PrismaNotificationPort` still `implements NotificationPort`.
- **Actual:** `FAIL 12 new type error(s) (not in typecheck-known.txt)`:
  - `api/src/platform/notifications/store.ts(36): TS2416 Property 'notify' in type 'PrismaNotificationPort' is not assignable to the same property in base type 'NotificationPort<TransactionClient>'`. The method now returns `Promise<NotifyOutcome>`, but `ports/notifications.ts:70` declares `Promise<void>`. Only a bare `void` return lets any value through. `Promise<void>` does not accept `Promise<{sent…}>`.
  - Knock-on errors in callers that type the adapter as the port: `tests/check_pf18h_home_browser.ts:93`, `check_pf18n2_lead_notices.ts:73,217,219`, `check_pf18n_notifications.ts:154`, `check_pff3_guardduty.ts:141`, `check_pff3_quarantine_notice.ts:86`, `check_pff3_scanner_down.ts:82`, `check_pl18_home_today_browser.ts:134`.
  - The new suite has errors of its own: `tests/check_ag11_deact.ts:87,93 TS2345 '"case-milestone-deadline"' is not assignable to '"case-stage-deadline"'`. At `:72`, `tell`'s default `kind = NOTIFICATION_KIND.CASE_STAGE_DEADLINE` narrows the parameter to one literal.
- **Why it matters:** the `ci` "types" job (`.github/workflows/ci.yml:35`, `product/tools/typecheck.mjs`) fails, so the PR cannot merge by itself. The shared port and its fake (`ports/notifications.ts:82`) still promise `void`, while the real adapter promises an outcome, so the contract and the adapter no longer agree.
- **Note:** tsx strips types, so every runtime suite still passes (see Held). Only the type check catches this.

No Blocker and no Minor findings.

## What held (each tried, with the result)
| # | Attempt | Result |
|---|---|---|
| 1 | Suites: `check_ag11_deact` / `check_pf18n_notifications` / `check_tk1_tasks` / `check_tk5_task_handover` / `check_pf18np_port` (runs `ports/contracts/notification-port.contract.ts`) | 13/0 · 34/0 · 42/0 · 12/0 · 11/0 (pass/fail) |
| 2 | notify, from firm A's scope, to firm B's **deactivated** staff, B's **active** staff and an unknown id | All three gave `{sent:false, skipped:"not_allowed"}` with 0 rows. Same answer for all three, so a status in another firm is not revealed (`store.ts:45` is firm-scoped) |
| 3 | notify with an UPPER-CASE id (deactivated / active) | `deactivated` skip / `sent:true` (the id is lowercased at `store.ts:42`) |
| 4 | Same transaction: `update status='DEACTIVATED'`, then notify | Skipped, 0 rows (the read uses the send's `tx`). Suspend then reinstate in one transaction, then notify: `sent:true` |
| 5 | Log line contents | `{"level":"info","event":"notification_skipped","reason":"deactivated","kind":"case-stage-deadline"}`. A UUID search over every skip line found 0 matches: no staff, item or firm id |
| 6 | `currentHolders`: upper-case firm id; firm B asked from A's scope; a grant row in firm B for a firm A person | Same holders as lower case; `[]`; the insert was refused by FK `platform_role_grant_firm_id_staff_id_fkey`, so no cross-firm holder is possible. Ended grant and deactivated holder were already covered by D4 |
| 7 | Automation create, upper-case id of a suspended person | Created Unassigned (`inactive()` casts `::uuid`) |
| 8 | Automation create for firm B's deactivated staff, B's active staff and an unknown id | All gave 422 "Choose a member of your firm.", the same text as an unknown id. No leak, and nothing was made Unassigned for another firm's id |
| 9 | Person-facing create (no opts) for the firm's own deactivated person; for firm B's | 422 "This person is not active" / 422 "Choose a member of your firm." BR-19 (never assign to a suspended or deactivated person) is kept |
| 10 | Notices sent during 7–9 | The spy saw none: no `TASK_ASSIGNED` to anyone |
| 11 | Idempotency-Key: automation first (made Unassigned) → person reinstated → repeat with the same key; then repeat person-facing with the same key | Both repeats returned the original task, Unassigned and marked REPEATED. The repeat check runs before `inactive()` (`service.ts:262–274`) |
| 12 | Idempotency-Key: person-facing 422 first, then automation with the same key | The 422 stored nothing, so the automation call is a first request and makes the task Unassigned. No key-reuse confusion |
| 13 | Race: a separate connection holds an uncommitted `update … DEACTIVATED`; automation create starts; the update commits 500 ms later | The create waited on the row lock (`for share`, `service.ts:196`), then saw DEACTIVATED and made the task Unassigned. `inactive()` and `activeStaff()` run in one transaction under a held share lock, so the status cannot change between them |
| 14 | `assign()` to a suspended person; `take()` by a suspended person | Both 422 "This person is not active" (`activeStaff`, unchanged) |
| 15 | Can HTTP reach `{automation:true}`? | No. The only route call is `tasks/routes.ts:36` `this.tasks.create(staffOf(r), b, key)`, with no fourth argument. The other caller, `demo-bookings.ts:86`, assigns to the caller themselves |
| 16 | Audit for an automation task made Unassigned | One `plat.task.create` row is written, as for any create |
| 17 | Status enum for a value not handled | `PlatformStaffStatus` has only ACTIVE, SUSPENDED and DEACTIVATED (`prisma/schema/platform.prisma:37`), so `store.ts:47`'s "else deactivated" cannot mislabel a status |

## Notes (not findings)
- notify's status read (`store.ts:45`) takes no lock. A deactivation that commits after the read but before the send commits leaves one notice, and the send then counts as "before deactivation". This matches the earlier "same transaction is seen" rule and is not a defect.
- Each send now does one more staff read than before (status, then the preference adapter's holder read). Not measured against a budget, because the row names none.
