# Review: PF-113 part 1 (R1.113, platform-wide maintenance mode: schema + runtime), round 1

**0 Important, 3 Nit, 0 Pre-existing**

* Commit reviewed: `ed7774bd282745a32d39b5ab28b957f176fc3f10` on `claude/runtime-pf113-maint`. Base `e298580f5`; diff read in full with `git diff origin/main...ed7774bd2` (12 files, +778).
* Checked against: the BACKLOG row PF-113 (`task-spec.py PF-113`, part 1 only: its Done when, touch list, tests and rollback), the PR body draft, root `REVIEW.md` and `rules/review-judgement-rules.md`.
* Risky PR (REVIEW.md §5): it changes the schema with a migration, and permissions (a new staff key and a new firm-wall bypass use). There is no open Important finding to resolve.

## What I ran (this copy, exact head)
| Check | Result |
|---|---|
| `tests/check_pf113_maintenance.ts` | 22 passed, 0 failed, exit 0 |
| `tests/check_pf4s_system_signin.ts` (gains the key's Appendix A entry) | 104/104 passed |
| `tests/check_bypass_uses.ts` (the new `maintenance.bypass.ts`) | 52 passed, 0 failed |
| `tests/check_pf6b_permission_rules.ts`, `tests/check_features_registry.ts` (load every feature file) | 42/42, 27/27 |
| `tests/check_pf28_inputs.ts` against an isolated copy on :4433 (input sweep over every route, the new POST included) | 51/51 passed |
| `migration-slots.py check e298580f5..ed7774bd2`; `migration-slots.py mergify --check .mergify.yml` | both PASS |
| Live, isolated copy `rv_pf113` on :4432 (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), stopped afterwards | see below |

The live walk used the Sample Platform Owner and the firm `sample-firm` / `user-R`:
* Off: `GET /api/platform/me` answers 200.
* `POST /api/system/maintenance` with on, both messages, an end one hour ahead and a reason: 200.
* While on:
  * The firm route answers 503 `MAINTENANCE_MODE` with `message.en`, `message.fr`, `estimatedEnd` and `Retry-After: 3600`. It does so signed in and signed out.
  * `/api/health`, `/api/health/ready` and `/api/system/me` answer 200.
  * `/` (the web app) answers 200.
  * `/api/system/../platform/me` and `/api/system/%2e%2e/platform/me` answer 404. Express does not resolve them to the firm route, so the open prefix cannot be used to reach a firm route.
  * `//api/system/me` with the staff token answers 403 from PF-4s's wall (PF-4s: our staff's sign-in).
* The state read shows who, when, the reason and the history.
* Off with a reason only: 200. The firm route answers 200 at once.

## Done when (row, part 1): each line proved
* **MM1, firm and portal routes:**
  * Off, both answer 200. On, both answer 503 with both messages and the end, and `Retry-After` when an end is set. On with no end, there is no `Retry-After`.
  * Proof: `check_pf113_maintenance.ts:136-138`, `:167-172`, `:208-215`. Guard: `guard.ts:43-57`.
  * The PR's mutation lines show that removing the 503 or the header fails these checks.
* **MM2, console and health stay open:** `:173-177`. Matching rule: `guard.ts:22-27`, also unit-checked at `:219-221`.
* **MM3, refused input:**
  * The 422 names the field for each case: no French message, a blank French message, no reason, an end in the past, a message over 500 characters.
  * The state is unchanged, no event is written, and each refusal writes one REFUSED line. Proof: `:141-150`.
* **MM4, staff without the key:**
  * Support and Admin get 403 `MISSING_PERMISSION` with a REFUSED line. Firm and client tokens are refused. Reading without the key is refused. Proof: `:151-156`.
  * Only `platform-owner` gets the key: `migration.sql:144`.
* **MM5, one audit line and the emails:**
  * Each change writes one ALLOWED line with before, after and reason (`:161-166`, `:213-216`).
  * Each active Platform Owner gets one email.
  * No email goes to a deactivated owner or to one whose grant ended. The query is at `state.ts:161-164`.
* **MM6, the cache:**
  * A change made elsewhere is seen within 5 s on the fake clock: still 503 at 4 s, 200 at 5 s (`:186-192`).
  * A failed read keeps the last value, twice. Before any read it answers off. Concurrent callers share one read. A hung read times out (`:193-205`).
* **MM7, the key after the migration and after the rollback:** `:238-248`.
* **MM8, apply, roll back, re-apply:**
  * The migration applies, rolls back cleanly and applies again (`:245-250`).
  * `prisma migrate diff` against the schema is empty (`:251-256`).

Also proved: the database rules (one row, no delete, insert-only events, the facts checks) at `:223-228`, and the walls at `:229-233`. On the walls, a firm session may call only `plat_maintenance_current()`. `xr_app` and `xr_staff_bypass` cannot read either table.

## The two stated deviations (judged on the evidence)
1. **The guard is middleware (`server.use`), not a Nest `APP_GUARD`: accepted.**
   * The row's intent is one global check, registered from the feature file and not from `main.ts`. That holds: `features/platform-maintenance.ts:13-16`, and `main.ts` is untouched.
   * Nest runs global guards in registration order. An `APP_GUARD` registered here would run after core.ts's `ConfigReadGuard` and the earlier features' guards. Those answer 401 or 403 first, and read sessions from the database.
   * The suite checks that order on purpose. A case-side read with no person (`/api/runtime-probe`), the firm path in capitals and the firm sign-in must all be 503 (`:168-172`).
   * Installing middleware from a provider constructor is the merged precedent: PF-4s's `SystemPlaneWall` (`system-identity/guard.ts:180-187`) and `web-address/routes.ts:37-39`.
   * The live copy confirms the guard runs before the firm guard: signed out, `/api/platform/me` answers 503, not 401.
2. **The fourth file `maintenance.bypass.ts`: accepted.**
   * `check_bypass_uses.ts` rule B allows `defineBypassUse` only in a `*.bypass.ts` file (P-785 (2)). Rule A keeps `BYPASS_USES` frozen. The suite passes 52/52.
   * The use is limited to `POST /api/system/maintenance` and audits as `platform`. It is needed because the Platform Owners' notices are firm-less `PLATFORM_ACCOUNT` outbox rows (PF-19p, the platform's account mail) in the same transaction.
   * It is a permissions change, so it is in the Lead's P-423 read. The PR body says so.

The extra `.mergify.yml` slot and the Appendix A entry in `check_pf4s_system_signin.ts` belong to the row (judgement rule 12: every file in the diff belongs to the row):
* `migration-slots.py check` refuses a new schema file that has no slot.
* PF-4s DW1 compares every seeded key with its list, so a new key without the entry would fail that suite.

## Findings
**N1 (Nit; class: cache write race).** `api/src/platform/maintenance/state.ts:52-55` and `:65`.
* `put()` sets `last` after a change is committed. A refresh read already in flight was started before the commit; its `.then` runs later and overwrites `last` with the old state, then resets `readAt`.
* The same happens when two owners change it at the same moment: the commits and the `put()` calls can land in opposite orders.
* Scenario: a firm request starts a refresh at t. The Owner's "on" commits at t+10 ms, and `put(on)` runs. The read, snapshotted before the commit, resolves at t+15 ms with off. This process serves firm routes for up to 5 more seconds.
* This stays within the row's "within 5 seconds", so it is not Important. It does contradict the PR's "a change made in this process is seen at once".
* Fix: keep a version counter that `put()` bumps, and have the in-flight read drop its result if the counter moved. Or narrow the claim in the PR body and the comment.

**N2 (Nit; class: inconsistent audit format).** `migration.sql:105` builds `prior` with `jsonb_build_object(..., 'estimatedEnd', cur.estimated_end)`.
* Postgres writes that as `2026-12-02T11:00:00+00:00`. The `after` side is `toISOString()` (`…Z`), from `state.ts:90` and `:140`.
* One audit line therefore holds two date shapes. A reader or export that compares `before.estimatedEnd` with `after.estimatedEnd` as text sees a change where there is none.
* Fix: build the `before` from `r.prior` through `plain()` or `new Date(...).toISOString()`, or have the definer return `to_char(... AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`.

**N3 (Nit; class: test title contradicts its check).** `tests/check_pf113_maintenance.ts:219`.
* The title says "`//api/system` … stay closed". The check at `:221` asserts `!closedDuringMaintenance("//api/system/me")`, which means open. That matches `guard.ts:26-27`: repeated slashes count as one.
* Fix: change the title to "`//api//platform/me` closed, `//api/system/me` open (read as `/api/system/me`)".

## Questions (left-out work, P-582, for the Lead to row or register)
* **Webhooks get 503 while maintenance is on.**
  * `/api/hooks/stripe` (`billing/routes.ts:27`) and the card Connect hook are under `/api`, so they answer 503 too. The live check confirmed `POST /api/hooks/stripe` → 503.
  * This follows the row ("every route outside `/api/system/`, `/api/health`"). SA-12-20 only names "firm / client endpoints", so whether payment webhooks should stay open is a product call. Stripe retries, but a long maintenance window delays payment events.
  * Recommend a register line, not a change here.
* **Console indicator for every staff member (part 2):** the PR body already raises that the indicator needs a read every staff member can make. I agree with the proposed `GET /api/system/maintenance/status` (on and the end only).
* **The non-superuser branch is not tested.** The F7 branch (lift FORCE inside the statement) in `migration.sql:135-143` and `rollback.sql:8-13` only runs when the runner is neither superuser nor BYPASSRLS. The suite runs as `xr_studio`, which is superuser, so that branch is not exercised here. The same is true of the earlier key seeds (AUD-3, AUD-3b). Worth one test that runs it as a non-superuser runner, as RDS will.

## Journey test
Not applicable to this part. Part 1 has no screen: the console page, the indicator and the firm and client maintenance page are part 2 (`tests/check_pf113_maintenance_browser.ts`). The journey score belongs to part 2's review. No journey report is written for part 1. The API journeys were walked live (above) instead.

Reviewer: Approve ed7774bd282745a32d39b5ab28b957f176fc3f10
Verdict: Approve ed7774bd2
