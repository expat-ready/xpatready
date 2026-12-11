Title: migration: SA1-COUNTRY (R1.84, R1.19) — one Canada country record, Draft to Active, activation only with a released pack, sign-up only for an Active country

Migration: `20261211053000_shared__sa1_country` (new table `plat_country`, its rule triggers, the Canada row, two `system/country:*` keys in `plat_system_role_permission`; additive, rollback beside it). The tech lead reads the diff (migration and permissions). No changed shared contract (`contracts/` untouched; `api/src/studio.ts` untouched).

## Explainer
What changed: the country a firm signs up in is now a record, not a fixed "CA" in the code. Canada is one row (code CA, Canadian dollar, America/Toronto, English and French) with a status, Draft or Active. Our Platform Owner activates a country in the console (Console › Platform › Country), and only when a pack release is published; anyone else on our staff sees the settings read-only. Self-serve sign-up, the private sign-up link our staff make, the invited sign-up and the email check all ask the record: a country that is not Active gets "This country is not open for sign-up." on its field.
Why: row SA1-COUNTRY (CR-571; fixes QA-1067, golden journey GJ1 "Launch Canada" in `qa/golden-journeys-2026-12-11.md`), so the journey can show a country being opened rather than assumed.
What could break: (1) sign-up refuses any country but an Active one: CA stays Active, so today's sign-up is unchanged (pf5, r190 and j_19 pass unchanged, below). (2) Setting Canada back to Draft in a database closes sign-up there at once (intended). (3) A new console menu entry ("Country") shows for every staff role.

## What and why
Row SA1-COUNTRY, word for word, with Question 1 below on its first test line. Duplicate check: read origin/main ef1a971f46 at 05:10 IST and again 894b777a6a; searched `BACKLOG*.md` and `history/BACKLOG-done-*` for "plat_country", "country record", "SA1-COUNTRY"; open PRs (titles and branches) for SA1, country; `main`'s code (`grep -rn "plat_country\|model .*Country" prisma/schema`: only `plat_system_staff_country`, our staff's countries); `qa/BUGS.md` (QA-1067 is the bug this fixes); none. No branch builds it.
Requirements: `task-spec.py SA1-COUNTRY` answers "no Release 1 row" (the row is outside the Release 1 table), so I read the row's own cells in `BACKLOG.md` and the decisions it names; no requirement wording from the team's documents is copied here (P-1000): ids and our own words only.

## Plan
1. Migration and schema file `prisma/schema/platform-country.prisma` (done). 2. `api/src/platform/countries/` service and routes, registered in `features/platform-countries.ts` (done). 3. Sign-up, invited sign-up, verify and private links read `openForSignUp` instead of the literal (done). 4. Console page `web/src/modules/system/countries-page.tsx` and its menu entry (done). 5. `tests/check_sa1_country.ts` and `tests/check_sa1_country_browser.ts` (done). 6. The unchanged suites and the C5.1 pack (done). 7. Reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any step
* `tests/check_sa1_country.ts` exits 0, a pass and a fail per line: Canada's record (Draft when set back in the test; a country added later starts Draft); activate without a published pack release → 409 with the reason; with one → Active; again → 409; a Support person → 403; sign-up with Active CA → accepted, with Draft CA → 422 "This country is not open for sign-up"; the private link likewise; the code cannot be changed and the record cannot be deleted (database); each activation one audit line with before and after.
* `tests/check_sa1_country_browser.ts` exits 0: the console's Country settings page, one country shown as settings not a list, keyboard-only activation, Support read-only, axe-core 0.
* `tests/check_pf5_signup_billing.ts`, `tests/check_r190_invited_signup.ts` and walk `tests/journeys/j_19.ts` pass unchanged; the C5.1 pack still exits 0.
* A fresh reviewer approves the head.

Mutation: api/src/platform/firms/signup.ts the sign-up door's `openForSignUp` line removed -> check_sa1_country.ts "SA1 C5 fail: sign-up with CA Draft → 422" and "a code that is no country of ours (US) → the same 422" fail (16/18, exit 1); file restored

## Checks and results
All on isolated copies (own database and port, never :4400), live AI off, US$0.
* `check_sa1_country.ts` (`isolated.sh sa1c 4433 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): 18/18, exit 0 (try 2: try 1 found two harness slips, psql's "BEGIN" read as a row and the copy started before the release rule changed; no code cause).
* `check_sa1_country_browser.ts` (`isolated.sh sa1b 4434 start …`): 14/14, exit 0 (try 2: try 1's one fail was the check's own casing, the browser writes "Canadian Dollar"); axe-core 0 at 1440 and 1024, in the dialog and on Support's page.
* `check_pf5_signup_billing.ts` (its own scratch database with every migration): 107 passed, 0 failed, exit 0, unchanged.
* `check_r190_invited_signup.ts` (`isolated.sh runtime_r190i 4435 start PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): 18/18, exit 0, unchanged.
* `journeys/j_19.ts` (`isolated.sh j19 4436 start PLATFORM_IDENTITY=local`): 24/24, exit 0, unchanged.
* C5.1 pack (`acceptance/C5.1.test.ts` on `isolated.sh sa1acc 4437 start`): 49/49, exit 0.
* `tsc -p api/tsconfig.json --noEmit`: exit 0. `prisma migrate diff` (migrations → schema folder): empty.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (a new feature file: "no suite calls its 0 endpoint(s)"), so by the skill's rule I ran the touched files' suites with `run-suites.sh --only`; the PR's GitHub check runs the rest. First run (at 660c2a19): 15 PASS, 3 FAIL caused by this change: `check_pf4s_system_signin` (its Appendix A copy lacked the two new keys), `check_console_routes_browser` (its copy of the menu lacked the new entry), `check_pf5v_signup_mail` (DW2 runs with no database and the country was read before the email check; and it expected "CA only for now"). Fixed in 5434159b: the country is read after the field and email checks; both copies name the new keys and entry; pf5v's DW2 line now expects the country to be the record's (a well-formed code is not a field error there; a malformed one is, new line). Then all green: check_aud3_access 68, check_csw4_walls 65, check_features_registry 27, check_pf115_registry 26, check_pf12_walls 111, check_pf12b_bypass_audit 70, check_pf1_module_routes 28, check_pf3_platform_schema 75, check_pf5t_terms 42, check_pf5tv_current_terms 5, check_pf8b_f7_data_walls 17, check_pipe9_cross_tenant 10, check_prisma_schema 8, check_pf4s_system_signin 104/104, check_console_routes_browser 11/11, check_pf5v_signup_mail 28, check_pf5_signup_billing 107, check_r190_invited_signup 18/18.
* After review and break round 1 (at 38066928): check_sa1_country 26/26, check_sa1_country_browser 15/15, check_pf8b_f7_data_walls 17/17 (try 1 at 24e716bc failed: the Canada insert ran after FORCE; moved before the wall), check_pf12_walls 111, check_prisma_schema 8, check_console_routes_browser 11/11, check_pf5_signup_billing 107, check_pf5v_signup_mail 28, check_r190_invited_signup 18/18, journeys/j_19 24/24, C5.1 49/49; all exit 0.
* Walk like a person at 1440 px: Console › Platform › Country, Canada's settings, Activate Canada, confirm; then sign-up's door (API) with Canada Active and Draft.

Docs read: none (no new library API: Nest controllers, Prisma client, zod and React Query as used elsewhere; `Intl.supportedValuesOf` and `Intl.DisplayNames` are the platform's own, Node 24 and the browser).

## On the demo
At :4400 after merge: Console (sign in as our Platform Owner) › Platform › Country: Canada's settings, status Active (activated by the migration's seed). Sign-up works as before. To see Draft: none on the demo (setting Draft is a database step, as the test does).

Cost: US$0 (no model call). Live AI off. Context share: about a third of this session.

Card: `api/src/platform/MODULE.rows/SA1-COUNTRY.md` and `web/src/MODULE.rows/SA1-COUNTRY.md` added. Card unchanged: `api/src/features/MODULE.md` (one feature file in the usual shape, no new rule).

## Review rounds
Round 1 (screen-reviewer on 660c2a19, `screens/SA1-COUNTRY/review.md`): Changes. Breaker (same head, `screens/SA1-COUNTRY/break-report.md`): Changes.
* I1 / break F1 (Important, Major): `plat_country` had no wall; a firm's session could change or add a country. Fixed in 24e716bc: forced row-level security as PF-114's `plat_banner` (every session reads; only a session acting for no firm adds or changes); fail test C8.
* I2 (Important): Question 1 needs the tech lead's answer before merge. Not code: resolved as a question (below), raised before the label; the reviewer called the stopgap sound. QA-1067 stays partly open until it is answered (a fresh copy with no release still has Canada Active).
* I3 (Important): the invited and verify refusals were untested, and the verify page would have said "expired". Fixed in 24e716bc: both answer 409 COUNTRY_NOT_OPEN with their own words ("Sign-up in this country is not open at the moment. Ask us when it opens again."), the verify and invited pages show the server's words; pass and fail lines C7.
* N1: `activeCountries` and `seedCountry` removed (no callers). The sign-up page still sends "CA": with one Active country the page has nothing to choose; a country picker is a follow-up (Questions 4).
* N2: the menu says "Country settings", as the page. The currency's words are the browser's own ("Canadian Dollar"). The door's refusal keeps the row's exact words.
* Break F2 (Minor): a code with a null character gave 500 and no line. Fixed in 38066928: the audit line never carries the raw text; 404 with its line (test C3).
* Break F3, F4 (Minor): fixed in part in 38066928: the database refuses a two-level or repeated languages list, a name with control or bidi characters, an activation in the future (test C1). Not done: a currency checked against the ISO list in the database (the service has no write path for it; follow-up), old zone names such as `US/Eastern` (PostgreSQL still lists them).
* Break F5 (Minor): one release opens every Draft country: Question 2.
* Break F6 (Minor): focus after activation goes to the page's heading (38066928, test B3).
* Break F7, F8 (Minor), listed, not fixed: the private link's words for a malformed country ("This is not in the expected format.") differ from the public door's; opening an invited link for a Draft country shows the form and refuses on submit (409 in plain words). Follow-up row: Questions 4.

Round 2 (diff 660c2a19..8c7db36f): reviewer Approve 8c7db36fa981e07973253d2b3fad516d0a4ce292 (I1, I3 fixed at the root; I2 accepted as the tech lead's Question 1, still owed); breaker Approve 8c7db36fa981e07973253d2b3fad516d0a4ce292 (F1 re-tried as `xr_app` with a firm session: read 1, change 0 rows, insert refused; F2, F3, F4 in part, F6 fixed; every migration from empty on an RDS-shaped cluster with a non-superuser runner: 21/21). F5 (Question 2), F7, F8 and the rest of F4 (currency `ZZZ`, language `xx`, zone `US/Eastern`, U+200B/U+061C/U+FEFF in a name) stay open as follow-ups (Question 4).
After the Approve: 6307a841 renames the migration folder to `20261211053000_shared__sa1_country` (pr-rules' migration-slots step: it also adds rows to `plat_system_role_permission`); the reviewer read that diff, found nothing (migration.sql 100 % the same), and holds the `Reviewer:` line because a push after Approve counts as round 3: it needs the tech lead's `Lead allows round 3:` line or a fresh reviewer's whole-head line. Then 9451d52d and this body: records only.

## Questions
Question for the tech lead (1): the row's first test line says "the seeded Canada is Draft until activated", and its last line says `check_pf5_signup_billing.ts` passes unchanged. pf5 builds a fresh database with every migration and signs up in Canada before any seed or release, so a Draft Canada fails pf5 (and would close sign-up on every running copy, the demo included). My recommendation, built here: the migration creates Canada Active, marked `activated_by = seed:sa1_country` (sign-up has been open in Canada since PF-5), and Draft is the start of every country added later (the column's default; the test proves it, and proves Draft → Active with Canada set back to Draft, as the row's own sign-up line does). The other way: Canada Draft in the migration and pf5, r190 and j_19 changed to activate it first.
Question for the tech lead (2): "a published production pack release": the app has one pack (the shared draft's releases, P-23), not one per country and no test/production split. Built: a country activates when a `pack_version` (which only an approved release writes) is released by now. A pack per country is a later row. Unconfirmed.
Question for the tech lead (3): the sign-up door answers 202 (its long-standing "check your email" answer), not the row's 201; I kept 202 so pf5 and the sign-up page stay unchanged.

Question for the tech lead (5): round 3 for the folder rename only (6307a841): please post `Lead allows round 3:` (the reviewer then posts its Approve on the head), or start a fresh reviewer. And the migration and permission paths need your "Lead read the diff: <head>" line.

Question for the tech lead (4): follow-ups I recommend as one small row: the sign-up page's country picked from the Active countries; the invited link's page saying "not open" on opening (break F8); one wording for a malformed country on both doors (F7); the currency checked against the ISO list in the database (F4).

Keys (Sample until SA-07 Appendix A names them): `system/country:manage` the Platform Owner only; `system/country:view` every staff role.
