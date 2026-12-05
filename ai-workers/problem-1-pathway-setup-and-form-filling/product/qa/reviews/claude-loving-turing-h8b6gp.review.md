# Review: PF-117 part 2 (runtime + schema), round 1

Branch `claude/loving-turing-h8b6gp`, head reviewed `3e5ac9016a40fdde81614c230ef172b43e74dc2d`, diff `git diff origin/main..3e5ac9016a` (origin/main = 490190005c). Reviewer role, per root `REVIEW.md`. **Risky PR** (§5: schema and migration, permissions, sign-in): each Important must be fixed or resolved with a one-line reason before Approve.

**1 Important, 2 Nit, 1 Pre-existing**

All paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

## What was checked
* Row: PF-117 part 2 Done-when (`task-spec.py PF-117`), SA-12-28, SA-7-22, SA-7-30, SA-2-26 (requirement text in the spec).
* The test, on the local Postgres (:54329): `npx tsx --tsconfig api/tsconfig.json tests/check_pf117_deactivate_handover.ts` gave **25 passed, 0 failed**. Each Done-when bullet of part 2 has a pass and a fail check: the domain removed then put back, at the stand-in door and at the guard for a pool session; a failing factor delete undoes the whole deactivation (status, credential, support session, sessionsEndedAt and one REFUSED line all checked); the support session ended with a line on that firm's trail, and another person's left open; account-manager deactivation never refused and lists the firms; handover to an Owner audited, handover to a Support member refused; "account manager inactive" on our firm record, 403 and no wording on the firm's side; storage alert to the team inbox while inactive (fallback line) and to the new manager once reassigned; the migration applies, rolls back and applies again, and `migrate diff` is clean.
* Migration: additive only (one table under PF-12's forced firm wall with the firm-first trigger, one eligibility trigger, two definers owned by `xr_wall_reader` with pinned `search_path`, `REVOKE ALL FROM PUBLIC`, EXECUTE to `xr_data` only). Writes to the table only through `xr_staff_bypass` on three declared bypass uses. Rollback drops everything it adds and its `_prisma_migrations` row. Setting `staff.approved_email_domains` is seeded by PF-115's migration, so `get` never throws "no version" on a fresh database.
* Permissions: set and handover need `system/firm:edit` (Owner and Admin, as PF-118's Demo marker); handover also needs a step-up; both share the staff changes' advisory lock, so a deactivation and a handover never cross.
* Journey test (`.claude/skills/journey-test/SKILL.md`): **not applicable, no score.** This PR has no screen; the Staff page, handover prompt and firm-page field are part 3 (`check_pf117_staff_browser.ts`), and the journey score belongs to that PR's review.

## The builder's five decisions, judged
1. **Reserved test domains (RFC 2606) let through at the stand-in's door only.** Accepted. `PLATFORM_SYSTEM_IDENTITY=local` stops the start-up outside `PLATFORM_ENVIRONMENT=local` (`api/src/platform/config/settings.ts:178`), and the guard's check on a pool session has no exception (test line 143 checks a reserved name refused there).
2. **The domain of a Cognito session is checked by the guard on every call, not only the first time it is seen.** Accepted. This is stricter than the row: the cost is one settings read for each `/api/system` call, and removing a domain ends a pool session at once. A stand-in session lasts until its next sign-in. The two behave differently, but it errs on the safe side. Put it in the PR body so the Lead sees the change from the row.
3. **The Cognito admin adapter refuses with 503, so deactivation is refused on any Cognito server until R1.5.** Not accepted. See **I1**.
4. **Deactivate keeps `@NoFirmData` while it writes firm-trail lines.** Accepted for now. No firm goes unaudited: each managed firm and each support-session firm is `touchFirm`'d (one `platform.bypass` line) and gets its own change line in the transaction, and the firm names come only from firms that are then touched. The declaration's words are now wrong, though. See **N2**.
5. **The stand-in's sign-in still does not check the password.** This is not in the row, so it is not a finding on this PR. It is logged as **P1**.

## Findings

**I1 (Important; regression, fail-closed on the wrong side).** `api/src/platform/system-identity/admin.ts:31-34` with `api/src/platform/system-identity/staff.ts:201`. On a server with `PLATFORM_SYSTEM_IDENTITY=cognito`, which every non-local environment must use (`settings.ts:178`), `CognitoStaffFactors.destroyFactors` throws 503 inside the deactivation's transaction. The whole deactivation is then undone: the status stays ACTIVE, sessions are not ended and support sessions stay open. On main, the same route deactivated the person and ended their sessions, and the guard refuses a non-ACTIVE person on every call (`service.ts`, `staff.status !== "ACTIVE"`). So this PR takes away the only way to offboard a staff member outside local until R1.5. That is the security control SA-7-22 is meant to strengthen. Leaving the pool's password in place gives no access to `/api/system`, because the guard refuses by status, while leaving the person ACTIVE does give access. The test at line 175 proves the refusal, not that it is safe.
*Fix:* keep deactivation working on Cognito. Set DEACTIVATED, end the sessions and the support sessions in the transaction as now, and have the Cognito adapter return a named "not yet removed from the pool (R1.5)" result (for example `factorsDestroyed: { password: false, secondStep: false, pending: "R1.5" }`). Record that result on the ALLOWED line and in the answer, so it is never reported as destroyed. Add a test: on the Cognito adapter, deactivation succeeds, says the factors are pending, and the guard refuses that person's pool session. Name the leftover pool clean-up in R1.5's row. If the Lead would rather keep the refusal, that needs the Lead's written resolution, because it blocks offboarding in every deployed environment.

**N1 (Nit; race, missing shared lock).** `prisma/migrations/20261205190000_shared__pf117_account_manager/migration.sql:70`. `plat_support_session_end_for_staff` does not take AUD-3b's per-person lock `pg_advisory_xact_lock(hashtext('support-session:' || lower(p_staff::text)))`, which `plat_support_session_start` holds. The start does not check the person's status either. A start that passed the guard just before the deactivation committed can therefore insert a session the end function never sees, and an open support session survives the deactivation. Its use is still refused by the guard, so the harm is limited to the record. *Fix:* take the same advisory lock at the top of the end function (one line), or have the start refuse a non-ACTIVE person.

**N2 (Nit; stale access declaration).** `api/src/platform/system-identity/routes.ts:46`. `@NoFirmData("our own staff's access")` on deactivate. The route now reads firm names, ends support sessions in firms and writes firm-trail lines. As decision 4 notes, every one of those firms is audited, so nothing is missed today. But the declaration is what AUD-3 and later readers trust. *Fix:* change the words, for example `@NoFirmData("our own staff's access, firms it touches get their own lines")`, or add a declaration kind for "changes zero or more firms, each line written by the service" in a later AUD row.

**P1 (Pre-existing; stand-in skips password).** `api/src/platform/system-identity/service.ts:119` (`localSignIn`). The local stand-in signs a person in by email and `secondStep: true`, without checking the scrypt password that PF-117 part 1 stores. Because of that, Done-when's "after deactivation … a sign-in is refused" is proved by the status check (`STAFF_NOT_ACTIVE`), not by the destroyed factors. It is local only (`settings.ts:178`), so it is not a production risk. Log it for a later row.

## Questions (left-out work, P-582: for the Lead's X-row or register row)
* **An account manager who loses the Owner or Admin role.** The eligibility trigger runs only on INSERT and `UPDATE OF staff_id` (`migration.sql:49`), and role changes (`staff.ts` roles route) do not touch `platform_firm_account_manager`. A manager demoted to Support stays the firm's manager, with no "inactive" note, and keeps receiving its storage alerts (the `platform_firm_account_manager_inbox` function checks status, not role). SA-2-26 defines the account manager as holding one of those roles, and the module row says "checked by the database". That is true at write time only. Decide whether a role removal is refused, falls back like a deactivation, or is left as it is.
* No route clears a firm's account manager, although the migration comment says "set, reassign or clear". SA-2-26 does not ask for one. Fix the comment or add the route.

## Verdict
Open: **I1** (risky PR: it must be fixed, or resolved by the Lead with a one-line reason). N1 and N2 are optional. P1 is for a later row.

Reviewer: Changes 3e5ac9016a40fdde81614c230ef172b43e74dc2d

---

# Round 2 (diff only)

Diff reviewed: `git diff 3e5ac9016a 794d4d397a` (head `794d4d397a5d50a58eed083eaaadf9ef504804cc`; 3e5ac9016a is the round-1 SHA, a local object only, since the local commits were folded before the first push). Per `REVIEW.md` §6, only that diff is read, and nothing from the untouched code is raised.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round; N1's remainder is noted under N1, not raised as a new finding)

Test at the head: `tests/check_pf117_deactivate_handover.ts` gave **30 passed, 0 failed** on the local Postgres (:54329). `tsc -p api/tsconfig.json --noEmit` reports nothing in the touched files.

## Round-1 findings
* **I1: fixed (root cause).** `admin.ts`: `CognitoStaffFactors.destroyFactors` now returns `{ password: false, secondStep: false, pendingPool: true }` and no longer throws. On a Cognito server the deactivation goes ahead: DEACTIVATED, sessions ended, support sessions ended, and the firms fall back. The answer and the ALLOWED line carry `pendingPool`, never "destroyed". The new test ("with Cognito's adapter … the guard refuses their pool session") proves the person is deactivated and refused by the guard. The leftover pool clean-up still belongs in R1.5's row (for the Lead).
* **N1: fixed for one ordering.** `migration.sql`: the end function now takes AUD-3b's per-person `support-session:` lock, so a start that is already inside its transaction commits first and is then ended. The other ordering is still open: the deactivation takes the lock first, and a start whose request passed the guard just before then waits and inserts after the commit, because `plat_support_session_start` does not check the person's status. As in round 1, the guard refuses any use of that session, so only the record is affected. This is not blocking. It stays a later-row item: the start should refuse a person who is not ACTIVE.
* **N2: fixed.** `routes.ts:48` now reads `@NoFirmData("our own staff's access, with each managed firm's own fallback line")` with a comment. The words now match what the route does.
* **P1:** stays with the Lead, as the builder says.
* **Question 1 (account manager who loses the role): answered in code.**
  * `accountManagerOf` and the `platform_firm_account_manager_inbox` definer now treat a manager as active only when they are ACTIVE and still hold Owner or Admin.
  * `changeRoles` now runs on a new bypass use, `platform.system.staff-roles`, declared in `account-manager.bypass.ts` with its route. When a person's last Owner or Admin role ends, each of their firms gets its fallback line and the answer carries the handover list (shared `fallBack`, which deactivation also uses).
  * Regaining the role makes the manager active again with no extra line. SA-2-26 asks for a line on each reassignment or fallback, and regaining the role is neither, so this is acceptable.
  * Tests: the role ending shows "inactive" and sends no alert email; the move to Support gets its fallback line and the handover list; a person who manages no firm gets an unchanged answer.
* **Question 2 (no clear route): answered.** The migration comment now says "set or reassign". Reactivation's release (below) is the only delete.

## Builder's other changes in the diff, checked
* **Reactivation releases the person's firms (breaker M2).** `staff.ts`: it runs inside the existing `staff-invite-mail` use, whose reason now says so. Each firm is `touchFirm`'d, its row is deleted, and one `account_manager_released` line is written. The DELETE grant to `xr_staff_bypass` was already in the migration. Test: the firm is released with one line and does not become theirs again.
* **The caller is checked again under the lock (breaker m1)** in `AccountManagers.change`, the same way `staff.ts` does it.
* **An empty `firms` list (breaker m2)** is now a 422 field error.
* **The stray-firm message (breaker m3)** now names at most 5 ids.
* **Unreadable domains (breaker m4)** now refuse with 401 `DOMAINS_UNREADABLE` and a REFUSED line, at both the stand-in's door and the guard, instead of a bare 500. That fails closed, which is right.

## Verdict
No open Important. Every round-1 Important is fixed and proved by a test, which is what §5 requires on a risky PR.

Reviewer: Approve 794d4d397a5d50a58eed083eaaadf9ef504804cc
