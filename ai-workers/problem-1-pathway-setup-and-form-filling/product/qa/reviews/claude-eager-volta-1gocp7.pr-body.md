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

4. **What a list-only reader gets** (after the breaker's round 1): the case list's rows only, never one client's case people; search by case number or own reference only (a person's name or IRCC number would tell who is on file); no "Open a case"; a typed case or client address says in words why it is refused.
5. **Team → Invite** lists Sales / Intake through `givable()`: a person may give a role only if they hold every one of its keys, and only holders of `agent/staff:manage` (Owner, Admin) reach Invite. So only the Owner or an Admin can give it.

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
* `tests/check_sales_role.ts` on the head: **58 passed, 0 failed, exit 0**. It covers DW1 (the 21 keys, catalogue rows, GENERAL only, the six other roles' counts unchanged, every `case:show` holder holds `client:view.own`), DW2 (both ways for each key a route declares: not-403 with it, 403 with that one row removed; six not-held samples 403), DW3 (a sweep of every keyed route: 403 exactly when it declares a key Sales lacks), DW4 (both lists 200 with rows; a client's page, its offer, a case, its questionnaire and forms, New case, the next case number and a case write all 403; Read only and Billing still read and open), and DW5 (roles read lists it last with 0 money or licence keys; an Admin invites as Sales 201; a Case Officer 403; Sales itself 403 on invite and on Team).
* Keys no route declares (read in services or pages): `case:view.*`, `client:view.all`, `prospect:view.*`, `prospect:sequence`. These are covered by DW4 and the sweep.
* On main (this check only, every other file at main): **exit 1**, `ERROR: invalid input value for enum "PlatformRole": "SALES_INTAKE"`.
* Migrations: empty database, `prisma migrate deploy` (the check's isolated copy, and the lane database). Seeded database: main's migrations, Sample firms and front office seeded, then the two migrations: applied. Counts after: Owner 237, Admin 219, Case Manager 148, Case Officer 101, Billing 46, Read only 40, Sales / Intake 21.
* `run-suites.sh --changed origin/main..HEAD` selects **every** suite (a migration is shared), so per `/next` §4 I ran the suites of the files touched, by their usage lines; the PR's GitHub check runs the rest. Each exit 0: `check_pf6r_roles_read` 17/0, `check_pf6b_permission_rules` 42/0, `check_pf3_platform_schema` 75/0, `check_fo2v_lead_visibility` 14/0, `check_pf117_invites` 38/0, `check_ij1_session_actor` 45/0, `check_csk1_client` 65/0, `check_pf6_staff_browser` 93/0 (isolated copies).
* Existing checks that pinned six roles, updated (their first runs failed only on the count): `check_fo2v_lead_visibility` (seven seeded roles, so Sales' lead visibility is now swept too), `check_pf3_platform_schema` (Appendix C counts leave out the later role; the demo copy's diff leaves out a type a later migration alters, while the empty-database diff still covers it), `check_pf6_staff_browser` (invite picker 6, Compare roles 7), `check_pf6r_roles_read` (order) and journey `j_6.ts` (Compare roles 7; not run here, item-proof runs it).
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = base, exit 0; `migration-slots.py check` PASS (2 new, platform area); `migration-check.py` 0 reported; `pr-body-check.py` exit 0.
* `module-cards.py pr`: no module card touched; its one FAIL (`api/src/MODULE.cases.md` 41 lines, over 40) is already on main (Pre-existing).
Card unchanged: no module card's tables, entry points or tests line changes (one new check file; existing route paths unchanged).
* eslint on the new check: clean.

On the demo: after merge, at :4400 Team → Invite → the role picker lists "Sales / Intake" with its can / cannot line. A person given it sees Sales (leads, prospects, bookings, retainers), and Clients and Cases as lists with names and numbers as plain text. Typing a case address answers "not allowed".
Cost: US$0. Live AI off.
Docs read: none (no new library API)

## Review and break
Breaker round 1 on 3566e2f80a (`screens/SALES-ROLE/break-report.md`): 2 Major, 6 Minor, no Blocker. Every case-detail, money, settings and team route held.
| Finding | Answer |
|---|---|
| M1 `?client=` rows carried each case's people | fixed in 280f78484d: no people for a list-only reader; fail test DW4 (breaker M1) |
| M2 "Open a case" offered to Sales | fixed in 280f78484d (hidden without `agent/case:show`); walk |
| m3 search by a dependant's name or IRCC number confirmed who is on file | fixed in 280f78484d: case number and own reference only; fail test DW4 (breaker m3) |
| m4 refusal called a signed-in person "(simulated)" | fixed in 280f78484d: "Your role sees the case list but does not open cases. Ask your firm's Owner or Admin."; fail test DW4 |
| m5 clients line "open its case from the client's page" | fixed in 280f78484d (that half is left out for a list-only reader) |
| m6 "Try again" on a refused client page | fixed in 280f78484d (a 403 shows the server's words, no button) |
| m7 menu shows Reports, Complaints, Settings, Web form, Unmatched | not changed: the Work menu is shown to every signed-in staff member by design (`release-one-menu.ts`, "each page still checks its own keys"), as for Read only today. Question 6 |
| m8 `GET /api/runtime/corporate` 403 on each load, nothing visible | fixed in 9e2ea2da99: the frame asks it only with `agent/case:show`; the case list's at-risk read likewise; walk shows no 403 on the lists |

Breaker round 2 on c30d5b2c18 (diff since 3566e2f80a): 0 Blocker, 0 Major, 1 new Minor. M1, M2, m3–m6 and m8 hold as fixed; m7 stays Question 6.
| Finding | Answer |
|---|---|
| R2-1 Minor: Sales cannot search the client name the list already shows | not changed: the list-only search stays on the list's own columns (case number, own reference); adding the client's name needs a join on the client record and a new test. A one-line follow-up if the founder wants it; the hint says what search looks at |
| Outside the diff: `GET /runtime/firm` (`api/src/team.ts:163`) trusts the `x-actor` header, not the staff session (local copy) | Pre-existing; Question 8 |

Reviewer round 1 on 3566e2f80a (`screens/SALES-ROLE/review.md`, journey score 7/10): Changes.
| Finding | Answer |
|---|---|
| Important 1: the list leaks people and name search | fixed in 280f78484d (same as breaker M1 and m3); fail tests DW4 |
| Important 2: write actions offered to a list-only reader | /cases fixed in 280f78484d; the client's cases page ("Open a case for Client A", People column "No one added yet") fixed in 9e2ea2da99; walk |
| Nit 3, Nit 4 (refusal words, clients line) | fixed in 280f78484d |
| Nit 5 corporate 403 on each load | fixed in 9e2ea2da99 (and the at-risk read) |
| Pre-existing 6: the menu shows every entry | Question 6 |
| Pre-existing 7: the client list ignores `client:view.own` vs `view.all` scope (`clients.ts`) | not changed here: on main every list reader also gets every client; a follow-up row (Question 7) |

Walk at 1440 px as Sales (isolated copy, 9e2ea2da99): Home, Clients (names as text), Cases (numbers as text, no Open a case, no 403 on load), a client's cases page (2 cases, no Open a case, no People column), a typed case address ("Your role sees the case list but does not open cases."), a typed client address ("You cannot open this client"), Team (needs Staff: manage); 0 page errors, exit 0. `check_sales_role.ts` on 9e2ea2da99: 58 passed, 0 failed, exit 0.

Earlier walk at 1440 px as Sales (isolated copy, 280f78484d): Home, Leads, Clients (names as text, no link), Cases (numbers as text, no Open a case, hint "Case number or your own reference"), a typed case address (the plain refusal), a typed client address ("You cannot open this client"), Team (needs Staff: manage); 0 page errors, exit 0.

## Questions
Question for the tech lead:
1. **Not data-only:** the brief asked for a data-only migration. The role is a PostgreSQL enum (`PlatformRole`), so one `ADD VALUE` is needed before the rows. It is additive and cannot be dropped. Recommendation: accept the two migrations.
2. **Convert:** I left out `agent/prospect:convert` (it makes a client, a case-side record) and `agent/retainer:download`. Recommendation: keep them out until the founder says Sales closes the sale.
3. **Support tickets:** every other role holds `agent/support-ticket:create` and `:list`; Sales does not (the brief's key list). Recommendation: add them in a one-line follow-up if the founder wants Sales to ask ExpatReady for help.
4. **Look:** the only visible changes are the role's words on Invite and Compare roles ("The starter roles"), and, for a list-only person only: plain-text names and numbers on the two lists, no "Open a case", a shorter search hint and clients line, and the refusal notices' words. Other roles' screens do not change. If these need the founder's look-OK (P-1052), I'll hold the label until it is given.
5. **Completes:** this PR does not say `Completes: R1.1`; I don't know whether R1.1 has other parts.
6. **Menu (breaker m7):** the Work menu shows every entry to every staff member and each page refuses on its own. Hiding entries by key for every role is a wider look change (P-1052). Recommendation: a follow-up row, founder look-OK first.
7. **Client list scope (reviewer pre-existing 7):** `GET /api/runtime/clients` returns every client to anyone who may read the list; the `view.own` / `view.all` split is not applied (as on main for every role). Recommendation: a follow-up row so Sales (and others) see only their own unless they hold `view.all`; Sales holds both today, so nothing changes for it.
8. **`GET /runtime/firm` (breaker round 2, Pre-existing):** it answers the firm's people and duties to the `x-actor` header without the staff session, while `/platform/staff` refuses Sales. Recommendation: a follow-up row under the permission path.

## Hand-over (Lead 8's pause, 11:01 IST 17 Dec)
State: head c30d5b2c18 (code) plus records commits; round 1 answered; breaker round 2 done (no Major); reviewer round 2 on the diff since 3566e2f80a was running at the pause. CI on c30d5b2c18: nothing failed. Round 1's review line is in `qa/reviews/claude-eager-volta-1gocp7.pr-comments.md` for the Lead to post.
Reviewer round 2 on c30d5b2c18: **Approve**, journey score 8.5/10; 0 Important, Nit 8 (`runtime.ts:170`: the list-only refusal words also reach Read only on write routes; still a 403), Pre-existing 9 (Open a case gated on `case:show` not `case:create`, as on main). It also found `npm run typecheck` red on `tests/check_sales_role.ts(79)` (`token` missing from `Body`); `types` was skipped on the draft. Round 3 (Lead 8 allowed it at 11:04 IST, since c30d5b2c18): `token?: string` added to `Body` in 028c732c9b; `npm run typecheck` PASS (no new type errors, 15 known). Nit 8 waits until after Film 1 (P-1065). Fresh reviewer round 3 on the diff c30d5b2c18..7277f25a85: **Approve**, 0 findings, typecheck PASS; its line is in `qa/reviews/claude-eager-volta-1gocp7.pr-comments.md` (Comment 3) for the Lead to post. The lane stops here (paused until Film 1, P-1065). Left for the Lead: post Comments 1–3, "Lead read the diff", ready, label. After Film 1: Nit 8, Pre-existing 9, R2-1 and Questions 1–8.
Next step (was: read the reviewer's round 2 in `screens/SALES-ROLE/review.md`. Approve: the Lead posts `Reviewer: Approve <head>` and "Lead read the diff: <head>" (P-823), then ready and label. Changes: fix each Important with a fail test, re-run `tests/check_sales_role.ts` (58/0 today), round 3 needs the Lead's line. Questions 1–8 above.)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpKg5ZgFajBs6tJniC
