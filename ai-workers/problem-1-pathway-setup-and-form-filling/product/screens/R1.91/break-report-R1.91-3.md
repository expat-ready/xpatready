# R1.91-3 break report: billing emails on every plan change and cancel (PF-16 part 2), PR #5041, commit ea5133afdc421913aeec62c82024df3cc80870b1

Breaker, money. Scope: `git diff origin/main...ea5133afdc`. No screen; attacked through `PlanChanges` and the plan-change routes, `BillingEvents.refresh` (the Stripe webhook refresh) and `BillingEmails.sweep`/`sendFor`. Paths are from `prototype/studio`.
- Scratch databases on 127.0.0.1:54329 only (`xr_studio_brk913_<pid>`, dropped afterwards). Fake Stripe (`fakeBilling`, `fakePlanChange`, the check's recorded portal), fake mail, fake clock. No live Stripe or model call. Port 4400 not used.
- The PR's check `tests/check_pf16_billing_emails.ts`: **31 passed, 0 failed**. The Stripe test-mode portal line was skipped by name.
- Probes: a scratch copy of the check's setup followed by attacks A1-A14 (`scratchpad/attack.mts`). Each run copied it to `tests/` as a temporary file and deleted it straight after.
- Note: during this session another lane pushed `82954ac76f` (review round 1 fixes) to the same branch. Runs 1-4 were on ea5133afdc. Run 5 ran on 82954ac and showed the same results for A1, A2, A10 and A14; that commit fixes nothing below except m3.

## Findings

**M1 Major: a cancel that was undone before the sweep still gets "Your subscription is cancelled".** (`api/src/platform/billing/emails/billing-emails.ts:76-83`, `:135`; `webhook.ts:164-171`)
Steps (A1): `billing.subs` cancel on → `refresh` (writes `cancel_set`) → cancel off → `refresh` (writes `cancel_undone`) → `sweep()`.
Expected: no cancellation email, because the subscription renews as normal.
Actual: `{"lines":"cancel_set,cancel_undone","r":{"emailed":1},"emails":3,"subj":"Your ExpatReady subscription is cancelled from 19 Dec 2026","stillCancelling":false}`. The Owner, the Admin and the billing address are each told the firm is cancelled and to "Undo the cancel", after they already undid it.
Why it happens: a portal cancel reaches email only through the 5-minute sweep, and `pending()` sends every unsent source line without checking that it is still current. Undoing within 5 minutes is the normal "oops" path.

**M2 Major: yearly → monthly on another plan sends no yearly-to-monthly notice (SA-4-91) and never says billing turns monthly.** (`plan-change/service.ts` `atRenewal`: only `samePlan` writes `platform.plan.period_booked`; `billing-emails.ts:49`, `:130-133`; `words.ts:50-55`)
Steps (A14): subscription yearly Team (`price_teamYear`, 200 days left) → the Owner confirms `pf16e-lite`, `month`.
Expected: the SA-4-91 notice ("changes from yearly to monthly billing on …, no refund for the current year"), or a lower-plan email that names the change to monthly billing.
Actual: kind `renewal`, three `platform.billing.lower_plan_booked` emails: "move to Lite (Sample) is booked. It starts on 22 Jun 2027 … no refund for the current period". The words "monthly" and "year" do not appear. `book()` has no period, and its line carries none.

**m1 Minor: set → undone → set before one sweep sends two cancellation emails for one cancel.** (same root cause as M1)
Steps (A2): cancel on, refresh; off, refresh; on, refresh; then `sweep()`.
Actual: `r.emailed: 2`, 6 emails, each address twice, with the same subject and date.
Expected: one email per cancel the firm ends up with.

**m2 Minor: a booked move withdrawn before its failed email is retried still sends "Your move … is booked".** (`billing-emails.ts:76-83`)
Steps (A10): `failFor = owner`, the Owner confirms `pf16e-lite` (renewal). The Admin and the billing address are emailed; the Owner's send fails. The Owner withdraws the booking, then `sweep()` runs.
Actual: the Owner gets "Your move to Lite (Sample) is booked for 19 Dec 2026" while `open` bookings = 0.
Expected: a withdrawn booking sends nothing more.

**m3 Minor: the newest cancel line is read by `at`, which is when the transaction started.** (`webhook.ts:167` at ea5133afdc; review Nit 1)
Reproduced by reading the code only, not by a probe. A refresh that began before a second one, but got the `plat_billing` lock after it, writes an older `at` than the line it waited for. Under set → undo → set, that can lose the second cancel line and its email. **Fixed in 82954ac** (ordered by `seq`).

**m4 Minor: the cancellation date is the period end, not Stripe's `cancel_at`.** (`stripe.ts:54-55`, `webhook.ts:169`; review Nit 2)
Steps (A4): the recorded subscription has `cancel_at` = now + 60 days and `current_period_end` = 2030-03-17.
Actual: the adapter gives `cancelAtPeriodEnd: true` and `periodEnd: 2030-03-17`. `BillingSubscription` has no `cancelAt` field (`portKeys` in the run lists none), so the email would say "keeps full use until 17 Mar 2030".
Only a dashboard or API cancel by date reaches this; the portal is set to `at_period_end`.

**m5 Minor: the emails tell Admins to do things only the Owner can do.** (`words.ts:54`, `:58`, `:62`)
Admins are recipients (SA4-D33). The emails tell them "You can withdraw the move on your billing page" and "Undo the cancel … choose Manage plan and billing". As an Admin (A12), `change-plan/withdraw`, `change-plan/preview` and `billing/portal` all return **403**.

**m6 Minor: a firm's emails that keep failing for 7 days drop out of the window without an alert.** (`billing-emails.ts:184-185`)
The job discards `sweep()`'s `failed` count. There is one `billing_email_failed` log line per attempt and no `currentAlerts().raise(...)`, so lost emails can only be found by reading the logs.

**m7 Minor: the check leaves its scratch database behind on every run.** (`tests/check_pf16_billing_emails.ts:327`)
Each run ends with "dropdb: … being accessed by other users (2 other sessions)". Twelve orphan `xr_studio_pf16e_*` databases from other runs were still on :54329 when I finished. The Nest app's `Db` pool, or the feature's pool, is never disconnected before `dropdb`.

## What held

- **Concurrent sends (A5):** a pending change with 3 × `sendFor` and 2 × `sweep()` at once gave 3 emails (one per recipient) and 1 `email_sent` line. The re-check under the lock holds, and `Messages.send` takes the key once under `msg_outbox:<firm>:<key>`, so the real path is idempotent too.
- **Replayed and out-of-order cancel events:** `refresh` reads Stripe's live state under the per-firm lock. 5 concurrent refreshes of one cancel gave 1 line and 1 email (A3); a repeat of the same state gave none (the check).
- **Retry after a partial failure:** only the missing recipient is sent, and the line is recorded once (the check). A suppressed address (`MessageRefused`) is final and does not hold back the others.
- **Recipients (A6):** the Case Officer was not emailed. An Admin set to DEACTIVATED or SUSPENDED was not emailed (A6b). The billing address is deduplicated against staff addresses.
- **Plan change stands when mail fails:** with mail that throws after 3 s per recipient (A7), the change returned 200, the plan was `team`, and only the response was later. In production `MessagesMail.send` only writes the outbox row and queues a job (`messages.ts:200-207`), so SES latency never reaches the request.
- **Walls:** the sweep sends each firm inside its own `withFirm`, and the request path uses `s.firmId`. `sendFor(FIRM)` called inside another firm's scope (A9) did send, because the scratch role is superuser with BYPASSRLS (`t|t`). Neither caller can pass another firm's id, so I record this as held by construction, not proven.
- **Non-Owner:** the Admin's `change-plan`, `preview`, `withdraw` and `portal` all return 403, with no line and no email (A12 and the check). No other route reaches `bookings.book`.
- **Words:** the amount (CAD 50.00 on the raise), the plan names, no refund promise (SA-4-49), and the booking date taken from the trigger-set `effective_at`, shown on the firm's calendar.

**Verdict: Changes on ea5133afdc421913aeec62c82024df3cc80870b1.** Fix M1 and M2 (and m1/m2 with M1: check at send time that the source line is still current). 82954ac76f fixes only m3.
