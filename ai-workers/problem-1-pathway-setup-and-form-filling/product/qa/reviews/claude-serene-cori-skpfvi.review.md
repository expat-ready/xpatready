# Review: claude/serene-cori-skpfvi (PF-118 part 2, R1.118 platform analytics; QA-871 Internal (Sample) plan)

Round 1, full review. Code reviewed at 80defb43ed; the head is f4a57e68b9004d7174dce2b30afd12ce5836341c, which adds only the PR body.
Read with root `REVIEW.md` and `product/rules/review-judgement-rules.md`. **Risky PR** (REVIEW.md §5: schema and migration), so each Important must be fixed, or resolved with a one-line reason, before Approve.

**3 Important, 3 Nit, 1 Pre-existing**

## Evidence run
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf118_snapshot.ts` (Postgres 127.0.0.1:54329, scratch DB): **33 passed, 0 failed**, exit 0.
* Read: the full diff `origin/main...claude/serene-cori-skpfvi` (13 files, all belong to the row: rule 12 holds), `firm-scope.ts` (asBypass, touchEachFirm), `billing/webhook.ts`, `firms/signup.ts`, `demo-firm/service.ts`, `platform.prisma`, `platform-files.prisma`, `entitlements/plan-booking` migration, and the active-plan readers (`signup.ts:134,170,234,272`, `plan-change/service.ts:60`, `stripe-setup.ts:157`).
* Journey test (`.claude/skills/journey-test`): **not run, no score.** This part adds no screen. The Business and Usage pages come in part 3, and the journey score belongs to that check.

## What holds
* **Demo exclusion (SA-9-23):** every line reads from `f`, which is `platform_firm` minus `platform_firm_demo`, and the marker is read when the job runs. Part 1's clear really deletes the row (`demo-firm/service.ts:85`), and `firm_id` is the primary key (not null), so `NOT IN` is safe. The test proves both a firm left out and a firm counted again after the marker is cleared.
* **Retry semantics (SA-9-21, BR-13):** each night gets up to 3 tries inside the job, and the job never throws to pg-boss. Rows are written in one transaction. After the third failure no row is written, the run row has `attempts=3, ok=false`, and the error is redacted. `latest()` keeps the last good day and its `as_of`. A second run on the same day writes nothing. All of this is tested with a pass and a fail.
* **Walls and bypass (PF-12 firm walls, PF-12b bypass audit):** the use is declared in `analytics.bypass.ts` (`outside`, `per-firm`) and matches the house pattern (`job:platform.entitlements.storage_daily`). Each firm gets its `platform.bypass` line before counting. The snapshot and run tables are closed to a firm's session. The snapshot is insert-only for `xr_data`. Usage events sit behind `pf12_firm` with firm-first and are insert-only. Tested.
* **Migration:** additive (three new tables and one plan row). `rollback.sql` removes the tables and the plan, is refused as a whole while a subscription uses the plan, and the migration applies again afterwards. Tested.
* **QA-871:** the `internal` plan has prices 0, no Stripe price and `active=false`. Every sign-up, plan-change and Stripe set-up reader filters on `active: true`, so the plan is never offered. It is labelled Sample (AGENTS rule 4). Judgement rule 80 (no new account, key or paid plan) is not breached: the plan is $0.
* **No personal data, no money (SA-9-21, SA-9-25):** the snapshot's columns are exactly `day, metric, value, as_of`, and a CHECK constraint holds the metric list closed, so a money metric is refused by the database.

## Findings

**1. Important: off-by-one period boundary, so "last month" can never be the whole month.** `api/src/platform/analytics/nightly.ts:51`, `:94` and `:108`.
Each night counts "the month of the run's day, up to the run's time" (`m0 = date_trunc('month', now)`, `now` = 02:17 UTC). The last December row is written on 31 Dec at 02:17 and covers 1 Dec 00:00 to 31 Dec 02:17. The 1 Jan run sets `m0` = 1 Jan. Anything between 31 Dec 02:17 and 24:00 (a firm created, cancelled or converted, a trial ending, a case opened, a document uploaded) is therefore in **no** month's row. Part 3 must show SA-9-4, -5a and -9 "for this month and last month" (SA-9-24) from these rows, so last month's numbers are always short by about 22 hours.
*Fix:* each night counts the UTC day that just ended. Set `day` = run date − 1, the window end = 00:00 UTC of the run date, and `m0` = the month of `day`, so the 1 Jan run closes December. MAU and Usage keep their 30-day window, ending at the same window end.
*Test:* a firm cancelled at 2026-12-31T10:00Z is counted in the 2026-12-31 row written by the 2027-01-01 02:17 run.

**2. Important: wrong data source, so a cancelled firm is counted again in a later month.** `nightly.ts:56` and `:63`.
"Cancelled in the month" is read from `platform_subscription.updated_at` on an ENDED row, but `updated_at` is not the cancellation time:
* `billing/webhook.ts:151` runs `updateMany` on the row on every refresh, including when the row is already ENDED (`findSubscription` at `:128` finds it by `stripeSubscriptionId`, and `next` stays ENDED). Prisma's `@updatedAt` moves the column on every such update.
* The plan-booking trigger also writes `updated_at` (`20261121130000_pf15b_plan_booking/migration.sql:77,123`).

So a firm that cancelled in October and never came back is counted as cancelled again in any month in which a late Stripe event or a sweep touches its old row. The PR body's reading also says "main keeps no separate cancellation record", which is not so: `webhook.ts:174` writes a `module_event` `FIRM_SUBSCRIPTION_CHANGED` with `payload.new = 'ENDED'` only on the move, timestamped in `occurred_at`.
*Fix:* count the move to ENDED from that event's `occurred_at` (still with "no live subscription now", which keeps the re-subscribe edge case), and correct the reading in the PR body.
*Test:* an ENDED subscription whose move was in November and whose row is touched in December is not cancelled in December.

**3. Important: wrong definition, so sign-ups that never reached Trial count as new firms and as ended trials (BR-3, SA-9-5a).** `nightly.ts:55`, `:57` and `:62`.
Sign-up creates the firm as `PROVISIONING` together with a `TRIAL` subscription and its `trial_ends_at` (`firms/signup.ts:333`, `:350`), before Checkout. The firm reaches Trial only when billing moves it (`webhook.ts:52`). `firsts` (the earliest `subscription.created_at`) and `trials` (`trial_ends_at` in the month) read that row whatever happened next. An abandoned sign-up (`ABANDONED`, or stuck in `PROVISIONING`) is therefore counted as a **new firm** (BR-3 says "reached Trial or Active") and, 14 days later, as a **trial that ended and did not convert**, which also lowers the conversion share.
*Fix:* a firm is new in the month in which it left `PROVISIONING` for TRIAL or ACTIVE. That move is written by the sync (`webhook.ts:156` with the `platform.subscription.synced` audit line, before `PROVISIONING`; or a module event if one is preferred). Count trials only for firms that made that move.
*Test:* an `ABANDONED` firm with this month's sign-up subscription and a trial end this month adds nothing to `firms.new` or `trials.ended`.

**4. Nit: the test proves less than its name.** `tests/check_pf118_snapshot.ts:134`: `good3.state === "WORKING" && good3.lastError === null || good3.state === "WORKING"` reduces to `state === "WORKING"`. Drop the `|| …` so the cleared error is checked too.

**5. Nit: the same rule is written twice.** `api/src/features/platform-integrations.ts:53` repeats `NightlyNumbers.lastRun()`'s query (`nightly.ts` `lastRun`), so the status line and the job's own reader can drift. Share one function, or inject `NightlyNumbers`.

**6. Nit: the runner wiring is not tested.** No test calls `NightlyNumbers.register` (`nightly.ts` `register`). "One nightly job on PF-14's runner at a code constant" rests only on `NIGHTLY_CRON`'s shape. Use the fake `JobPort` (`ports/jobs.ts`) to show that the recurring job is registered on `platform.analytics.nightly` and that a due run writes the night.

**P1. Pre-existing: a cancelled firm shows as Payment hold.** `billing/webhook.ts:49`: `FIRM_OF.ENDED = "PAYMENT_HOLD"`, so after a cancellation the firm's status becomes Payment hold, and SA-9-1's "Payment hold" count will include cancelled firms. This is main's mapping, not this diff. It is for a later row: SA-2's status for a firm whose subscription ended.

## Questions (left-out work, for the tech lead; P-582)
1. **QA-871's probe** (PR Question 1): the plan alone leaves the probe's last line failing. The builder recommends (b), one extra platform-only Sample firm on the Internal plan in the seed. That is the smallest change, and I agree. QA-871 stays Open until it is decided.
2. **No plan-gated entry point calls `FeatureUsage.used`** (PR Question 2). The row's Touch line expects "one line per plan-gated feature's entry point". Main gates limits only, so for now Usage records nothing "from day one" (SA-9-9a). This needs an X-row, or the Lead names the features.
3. **Reading of "cancelled" (BR-3):** after Finding 2's fix, should "cancellation recorded in the period" be the move to ENDED (as built), or the cancel being set (R1.91-3's `CANCEL_SET_ACTION` audit line, `webhook.ts:164-172`)? They differ by up to a billing period. A one-line ruling is enough.

## Not committed
Per the brief, this file is written in the working tree only. Nothing is committed or pushed to the builder's branch.

Reviewer: Changes f4a57e68b9004d7174dce2b30afd12ce5836341c
