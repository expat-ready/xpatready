# Review: PF-118 part 1, the Demo firm marker (R1.118, platform analytics)

Reviewed commit `098ab7cef1a1ca9f6594304f086e5a70ed3b05c4` (diff against origin/main `8bfbfcf94d`), round 1. Risky PR (migration, permissions, billing: REVIEW.md §5).
While this review ran, commit `12f85c5615` (the builder's answer to the breaker's round 1) was pushed. It is **not** reviewed here: round 2 is diff only, `git diff 098ab7cef1..12f85c5615`.
Paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless shown otherwise.

**Summary: 3 Important, 2 Nit, 1 Pre-existing.** Verdict: **Changes** (each Important has a clear fix). I1 and I2 confirm the breaker's B1, M1 and M2 independently; they are not new causes.

## What I ran (isolated copy `rev_pf118` on :4493, own scratch databases, US$0, no live calls; stopped after)
* `tests/check_pf118_demo_marker.ts`: **19 passed, 0 failed**.
* `tests/check_pf12_walls.ts` (PF-12, the database walls between firms): **109 passed, 1 failed** (see I1).
* `tests/check_aud3_access.ts` (AUD-3, every route's declared access): 67/0. `tests/check_bypass_uses.ts`: 52/0. `tests/check_pf8b_f7_data_walls.ts` (PF-8b F7, seeds under the walls): 17/17.
* API typecheck: `tsc` ran out of memory on this machine, so it was not checked here (CI checks it).
* A two-session write-skew probe in psql, and the API journeys and break-it pass (below).

## Findings

**I1 Important: the two new trigger functions break PF-12's rule, and its guard suite is red** (bug class: wall convention broken, guard fails).
`prisma/migrations/20261204124500_shared__pf118_demo_firm/migration.sql:40` and `:50` create `platform_firm_demo_free_plan()` and `platform_subscription_demo_paid()` as SECURITY INVOKER, owned by the migration role. PF-12's rule is that every trigger function on a firm table is SECURITY DEFINER and owned by `xr_wall_reader`, so that its cross-table read sees every firm's rows. `check_pf12_walls.ts` fails "every trigger function on a firm table runs as xr_wall_reader" and names exactly these two functions.
Effect: as an invoker, `platform_subscription_demo_paid` reads `platform_firm_demo` through the caller's row security. A writer with no `app.firm_id` and no BYPASSRLS sees no marker, so the paid plan goes through.
Fix: `ALTER FUNCTION … SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp; ALTER FUNCTION … OWNER TO xr_wall_reader;` for both functions, inside PF-8b F4's `GRANT CREATE ON SCHEMA public TO xr_wall_reader … REVOKE CREATE` hand-over (as `20261202233700_shared__pf113_maintenance/migration.sql:119-132`). `rollback.sql` must still drop them, which the test's rollback-and-reapply step already covers.

**I2 Important: setting the marker races a plan change** (bug class: race, write skew on a billing rule).
Nothing serialises the marker against a write to `plan_id`:
* `platform_firm_demo_free_plan` (`migration.sql:42`) reads the live subscription without a lock.
* `DemoFirms.change` locks only the firm row (`api/src/platform/demo-firm/service.ts:46`).

Two ways this goes wrong:
1. **Shown in psql.** Session A inserts the marker on a $0 firm and holds its transaction open. Session B moves the same firm's `plan_id` to the paid `firm` plan, and B's trigger cannot see A's uncommitted marker. Both commit. Result: `marked=1, plan=firm`.
2. **Through the app.** PF-16's plan change checks the marker in `plan()` (`api/src/platform/billing/plan-change/service.ts:58-59`). That check runs before the change takes the firm row lock (`:150`) and before it charges the card (`:160`). If the marker is set in that window, the "now" change charges in Stripe and `writeOurs` is then refused by the trigger. The firm is charged for a paid plan while our record stays Internal and Demo.

Fix:
* In `DemoFirms.change`, take PF-16's own lock: `pg_try_advisory_xact_lock(hashtext('plan-change:'||id))`, refusing with 409 `PLAN_CHANGE_IN_PROGRESS` when it is held.
* In `platform_firm_demo_free_plan`, read the live subscription `FOR SHARE`, so a concurrent `plan_id` write either waits for the marker or refuses it.
* Add a two-session test that fails without the lock.

**I3 Important: the "every other path" claim is not proved** (bug class: test proves nothing).
`tests/check_pf118_demo_marker.ts:124` proves "every other path (a booking's renewal apply, a direct write) is refused" with one direct `UPDATE` run as `xr_studio`, the superuser. A superuser bypasses row security, so this check passes even with I1's blind spot. It never drives PF-15b's booking (`api/src/platform/entitlements/plan-booking.ts` `book()`, where a raise applies at once inside `xr_wall_reader`'s definer), and never runs as `xr_app`.
Fix: add one fail case through `PlanBookings.book()` to a paid plan under `withFirm`, and run the direct write as `xr_app` with the firm's session (the `asApp` helper at `:146`). Each case must fail when the trigger is dropped.

**N1 Nit: placeholders left in the PR body** (bug class: placeholder evidence).
`product/qa/reviews/claude-screens-pf118-demo-marker.pr-body.md:29` still reads "SUITES_LINE · TYPECHECK_LINE". The neighbouring suites were never reported, which is how I1 got through. Fix: list each suite with its result.

**N2 Nit: the new list field has no test** (bug class: untested field).
`FirmHealth.demo` (`api/src/platform/system-console/firms.ts:224`) has no assertion, although the PR body lists it under "What changes". I checked it by hand on :4493 and it read true and false correctly. Fix: one assertion on `GET /api/system/firms`.

**P1 Pre-existing: the graph tool misses these routes' test** (bug class: tool false positive).
`product/tools/graph.mjs` lists both new routes under G3 ("API route no test reaches"). The suite does call them, through template-string paths (`D`, `C` at `tests/check_pf118_demo_marker.ts:87`), which the tool does not recognise. This is a tool limit for a later row; this PR changes nothing for it.

## What held
* **The key:** the DO block that seeds `system/firm:edit` has the same shape as PF-8b F7's and PF-115's DO blocks (only the inserted rows differ). It is seeded on the Owner and Admin only, and the suite's holders check passes.
* **Rights:** Support, Billing and a firm's Owner token get 403, and no session gets 401.
* **Table rights:** `xr_data` loses write and keeps its own-row read. `xr_staff_bypass` gets SELECT, INSERT and DELETE, as PF-15's staff-only table (`20261119051500_pf15_limit_changes:125-126`). The policy and firm-first trigger match PF-12.
* **The bypass use** is declared beside its module, with a route regex and a per-firm audit line (`check_bypass_uses` is green).
* **AUD-3:** both routes carry `@ChangesFirm` (`check_aud3_access` is green).
* **The plan-change 409:** `DEMO_FIRM` comes before any billing call, and the suite's mutation case fails it.
* **The rollback** runs in one transaction, and the migration then applies again; `migrate diff` is clean.
* **Sign-up** cannot hit the trigger (a new firm cannot be marked yet). PF-15b's renewal apply cannot carry a paid move on a $0 firm: from $0, any paid plan is a raise, so it applies at once (checked on :4493: "a raise applies at once, it is not booked").

## Journey test (reviewer role; API only, since part 1 has no screen)
Persona: our Platform Owner, signed in on :4493 through the local stand-in. Journeys:
1. Mark a $0 firm with a French and Japanese reason: 200, the reason is stored, one firm audit line, our console's ALLOWED line.
2. Mark it again: 409 ALREADY_DEMO.
3. A paid-plan firm: 409, in words naming "Team (Sample)".
4. A blank reason, a 700-character reason, or an extra field: 422 naming the field.
5. Clear it: 200. Clear it again: 409 NOT_DEMO.
6. The firm list flag reads true, then false.
7. Three sets at once (a double click): 200, 409, 409, with exactly one marker row.
Every call answered in under 50 ms.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 and 5 |
| Next step obvious | ½ | No screen yet; each 409 says what to do |
| Plain words | 1 | "only while it is on an Internal ($0) plan; this firm is on Team (Sample)" |
| Feedback and state | 1 | `demo`, `reason` and `setAt` returned |
| Correct data | ½ | The walked data is right, but I2's write skew leaves a firm marked on a paid plan |
| Error recovery | ½ | I2: charged in Stripe, then refused |
| Accessibility and screen sizes | ½ | Not applicable (no screen) |
| Speed | 1 | Under 50 ms per call |
| Visual quality | ½ | Not applicable (no screen) |
| Trust and sources | 1 | Who, when and why are recorded; the firm's trail stays neutral |

**Journey score: 7.5 / 10, not a pass.** Fixing I2 raises correct data and error recovery to 1 each, which makes 8.5.

## Scorecard (screen-review D1–D20, BIC-01–BIC-20)
Not applicable: part 1 is schema and runtime with no screen (BACKLOG PF-118; screens are part 3). D17 and D20 stay with the founder.

## Questions (left-out work, for the tech lead)
1. "Internal ($0)" means both prices are 0 or empty, a Sample reading. I agree with keeping it until a plan is coded Internal.
2. Not checked here: the breaker's m1 (repricing a plan) and m2 (judging "free" by the shown cents rather than the Stripe price). They are answered in `12f85c5615`, which is for round 2.

Reviewer: Changes 098ab7cef1a1ca9f6594304f086e5a70ed3b05c4
