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

## Round 2 (diff only, P-277): f4a57e68b9..29fed960a0

**0 Important, 2 Nit, 0 Pre-existing** (new in this round; round 1's are listed by number below)

Read only `git diff f4a57e68b9004d7174dce2b30afd12ce5836341c..29fed960a02d52760fd40f2725b11f742bd6395f` (3 commits, 14 files) and nothing outside it. It is still a risky PR (schema and migration), and each round-1 Important is now fixed.

### Evidence run
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf118_snapshot.ts` on a clean tree at 29fed960a0 (Postgres 127.0.0.1:54329; :4400 not used): **42 passed, 0 failed**, exit 0.
* DST probe (scratch script, `ports/jobs.ts` fake `cronMatches` and pg-boss's `cron-parser` 5, with `NIGHTLY_CRON`/`NIGHTLY_ZONE` across 14 Mar 2027). The fake runner gives 12 Mar 07:17Z, 13 Mar 07:17Z, **then 15 Mar 06:17Z** (14 Mar is skipped). `cron-parser` gives 12, 13, **14 Mar 07:17Z** (moved to 03:17 EDT), then 15 Mar. See Nit R2-1.
* Journey test (`.claude/skills/journey-test`): **not run, no score.** This diff still adds no screen, and the Business and Usage pages are part 3's.

### Round-1 findings
* **1 (Important, off-by-one period boundary): fixed, root cause.** `nightly.ts` `CUT` sets the cut-off to midnight (business zone) at the start of the run's day and the row's day to the day before. `m0` is the month of `cut − 1 µs` (`nightly.ts:61`), and every window is now half-open, `>= m0 AND < cut`. Test: a cancellation at 22:00Z on 31 Dec is in the 31 Dec row written by the 1 Jan run (`dec31["firms.cancelled"] === 2`), and `latest().asOf` is the midnight cut-off.
* **2 (Important, wrong data source for cancellation): fixed, root cause.** `ended` reads `module_event` `type = 'firm.subscription_changed'` with `payload->>'new' = 'ENDED'`, by `occurred_at` (`nightly.ts:66`). That is the type and payload `webhook.ts:174` writes, once, on the status move. No other code path sets a subscription to ENDED (checked by grep). Test: firm Y, ended in November with its row rewritten in December, is not cancelled in December. The PR body's reading is corrected.
* **3 (Important, set-up sign-ups counted): fixed for the stated case.** `f` drops `PROVISIONING`, `ABANDONED` and `DELETED` (`nightly.ts:63`), so a set-up firm adds nothing to new, trials, MAU, usage or module counts. Test: firm S, `PROVISIONING` with a December trial end and a staff sign-in. Leaving `DELETED` out loses no cancellation: closure moves a firm to DELETED only after 90 days on Payment hold (`firm-closure/closure.ts:1-2,119`), long after its cancellation month's rows are written. What is left is Nit R2-2.
* **4, 5, 6 (Nits): fixed.** The Working check now also asserts `whatToDo === null`. The status line reads `NightlyNumbers.lastRun()` (`platform-integrations.ts:54`). `register` is tested with a stub `JobPort` (queue, cron, `America/Toronto`).
* **P1 (Pre-existing): unchanged, still for a later row.** The PR body now names it.

### The breaker's B1-B10 (as answered in the PR body)
* **B1 (walls guard): fixed.** The two global tables are renamed `plat_system_analytics_*` in the migration, rollback, Prisma `@@map` and every test query. No `platform_analytics_(snapshot|run)` is left in the studio. The walls suite itself is a CI check (REVIEW §2), and the PR body reports `check_pf12_walls.ts` 110/0.
* **B2 (America/Toronto, SA-09 BR-15, §3.10 line 218): fixed.** `BUSINESS_ZONE = "America/Toronto"` drives the cut-off, the month, the usage window (`day >= cutDate − 30 AND < cutDate`, 30 days), the usage event's day (`usage.ts`, `Intl` en-CA in the zone) and the cron zone. Fail test: firm W, which first subscribed at 1 Dec 03:00Z (30 Nov in Toronto), is not new in December.
* **B3, B6:** the same causes as Findings 1 and 2, fixed above.
* **B4 (Internal plan limits 0): fixed.** `migration.sql:79-81` copies the Firm (Sample) plan's three limits, and the rows cascade on rollback. Tested in `check_pf118_snapshot.ts` (equal to Firm's, not empty) and in `check_pf15_limits.ts`'s exact list.
* **B5 (concurrent runs): fixed.** `pg_advisory_xact_lock` inside the write transaction, then the day's rows are checked again under the lock. Test: two `run()` calls at once both end ok, exactly one writes, and the row count equals one night's.
* **B7 (run row outside the transaction): fixed by reading.** `tx.platformAnalyticsRun.update` is now inside the snapshot transaction, so a good write and its ok row commit together. No test makes the update throw. Accepted: the change is structural and the breaker rated B7 Minor.
* **B8 (stopped job; throw to runner): fixed.** `status-check.ts` throws "has stopped" when the last finished run (or the server's start) is older than `STOPPED_AFTER_MS` (26 h), and `run()` catches everything (`analytics_nightly_not_started`). Test: 27 h after the last finished run, the line reads Not working.
* **B9 (no-firm session forging rows): fixed.** INSERT, UPDATE, DELETE and TRUNCATE are revoked from `xr_data`, and SELECT plus INSERT (and UPDATE for the run table) are granted to `xr_staff_bypass`. Fail test: as `xr_app`, both a forged snapshot insert and the run `ok=true` update are refused.
* **B10 (feature code may carry personal data): resolved with a reason, accepted.** A feature code is a code constant at an entry point, never request data, and no entry point calls the port yet (round-1 Question 2 still holds).

### Findings (round 2, in the diff)
**R2-1. Nit (DST-window schedule).** `api/src/platform/analytics/nightly.ts:37-38`. Moving the zone to Toronto (B2) puts `"17 2 * * *"` inside the spring-forward gap. The jobs port says "schedule recurring work outside 01:00-03:00 local" (`ports/jobs.ts:140-142`), and every other Toronto job follows it (`firm-closure/closure.ts:37`, `entitlements/storage.ts:24`, `plan-booking.ts:24`). The probe above shows the fake runner skipping 14 Mar 2027. Missing that night would lose 13 Mar's row for good: status counts and MAU cannot be rebuilt (SA9-D4). It would also turn the B8 line Not working until the next run. pg-boss's `cron-parser` moves the run to 03:17 EDT instead, so production is not shown to lose the night, and that is why this is a Nit. *Fix:* run at 03:17 or later Toronto time (SA-09 §3.10 line 219 asks only for "off-hours"). The cut-off stays at midnight, so nothing else changes.

**R2-2. Nit (wrong timestamp, month edge).** `nightly.ts:65,72`. A new firm is dated by its first subscription's `created_at`, which is written at sign-up while the firm is still `PROVISIONING`, and not by the move out of set-up (BR-3, "reached Trial or Active in the period"; round-1 Finding 3's suggested fix). Take a sign-up on the month's last day whose Checkout finishes after the next 02:17 run. The month's last row leaves it out because it is still in set-up, and later rows leave it out because it began last month, so it is new in **no** month. Checkout sessions are short, so the window is hours at a month end. *Fix:* date "new" by the `firm.subscription_changed` move from set-up, or by the sync's `platform.subscription.synced` line, the same source pattern as Finding 2.

### Questions (unchanged; for the tech lead, P-582)
Round-1 Questions 1 (QA-871's probe needs a firm on the Internal plan: a pending Lead decision, not a finding against this diff), 2 (no plan-gated entry point calls `FeatureUsage.used`) and 3 (whether "cancelled" means the move to ENDED or the cancel being set) are still open.

Reviewer: Approve 29fed960a02d52760fd40f2725b11f742bd6395f

## Fresh reviewer (whole head 8c9c158fdc…; asked at 58cb590864…, the head moved by one comment-only commit)

Reviewed the whole of `git diff origin/main...8c9c158fdc422fb782985cb6ecc81dd114bce038` (REVIEW.md §6 fresh reviewer: no earlier round on this PR; the earlier rounds were not used as a starting point). `git diff 58cb590864 8c9c158fdc` is two reordered doc-comment lines in `sample-seed.ts`. This PR is risky (REVIEW.md §5: schema and migration, grants).

**0 Important, 2 Nit, 0 Pre-existing**

### What was checked
* **Migration** (`20261205140000_shared__pf118_analytics/migration.sql`): additive only. The grants hold because `xr_staff_bypass` inherits `xr_data` (pf12 walls migration:107) and only gets SELECT/INSERT on the snapshot and SELECT/INSERT/UPDATE on the run table, so the snapshot stays insert-only. The usage table is forced RLS with `pf12_firm` and firm-first, with UPDATE/DELETE revoked. The metric check matches `METRICS`. The Internal (Sample) plan is `active = false`, and every plan reader that offers a plan filters `active: true` (`signup.ts:134,170,234,272,293,328`, `plan-change/service.ts:60,77`, `stripe-setup.ts:157`). The limits are copied from Firm. Nothing walks `firm_id` tables generically: `demo.ts` sweepOrphans reads `workspace_id` only, so the usage table's lack of DELETE breaks no clean-up.
* **Rollback** is one transaction. It is refused in one piece while a firm is on the Internal plan, and it removes the plan and the tables (tested, `check_pf118_snapshot.ts:186-195`).
* **The count query** (`nightly.ts:62-87`): the cut-off and month are in Toronto; demo, PROVISIONING, ABANDONED and DELETED firms are left out of every line, `firsts` included through `f`. Cancellation reads billing's real event: `webhook.ts:174` writes `payload.new`, which the query reads. The usage window is 30 days up to the row's day. The lock is taken, then the rows are checked again; the rows and the run's outcome are written in one transaction.
* **Status line:** `since` is set once, when the provider factory runs (server start). The job is registered with `recurring(name, cron, zone)` (`ports/jobs.ts:56`).
* **QA-871 seed:** `seedDemoFirm` is idempotent by key, does nothing without the plan, and is run only by the gated Sample seed.

### Runs (this head, scratch databases; isolated copy on :4493, never :4400)
`check_pf118_snapshot.ts` 42/0 · `check_pf118_demo_marker.ts` 26/0 · `check_pf15_limits.ts` 69/0 · `check_pf12_walls.ts` 110/0 · `check_bypass_uses.ts` 52/0 · `check_pf119_integrations.ts` 35/0 · `check_pf3_platform_schema.ts` 75/0 · `check_pf12b_bypass_audit.ts` 70/0 · qa's `tests/qa/qa_r118_demo_marker_probe.ts` on `isolated.sh frv118 4493` **5/0**, including the QA-871 line. Afterwards the copy held `sample-demo|ACTIVE|internal|ACTIVE` alongside the two case-side firms, and the copy was stopped and dropped.

Journey test (`.claude/skills/journey-test`): **not run, no score.** The diff adds no screen (the Business and Usage pages are part 3). The API walk above stands in for it.

### Findings
**F1. Nit (stale comment: time zone).** `api/src/platform/analytics/usage.ts:2` says the usage day is "(UTC)" and `nightly.ts:2` says "(NIGHTLY_CRON, UTC)". The code uses `BUSINESS_ZONE` (America/Toronto) for both (`usage.ts:21`, `nightly.ts:39-40`). The PR body's "month of the run's day, UTC" has the same drift. Fix: say "America/Toronto (BUSINESS_ZONE)" in all three places.

**F2. Nit (audit noise: wider than its claim).** `nightly.ts:130-131` writes a `platform.bypass` line for every row of `platform_firm`, including demo, deleted, abandoned and set-up firms, every night. Its comment (and `analytics.bypass.ts`) says "each firm counted". The extra lines are harmless (more audit, never less). Fix: either select the same set as the query's `f` CTE, or reword the comment to "every firm read".

### Questions (P-582; left out, for the tech lead)
1. `seedDemoFirm` is proved only by qa's probe on an isolated copy. No builder suite calls it, so a regression in the seed would only show in qa's run. Consider a seed check in a later row.
2. As already raised: no entry point calls `FeatureUsage.used` yet (PR Question 2), and the Payment hold double-count is a later row (the earlier P1).

Note: while this review ran, uncommitted edits appeared in the shared working tree from another lane: `nightly.ts` (monthly active users over 30 Toronto days, breaker round 2 R2-3), `check_pf118_snapshot.ts` (+2 checks) and the break report. They are not in 8c9c158fdc and this verdict does not cover them. The 42/0 above is the committed suite: the edited one has 44 checks. Once they are pushed, they are a push after Approve and get a diff-only review (REVIEW.md §6).

Fresh reviewer: Approve 8c9c158fdc422fb782985cb6ecc81dd114bce038

## Fresh reviewer, round 2 (diff only: `git diff 8c9c158fdc 94d724f334`)

**0 Important, 0 Nit, 0 Pre-existing**

* **Earlier findings: both fixed.** F1 (stale UTC comments) is fixed in `nightly.ts:2`, `usage.ts:2` and `platform-analytics.prisma:7`. F2 (audit wider than its claim) is resolved by rewording `nightly.ts:131-132`: every firm is read in order to leave some out, so every firm gets its audit line. I accept that reason.
* **Breaker R2-3 (monthly active users over 30 Toronto days): fixed, root cause.** `t.d30 = (cut AT TIME ZONE zone − 30 days) AT TIME ZONE zone` (`nightly.ts:64`) subtracts 30 days of local wall time. Across the November clock change this reaches back to 6 Oct 00:00 EDT (04:00Z). The new test (`check_pf118_snapshot.ts:174-178`) puts one sign-in at 04:30Z and one at 03:30Z and expects 1. The old bound, `now − 720 h` (05:00Z), leaves the 04:30Z sign-in out and gives 0, so this test fails without the fix. (I checked this by reasoning, not by mutating the code.)
* **Breaker R2-1 test (run time exists on every Toronto day):** `skipped("02:17") === 3` is a fail-side check that the probe itself works, and the real constant must miss 0 days. Sound.
* **Breaker R2-2 (rollback note):** the note is accurate. `platform_limit_change.plan_id` is `ON DELETE RESTRICT` (`20261119051500_pf15_limit_changes/migration.sql:53`), so once a limit change names the Internal plan, the whole rollback is refused and nothing is dropped. The note gives the manual way out. This is documentation, and acceptable for a Sample plan.
* **Run on 94d724f334:** `check_pf118_snapshot.ts` **44 passed, 0 failed**, including both new checks.

Fresh reviewer: Approve 94d724f334e8ee272871fc4119e15b26fd2dce9e

## Diff-only review 2e94308db9..99d7ee032f

Round allowed by the tech lead (Lead 31 on #5200, REVIEW.md §6). Read only `git diff 2e94308db9 99d7ee032f`: six files, the five fixes and the PR body. Nothing else is in the diff.

**0 Important, 0 Nit, 0 Pre-existing**

1. **Copilot r4812122881, automatic messages sent (`nightly.ts:86-87`): fixed at the root cause.** The count now comes from `msg_outbox` and needs `sent_at` inside `[t.m0, t.now)`, the same month window as the other `module.*` lines. The firm filter is `o.firm_id IN (SELECT id FROM f)`, so demo firms and firms being set up or deleted stay out, as on every other line. The step link is an `EXISTS` on `(firm_id, outbox_id)`. Nothing makes `auto_step_run.outbox_id` unique, but because the query counts outbox rows rather than joining, two steps that point at one outbox row still count once. A message that was sent and later bounced still counts, because it was sent. Mutation check: I put the old query back and ran `check_pf118_snapshot.ts`. It gave **44 passed, 1 failed**: the new check failed with `module.automatic_messages_sent: 3` against the expected 1. The file was then restored. So the test does fail on the old code.
2. **`fast` utc-day (`nightly.ts:93`): the reason is true.** `dayOf` is only called on `last.day` (`nightly.ts:159`), a `PlatformAnalyticsSnapshot.day` `@db.Date`. Prisma returns that as UTC midnight, so its ISO date is the stored date, and that date is the Toronto day `CUT` computed. `utc-day-check.py` passes on this range, and its self-test passes 18/18.
3. **`check_prisma_schema` (`platform-analytics.prisma:1-2`):** only the comment changed. Line 1 has the rule (PF-118 part 2) and the Owner, and the R1.118 and SA references moved to line 2. `check_prisma_schema.ts` passes 8/0.
4. **`check_aud1a_insert_only.ts:197`: this does not hide a bug.** The reset touches firms only through `seedSampleFirms` (`demo.ts:45,557`, default list `readSampleFirms()`) and `resetSampleFirmSettings` (`demo-reset.ts:16`, keys from `readSampleFirms()`). `samples/firms.json` holds `sample-firm` and `sample-solo` only. `seedDemoFirm` (`seed-sample-firms.ts:121`) is called only by the start-up seed (`sample-seed.ts:37`), never by the reset. So `sample-demo` gets no `platform.demo.reset` bypass line, and leaving it out of the expected count is right.
5. **`check_b164_no_engine_keys.ts:128`: the change is safe.** I rebuilt `knownKeys()` from programs.json, wave1.json, routes.json and the fee-table combinations: 78 keys, and none has a first part of `firms` or `users`. No sample file has a `"firms.` or `"users.` string. `firms` and `users` are only PF-118's metric codes.
6. **PR body, "After the label…":** this section matches the diff and my runs.

**Runs at 99d7ee032f** (Postgres 127.0.0.1:54329; :4400 not used): `check_pf118_snapshot.ts` **45/0**, `check_b164_no_engine_keys.ts` **67/0**, `check_prisma_schema.ts` **8/0**. I did not re-run `check_aud1a_insert_only.ts`, which needs an isolated copy. Point 4 is checked by reading the code.

Reviewer: Approve 99d7ee032f768be489e43557737d0494da65819a

## Diff-only review a8ca6525a8..d8d0288f79 (migration rename)

REVIEW.md §6, allowed by the tech lead (Lead 31 on #5200). Only `git diff a8ca6525a8 d8d0288f79` read.

0 Important, 0 Nit, 0 Pre-existing.

1. **Pure rename.** `git diff -M`: `migration.sql` is R100, so no SQL changes. `rollback.sql` is R091 and changes only two lines: the psql usage comment and the `_prisma_migrations` DELETE's `migration_name`, both now `20261205183000_shared__pf118_analytics`. Three other files name the new folder: the comment in `platform-analytics.prisma:5`, `THIS` in `check_pf118_snapshot.ts:17`, and the PR body's migration line. QA-871's row in `BUGS.md` also names it. No other file changed.
2. **Old name.** `git grep 20261205140000` at d8d0288f79 finds only this review record's earlier round (line 106). That is a historical record, so it can stay.
3. **Slot check.** `migration-slots.py check origin/main..d8d0288f79` (after `git fetch origin main`, main 35f3819e65, newest 20261205161700_shared__pf117_staff_invites) gives PASS: 1 new migration after main's newest.
4. **`check_pf118_snapshot.ts`** (Postgres 127.0.0.1:54329; :4400 not used) gives **45 passed, 0 failed** at d8d0288f79. The branch does not yet contain main's fo15b and pf117 migrations, so I also ran it on a scratch merge of origin/main into d8d0288f79 (a worktree, removed afterwards). There it also gives **45/0**, with pf118 applied after pf117 and its rollback run.

Reviewer: Approve d8d0288f79427e1eb344b9b558a25fe3006ca8af

## Diff-only review d66529bb2c..c3b53e3097 (migration re-stamp)

REVIEW.md §6, diff only: only `git diff -M d66529bb2c c3b53e3097` read. No app suite run (the builder runs them on isolated copies); :4400 and :4487-4490 not used.

0 Important, 0 Nit, 0 Pre-existing.

1. **Pure re-stamp.** `git diff -M --stat`: six files, 6 insertions and 6 deletions. `migration.sql` is R100, so no SQL change. `rollback.sql` is R091 and changes only its two name lines (the psql usage comment and the `_prisma_migrations` DELETE), both now `20261205213000_shared__pf118_analytics`. The other four lines are the name only: the comment at `platform-analytics.prisma:5`, `THIS` at `check_pf118_snapshot.ts:17`, QA-871's row in `qa/BUGS.md`, and the pr-body's migration line.
2. **Old name.** `git grep 20261205183000 c3b53e3097` finds only this lane's history records: `claude-serene-cori-skpfvi.review.md:165` (the earlier round) and `claude-serene-cori-skpfvi.pr-comments.md:8`. Both may keep it.
3. **Slot check.** After `git fetch origin main` (main 954cd93aa0, newest 20261205184500_shared__pf116_staff_session), `migration-slots.py check origin/main..HEAD` at c3b53e3097 gives PASS: 1 new migration after main's newest.

Reviewer: Approve c3b53e3097116f85e46ff14ce244a53fe970d2f9
