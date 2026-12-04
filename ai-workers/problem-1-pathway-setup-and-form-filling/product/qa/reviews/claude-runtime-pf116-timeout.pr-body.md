Title: runtime: R1.116 — PF-116: staff auto-logout (part 1 server; part 2 screens after the concept's approval) (stacked on #4933)
Draft: yes (base main, head claude/runtime-pf116-timeout; stacked on #4933, P-905/P-906)

Stacked on #4933

Depends-On: #4933

runtime: R1.116 (staff session timeout) — PF-116 parts 1 and 2 in one PR (brief). Part 1 (server) is built and reviewed below; part 2 (screens) waits on the Lead's approval of `screens/PF-116/concept-part2.md` (round 2, after a fresh challenge).

**What and why.** Our own staff are signed out of the console after 60 minutes without activity and 12 hours after signing in (map row 116; SA-12-27 to SA-12-29); the Platform Owner keeps the one policy, PF-115's `staff.auto_logout` (read through `PlatformSettingService.get`, SA-12-19). Part 1: each sign-in is a session row (`plat_system_session`; the local token carries its id, `sid`; a Cognito session is found by its sign-in time); the system guard refuses a session idle longer than the idle minutes (401 `SESSION_IDLE`) or older than the absolute minutes (401 `SESSION_MAX_AGE`), in words that say which and "Sign in again", audited REFUSED, and ends it for good. The console's background reads (`x-xr-background: 1` on a GET, or `GET /api/system/session`) never reset the idle clock. `POST /api/system/session/stay` is the warning's "Stay signed in". In production (`PLATFORM_ENVIRONMENT=production`, a property of the deployment) a stored `DISABLED` is ignored and a change or revert to it is refused. Firm staff and clients are untouched (their pools never read this policy).

**Plan.**
1. Done: `prisma/schema/platform-system.prisma` (`PlatSystemSession`), migration `20261204120000_shared__pf116_staff_session` with `rollback.sql`; `api/src/platform/system-identity/session-policy.ts` (new: `StaffSessionPolicy`, `StaffSessionController`), `guard.ts`, `service.ts`, `local.ts`; `api/src/features/platform-staff-timeout.ts`; `MODULE.rows/PF-116.md` (platform, features); `tests/check_pf116_staff_timeout.ts`.
2. Outside the row's Touch list, named for the Lead: `api/src/platform/identity/port.ts` (one optional field, `sessionId`), `system-identity/keys.ts` (the header, the background decorator, the policy's injection token and view type), `platform-settings/service.ts` (PF-115's file: `PLATFORM_SETTING_RULES`, a deployment rule on a key's value, used for the production rule on change and revert). No open PF-115 PR edits that file as of this head (PF-115 part 2 is the next row in this lane).
3. Design decision for the Lead: the stand-in's sign-in token stays one hour (`tests/check_pf4s_system_signin.ts` pins `expiresIn` 3600 and is not touched); `stay` returns a token for the same session and sign-in time that runs to 5 minutes past the longest absolute end the policy allows (24 h 5 min), so the session row and the policy end a working session, never the token. The console swaps to it once at sign-in (part 2).
4. Part 2 (after approval): `web/src/modules/system/session.ts`, `frame.tsx`, `contract.ts`, `security-page.tsx`, new `security-contract.ts`, `tests/check_pf116_staff_timeout_browser.ts`, `tests/check_console_routes_browser.ts` (its BUILT line).

**Checks and results** (each command and its exit code):
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf116_staff_timeout.ts` → 34 passed, 0 failed (exit 0)
- `tests/check_pf4s_system_signin.ts` → 104/104 (exit 0); `check_pf115_registry.ts` → 26/0; `check_pf114_banner.ts` → 32/0; `check_pf12_walls.ts` → 110/0; `check_features_registry.ts` → 27/0 (each exit 0)
- `typecheck.mjs` → PASS, no new type errors (15 known), exit 0; eslint on every touched file exit 0
- `node product/tools/graph.mjs --check` → exit 0; `count-any.mjs` → 413 (base 413)
- `module-cards.py pr` → PASS
- Reviews: reviewer round 1 on 5f78d7e: Changes (1 Important: the sid-less upsert raced, P2002 → 500; 3 Nit) → fixed (one `INSERT … ON CONFLICT`, 12 parallel first requests make one row; exact 60:00 and 12:00:00 pinned). Breaker on 5f78d7e: 2 Major (the same race; a stored value failing its schema locked the console) → fixed (the go-live policy applies, logged); 4 Minor (Stay with the background header did not reset the clock → a change is never a background read; a raised absolute limit outran the stay token → token to 24 h 5 min; Cognito's idle clock starts when first seen → kept, noted; the list does not flag a stored DISABLED in production → part 2's form); 4 Nit (one fixed: sid must be a UUID). Round 2 on the current head: see the comments file.

**Before and after:** before, our staff's console session lasted a flat hour of the stand-in's token, with no idle or 12-hour sign-out and no policy; after, the server enforces staff.auto_logout on every /api/system call.

**On the demo:** sign in to the console, stay idle 60 minutes: the next click shows the sign-in card (part 2 adds the warning and the card's words).

**Cost:** US$0 (live AI off).

**Risk:** medium (sign-in, a new table): three small queries more per console call (the policy, the session, its last activity). Fails safe: an unreadable policy applies the go-live one.

**How to revert:** revert this PR, then `rollback.sql` beside the migration (one transaction).

**Explainer**
What changed: ExpatReady staff are signed out of the console after an hour without activity and 12 hours after signing in, by the server, under one policy the Platform Owner keeps.
Why: R1.116 (SA-12-27 to SA-12-29).
What could break: a console session left idle now ends (by design); a test that keeps a console token over an hour of fake time now needs "Stay signed in".

**Questions** (each with your recommendation):
- Question for the tech lead: approve `screens/PF-116/concept-part2.md` §7 and §8 (questions 0-3: `offAllowed` on the session read; keyboard and pointer presses count as activity, at most one `stay` per 5 minutes; a 12-hour notice at 10 and 2 minutes, no extend; PF-115 part 2 extends the same page). Recommend yes to each.
- Question for the tech lead: follow-up row for sign-out and revocation ending the session row (today access is refused, the row stays open; breaker n4, challenge m5). Recommend a small row after R1.116.

**Done when:** Part 1 (`tests/check_pf116_staff_timeout.ts`, fake clock): idle 59:59 passes and 60:01 is 401 SESSION_IDLE with words; active every 5 minutes passes at 11:59:59 and is 401 SESSION_MAX_AGE at 12:00:01; a background read does not reset the idle clock, a person's request does; the Owner's change is a new version with old and new values, a reason and one audit line, 5:01 refused and 5:00 passes; Admin and Support 403 audited; no reason 422; DISABLED accepted with test and refused with production, where a stored DISABLED still signs out at 60:01; out of range and idle ≥ absolute refused naming the range; firm and client tokens at 61 minutes idle still work; the migration applies and rolls back. Part 2 (`tests/check_pf116_staff_timeout_browser.ts`): the warning before the idle sign-out, Stay keeps the session, ignoring it ends on the card with the idle words; the Owner saves a revision and it lists first; Support read-only; keyboard only, axe-core clean at 1024 and 1440. Reviewer Approve on the exact head; breaker nothing Major. Stop after 3 tries on any step.
Mutation: a background read resets the idle clock -> tests/check_pf116_staff_timeout.ts fails (exit 1, 2 checks)
Mutation: the boundaries made inclusive (>=) -> tests/check_pf116_staff_timeout.ts fails (exit 1, 2 checks)
Mutation: production no longer ignores a stored DISABLED -> tests/check_pf116_staff_timeout.ts fails (exit 1, 1 check)

Duplicate check: no BACKLOG row for R1.116 besides PF-116 (BACKLOG*.md, history/BACKLOG-done-*.md); #4408 merged the backlog row only; no open PR changes `system-identity/` or `platform-settings/service.ts`.

Docs read: Prisma 7 `upsert` (an empty `update` reads then inserts; a real update is one `INSERT … ON CONFLICT`: the reviewer's probe on a scratch database).

Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-116.md` and `api/src/features/MODULE.rows/PF-116.md` (P-712).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPY2J4A7ybzeXccxNM
