Title: screens: R1.117 — PF-117 part 1: staff invites on an approved domain, the link, Resend, Cancel, the staff list (migration)

migration: 20261204123000_shared__pf117_staff_invites (three new tables, additive)

**What and why.** Item R1.117 ("Our own staff administration"), backlog row PF-117, part 1 of 3 (schema + runtime: invites). On main, PF-4s part 2 has the invite, deactivate and reactivate routes, but an invite only creates the row: no link, no email, no domain check, no staff list. This PR adds the invite link as the requirements describe it (SA-7-4, SA-7-5, SA-7-6, SA-7-15, SA-7-23, SA-12-28).

**What changes**
* **Approved domain (SA-7-6, SA-12-28).** An invite, a Resend and a reactivation check the email against PF-115's `staff.approved_email_domains`, read through `PlatformSettingService.get`. Any other domain gets a 422 `EMAIL_DOMAIN_NOT_APPROVED` that names the email in the `email` field, and no mail is sent. A subdomain only counts if it is listed itself.
* **The link (SA-7-5).** One single-use link per invite, valid `INVITE_TTL_HOURS` hours (deploy configuration; 72 when unset; a value outside 1 to 720 stops the start-up and names the variable). It is sent by PF-19p's platform account mail (`MESSAGES_MAIL`, reached by its `Symbol.for` key so no messages-feature file is imported). Only the token's SHA-256 is stored. The email's outbox row is written in the change's own transaction (PF-19r's `sendIn`) and sent after the commit, so a change that fails sends nothing. Because that row has no firm, the invite, Resend and reactivation transactions run on a new declared bypass use, `platform.system.staff-invite-mail` (`staff-invite-mail.bypass.ts`, audit `platform`: one firm-less line each).
* **The link's door (no session):** `POST /api/system/invites/look` says who the link is for and what is next. `POST /api/system/invites/accept` takes `{token, password}` and then `{token, secondStep: true}` (both in one call also works). It stores the stand-in's password as a scrypt hash (PF-4pa's parameters and password rule, 12 to 256 characters) and records when the second step was set. Once both are done, the link is used. A used, replaced, cancelled or expired link (at or after its 72nd hour), or a deactivated person, gets a 410 in words and one REFUSED audit line naming the person. An unknown token is a 404 and names nobody. The door opens only where the local stand-in is on (404 `STAND_IN_OFF` otherwise, as its sign-in). The link is checked before the password hash; a password that is the person's email is refused (as PF-4pa); an accept takes the staff changes' lock, so a Resend, Cancel or deactivation and an accept happen one after the other.
* **Resend and Cancel (SA-7-6):** `POST /api/system/staff/:id/resend-invite` voids the open link and sends a fresh one. `POST /api/system/staff/:id/cancel-invite` cancels the pending one. Both need `system/platform-user:manage` and a step-up, and each writes one audit line, as PF-4s's other changes do.
* **Reactivation (SA-7-23)** now treats the person as a new hire. It checks the domain again, removes the stand-in's old password and second step, and sends a fresh invite (status Invited).
* **Countries (SA-7-5):** an invite takes `countries` (two-letter codes). A Content publisher invited with none is set to Canada (CA).
* **The staff list (SA-7-15):** `GET /api/system/staff` (`system/platform-user:list`: Owner, Admin, Auditor) gives each person's name, email, roles, status in words (Invited, Invite expired, Setup incomplete, Active, Deactivated), last sign-in and countries. It filters by `status`, `role` and `country`, and Deactivated people are hidden unless `showDeactivated=true`.
* **Schema (`platform-staff-invites.prisma`, its own file; `platform-system.prisma` unchanged):** `plat_system_staff_invite`, `plat_system_staff_credential` and `plat_system_staff_country`. None has a firm_id. Each has FORCE row-level security with PF-4s's no-firm policy, and a trigger checks that the staff member exists (no relation, as AUD-3b). The database also enforces one open invite per person, a 64-hex hash, an upper-case country code, that the app's role never deletes an invite, and that an invite's facts and its set moments (used, replaced, cancelled, password set) never change. `rollback.sql` sits beside the migration.
* **Two existing tests updated** (both read these routes): `check_pf4s_system_signin.ts`'s app gets the invite providers, and its `@expatready.example` staff domain is approved by one settings version. `check_aud3_access.ts` adds the three new `@NoFirmData` routes (list, resend, cancel) to its exact list, as that test asks ("a new opt-out must be added here, in review").

**Status words, Sample reading (the requirement lists the words, not when each applies):** never invited (PF-4s's seeded staff) or the newest invite used → Active. Newest invite open and in time → Invited, or Setup incomplete once the password is set. Open but past its time → Invite expired. Cancelled or replaced without setup → Setup incomplete (no way in until a Resend). Status DEACTIVATED → Deactivated.

**Not in this part (named, not built):** reading the stand-in's password at sign-in, the domain check at sign-in, and destroying the methods on deactivation are part 2 (after PF-116 part 1, which changes `service.ts` and `local.ts`). So in this part the local stand-in still signs a person in by email alone, as on main. With Cognito, the pool's own invite and admin calls are R1.5's (held: AWS).

**Plan** (as built): schema + migration → `invites.ts` (`StaffInvites`: domain check, issue, look, accept, list) → `staff.ts` (invite, resend, cancel, reactivate) → `routes.ts` (list, resend, cancel, `SystemInviteController`) → feature wiring → `tests/check_pf117_invites.ts` → the two existing tests → `MODULE.rows/PF-117.md`.

**Done when** (BACKLOG PF-117 part 1; each line has a pass and a fail case in `tests/check_pf117_invites.ts`, on a fake clock and a fake mail):
* an invite to `new@expatready.com` (the Sample domain) sends one link (pass). One to `new@gmail.com` is a 422 naming the email, with no mail sent (fail);
* only a holder of `system/platform-user:manage` invites. An Admin without it gets 403 (fail);
* the link sets a password and the second step at 71:59 (pass). It is refused at 72:01 and on a second use (fail);
* Resend voids the earlier link, which is then refused, and the new link works. A cancelled invite's link is refused;
* reactivation sends a fresh invite (pass) and refuses a domain that is no longer approved (fail);
* the list filters by status, role and country, and hides Deactivated unless asked;
* the database holds no raw token (invites, audit lines, credentials);
* the migration applies, rolls back in one transaction and applies again, and `prisma migrate diff` names none of the three tables.

Stop after 3 tries on any one failing check, then ask the tech lead.

Mutation: the domain check switched off (`if (false && !domains.includes(domain))`) -> check_pf117_invites fails "PF-117 fail (SA-7-6, SA-12-28): an invite to new@gmail.com is 422 …" and 3 more (exit 1)
Mutation: the expiry check removed (`now >= invite.expiresAt` → `false`) -> check_pf117_invites fails "PF-117 fail (SA-7-6): at 72:01 the link is refused in words (410 INVITE_EXPIRED) …" and 1 more (25/2, exit 1)
Mutation: the accept's lock removed (`pg_advisory_xact_lock` line deleted in `accept`) -> check_pf117_invites fails at the race check (the late Resend's write meets a used invite; 31/1, exit 1)
Mutation: round 2's trigger rule back (`password_set_at` may never move once set) -> check_pf117_invites fails "PF-117 pass (review r2 I1): …" ([200,500,[500,500],…]; 37/1, exit 1)
Mutation: the "never cleared" rule removed (migration line 86 → `OR FALSE`) -> check_pf117_invites fails "PF-117 fail (review r2 I1, r3 N2): …" (37/1, exit 1)
Mutation: Deactivated always shown (`(showGone || r.status !== "Deactivated")` → `(true)`) -> check_pf117_invites fails "PF-117 pass (SA-7-15): … Deactivated hidden unless showDeactivated=true" (26/1, exit 1)

**Checks** (`run-suites.sh --changed` selects ALL because a migration is a shared file, so here I ran the suites that load the touched files, by their usage lines; the PR's check runs the rest): `check_pf117_invites.ts` 38/0 (rounds 1 and 2's fixes included; its invite and Resend also run through the app's real `MessagesMail`) · `check_pf4s_system_signin.ts` 104/104 · `check_aud3_access.ts` 67/0 · `check_bypass_uses.ts` 52/0 · `check_pf12b_bypass_audit.ts` 70/0 · `check_pf12_walls.ts` 110/0 · `check_pf19p_platform_mail.ts` 68/0 · on round 1's head: `check_aud3b_support_session` 27/0, `aud3c_platform_line` 16/0, `pf113_maintenance` 36/0, `pf115_registry` 26/0, `pf17_console` 50/0, `pf17_support` 34/0, `pf21b_holds` 67/0, `pf21b_requests` 27/0, `pf21c_breaches` 53/0, `pf21d_erasure` 41/0, `pf21d_switch` 20/0, `pf21rs_r0` 24/0, `pf25w_routes` 11/11, `pf27_lock` 28/0 · `graph.mjs --check` exit 0 · `count-any.mjs` 413 = base · typecheck (`typecheck.mjs`, api, 12 GB heap) exit 0: 15 known errors on main, 0 new.

**On the demo:** no screen yet (part 3 is the Staff page). At :4400, signed in as the Sample Platform Owner, the API: `POST /api/system/staff` with `{"email":"someone@expatready.com","displayName":"Someone","roles":["platform-support"]}` puts a link in the demo inbox (`/api/demo/platform-inbox`); `GET /api/system/staff` lists it as Invited.

**Cost:** US$0 (no model call; the mail is the local adapter or a fake). **Context share:** this session ~45%.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (by branch names on origin: none on pf117, staff or invites), main 8bfbfcf94's `api/src/platform/system-identity/` and `prisma/schema/`, and qa/BUGS.md. None found. PF-4s part 2 (merged) built the routes this extends. The console route placeholder `web/src/modules/system/staff-page.tsx` (#4886) is part 3's file and is not touched here.

Docs read: none (no new library API; `LocalClientCredential.prepare`, `ActivateBody`, `PlatformSettingService.get`, `MailPort` and the guard decorators are this repository's own)

Card: `platform/MODULE.rows/PF-117.md` adds the tables, entry points and test. No frozen line is touched.

No `Completes:` line: R1.117 still needs part 2 (deactivation, sign-in domain check, account managers) and part 3 (screens).

**Questions** (for the tech lead):
1. Status words: the Sample reading above (a cancelled invite reads Setup incomplete). Recommendation: keep it until the screens part shows it to the founder.
2. In this part the local stand-in still signs an invited person in by email alone (sign-in reads the password in part 2). Recommendation: accept, since it is the stand-in only and part 2 is queued behind PF-116 part 1.
3. The demo's two Sample staff (PF-17 part 4) are on `expatready.example.com`, which is not on the Sample approved domains (`expatready.com`), so reactivating one of them on the demo is now 422 until an Owner adds that domain on PF-115's settings route. Renaming their emails would add two more Sample staff to the demo database (the seed never changes an existing person) and touch five browser suites. Recommendation: the founder or the demo's Owner adds `expatready.example.com` as a Sample domain on the demo; part 2 (the sign-in domain check) settles the Sample staff for good.

**Explainer**
What changed: inviting one of our own staff now sends them a one-time link, on an approved company email domain only. The link lets them set a password and their second step. Owners can resend or cancel an invite, reactivating someone sends them a fresh invite, and there is a filtered staff list.
Why: R1.117 asks for staff administration as the requirements describe it; until now an invite only created a database row.
What could break: an invite or reactivation for an email outside the approved domains (Sample: expatready.com) is now refused. Nothing changes for firm staff or clients.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSVqfacs5xFseUDyFi
