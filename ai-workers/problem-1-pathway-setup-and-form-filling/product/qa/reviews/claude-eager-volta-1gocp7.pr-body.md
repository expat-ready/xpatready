Title: screens: R1.1 SALES-ROLE — migration: the Sales / Intake starter role (leads, prospects, bookings, retainers; client and case lists read only)

Migration (two new folders, platform area) and a permissions change: a seventh starter role and the client and case list routes' keys. Lead read before merge (P-823). No shared contract changed.

## Explainer
What changed: a new starter role, **Sales / Intake** (`SALES_INTAKE`). Sales staff work leads and prospects, bookings and retainers (draft and send). They see the client list and the case list, but cannot open a client or a case.
Why: the founder asked for it (P-1049; question widget 08:5x IST 17 Dec: "Yes, after Film 1" and "Yes, the list only"; moved to now by P-1057; typed go 09:18 IST). SA-06 v3.20 SA6-D12 lets the platform add starter roles and names this one as its example ("e.g. add 'Sales / Intake'"). The Owner role is untouched.
What could break: who can read the client and case lists. Today `GET /api/runtime/clients` asks for `agent/case:show`; it now asks for `agent/client:view.own`. Every role that holds `agent/case:show` also holds that key (the check proves it from the database), so nobody loses the list. The case list (`GET /api/runtime/cases`) lets a signed-in person who holds `agent/case:view.own` read without the case duty. Every other case route still asks for the case duty.

## What and why
1. **Migration `20261217100000_platform__sales_intake_role`:** `ALTER TYPE "PlatformRole" ADD VALUE 'SALES_INTAKE'`. PostgreSQL refuses a new enum value inside the transaction that adds it, so the name and its rows are two migrations. This is the one non-data line (see Questions 1).
2. **Migration `20261217100100_platform__sales_intake_keys`** (data only, 21 rows in `platform_role_permission`; each key already has its catalogue row; no other role changes). Keys against SA-06 Appendix C / §10b names:

| Area | Held (Appendix C key) | Not held (samples) |
|---|---|---|
| Leads and prospects (a lead is a prospect at its first stage, AG-02) | `agent/prospect:show`, `:view.own`, `:view.all`, `:create`, `:edit`, `:log-call`, `:lose`, `:sequence`; `agent/conflict:check` (FO-13c gives it to every role with `prospect:edit`) | `:convert`, `:assign`, `:bulk`, `:delete`, `:merge`, `:export`, `:configure-*`, `:view-dashboard`, `:view-performance` |
| Bookings | `agent/booking:list`, `:create`, `:edit`; `agent/booking-event-type:list` | `booking-event-type:edit`, `:configure-availability` |
| Retainers (draft and send) | `agent/retainer:list`, `:show`, `:draft`, `:send` | `:countersign` (LICENCE), `:void`, `:offline-sign`, `:download`, `:export`, `:configure-template` |
| Client and case lists, read only | `agent/client:view.own`, `:view.all`; `agent/case:view.own`, `:view.all` (the scope pair that decides which rows a list shows, SA-6-24) | `agent/client:show`, `agent/case:show` (no detail), any create, edit or export |
| Everything else | none | forms, documents, `agent/invoice:*`, `agent/payment:*`, `agent/report:*` (money reports included), `agent/settings:*`, `agent/staff:manage` |

All 21 are GENERAL in the catalogue: the role brings no MONEY or LICENCE key.

3. **Every place that switches on role names** (grep of `OWNER|ADMIN|CASE_MANAGER|CASE_OFFICER|BILLING_FINANCE|READ_ONLY` across api/src, web/src, ports, contracts, engine, tools), each with its decision:

| File | Decision |
|---|---|
| `prisma/schema/platform.prisma` | enum value added |
| `api/src/platform/staff-read/service.ts` `STARTER_ROLES` | Sales / Intake added last (the Team roles read and Compare roles show it) |
| `api/src/platform/identity/session/case-person.ts` `ROLE_WORDS` | "Sales / Intake" |
| `web/src/modules/platform/staff/contract.ts` `ROLE_WORDS` | label and its can / cannot line (Invite and Compare roles) |
| `web/src/modules/platform/staff/roles.tsx` | "The six starter roles" becomes "The starter roles" |
| `api/src/features/clients.ts` | client list key `agent/case:show` → `agent/client:view.own`; a client's page, its offer and New case keep their keys |
| `api/src/runtime.ts` `list` | a staff member holding `agent/case:view.own` reads the list without the case duty (`listsCasesOnly`) |
| `web/src/runtime/clients.tsx` | Clients menu and page open for list-only holders; names show as plain text without `agent/case:show` |
| `web/src/runtime/cases.tsx` `CaseCell` | case numbers show as plain text without `agent/case:show` (SA-6-56 rule 7: hidden, not greyed) |
| `api/src/platform/seed-sample-firms.ts` | no change in behaviour: no Sample duty gives Sales; comment says so |
| `ports/staff.ts` | comment lists the seventh role |
| `web/src/modules/platform/reports/contract.ts` `defaultDashboard` | no change: Sales holds no report key, so Reports is not offered (anyone else falls back to the Case Officer dashboard) |
| `api/src/platform/support/support.ts` `ALL_FIRM_ROLES`, `api/src/platform/trust/service.ts` `NAMES_FOR`, `case-notes` `mayEditAny`, `conflict/service.ts` `seesEveryMatch` | no change: Owner and Admin only; Sales is not added |
| `api/src/platform/identity/service.ts` and `session/service.ts` (`OWNER` checks) | no change: Owner-only rules |
| `web/src/components/frame.tsx`, `web/src/lib/simulated-people.ts` | no change: they switch on simulated people, not roles; the staff menus are key-driven |
| `web/src/modules/platform/staff/invite-panel.tsx`, `person-panel.tsx`, `header-identity.ts`, `account-page.tsx` | no change: they read `ROLE_WORDS` or the roles read |
| `who-fills.ts`, `fact-sources.ts`, `engine/sources.ts`, `contracts/workspace.ts`, `pages/workspace/sources.tsx` | not a role: "CASE_OFFICER" there is who fills an answer |
| `tools/safety/route-walk.ts`, `tools/staging-member.ts` | no change: they use READ_ONLY and CASE_OFFICER on purpose |
| `tests/check_pf6r_roles_read.ts` | expected order now ends with SALES_INTAKE |

4. **Team → Invite** lists Sales / Intake through `givable()`: a person may give a role only if they hold every one of its keys, and only holders of `agent/staff:manage` (Owner, Admin) reach Invite. So only the Owner or an Admin can give it.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("sales", "Sales / Intake", "SALES-ROLE"), open PRs (#7525 NAV-HOME-FIX is the Sales area's nav, not a role; touches no file here), remote branches (`*sales*`: two runtime front-office branches, not roles), qa/BUGS.md and main's code (`PlatformRole` had six values); none. Custom roles (BACKLOG X-1) stay deferred (P-572).

## Plan
1. Migrations, role words, list routes, list pages. Done.
2. `tests/check_sales_role.ts`: fails on main, exits 0 on the head. Done.
3. Existing RBAC checks and `run-suites.sh --changed`. Then reviewer and breaker on the head; the Lead reads the diff.

## Done when; stop after 3 tries
Done when:
* `tests/check_sales_role.ts` fails on main and exits 0 on this head: allowed keys pass, refused keys answer 403, and the client and case lists are visible but read only;
* the existing RBAC checks pass (`check_pf6r_roles_read.ts`, `check_pf6b_permission_rules.ts`, and the suites `run-suites.sh --changed` selects);
* the migration applies on an empty and on a seeded database.

Stop after 3 tries on any step, then "Question for the tech lead" (a refused step is quoted word for word, P-892).

Mutation: in `api/src/features/clients.ts`, put back `@PermissionKeys("agent/case:show")` on the list and DW4's "Sales reads the client list" fails (403). Drop `listsCasesOnly` in `runtime.ts` and "Sales reads the case list" fails. Remove one key row and that key's DW2 line flips.

## Checks
* `tests/check_sales_role.ts` on the head: **54 passed, 0 failed, exit 0**. It covers DW1 (the 21 keys, catalogue rows, GENERAL only, the six other roles' counts unchanged, every `case:show` holder holds `client:view.own`), DW2 (both ways for each key a route declares: not-403 with it, 403 with that one row removed; six not-held samples 403), DW3 (a sweep of every keyed route: 403 exactly when it declares a key Sales lacks), DW4 (both lists 200 with rows; a client's page, its offer, a case, its questionnaire and forms, New case, the next case number and a case write all 403; Read only and Billing still read and open), and DW5 (roles read lists it last with 0 money or licence keys; an Admin invites as Sales 201; a Case Officer 403; Sales itself 403 on invite and on Team).
* Keys no route declares (read in services or pages): `case:view.*`, `client:view.all`, `prospect:view.*`, `prospect:sequence`. These are covered by DW4 and the sweep.
* On main (this check only, every other file at main): **exit 1**, `ERROR: invalid input value for enum "PlatformRole": "SALES_INTAKE"`.
* Migrations: empty database, `prisma migrate deploy` (the check's isolated copy, and the lane database). Seeded database: main's migrations, Sample firms and front office seeded, then the two migrations: applied. Counts after: Owner 237, Admin 219, Case Manager 148, Case Officer 101, Billing 46, Read only 40, Sales / Intake 21.
* `run-suites.sh --changed origin/main..HEAD`: RESULT_PENDING
* eslint on the new check: clean.

On the demo: after merge, at :4400 Team → Invite → the role picker lists "Sales / Intake" with its can / cannot line. A person given it sees Sales (leads, prospects, bookings, retainers), and Clients and Cases as lists with names and numbers as plain text. Typing a case address answers "not allowed".
Cost: US$0. Live AI off.
Docs read: none (no new library API)

## Questions
Question for the tech lead:
1. **Not data-only:** the brief asked for a data-only migration. The role is a PostgreSQL enum (`PlatformRole`), so one `ADD VALUE` is needed before the rows. It is additive and cannot be dropped. Recommendation: accept the two migrations.
2. **Convert:** I left out `agent/prospect:convert` (it makes a client, a case-side record) and `agent/retainer:download`. Recommendation: keep them out until the founder says Sales closes the sale.
3. **Support tickets:** every other role holds `agent/support-ticket:create` and `:list`; Sales does not (the brief's key list). Recommendation: add them in a one-line follow-up if the founder wants Sales to ask ExpatReady for help.
4. **Look:** the only visible changes are the role's words on Invite and Compare roles ("The starter roles"), and plain-text names and numbers on the two lists for a list-only person. If these need the founder's look-OK (P-1052), I'll hold the label until it is given.
5. **Completes:** this PR does not say `Completes: R1.1`; I don't know whether R1.1 has other parts.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpKg5ZgFajBs6tJniC
