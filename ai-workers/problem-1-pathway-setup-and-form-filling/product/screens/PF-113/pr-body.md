Migration: `20261202100000_shared__pf113_maintenance` adds two new tables (`plat_maintenance`, one row seeded off; `plat_maintenance_event`, insert-only), their rule triggers, five `plat_maintenance_*` functions, and one data row in `plat_system_role_permission` (the key `system/maintenance-mode:toggle` on the Platform Owner only). No existing table, row or function changes. It ships a `rollback.sql`. Area `shared` (it writes platform-maintenance's new tables and platform-system's role keys). Changed shared file: `.mergify.yml` gains the slot `mig-platform-maintenance` for the new schema file (`migration-slots.py mergify --write`, as AS-1g and PF-4p did; Lead-read, P-423). The Lead reads the migration before the label (P-600, P-601).

## Explainer
What changed: our staff can now switch the whole platform into maintenance mode. While it is on, every firm and client request answers "503, down for maintenance" with an English and a French message and an estimated end. Our staff console and the health checks keep working, so we can always switch it off again.
Why: R1.113 (map row 113; SA-12-20, SA-12-22, SA-12-25). Before this there was no way to stop firms and clients using the app during an upgrade or an incident.
What could break: (1) While it is on, every `/api` path except `/api/system/*` and `/api/health*` answers 503, including sign-in and the demo routes; that is the point, but a forgotten "on" stops everyone (the Platform Owners get an email at each change, and part 2 adds a banner in the console). (2) The check runs on every `/api` request; it reads the database at most once every 5 seconds per process. (3) If the database cannot be read, the last value read is kept; a process that never managed a read treats it as off.

Rules settled: platform-wide only, per-firm parked: SA-12-20@876affc4; bypass token parked, the console is the way back in: SA-12-21@2173c6b1; 503 body `{ code, message (EN and FR), estimatedEnd }`, console and health open: SA-12-20; audited and the Platform Owner notified: SA-12-22@fe9a3290; the audit line in the change's transaction with before and after: SA-12-25@09fb6d23; R1.113 in Release 1: P-842. The row's own text settles the rest and says Sample where no source does: the key and its holder (Platform Owner only), 500 characters, the 5-second refresh, the end in the future, Retry-After. Mine (Sample, said here): the 2-second read limit, the 30-second Retry-After floor, 409 for the same state, "off" clears the end and keeps the last messages.

## What and why
R1.113, platform-wide maintenance mode. This PR is **PF-113 part 1** (schema + runtime) exactly as the BACKLOG row writes it; part 2 (the console page, the indicator and the firm and client app's maintenance page) is the row's second PR.
* **One state, platform-wide** (SA-12-20; per-firm maintenance and the bypass token are parked, SA-12-21): on or off, an English and a French message, an estimated end, who, when, the reason. Each change is one insert-only event with its reason. The database refuses a second row, a delete, an edited event, "on" without both messages, a blank reason.
* **Turning it on** needs both messages (Sample: at most 500 characters each; blank, zero-width-only or control characters refused) and a reason; the estimated end is optional and, when given, in the future. Otherwise 422 naming the field, nothing changed. Turning it off needs only a reason. The same state again is 409 `SAME_STATE`. Changing the messages or the end while on is a change like any other.
* **Who:** `system/maintenance-mode:toggle`, the team's key, held by the Platform Owner only (Sample: neither SA-06 v3.15 nor SA-07 v2.17 Appendix A names a holder). Main had no such key: the migration seeds it, the rollback removes it. Anyone else: 403, and a REFUSED line in our staff's trail (PF-4s's guard).
* **Each change:** in one transaction, the change and its event, one ALLOWED line in our staff's trail with the before, the after and the reason (SA-12-25), and one platform account email (PF-19p's outbox, `PLATFORM_ACCOUNT`) to each active Platform Owner (SA-12-22): ACTIVE staff with an open Platform Owner grant. The emails are queued after the commit. The firm-less outbox rows need our staff's bypass role, so the change runs on its own declared use `platform.console.maintenance` (`maintenance.bypass.ts`, P-785 (2)), which writes one firm-less `platform.bypass` line.
* **The guard:** while on, every `/api` path (any letter case, repeated slashes read as one, matched by a route or not) except `/api/system/*` and `/api/health*` answers 503 `{ code: "MAINTENANCE_MODE", message: { en, fr }, estimatedEnd }` (plus the usual problem fields), with `Retry-After` in seconds when an end is set (Sample floor 30 s once the end has passed) and `Cache-Control: no-store`. Paths outside `/api` (the web app's own files) and CORS preflights pass, so part 2's maintenance page can load.
* **The cache:** the guard reads `plat_maintenance_current()` (the one definer a firm's session may call: state and messages only, never who or why) at most once every 5 seconds (Sample), one read at a time for all requests; a change made in this process is seen at once. A failed read keeps the last value, logged as `maintenance_read_failed`; it never opens or closes every route on a database error.
* **Routes:** `GET /api/system/maintenance` (state and the last 50 changes) and `POST /api/system/maintenance` `{ on, messageEn, messageFr, estimatedEnd?, reason }`.

## Plan
1. Schema and migration with rollback (done). 2. State, cache, guard, routes, feature file (done). 3. `tests/check_pf113_maintenance.ts`, pass and fail per rule (done, 22/22). 4. Mutations (below). 5. Reviewer and breaker on the exact head (a global check on every route, P-303).

## Done when (this part); stop after 3 tries on any step
Green `ci` and `pr-suites`, a Mutation line per rule, `Reviewer: Approve <head>` plus the breaker's verdict. The row's tests, each with a pass and a fail, in `tests/check_pf113_maintenance.ts`:
* **MM1:** off, a firm route (`GET /api/platform/me`) and a portal route (`GET /api/portal/me`) answer 200; on, both answer 503 `MAINTENANCE_MODE` with `message.en`, `message.fr`, `estimatedEnd` and `Retry-After: 7200`. Also 503 before any other guard: the firm path in capitals, a case-side read with no person, an unknown `/api` path, the firm sign-in.
* **MM2:** on, `/api/system/me` (any case), `/api/health`, `/api/health/live` and `/api/health/ready` answer 200.
* **MM3:** on without the French message (or a blank one), without a reason, with an end in the past, or with a 501-character message → 422 naming that field; state unchanged, no event, one REFUSED line each.
* **MM4:** Support and Admin (no key) → 403 `MISSING_PERMISSION`, audited; a firm's and a client's token refused; reading without the key 403; state unchanged.
* **MM5:** each change (on, off) writes one ALLOWED line with before, after and reason, and one email to each active Platform Owner (two); none to a deactivated one or one whose grant ended.
* **MM6:** a change made elsewhere is seen by the guard within 5 seconds on a fake clock (503 at 4 s, 200 at 5 s); a failed read keeps the last value (twice); before any read it answers off; concurrent callers share one read.
* **MM7:** before the migration no role holds `system/maintenance-mode:toggle`; after it only the Platform Owner; after the rollback none.
* **MM8:** the migration applies right after itself, rolls back leaving nothing (tables, functions, key), applies again; `prisma migrate diff` against the schema is empty.
* Also: the database's rules (no delete, no second row, insert-only events, facts checks) and walls (a firm's session reads only `plat_maintenance_current()`; `xr_app` and the bypass role cannot read the tables).

Mutation: guard.ts closedDuringMaintenance always false -> MM1 "on, the firm route and the portal route ... answer 503", MM6 "seen within 5 seconds", the closed-paths check fail (exit 1)
Mutation: guard.ts no Retry-After header -> MM1 fails (exit 1)
Mutation: guard.ts /api/health not left open -> MM2 "the health routes still answer 200" and the closed-paths check fail (exit 1)
Mutation: state.ts the French message optional -> MM3 "422 naming that field" fails (exit 1)
Mutation: state.ts no check of an end in the past -> MM3 fails (exit 1)
Mutation: state.ts no REFUSED line on a refusal -> MM3 and "the same state again → 409 ... a REFUSED line" fail (exit 1)
Mutation: the route's key also seeded on the Admin role (migration) -> MM4 "Support and Admin → 403" fails (exit 1)
Mutation: state.ts owners read without the ACTIVE filter -> MM5 "none to a deactivated one" fails (exit 1)
Mutation: state.ts the ALLOWED line without the before -> MM5 "one ALLOWED line with the before, the after and the reason" fails (exit 1)
Mutation: state.ts the cache never reads again -> MM6 "still 503 at 4 s, 200 at 5 s" fails (exit 1)
Mutation: state.ts a failed read answers off -> MM6 "a failed read keeps the last value" fails (exit 1)
Mutation: state.ts no time limit on a read -> MM6 "a read that hangs counts as failed after its time limit" fails (exit 1)
Mutation: rollback.sql without the DROP TABLE -> MM7/MM8 "after the rollback ... both tables gone" and "applies again after its rollback" fail (exit 1)
(Each run on this copy with tests/check_pf113_maintenance.ts, then reverted; the rules: MM1-MM8 above.)

## Checks
* `tests/check_pf113_maintenance.ts`: 22 passed, 0 failed, exit 0 (scratch databases on this copy).
* `run-suites.sh --changed origin/main..HEAD` selects every suite (the migration is `shared`), so per `/next` §4 only my files' suites and the neighbours ran here; the PR's check runs the rest: `check_pf4s_system_signin` 104/104 (it failed 103/104 before its Appendix A list gained the new key, fixed in ed7774bd2), `check_bypass_uses` 52/52, `check_features_registry` 27/27, `check_pf12_walls` 110/110, `check_pf8b_f7_data_walls` 17/17, `check_prisma_schema` 8/8, `check_pf3_platform_schema` 75/75; each exit 0.
* `migration-slots.py check origin/main..HEAD`: PASS. `check-migration-additive.sh`: PASS. `own-migration-guard.py`: PASS. `module-cards.py pr`: PASS. eslint on the changed files: clean. `node product/tools/graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 415, the same as base.
* Walk on a fresh isolated copy of the branch (the real app through `main.ts`; `zsh tools/isolated.sh runtime_pf113 4431 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, stopped after): firm `GET /api/platform/me` 200 → Support turns on 403 → the Sample Platform Owner turns on with an end 200 → firm route 503 `MAINTENANCE_MODE` with both messages and `Retry-After: 3600`, a studio read 503, a demo route 503; `/api/system/me`, `/api/health`, `/api/health/live`, `/api/health/ready` and the web root 200 → the Owner reads the state (on, one change) 200 → turns off 200 → firm route 200. Exit 0. (Without the two identity settings the copy's sign-in stand-ins are off, so the first try proved nothing and is not counted.)
* Review and break: round 1 on ed7774bd2, in progress.

## Deviations (said, not silent)
* **The guard is installed on the HTTP server, not as a Nest `APP_GUARD`.** The row says "one global guard registered from the row's feature file, not from `main.ts`"; it is registered from `features/platform-maintenance.ts` and `main.ts` is untouched. But Nest runs global guards in registration order, and `main.ts`'s `ConfigReadGuard` and the earlier feature files' guards (the case door, PF-4p's, PF-4's) come first. As an `APP_GUARD` it failed MM1 on this branch: a case-side read with no person got 401 and the firm path in capitals 403 instead of 503, and those guards read sessions from the database first. So `MaintenanceGuard` installs itself with `server.use` when the app is built, as PF-4s's `SystemPlaneWall` does, and runs before every guard and controller. Matching is on the request path, not the route's declared path: Express ignores letter case and never resolves `..` or percent escapes, so the guard fails closed (anything under `/api` but the two open prefixes is closed).
* **A fourth file in the row's folder, `maintenance/maintenance.bypass.ts`.** A bypass use may be declared only in a `*.bypass.ts` file (P-785 (2)); the row's "state, guard, routes" are the other three.
* **`.mergify.yml`** gains the new schema file's slot (above); it is not in the row's touch list, and `migration-slots.py check` refuses a new schema file without it.

## Questions
* Question for the tech lead: none blocking. One for part 2: the console indicator "on every page" needs every staff member, not only key holders, to read whether maintenance is on; I recommend part 2 add `GET /api/system/maintenance/status` (`@AnySystemStaff`, on and end only) rather than widen the key.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the PF-113 row itself), open PRs (none on maintenance or R1.113), main's code at e298580f5 (`api/src` and `prisma`: "maintenance" only in comments of the job runner, the identity check and FO-14's migration), qa/BUGS.md (none); none
Docs read: none (no new library API: `server.use` through `HttpAdapterHost` as `SystemPlaneWall`, `defineBypassUse` as `firm-lock.bypass.ts`, zod 4.6.7's `z.iso.datetime` as `register/holds/service.ts`)
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.
On the demo: nothing to see until part 2; the API answers at :4400 once merged (`POST /api/system/maintenance` as the Sample Platform Owner).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-113.md`.
