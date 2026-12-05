Title: runtime: R1.118 — PF-118 part 2: nightly Business numbers, usage events, status line; QA-871 Internal (Sample) plan (migration)

migration: 20261205140000_shared__pf118_analytics (three new tables, one new plan row; additive)

**What and why.** Item R1.118 (platform analytics), backlog row PF-118, part 2 (schema + runtime: the nightly snapshot and usage events), plus QA-871 (Gap, Major: main had no Internal ($0) plan, so no firm could be marked Demo), on the Lead's call (Lead 30, 5 Dec): seed one Internal (Sample) plan in this row's migration, with its rollback.

**What changes**
* **QA-871:** one plan `internal`, "Internal (Sample)", monthly and yearly 0, no Stripe price (so part 1's `platform_plan_is_free` reads it as Internal), seats 20, `active = false`: never offered at sign-up, never sent to Stripe's set-up, never a plan change's target (each reads active plans only). Labelled Sample (AGENTS rule 4). Its rollback removes it only while no subscription uses it. **The Demo firm (Sample)** (Lead 30's answer on this PR, option (b)): the Sample seed (`sample-seed.ts`) adds one platform-only firm, key `sample-demo`, on the Internal (Sample) plan (`seedDemoFirm` in `seed-sample-firms.ts`); `samples/firms.json` is unchanged. qa's probe `tests/qa/qa_r118_demo_marker_probe.ts` 5 passed, 0 failed on an isolated copy; QA-871 marked Fixed in `qa/BUGS.md` (closed after qa's retest).
* **The nightly job** (`api/src/platform/analytics/nightly.ts`, PF-14's runner, queue `platform.analytics.nightly`, 03:17 Toronto, a code constant): counts every number and writes one snapshot row per number per day, in one transaction. A night is tried three times (the first try and two retries, inside the job so the count is exact; the job never throws to pg-boss). After the third failure no row is written, the run table keeps the failure with its time and redacted words (PF-119's `redact`), and `latest()` keeps giving the last good night with its "numbers as of" time. A second run the same night writes nothing. Bypass use `job:platform.analytics.nightly` (declared in `analytics.bypass.ts`), each firm counted gets its `platform.bypass` line (PF-12b), counts only leave it.
* **The numbers** (one definition each, SA-9-1a; day and month in America/Toronto): firms per status (Trial, Active, Payment hold, Security lock; SA-9-1); new and cancelled firms (SA-9-4); trials that ended and converted (SA-9-5a; the share is worked out on the page); monthly active users, a count (SA-9-7); assessments run, prospects created, cases opened, documents uploaded, automatic messages sent (SA-9-9); `usage.<feature>`: firms per feature in the last 30 days (SA-9-8). Demo firms are read from part 1's marker at run time and add nothing (SA-9-23). No money figure (SA-9-25): the database refuses any metric outside the list.
* **Usage events** (`analytics/usage.ts`, `FeatureUsage.used(firm, feature)`): firm, feature, day; at most one row per firm, feature and day (SA-9-9a); written as the firm (PF-12's wall); a failure is logged and never stops the feature.
* **Status line** (SA-9-13, SA9-X2): PF-119 part 1 is on main, so this part joins its checks: "Nightly Business numbers", Working after a good night, Not working with the last run's time and redacted error and "The numbers are from the last good night; the job runs again tonight" after a failed one (`analytics/status-check.ts`, one optional input in `integrations/adapters.ts`, read in `features/platform-integrations.ts`).
* **Schema** (`platform-analytics.prisma`, its own file): `plat_system_analytics_snapshot` (day, metric, value, as_of; global, closed to a firm's session, insert-only for the app's roles), `plat_system_analytics_run` (global), `platform_feature_usage` (walled, insert-only). `rollback.sql` beside it.

**Business time zone:** `America/Toronto`, a code constant (SA-09 BR-15, SA9-D9; breaker B2): days, months, the 30-day windows, the usage event's day and the 03:17 run time (outside the daylight-saving window, review R2-1).

**Readings on main's data (named, not invented):** each night counts the day that has just ended (Toronto), cut off at midnight (the row's "numbers as of"), so a month's last row covers the whole month (review I1). A firm still in set-up (a sign-up whose Checkout never finished), abandoned or deleted is in no number (review I3). An active firm is status Active with a live (not ENDED) subscription (BR-1); a new firm is one out of set-up whose first subscription began in the month (BR-3, reached Trial or Active); a cancelled firm is one billing recorded moving to ENDED in the month (its `firm.subscription_changed` event, written once when the status changes; review I2) with no live subscription now, so a firm that cancels and re-subscribes is active, never also cancelled; a converted trial is one whose trial end fell in the month and whose firm is now on an Active subscription; a module's count is its own table's rows created in the month (`fo_assessment`, `fo_prospect` (a lead is `fo_lead`, not counted), `runtime_case`, `plat_file`, an automation step that sent a message). Pre-existing (reviewer): main moves a firm whose subscription ends to Payment hold (`webhook.ts` FIRM_OF), so a cancelled firm also shows in the Payment hold count; a later row.

**Plan** (as built): schema + migration (with QA-871's plan) → `analytics/` (bypass use, nightly, usage port, status check) → feature wiring → PF-119's line → `tests/check_pf118_snapshot.ts` → `MODULE.rows/PF-118.md`.

**Done when** (BACKLOG PF-118 part 2 and the Lead's brief; `tests/check_pf118_snapshot.ts`, each line a pass and a fail):
* each number counts its seeded case (Trial, Active, Payment hold, Security lock; new and cancelled this month; trials ending converted and not; staff signed in 29 and 31 days ago);
* the definitions: an Active firm with a cancelled subscription is not active; a firm that reached Trial this month is new; one that cancelled and re-subscribed is never both cancelled and active;
* a demo firm adds nothing; clearing its marker counts it on the next run;
* one row per number per day; a failing run is retried twice; after the third failure no row, the last good night with its "numbers as of", the failure in the run table, redacted; the status line Not working, then Working after the next good night;
* the snapshot's columns are a fixed list with no personal data; one usage event per firm, feature and day, Usage ranked; no money amount;
* QA-871: the Internal (Sample) plan exists, $0, no Stripe price, not offered; `tests/qa/qa_r118_demo_marker_probe.ts` passes its last line (see Question 1);
* `check_pf118_demo_marker.ts`, `check_pf118_snapshot.ts` and qa's probe pass twice on fresh isolated copies; stop after 3 tries on any one step.

**Mutation:** removing the demo filter from the count query fails 9 checks (run: 33/9), "the demo firm adds nothing" among them; dropping the third try fails "two failed tries then a good one".

**Done when, twice on fresh isolated copies** (runtime_pf118d1:4481, runtime_pf118d2:4482, at 58cb590864): `qa_r118_demo_marker_probe.ts` 5/0 and 5/0 · `check_pf118_demo_marker.ts` 26/0 and 26/0 · `check_pf118_snapshot.ts` 42/0 and 42/0. **Checks** (breaker round 2 fixes): `check_pf118_snapshot.ts` 44/0 · `check_pf118_demo_marker.ts` 26/0 · `check_pf12_walls.ts` 110/0 · `check_pf119_integrations.ts` 35/0 · `check_bypass_uses.ts` 52/0 · `check_pf15_limits.ts` 69/0 · `check_pf3_platform_schema.ts` 75/0 · at 80defb43ed: `check_bypass_uses.ts` 52/0 · `check_pf12b_bypass_audit.ts` 70/0 · `check_pf3_platform_schema.ts` 75/0 · `check_pf16_stripe_setup.ts` 69/0 · `check_pf5_signup_billing.ts` 107/0 · `check_pf17_console.ts` 50/0 · `check_pf16_billing_rules.ts` 58/0 · `check_pf15_limits.ts` 69/0 · migration slots PASS · eslint: no new problem (`check_pf118_demo_marker.ts`'s 3 are on main). qa's probe on an isolated copy at 80defb43ed: 4/1 (the last line: Question 1).

**Breaker round 1** (Changes at 80defb43ed): B1 Blocker (PF-12 walls guard) fixed by the `plat_system_*` rename (`check_pf12_walls.ts` 110/0); B2 Major fixed (Toronto, BR-15) with a fail test; B3, B6 = review I1, I2 (fixed); B4 Major fixed: the Internal plan gets the Firm (Sample) plan's case and storage limits (`check_pf15_limits.ts`'s plan list gains its three rows); B5 fixed (a lock; two runs at once write once, both ok); B7 fixed (rows and the run's outcome in one transaction); B8 fixed (no finished night for 26 h reads Not working; `run()` never throws to the runner); B9 fixed (only the job's bypass role writes the snapshot and run tables); B10 resolved, reason: a feature code is a constant written at a feature's entry point (`FEATURE` pattern, 40 characters), never a value from a request, and no entry point calls the port yet (Question 2).

**Breaker round 2** (Changes at 29fed960a0): R2-1 Major (the 02:17 run never fired on the spring-forward day; pg-boss's own timekeeper skips 14 March 2027) fixed by 03:17 (the same timekeeper fires every day of both clock changes), with a fail test (every Toronto day of 2026-2028 has the run time; 02:17 misses 3); R2-3 Minor fixed: monthly active users counts 30 Toronto days, not 720 hours, with a fail test (a sign-in at 00:30 on day 30 across the November change; reverting the window fails it, 43/1); R2-2 Minor: once PF-15's limit change has a row for the Internal plan the plan cannot be removed; `rollback.sql` now says so (the refusal is whole, nothing dropped).

**Review round 1** (reviewer: Changes at f4a57e68b9): I1 fixed (the day that ended), I2 fixed (billing's event), I3 fixed (set-up firms out), each with a fail test; Nits fixed (status check reads `NightlyNumbers.lastRun`, registration tested, the Working check). Walls: the global tables renamed `plat_system_*` so PF-12's family guard holds.

**Review round 2** (reviewer: Approve at 29fed960a0): R2-1 Nit fixed: the run time moved from 02:17 to 03:17 Toronto, outside the daylight-saving gap (`ports/jobs.ts` names that hour); R2-2 Nit kept as a known limit: a new firm is dated by its first subscription's creation, not by the moment it leaves set-up, so a sign-up started on a month's last evening and finished after midnight counts in the earlier month; reason: main keeps no "left set-up" time, and adding one is a schema change outside this row (part 3 can show the definition beside the number).

**Fresh reviewer** (whole head 8c9c158fdc, REVIEW.md §6): Approve, 0 Important; F1 Nit fixed (the zone in three comments and this body reads America/Toronto); F2 Nit fixed (the comment says why every firm gets its bypass line: the count reads every firm's rows). Its two notes are the open Question 2 and qa's probe as the seed's only test.

**On the demo:** no screen yet (part 3 is the Business page). At :4400 the Integrations status page (PF-119) shows "Nightly Business numbers".

**Cost:** US$0 (no model call). Live AI off.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs and origin branches (none names PF-118 part 2 or QA-871; the Lead's check 19:2x IST), main's `api/src/platform/` and `prisma/schema/` (no snapshot, no usage event), qa/BUGS.md (QA-871, this fix). None found.

Docs read: none (no new library API)

Card: `platform/MODULE.rows/PF-118.md` adds part 2's tables, entry points and test. No frozen line is touched.

No `Completes:` line: R1.118 still needs part 3 (the Business and Usage screens, the CSV).

**Questions** (for the tech lead):
1. **QA-871 (answered by Lead 30: option (b), built).** Suites that read the Sample seed run with the third firm: `check_aud5_keep_periods.ts` 57/0, `check_pf17_demo_signin.ts` 16/0, `check_pf4_identity.ts` 120/120, `check_pf19r_case_links.ts` 21/0, `check_pf17_console_browser.ts` 32/32, `check_pf28_a2_fields.ts` 7/7, `check_pf28_system_reason.ts` 5/5; none counts all firms. Suites touched by the Internal plan: `check_pf118_demo_marker.ts` (its own Internal plan insert removed, now seeded) and `check_pf15_limits.ts` (plan list gains the Internal rows).
2. **Plan-gated features:** main's plans gate limits only (seats, cases, storage); no feature is plan-gated yet, so no entry point calls `FeatureUsage.used`. Recommendation: wire it when PF-17's feature list lands, or name the features now (e.g. the five SA-9-9 modules) and I wire one line each.

**Explainer**
What changed: the platform counts its business numbers every night (firms by status, new and cancelled firms, trial conversion, monthly active users, module counts, feature use), leaving demo firms out, keeping the last good night if a night fails, and showing a failed night on the Integrations status page. A free, unsold Internal (Sample) plan now exists for demo firms.
Why: SA-9-21, SA-9-23, SA-9-13; QA-871.
What could break: nothing existing: three new tables and a new plan that no one is offered; the status page gains one line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiThRT3Q3WM4mEChZ1k
