# Review round 2: PF-118 part 1, the Demo firm marker (R1.118, platform analytics)

Reviewed commit `ed12c1dc41ebe709647085c0bb2e8483055ac9ff`, round 2, **diff only**: `git diff 098ab7cef1..ed12c1dc41` (commits `12f85c5615` and `ed12c1dc41`). Risky PR (migration, permissions, billing: REVIEW.md §5).
Round 1: `screens/PF-118/review.md` (I1–I3, N1, N2, P1) and the breaker's `break-report.md` (B1, M1, M2, m1, m2, n1, n2).
Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless shown otherwise.

**Summary: 2 Important, 1 Nit, 0 Pre-existing.** Verdict: **Block**. Round 2 is the last round (REVIEW.md §6): two Important findings are open, and the tech lead decides. One is the I3 fix only half done (one of its two test cases proves nothing). The other is new in this diff: a deadlock that the fix for M2 introduced. Each has a small, clear fix.

## What I ran (US$0, no live calls, port :4400 never used; scratch databases dropped afterwards)
* `tests/check_pf118_demo_marker.ts`: **25 passed, 0 failed** (as expected).
* `tests/check_pf12_walls.ts` (PF-12, the database walls between firms): **110/0**, so B1/I1 is green.
* `tests/check_pf16_billing_rules.ts` (PF-16, plan change): **58/0**.
* API typecheck: `tsc` ran out of memory here again, even with a 6 GB heap. It is not checked; CI checks it.
* **A reviewer probe.** I made a copy of the suite in my scratchpad, with absolute imports, its own database `xr_studio_rvr2pf118_*` and the app on a random 127.0.0.1 port. I added four probes after the suite's I3 block. Their results are quoted under the findings.

## Round-1 findings: are they fixed?

| Round 1 | Fixed? | Evidence (the fail test) |
|---|---|---|
| B1 / I1: trigger functions not run as xr_wall_reader | **Fixed** (root cause) | `migration.sql:74-87`: all three functions are SECURITY DEFINER and owned by `xr_wall_reader`, with search_path pinned. This is done inside the CREATE hand-over, as the earlier definer migrations do. `check_pf12_walls` now passes 110/0 (109/1 before). `xr_wall_reader` holds UPDATE on every table through PF-12's default privileges (`20261116013000_pf12_firm_walls/migration.sql:131`), so the trigger's `FOR SHARE` is allowed. |
| M1 / I2 part 2: a marker set during a PF-16 "now" change | **Fixed** (root cause) | `demo-firm/service.ts:50` takes PF-16's `plan-change:<firm>` try-lock. PF-16's `lock()` (`plan-change/service.ts:138,178`) runs before `plan()` reads the marker, so whichever comes second is refused in words. The fail case holds that lock from a second session and gets 409 `PLAN_CHANGE_IN_PROGRESS` with nothing marked. With the lock removed, the set would go through. |
| M2 / I2 part 1: write skew between the marker and `plan_id` | **Fixed** (root cause), but the fix adds I4 below | The code (`service.ts:68`) and the trigger (`migration.sql:44`) both read the subscription `FOR SHARE`. The two-session fail case gets 409 `DEMO_NEEDS_INTERNAL_PLAN`, and the set waited about 409 ms for the uncommitted write. My control probe: a set waiting on an uncommitted subscription write that then commits answers 200. |
| I3: the "every other path" claim not proved | **Half fixed**: see I3-r2 | The `xr_app` case (`check_pf118_demo_marker.ts:162-165`) is real and fails without the trigger. The PF-15b booking case (`:159-161`) passes whether or not the trigger exists. |
| m1: repricing a plan | Fixed | Trigger `platform_plan_demo_kept_free` (`migration.sql:62-71`) and its fail case (cents and Stripe price). See Nit N3 for a remaining race on this ops-only path. |
| m2: "free" judged by the shown cents, not the Stripe price | Fixed | `plan.ts:5` and `platform_plan_is_free` both require no Stripe price. The fail case runs through the API ("Hidden paid (Sample)": 409). |
| N1: placeholders left in the PR body | Fixed | The suites were filled in at `ed12c1dc41`, but `TYPECHECK_LINE` was still there (`pr-body.md:31`). Records-only commit `9f2bc5bb27`, pushed while this review ran, fills it in. It touches only the PR body, so nothing further is reviewed. |
| N2: `FirmHealth.demo` has no test | Reason accepted | It is one read of the marker. I checked it by hand in round 1, and part 2 tests it on screen. |
| P1: graph.mjs misses template-string routes | Pre-existing, as logged | |
| Breaker n1 (no step-up) and n2 (the rollback deletes every `system/firm:edit` grant) | Reasons accepted | n1 follows PF-27's lock and unlock, and a written reason is required. n2: this migration is the only one that seeds `system/firm:edit` (checked with grep over `prisma/migrations`). |

## Findings

**I3-r2 Important (round-1 I3, not repeated): the PF-15b booking case passes without the trigger** (bug class: test proves nothing).
`tests/check_pf118_demo_marker.ts:159-161` calls `PlanBookings.book()` on firm A. Firm A's subscription is `ACTIVE`. From $0, every paid plan is a raise, and a raise on a non-trial subscription is refused by PF-15b's own booking rule ("a raise applies at once"). That refusal happens before any `plan_id` write, so the case never reaches `platform_subscription_demo_paid`. Round 1 asked that each case fail when the trigger is dropped. Probe results:
* **PROBE1:** with the trigger disabled, the same call still gives 409 `PLAN_RAISE_NOT_BOOKED`, the plan is unchanged, and the case passes.
* The path that does write `plan_id` is a booking during a trial: `20261121130000_pf15b_plan_booking/migration.sql:75-77` applies it at once inside the definer.
  * **PROBE2:** the same call with A's subscription set to `TRIAL` and a trial end 10 days ahead is refused by the database: `23514 platform_subscription_demo_paid: a demo firm cannot move to a paid plan`. The plan stays free.
  * **PROBE3:** the same call with the trigger disabled applies, and the plan becomes Team.

So the code is right, but the claim "every other path … is refused by the database" is not proved for PF-15b, its only real `plan_id` writer besides PF-16.
Fix: before the booking case, set A's subscription to `status = 'TRIAL', trial_ends_at = now() + interval '10 days'`. Expect `/platform_subscription_demo_paid/` and the plan unchanged, then restore the status. Drop `PLAN_RAISE_NOT_BOOKED` from the regex.

**I4 Important (new, in this diff): the marker's `FOR SHARE` takes its locks in the opposite order to the billing webhook, so the two can deadlock and the set answers 500** (bug class: lock-order inversion, deadlock).
* The set takes its locks in this order:
  1. the firm row `FOR NO KEY UPDATE` (`demo-firm/service.ts:46`);
  2. the subscription rows `FOR SHARE` (`:68`, and again in the trigger at `migration.sql:44`).
* The webhook's `refresh()` (`billing/webhook.ts:137-156`) takes its locks in the opposite order:
  1. it updates the subscription row on every refresh (`:150`);
  2. it then updates the firm row whenever the firm's status moves (`:156`, for example when a trial ends, or on a payment hold).
* If the two overlap on one firm, each waits for the other. PostgreSQL aborts the set after `deadlock_timeout`, and the Owner gets an unhandled 500 instead of words.
* **PROBE4:** session 1 updated B's subscription. The set was then called, and session 1 then updated B's firm row. Result: set **500** "Internal server error", session 1 committed, and the database's `deadlocks` counter went 0 to 1.
* The control (session 1 commits without touching the firm row) answers 200.

Before this diff the set did not lock subscription rows, so this is new. Nothing is written wrongly (the set rolls back), but it is a 500 on a billing-adjacent path, and it is the "never a 500" that the M2 test itself names.
PF-27's lock already solved this exact case (`firm-lock/service.ts:16,58`, "billing's lock first (B1)"), and PF-118 says it follows PF-27.
Fix: in `DemoFirms.change`, before the firm row lock, add `select pg_advisory_xact_lock(hashtext('plat_billing:' || id))`. This is the webhook's first lock, so the set and the webhook then queue in one order. Add a two-session test like PROBE4 that gives 500 today.

Lock orders I checked and found safe (no new finding):
* **The set and PF-16's change, repair or withdraw:** these are mutually exclusive through the non-blocking `plan-change` try-lock, so neither waits for the other.
* **The set and PF-15b's `book`, `withdraw` and `applyDue`:** these take the firm row first (`plan-booking.ts:62,98,117`), as the set does, so they queue.
* **PF-16's case-open lock:** the set does not take it.
* **The `platform_plan` trigger and PF-15's limit changes:** limit changes lock `platform_plan` `FOR UPDATE` (`limit-changes.ts:53`) but write no price column, so `UPDATE OF` never fires.
* **The trigger and `stripe-setup.ts:159`:** this writes only Stripe price columns. A $0 plan keeps them null, so the new values are free and pass.
* **Seeds:** no seed updates price columns.

**N3 Nit: the m1 trigger can still race a marker being set** (bug class: write skew, ops-only path). The set's trigger judges the plan through `platform_plan_is_free(s.plan_id)` (`migration.sql:45`) without locking the plan row, and `platform_plan_demo_kept_free` reads the marker without a lock. An uncommitted reprice and a marker can both commit. No runtime route reprices a plan (the breaker's m1 exposure), so this is safe to leave. Fix if wanted: in `platform_firm_demo_free_plan`, lock the plan row as well (`… JOIN platform_plan p ON p.id = s.plan_id … FOR SHARE`).

## Journey test (reviewer role; API only, since part 1 has no screen)
Persona: our Platform Owner. Evidence: the suite's 25 HTTP and database journeys on its own 127.0.0.1 port, and my four probes (above).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Set and clear: 200 |
| Next step obvious | ½ | No screen yet; each 409 says what to do |
| Plain words | 1 | 409 `PLAN_CHANGE_IN_PROGRESS`: "This firm's plan is being changed right now. Nothing was changed: try again in a minute." |
| Feedback and state | 1 | `demo`, `reason` and `setAt` returned |
| Correct data | 1 | The write skew is closed (M2 case and control), and the Stripe charge race is closed (M1 case) |
| Error recovery | ½ | I4: a set that meets a webhook refresh gets a bare 500 after a 1 s stall |
| Accessibility and screen sizes | ½ | Not applicable (no screen) |
| Speed | 1 | 12–25 ms per call; about 400 ms only while it waits for a plan write in flight, by design |
| Visual quality | ½ | Not applicable (no screen) |
| Trust and sources | 1 | Who, when and why are recorded; the firm's trail stays neutral |

**Journey score: 8.5 / 10** (7.5 in round 1). Fixing I4 makes error recovery 1, which gives 9.

## Scorecard (screen-review D1–D20, BIC-01–BIC-20)
Not applicable: part 1 is schema and runtime with no screen. D17 and D20 stay with the founder.

## Questions (left-out work, for the tech lead)
1. Round 2 is the last round. I3-r2 and I4 are open Important findings: the tech lead decides between a `Lead allows round 3:` line and a fresh reviewer (REVIEW.md §6). Both fixes are small: one test-setup line plus a regex, and one advisory-lock line plus a two-session test.
2. Not checked here: the API typecheck (out of memory on this machine; CI runs it).

Reviewer: Block ed12c1dc41ebe709647085c0bb2e8483055ac9ff
