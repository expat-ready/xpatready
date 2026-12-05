Title: PF-117 part 2: deactivation, sign-in domain check and account managers (R1.117)

PF-117 part 2 (R1.117, our staff administration): deactivation, the sign-in domain check and account managers. Schema + runtime, exactly as the BACKLOG row's part 2. Part 3 (the Staff page, the handover prompt, the accept-invite page) is the row's third PR.

Migration: `20261205190000_shared__pf117_account_manager` adds one new table (`platform_firm_account_manager`, PF-12's forced firm wall, written only by `xr_staff_bypass`), one trigger function (`platform_firm_account_manager_eligible`: an active Platform Owner or Admin), and two narrow definers (`platform_firm_account_manager_inbox`, the storage alert's recipient; `plat_support_session_end_for_staff`, a deactivation ending support sessions), all owned by `xr_wall_reader` with search_path pinned. No existing table, function or row changes. It ships a `rollback.sql`. Area `shared`. The Lead reads the migration before the label (P-600, P-601).

## Explainer
What changed: when one of our staff is deactivated, their password and second step are deleted in the same transaction (if that delete fails, nothing is deactivated), and any support session they have open ends. A staff sign-in from an email domain that is no longer approved is refused in words. A firm can have an account manager (one of our Owners or Admins); deactivating one is never blocked, the answer lists their firms for a handover, and a handover moves them to another Owner or Admin, each move audited. Until then the firm shows "account manager inactive" to our staff only, and its storage alert goes to the shared team inbox.
Why: R1.117 (map row 117; SA-7-22, SA-7-30, SA-2-26, SA-12-28). qa scored R1.117 Partial (#5233), missing parts 2 and 3.
What could break: (1) a staff sign-in whose domain is not approved is now refused (the go-live value is `expatready.com`, Sample); the local stand-in lets the reserved test names through (below); (2) on a server signed in through Cognito a deactivation still deactivates (the guard refuses anyone not ACTIVE on every call) and answers `factorsDestroyed.pendingPool: true`: the pool's methods are removed when R1.5 builds its admin calls (review r1 I1); (3) the deactivation route now runs on a bypass use (it reads the firms the person manages).

## What and why
* **Sign-in domain check (SA-12-28):** the stand-in's `POST /api/system/session/local` and, for a Cognito session (no door here), the system guard on each call refuse an email whose domain is not on `staff.approved_email_domains` (read through `PlatformSettingService.get` at each sign-in): 401 `EMAIL_DOMAIN_NOT_APPROVED`, "Your email's domain is not approved for ExpatReady staff. Ask a Platform Owner.", one REFUSED line; a setting that cannot be read refuses too (`DOMAINS_UNREADABLE`, one REFUSED line; breaker r1 m4). The stand-in's door (local only) lets RFC 2606 reserved names through (`example.com/.net/.org`, `*.example`, `*.test`), because the demo's Sample staff (`ops.sample@expatready.example.com`) and about 20 suites sign in on them; the Cognito path has no exception. Question for the tech lead below.
* **Deactivation (SA-7-22):** in its one transaction: status, sessions ended (as before), the password and second step destroyed through the identity admin port (`system-identity/admin.ts`, `SYSTEM_IDENTITY_ADMIN`: the stand-in deletes its credential row; Cognito's admin calls are R1.5's, named: until then the deactivation proceeds and answers `pendingPool: true`, never "destroyed"), every open support session of the person ended (`plat_support_session_end_for_staff`, end reason `deactivated`, one line on that firm's trail). A failure anywhere undoes all of it, with one REFUSED line.
* **Account manager (SA-2-26, SA-7-30):** `PUT /api/system/firms/:id/account-manager { staffId, reason? }` (system/firm:edit: the Platform Owner and the Admin) sets or reassigns, one line on the firm's trail with before and after; a Support member is 422 `ACCOUNT_MANAGER_NOT_ELIGIBLE` (the database refuses it too). Deactivating one is never blocked: the answer carries `accountManagerOf` and `handover { firms, eligible }` (active Owners and Admins only, SA-7-47), and each managed firm gets a `platform.firm.account_manager_inactive` fallback line. "Active" is ACTIVE and still holding the Owner or Admin role, so a role change that ends an account manager's last Owner/Admin role falls back the same way and its answer lists the handover (breaker r1 M1, on bypass use `platform.system.staff-roles`); a reactivation releases the firms still on the person, one `platform.firm.account_manager_released` line each (breaker r1 M2). `POST /api/system/staff/:id/handover { to, firms? }` (system/firm:edit, step-up) moves the chosen firms (all when none are named), one `platform.firm.account_manager_reassigned` line each; to a Support member, to the person themself, of a firm they do not manage (at most 5 ids named) or an empty list: 422, nothing moved. The caller is re-checked as active under the staff lock (breaker r1 m1). `GET /api/system/firms/:id` carries `accountManager { staffId, name, active, note }`, `note` "account manager inactive" while they are deactivated; no firm route reads it.
* **Storage alert (PF-15):** goes to the firm's active account manager; with none, to the team inbox; with an inactive one, to the team inbox plus one `platform.firm.account_manager_alert_fallback` line.

## Plan
1. Migration, schema, rollback (done). 2. Admin port, domain check, deactivation, account managers, handover, firm record, storage alert, feature wiring (done). 3. `tests/check_pf117_deactivate_handover.ts`, pass and fail per bullet (done). 4. Mutations (done, 17 of 17). 5. Reviewer and breaker on the exact head (schema, permissions, sign-in) (done).

## Done when (this part); stop after 3 tries on any step
`tests/check_pf117_deactivate_handover.ts` passes twice on fresh isolated copies; `pr-suites` and `ci` green; `Reviewer: Approve <head>` before the push for the App. Each bullet with a pass and a fail:
* a staff member on an approved domain signs in; once that domain is removed, their next sign-in is refused in words with one REFUSED line (stand-in door and the guard's Cognito path);
* after deactivation the password and second step are gone and a sign-in is refused; if the factor delete fails, nothing is deactivated (one transaction);
* an open support session ends with the deactivation (another person's does not);
* deactivating an account manager is never refused and lists their firms; a handover to an Owner reassigns them (audited); to a Support member it is refused;
* a firm not handed over shows "account manager inactive" to our staff, never on a firm route, and its storage alert goes to the team inbox; once reassigned it goes to the new account manager;
* the migration applies, rolls back in one transaction and applies again; `prisma migrate diff` names nothing of it.

## Mutations
Each rule removed by hand, the test run, the file restored (17 of 17 caught; the first run left 3 alive, each now has its check):
Mutation: the factor delete in deactivation removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the domain check at the stand-in's sign-in door removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the domain check in the guard (Cognito path) removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: ending the support sessions on deactivation removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: each managed firm's fallback line on deactivation removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the handover list in deactivation's answer removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the eligibility check (set, handover) removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the refusal of a handover to oneself removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: routing the storage alert to the active account manager removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the "account manager inactive" note on our firm record removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the role condition in "active" (status only) removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the role change's fallback and handover list removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: reactivation releasing the person's firms removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the caller's re-check under the lock (session) removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: the caller's re-check under the lock (roles) removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: refusing sign-in when the domains setting cannot be read removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)
Mutation: DROP TABLE in rollback.sql removed -> tests/check_pf117_deactivate_handover.ts fails (exit 1)

## Checks
* `tests/check_pf117_deactivate_handover.ts`: 33 passed, 0 failed (exit 0) on the merged head; twice on fresh isolated copies built from the branch (`isolated.sh runtime_pf117r1 4791` and `runtime_pf117r2 4792`, started and stopped in the same command): exit 0, exit 0.
* Neighbours on the merged head, each exit 0: check_pf117_invites 38, check_pf4s_system_signin 104/104, check_pf116_staff_timeout 34, check_bypass_uses 52, check_features_registry 27, check_pf15_limits 69, check_aud3b_support_session 27, check_pf12_walls 110, check_prisma_schema 8; earlier on this branch also check_pf115_registry 26, check_pf118_demo_marker 26, check_pf17_demo_signin 16, check_pf28_system_reason 5/5 (own isolated copy). `run-suites.sh --changed` selects every suite (a shared migration): the PR's own check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413 (no new `any`); `migration-slots.py check origin/main..HEAD` PASS (after main's newest 20261205184500); `module-cards.py pr` exit 0.
* `migration-additive.py`: not additive by P-823's allowlist (three functions and two triggers besides the table): the Lead reads the migration (P-600, P-601).

## Review and break
* Reviewer round 1 (Changes) and round 2 (Approve 794d4d397a); breaker round 1 (Changes) and round 2 (Approve 794d4d397a): `qa/reviews/claude-loving-turing-h8b6gp.review.md`, `.break-report.md`. After round 2 one more code commit (the breaker's r2 m2 and three checks the mutations asked for), so a fresh reviewer read the whole head (REVIEW.md §6): Approve 31914097f5; the commit after it adds only this body file and the review record.
* Review r1: I1 fixed in 794d4d397a (Cognito `pendingPool`, the deactivation proceeds); N1 fixed in 794d4d397a (the per-person lock); N2 fixed (wording); P1 kept as question 3 below.
* Breaker r1: M1, M2, M3, m1, m2, m3, m4 fixed in 794d4d397a, each with a check.
* Fresh reviewer (whole head 31914097f5): Approve, 0 Important. F1 (Nit: a throwing identity admin call answers a bare 5xx, line code `ERROR`; the person stays active): kept, the local adapter cannot throw short of a database error and Cognito's never throws until R1.5, which should add its own 503 words. F2 (Nit: the settings service resolved on each Cognito call): kept, a cached `ModuleRef` lookup, Cognito only, until R1.5. F3 (Nit: an account manager demoted and later deactivated gets a second fallback line per firm): kept, each line records a real event. P1 (Pre-existing): the same as breaker r2 m3, question 5.
* Breaker r2: m2 (the caller's roles not re-checked under the lock) fixed in 01c5d61f61, 409 `ROLES_CHANGED` as staff.ts, with a check. m1 (a regained Owner or Admin role makes the person the firm's active account manager again, no new line): kept; SA-2-26 asks for a line on a reassignment or a fallback only, and the round 2 reviewer accepted it; question 4 below. m3 (a support session started right after a deactivation's end call stays open, unusable, until it expires): pre-existing, AUD-3b's start never checks the staff status; a later row (question 5).


Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-117 part 2 only in its own row), open PRs (none names PF-117 part 2, the desk at 02:1x IST and again here), main's code (no account manager, no factor delete, no sign-in domain check: `staff.ts` header said "Still pool-side (part 2)"), qa/BUGS.md (none); none.
Docs read: none (no new library API; `ModuleRef.get(…, { strict: false })` is @nestjs/core's, already used in this repository).
Card unchanged: api-platform's frozen lines; part 2's items are in `api/src/platform/MODULE.rows/PF-117.md`.

## Questions for the tech lead
1. The stand-in's reserved-name exception (above): keep it, or move the Sample staff to an approved domain and change the suites that sign in on `.example` names? Recommendation: keep it (local only, the stand-in is refused elsewhere at start-up).
2. A Cognito session's domain is checked by the guard on every call (stricter than "first sight": no session row knows its first call yet). Recommendation: keep until R1.5.
3. The stand-in's sign-in still does not check the password (not in part 2's row; about 300 suites sign in by email). Recommendation: a row of its own.
4. Breaker r2 m1: when someone gets the Owner or Admin role back, should their firms come back to them silently (as now) or be released like a reactivation? Recommendation: keep (no line asked for by SA-2-26); release only if the founder wants a fresh assignment.
5. Breaker r2 m3: AUD-3b's support-session start should refuse a staff member who is not ACTIVE. Recommendation: a small row on AUD-3b.
6. From the fresh reviewer: R1.5's row should carry removing the pool's password and second step on deactivation (`pendingPool` here); SA-2-26's "assignable at creation or via a sign-up link" is not built (only the console's later assignment); any later firm alert should read `platform_firm_account_manager_inbox` as PF-15's does. Recommendation: note all three on their rows.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTXySSQZUx2XfBkwVy
