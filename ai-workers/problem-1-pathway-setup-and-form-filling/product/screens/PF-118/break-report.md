# Break report: PF-118 part 1 (R1.118, platform analytics): the Demo firm marker

Branch `claude/screens-pf118-demo-marker` at `098ab7cef1` (diff against origin/main `8bfbfcf94d`). Breaker: Claude (QA lane), 2026-12-04.
How it was run: scratch copies of `tests/check_pf118_demo_marker.ts` in `studio/var/brk_pf118/` (ignored by git, deleted afterwards). They used the test's own app, which listens on a random 127.0.0.1 port, and scratch databases `xr_studio_brkpf118_*`, all dropped. Port :4400 was never used. PF-16 (plan change) ran against `fakePlanChange` and `fakeBilling`. Cost: US$0, no model call. The row's own check: 19/0, reproduced.
Scope: what the PF-118 part 1 row and the PR body list. Part 2 (the snapshot) and part 3 (the screens) are not built yet, so they are not findings.

## Findings

**B1 Blocker: the repo's PF-12 (firm walls) guard suite fails on this branch.**
- What I did: ran `tests/check_pf12_walls.ts` on the branch.
- Expected: 110/0.
- Actual: 109/1. `FAIL PF-12 guard pass: … every trigger function on a firm table runs as xr_wall_reader — ["platform_firm_demo trigger function platform_firm_demo_free_plan", "platform_subscription trigger function platform_subscription_demo_paid"]`.
- Why: both new trigger functions are owned by `xr_studio` and run with the caller's rights (`prosecdef = f`). The PF-12 rule is that a trigger function on a firm table is SECURITY DEFINER, owned by `xr_wall_reader`, so its cross-table check sees every firm's rows. These two read `platform_firm_demo` and `platform_subscription` under the caller's RLS instead.
- Where: `prisma/migrations/20261204124500_shared__pf118_demo_firm/migration.sql:40` and `:50`. Compare PF-15b's `platform_subscription_change_book`, which is owned by xr_wall_reader as SECURITY DEFINER.
- Related: the PR body's Checks line still holds the placeholders `SUITES_LINE · TYPECHECK_LINE` (`qa/reviews/claude-screens-pf118-demo-marker.pr-body.md:29`). The suites were apparently not run, which is why this was missed.

**M1 Major: a marker set during a PF-16 "now" plan change leaves the firm charged on a paid plan while our record says Internal and Demo.**
- What I did: started a plan change from Internal to Team (Sample) of kind `now`. Inside the first Stripe `current()` call (after `plan()` had passed the demo check), I POSTed `/demo` as the Platform Owner.
- Expected: the set waits for the change, or the change is refused before any charge.
- Actual:
  - The set returned 200 and was committed.
  - The change then took the firm lock and charged 4950 cents (`changeNow`). Stripe is now on `price_teamMonth`.
  - `writeOurs` was refused by `platform_subscription_demo_paid` with a raw Prisma error, i.e. an unhandled 500 for the Owner after the charge. Nothing undoes the Stripe change.
  - Our subscription stays on Internal and the firm stays marked. Its next preview answers 409 DEMO_FIRM, so PF-16's "repair" path cannot reconcile it either. Stripe keeps billing Team while the firm is left out of Business numbers.
  - Reproduced 4 runs out of 4.
- Why: the demo check sits in `plan()` before the firm row lock. The set takes `FOR NO KEY UPDATE` on the firm row, but the "now" path only takes that lock later (`billing/plan-change/service.ts:150`), and the charge comes after it (`:160`).
- Where: `billing/plan-change/service.ts:58-59`, `:150`, `:160`, `:186`; `demo-firm/service.ts:46`.

**M2 Major: the "every path" database guard is not safe under concurrency (write skew).**
- What I did: in session T1, ran `BEGIN; UPDATE platform_subscription SET plan_id = <Team (Sample)>` without committing. Then POSTed `/demo` (it was not blocked, 200). Then committed T1.
- Expected: one of the two is refused.
- Actual: both committed. The firm is marked Demo and on a paid plan, which breaks the row's own rule.
- Why: each trigger reads the other table under READ COMMITTED and cannot see the other's uncommitted row. A `plan_id` write takes no lock that the set takes, and vice versa.
- Real exposure: PF-16's `repair` write (`service.ts:140` → `:186`, which holds no firm lock), and any future writer.
- Where: `migration.sql:40-57` and `demo-firm/service.ts:63`. The set also reads the subscription without `FOR UPDATE`.

**m1 Minor: repricing a plan bypasses both triggers.**
- What I did: `UPDATE platform_plan SET monthly_price_cents = 4900` on the Internal (Sample) plan while a firm on it is marked.
- Expected: refused, or the marker cleared.
- Actual: accepted. The marked firm is now on a paid plan (`platform_plan_is_free` returns `f`).
- Exposure: no runtime route writes the cents columns (only migrations or ops do), hence Minor.
- Where: `migration.sql:35-57`. There is no trigger on `platform_plan`.

**m2 Minor: "a free plan" is judged by the display-only cent columns, while a charge uses Stripe price ids.**
- `isFreePlan` (`demo-firm/plan.ts:3`) and `platform_plan_is_free` (`migration.sql:35`) treat NULL prices as $0.
- Migration `20261122030000_qa741_sample_plan_prices` says those columns are display placeholders and "a charge only ever uses a Stripe price id".
- So a plan with empty cents but a `stripe_monthly_price_id` counts as Internal: it can be marked, and a demo firm can move to it through PF-16 and be charged.
- This is the Sample reading the PR already asks the tech lead about (Question 1). It is listed so the ruling covers the Stripe price id as well.

**n1 Nit: no step-up on the two routes.**
- They declare no `@SystemStepUp()`. A 2-hour-old Owner token got `401 TOKEN_EXPIRED` (session expiry), but within a session's life no recent sign-in is asked for.
- This matches PF-27's lock and unlock (`firm-lock/routes.ts:17,20`), so it is consistent. Noted only because staff-access changes and platform settings do require step-up.
- Where: `demo-firm/routes.ts:16,19`.

**n2 Nit:** `rollback.sql:14` deletes every `system/firm:edit` row. That key is the general Firms edit key from SA-07 Appendix A, so a later item that also seeds it would lose its grants on a PF-118 rollback. Worth one comment line.

## What held
- **Permissions:**
  - Support, Billing, Auditor and Content publisher: 403.
  - A firm Owner's token: 403 (the system plane's wall).
  - No token: 401. Garbage bearer: 401.
  - A 2-hour-old token: 401.
  - Nothing was marked by any refused call.
  - Only Owner and Admin hold the key after the migration.
- **Bodies:**
  - `null` or a string body: 400. Array: 422.
  - 501 characters: 422 REASON_TOO_LONG.
  - Blank, zero-width only, a number, or 500 emoji (no letter or digit): 422 REASON_REQUIRED.
  - An extra field or `__proto__`: 422 naming the field.
  - A NUL in the reason is stripped, and the stored text is clean.
  - 500 Chinese characters, and 250 combining-accent pairs (500 code points): 200, within the database's 500 check.
- **Ids:**
  - Upper-case UUID, a trailing slash, and `/FIRMS/…/DEMO`: 200 on the same firm, with exactly one `platform.bypass` line each.
  - `%20` suffix, the all-zero UUID, and a 5000-character id: 404 with nothing written.
- **Races:**
  - 5 parallel sets: one 200 and four 409 ALREADY_DEMO, with one audit line.
  - Clear, set and clear in parallel: these serialise on the firm row (200 / 409 / 409, final state consistent).
- **Walls:**
  - `xr_app` and `xr_data`: INSERT, UPDATE and TRUNCATE on `platform_firm_demo` are denied.
  - With no firm set, reads return 0 rows. Another firm sees none.
  - `xr_app` moving its own subscription to a paid plan while marked is refused by the trigger.
- **Other paths:**
  - PF-15b's renewal booking of a raise (Internal to Team) is refused by its own "a raise applies at once" rule.
  - Its trial booking takes the firm lock, so it serialises with the set.
  - The Stripe webhook `refresh` never writes `plan_id`.
  - Sign-up inserts a brand-new firm, which cannot be marked yet.
- **Other suites:** `check_bypass_uses` 52/0, `check_pf8b_f7_data_walls` 17/17, `check_pf12b_doors` 33/0.
- **Rollback:** apply → rollback → apply passes, and `migrate diff` is clean (row check).
- Unexplained: one of six full runs gave a single 500 on a set call (no log line kept). I could not reproduce it, so it is not counted.

Verdict: Block. B1 Blocker (`migration.sql:40,50`: the PF-12 guard suite fails); M1 Major (`billing/plan-change/service.ts:58-59,150,160`: charged in Stripe, our record on Internal, demo stuck); M2 Major (`migration.sql:40-57`, `demo-firm/service.ts:63`: write skew between marker and plan_id); m1 Minor (`migration.sql:35`: plan repricing bypasses it); m2 Minor (`demo-firm/plan.ts:3`: free judged by display cents, not the Stripe price); n1 Nit (`demo-firm/routes.ts:16,19`: no step-up); n2 Nit (`rollback.sql:14`: removes a shared key).
