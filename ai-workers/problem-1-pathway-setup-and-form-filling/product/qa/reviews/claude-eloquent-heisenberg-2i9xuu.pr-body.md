Title: migration: SA1-COUNTRY (R1.84, R1.19) — one Canada country record, Draft to Active, activation only with a released pack, sign-up only for an Active country

Migration: `20261211053000_platform-country__sa1_country` (new table `plat_country`, its rule triggers, the Canada row, two `system/country:*` keys in `plat_system_role_permission`; additive, rollback beside it). The tech lead reads the diff (migration and permissions). No changed shared contract (`contracts/` untouched; `api/src/studio.ts` untouched).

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
* `run-suites.sh --changed origin/main..HEAD` selects every suite (a new feature file: "no suite calls its 0 endpoint(s)"), so by the skill's rule I ran the touched files' suites with `--only` (results below, filled in at the head); the PR's GitHub check runs the rest.
* Walk like a person at 1440 px: Console › Platform › Country, Canada's settings, Activate Canada, confirm; then sign-up's door (API) with Canada Active and Draft.

Docs read: none (no new library API: Nest controllers, Prisma client, zod and React Query as used elsewhere; `Intl.supportedValuesOf` and `Intl.DisplayNames` are the platform's own, Node 24 and the browser).

## On the demo
At :4400 after merge: Console (sign in as our Platform Owner) › Platform › Country: Canada's settings, status Active (activated by the migration's seed). Sign-up works as before. To see Draft: none on the demo (setting Draft is a database step, as the test does).

Cost: US$0 (no model call). Live AI off. Context share: about a third of this session.

Card: `api/src/platform/MODULE.rows/SA1-COUNTRY.md` and `web/src/MODULE.rows/SA1-COUNTRY.md` added. Card unchanged: `api/src/features/MODULE.md` (one feature file in the usual shape, no new rule).

## Questions
Question for the tech lead (1): the row's first test line says "the seeded Canada is Draft until activated", and its last line says `check_pf5_signup_billing.ts` passes unchanged. pf5 builds a fresh database with every migration and signs up in Canada before any seed or release, so a Draft Canada fails pf5 (and would close sign-up on every running copy, the demo included). My recommendation, built here: the migration creates Canada Active, marked `activated_by = seed:sa1_country` (sign-up has been open in Canada since PF-5), and Draft is the start of every country added later (the column's default; the test proves it, and proves Draft → Active with Canada set back to Draft, as the row's own sign-up line does). The other way: Canada Draft in the migration and pf5, r190 and j_19 changed to activate it first.
Question for the tech lead (2): "a published production pack release": the app has one pack (the shared draft's releases, P-23), not one per country and no test/production split. Built: a country activates when a `pack_version` (which only an approved release writes) is released by now. A pack per country is a later row. Unconfirmed.
Question for the tech lead (3): the sign-up door answers 202 (its long-standing "check your email" answer), not the row's 201; I kept 202 so pf5 and the sign-up page stay unchanged.

Keys (Sample until SA-07 Appendix A names them): `system/country:manage` the Platform Owner only; `system/country:view` every staff role.
