runtime: QA-887 — a role change never answers 500 on clock skew (grant ends at greatest(now, granted_at)); PF-117 suite red on main fixed

**QA-887 (Lead 37, URGENT, P-214: a fix to main), runtime lane.** `tests/check_pf117_deactivate_handover.ts` was red on main c94cd8adcb (32 passed, 1 failed: "an account manager moved to Support" → 500), blocking every PR's CI. Root cause found and fixed in the app, and the suite aligned. No schema, no migration, no shared contract. Live AI off, US$0.

Files the cause names (stated before the change): `api/src/platform/system-identity/staff.ts` (the 500), `tests/check_pf117_deactivate_handover.ts` (the seed that exposed it, and the new fail check), plus `product/qa/BUGS.md` (row QA-887).

## Explainer
What changed: when an ExpatReady staff member's role is removed, the database now ends that role grant at the later of "now" and the moment the grant started. Before, the app wrote its own clock's "now"; if the grant had been dated a moment later by the database's clock, Postgres refused the row (`plat_system_role_grant_ends_later`, ended_at >= granted_at) and the role change answered 500.
Why: QA-887. The PF-117 suite's fake clock is fixed at 2026-12-06T06:00:00Z, while it seeds one grant by raw SQL with the database's real `now()`. Once the real time passed 06:00Z on 6 Dec, that grant started after the app's "now", so ending it failed: a time bomb, not a flake (a re-run stays red). Main c94cd8adcb merged at 06:25Z, the first main after the bomb went off.
What could break: (1) nothing for a normal role change: when granted_at is before now (always, without skew), greatest() gives now, exactly as before. (2) With skew, the grant ends at its own start (a zero-length grant), never before it. (3) The removal is one SQL `update … where staff_id and ended_at is null and role_code = any(removed)`, the same rows the old `updateMany` touched, inside the same locked transaction.

## Root cause, with evidence (P-502)
* The `staff_domains_unreadable` log line (service.ts:92 via system-identity/service.ts:78/:138) is **not** the cause: it is the suite's own deliberate breaker-m4 case (rows removed on purpose, line ~148), which passes. The deactivate 500 in the log is also the suite's own deliberate case (`factors.failing = true`, expects `>= 500`). No change to platform-settings or system-identity/service.ts since #5260 is involved.
* Re-run with the test app's Nest logger on `["error"]` (local only, not committed) gives the real 500: `PrismaClientKnownRequestError … tx.platSystemRoleGrant.updateMany() … staff.ts:196 … Code: 23514 … violates check constraint "plat_system_role_grant_ends_later"`.
* The constraint: `prisma/migrations/20261122060000_pf4s_system_identity/migration.sql:121` `CHECK ("ended_at" IS NULL OR "ended_at" >= "granted_at")`. The suite: line 89 `t = Date.parse("2026-12-06T06:00:00Z")`; line 303 `insert into plat_system_role_grant (…) values (…)` with `granted_at` defaulting to the database's now().
* A first fix that copied `granted_at` into JS (`max(now, grantedAt)`) still failed: the failing row showed `granted_at 06:50:28.359636`, `ended_at 06:50:28.359` (a JS date drops the microseconds). So the comparison is done in SQL: `greatest(${now}::timestamptz, granted_at)`.
* Fixed where: **the app** (the Lead's call, 12:4x IST: "a role change must never answer 500 because of clock skew") **and the suite** (its grant is dated by its own clock, as the app's grants are).

## What and why
* `api/src/platform/system-identity/staff.ts` `changeRoles`: the removed roles' open grants end with one `tx.$executeRaw` `update plat_system_role_grant set ended_at = greatest(now, granted_at) where staff_id = … and ended_at is null and role_code = any(removed)` (was `updateMany … endedAt: now`).
* `tests/check_pf117_deactivate_handover.ts`: line 303's grant is inserted with `granted_at = to_timestamp(clock.now()/1000)`; a new check "PF-117 fail (QA-887)" seeds a grant dated `greatest(now(), app clock) + 1 second` and removes it: 200, `ended_at = granted_at`, one ALLOWED line.
* `product/qa/BUGS.md`: row QA-887.

## Plan
1. Reproduce on main (done: 32/1). 2. Find the 500's real stack (done). 3. App fix + suite alignment + fail test (done). 4. Mutation (done). 5. Fresh main copy (done). 6. Opus reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any step
* `tests/check_pf117_deactivate_handover.ts` all pass on the fix branch and on a fresh copy of the newest main with the fix (34 now: the 33 plus the new QA-887 check).
* **QA-887 fail check:** a role removed from a grant dated a second in the future is 200, ended at its own start, one ALLOWED line; 500 without the app fix. Check "PF-117 fail (QA-887): …" in the same file.
* The Opus reviewer's "Reviewer: Approve <40-hex head>".

Mutation: staff.ts reverted to `updateMany … endedAt: now` (suite fix kept) -> "PF-117 fail (QA-887): a role removed from a grant dated a second in the future …" fails with 500 (33 passed, 1 failed, exit 1)

## Checks and results (on bc18cf5359)
* `check_pf117_deactivate_handover.ts` on main c94cd8adcb unchanged: 32 passed, 1 failed (reproduced). On the branch: **34 passed, 0 failed, exit 0**. On a fresh worktree of the newest main fb52067a49 with the commit cherry-picked: **34 passed, 0 failed, exit 0**.
* Nearest suites on the system staff routes: `check_pf117_invites.ts` 38 passed, 0 failed, exit 0; `check_pf4s_system_signin.ts` 104/104, exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects every browser suite (staff.ts is reachable from the shell: "every browser suite"), in effect ALL, and needs the demo database (exit 2 here: "the demo database is not running"). Per `/next` §4 only the touched and nearest suites ran here (above); pr-suites runs the rest on GitHub.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413. `tsc -p api/tsconfig.check.json`: no error in the changed files.
* Walk: none by screens. API only; no screen changes.

Duplicate check: searched open PRs' files (48 open at 12:2x IST) for system-identity/staff.ts, check_pf117_deactivate_handover.ts and qa/BUGS.md: #5281 (PF-117 part 3, being re-cut) touches staff.ts and the suite (known to the Lead; this main fix goes first, P-214); #5288 also uses the number QA-887 in its BUGS.md row (a qa R1.54 gap, self-assigned) — see question 1. main's code and qa/BUGS.md (plat_system_role_grant_ends_later, greatest(): none). BACKLOG*.md: none.
Docs read: none (no new library API; `$executeRaw` tagged template as already used in staff.ts:81)
Card unchanged: yes (no entry point, table or test line changes).
Reviewer: round 1 on e286b3763e — the Opus reviewer **Approve e286b3763ec65c6bac42f0fc8f13cdf906dae2de**, 0 Important, 0 Nit, 1 Pre-existing (its own runs: head 34/34; main's staff.ts with this test 33/1, only the QA-887 check failing; this staff.ts with main's test 33/0). Breaker (permissions: staff role changes, deactivation) **Approve e286b3763ec65c6bac42f0fc8f13cdf906dae2de**, 0 Blocker, 0 Major, 2 Minor; 16 of 17 attacks held (A7 was its harness's own error): wrong rows, odd role arrays, a grant dated 2100 (ended at its start to the microsecond, access gone at once), the Owner floor, the ROLES_CHANGED re-check, account-manager demotion, 8 concurrent changes, a non-UTC database zone. Every commit after e286b3763e is records only.
Answers: reviewer Pre-existing (the invite, staff.ts:138, and sample-staff.ts:37 create grants dated by the database default, not the app clock): no 500 any more after this fix; a later row (question 2). Breaker m1 (a future-dated grant's end is stamped at its future start, after the audit line that removed it): accepted, by design (an end can never be before a start); nothing reads date ranges; no change. Breaker m2 (`${now}::timestamptz` relies on the pool's UTC zone, firm-scope.ts:636): the same dependence as the old updateMany, held by the pool; no change.

On the demo: nothing changes on a screen. A role change in the staff console behaves as before.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **QA-887 number clash:** open #5288 (qa R1.54) renumbered its row to QA-887 at 06:47Z. Recommendation: #5288 takes the next free number (QA-888 is free on main and on open PRs' BUGS.md diffs at 12:3x IST), since this row's number is the Lead's and in this PR's title.
2. **Clock sources (the reviewer's):** grants made by the invite (staff.ts:138) and the Sample staff seed (sample-staff.ts:37) are dated by the database, not PlatformClock; the same ends-later check pattern exists on msg_notification (read_at) and fo_booking_token (voided_at; booking/service.ts:792 uses new Date()), not verified here. Recommendation: one runtime row to date those by the app clock (grantedAt: now) and sweep the other two.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTNbdCKfhrZhPoZAuS
