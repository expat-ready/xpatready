Title: screens: R1.80 CORP-NAV — a Corporate menu section and employer page, shown only when the firm's plan allows corporate cases (P-1040)

**CORP-NAV (screens lane; Item: R1.80; founder decision P-1040; row shaped by Lead 2).** One firm workspace; corporate is an optional module in it. No schema, no migration, no new table, no new immigration value. Adds one read-only API file (a new set of case-side reads; see Question 1) and a new nav group.

Touches (accepted by the tech lead on this PR, 16 Dec): `api/src/case-delivery/corporate/employers.ts`, `api/src/features/corporate-employers.ts`, `web/src/modules/platform/{nav-config.ts,account-sections.ts,frame.tsx,routes.tsx,home/release-one-menu.ts}`, `web/src/runtime/employer-page.tsx`, `web/src/runtime/case-overview.tsx` (the employer line), `tests/check_corp_nav_browser.ts`, `tests/check_adopt05_nav_shell_browser.ts`, `tests/check_csw3_firm_scope.ts` (the census entry), the card row files, `qa/built/CORP-NAV.md`, `screens/CORP-NAV/{review.md,break-report.md}`. Read only: `api/src/platform/entitlements/limits.ts`.

## Explainer
What changed: a firm whose plan allows corporate cases now sees a "Corporate" section in the staff menu (between "Clients and cases" and "Firm") with one entry, "Employers". Employers lists the firm's company clients with their filings and workers' cases counted. An employer's page lists its workers' cases (case number, worker, state, the employer filing that names it) and its own filings. A worker's case shows one line above its overview cards, "Employer: <name>", linking back to the employer's page. A firm whose plan has no corporate cases sees none of this: no section, no line, and the two addresses show the same "Page not found" as any unknown address.
Why: founder P-1040 (16 Dec): every firm buys the individual-clients product; corporate is an optional paid module in the SAME workspace, and the employer-to-worker link the data already holds becomes visible.
What could break: the staff menu on every firm page (one more group when the plan allows it; it arrives a moment after the rest, with the server's answer), the crumb trail under `/corporate/`, and the case overview's top row (one more line for a worker's case). Older menu checks that count groups were updated (below).

## What and why
* `api/src/case-delivery/corporate/employers.ts` (new), `api/src/features/corporate-employers.ts` (new): four reads behind PF-4's guard with `agent/case:show`. `GET /api/runtime/corporate` → `{ on }`: the plan's ACTIVE_CORPORATE_CASES limit is not 0, read through PF-15's one reader (`PgEntitlements.limitOf`; `limits.ts` is not edited). Unlimited counts as on; no live plan is off. `GET /api/runtime/corporate/employers` and `…/employers/:id`: 404 when the module is off, for a person client, another firm's client or a malformed id. `GET /api/runtime/cases/:id/corporate-employer` → the employer or null (null when off).
* Worker cases come from the two existing records: a position's permit case (`corp_position.linked_case_id`) and a WORKER_PERMIT link from the file (`corp_case_link`); a case named by both is listed once. Visibility is the case side's one rule (`caseScope`, AG-7-88): a case the reader may not open is listed by its number only (no id, no name), as case links do (AG-7-53 rule 6).
* `web/src/modules/platform/home/release-one-menu.ts`: `CORPORATE_MENU` and `workMenu(corporate)`; `WORK_MENU` unchanged. `nav-config.ts`, `account-sections.ts`: the "Corporate" group. `frame.tsx`: `useCorporateOn()` asks the server; false while asking, so the section never flashes on a firm without it.
* `web/src/runtime/employer-page.tsx` (new), two routes in `web/src/modules/platform/routes.tsx`: the two pages through PF-1's module seam (the route cannot live in `clients.tsx`, which CORP-FILTERS owns). Round 3: they first sat in a new folder `web/src/modules/corporate/`, which CI's `fast` refused ("path owners: web/src/modules/corporate/ names no area"); a new area folder needs `P/tools/check-mergify-scopes.sh` and `.mergify.yml`, which a lane does not touch, so the routes moved beside the menu that links them and the folder is gone.
* `web/src/runtime/case-overview.tsx`: the employer line only (`EmployerLine`, drawn inside `CaseOverview`; `cases.tsx` is not edited).
* Tests: `tests/check_corp_nav_browser.ts` (new, the two-plan test). `tests/check_adopt05_nav_shell_browser.ts` updated for the new group.
* Records: `qa/built/CORP-NAV.md`; card row files `web/src/MODULE.rows/CORP-NAV.md`, `web/src/runtime/MODULE.rows/CORP-NAV.md`, `api/src/MODULE.cases.rows/CORP-NAV.md`.

## Plan
1. Duplicate check, read the row. 2. The server reads (the gate and the two-way employer link). 3. The menu group, the pages, the case line. 4. The two-plan test with a pass and a fail per rule; mutation. 5. Neighbour checks, walk at 1440 px, reviewer and breaker on the head.

## Done when; stop after 3 tries
Row: "Done when: a test signs in on a plan with corporate 0 (no Corporate menu, its address shows the not-found body) and on a plan with corporate on (menu shown; the employer page lists two linked worker cases; each worker case names the employer). Stop after 3 tries."
* `tests/check_corp_nav_browser.ts` on a fresh isolated copy (corpnav, :4442): round 1 head 40/40, exit 0 (the first try stopped in the check's own seed on the case-number rule; fixed, second try green); after the round 1 fixes 44/44, exit 0.
* Plan with corporate 0: module off; menu has no Corporate section at 1440 and 375; `/corporate/employers` and the employer's own address show the not-found body with the address asked; the reads are 404; the worker's case shows no employer line.
* Plan with corporate 10: menu shows Corporate › Employers in order; Employers lists the employer with 1 filing and 2 workers' cases; the employer page lists exactly the two linked worker cases; each worker case says "Employer: Sample Employer Ltd" and the link goes back (a case named by two employers' filings says "Employers:" and names both). Fail sides: an unrelated case, a stream-changed link, a person client's id, another firm's staff, no sign-in, a Case officer without `agent/case:view.all` (number only).
* Unlimited counts as on; a firm with no live plan is off. Keyboard (Tab, Enter), axe-core 0 serious or critical on both pages, no sideways scroll at 375, recording mode (Corporate stays, Demo group gone, no demo chrome).
* CI `ci` and `pr-suites` run when the PR is ready; the reviewer's and the breaker's verdicts are under Review rounds.

Mutation: `on()` forced to true in `employers.ts` (copy restarted): the check exits 1 with FAIL on "the server says the module is off", "the employers read … answer 404", "a worker's case names no employer while the module is off" and "the staff menu has no Corporate section" at 1440 and 375, then stops waiting for the not-found body; restored, 40/40 (round 1 head).

## Checks and results
* Round 3 (routes moved to `platform/routes.tsx` after CI `fast` refused the new folder), fresh copy :4442: `check_corp_nav_browser.ts` 44/44 exit 0; `check_adopt05_nav_shell_browser.ts` 43/43 exit 0; `check_demo_link.ts` 10/10; `check_pf1_module_routes.ts` 28/28; `check-mergify-scopes.sh` PASS 348 checks (FAIL on the head before); typecheck PASS, no new type errors.
* Round 4 (CI parts 6 and 13 red on 75e4043cb8: `check_csw4_walls.ts` and `check_csw3_firm_scope.ts` named `case-delivery/corporate/employers` as a case-table reader on no firm-wall list): the file is on CS-W3's PROVEN list in `tests/check_csw3_firm_scope.ts` with its proof (every query names the session's firm or `caseScopeWhere`'s; the two-plan test's cross-firm 404), counts 84 to 85 and 70 to 71. No app code changed. Fresh copy :4442: `check_csw3_firm_scope.ts` 166/166 exit 0; `check_csw4_walls.ts` 65 passed, 0 failed, exit 0 (63 passed, 2 failed in CI before).
* Neighbours on the same copy: `check_adopt05_nav_shell_browser.ts` 43/43 exit 0; `check_demo_link.ts` 10/10 exit 0 (unchanged from main since round 3: the routes are in `platform/routes.tsx`, which it already reads); `check_pf1_module_routes.ts` 28/28 exit 0; `check_features_registry.ts` 27 passed exit 0. `check_bk384_names_browser.ts` needs a copy started with PLATFORM_SYSTEM_IDENTITY=local; left to the PR's check.
* `npm run typecheck`: PASS, no new type errors (api 15 known, web 0). eslint on the changed files: clean.
* Screenshots (git-ignored, on the lane's copy): `product/screens/CORP-NAV/screenshots/{zero-home,zero-not-found,on-home,on-employers,on-employer,on-worker-case}-1440.png`, `on-employer-375.png`, `on-long-name-1440.png`; the breaker's `brk-*.png`.

## Review rounds
Round 1 on 5ef35cdfc7db25dfa7c0239e629b91d1a39abe35 (`screens/CORP-NAV/review.md`, `break-report.md`): reviewer Approve (0 Important, 3 Nit, 1 Pre-existing; its own run 40/40 exit 0; journey 9/10); breaker: no Blocker, no Major, 6 Minor.
* Breaker m1 (a 200-character employer name with no space made the employer page scroll sideways): fixed, with a pass step at 375 and 1440 on a 120-character name.
* Breaker m6 (a worker case named by two employers' filings showed one): fixed, the read returns every employer and the line names each with its own link; a pass and a fail step.
* Breaker m5 (one failed module read hid the section, no retry): fixed, the read is asked up to three times.
* Reviewer nit 2 (the recording-mode step's name claimed a "Sample pill" check it did not make): fixed, the name says what the pattern checks.
* Kept, listed (Minor): reviewer nit 1 (the section arrives after the first paint: a shift of 0.03 to 0.04 at 375 px, under the 0.1 limit; sending the flag with the first `me` answer would touch the identity service, a read-first path); breaker m2 (while the read is loading, a firm without the module sees the "Corporate" crumb for a moment before Page not found); breaker m3 (a person without agent/case:show gets 403 "You do not have access to cases", not Page not found; no seeded role lacks the key); breaker m4 (an open tab keeps the menu entry up to 60 s after the plan drops the module; the pages already answer Page not found).
* Reviewer nit 3 ("Employer filing" beside `clients.tsx`'s "the employer's own LMIA file"): kept, the row's own word ("employer filings"), and it names no immigration program on the page; qa to judge.
* Reviewer, pre-existing: /home and /cases shift more than 0.1 at 1024 and 1440 px on main; not this PR; for a later row.
* Reviewer's note: no concept file was written for these pages (the Lead shaped the row; no board). For the tech lead to judge.

Duplicate check: read origin/main 0d4567bdfb at 13:40 IST 16 Dec (the desk); searched BACKLOG.md (CORP-NAV, CORP-FILTERS, CORP-GOLDEN), open PRs (none name CORP-NAV, corporate or employer), main's code (`corp_position.linked_case_id` and `corp_case_link` have no reader outside tests and the firm export; `runtime/employer.tsx` is C1.3's "Relies on an employer case", a different record) and qa/BUGS.md; none.
Docs read: none (no new library API)
Card: row files only (above, plus `api/src/features/MODULE.rows/CORP-NAV.md`); no frozen card line touched. `module-cards.py pr` passes every line but one that is as on main: `api/src/MODULE.cases.md` is 41 lines there (limit 40); not edited here.

On the demo: sign in at http://localhost:4400 as the Sample firm's Owner. The Sample plans all allow corporate cases (Question 2), so "Corporate › Employers" shows; the list is empty until a company client exists (CORP-GOLDEN brings the Sample employer with linked workers).
Cost: US$0 (no model call, no vendor call). Context share: about 60%.

## Questions for the tech lead
Answered by the tech lead on this PR (16 Dec): 1 accepted; 2 goes to the founder through the desk, CORP-GOLDEN carries it, nothing changed here; 4 becomes row CORP-LINK-UI; 3 and 5 accepted as written.
1. The brief's touch list is web only, but main has no staff read of the plan's corporate limit and no read of an employer's worker cases (the two records had no reader). I added one read-only API file and its feature file (no table, no key, `limits.ts` only imported), plus the nav group files (`nav-config.ts`, `account-sections.ts`, `frame.tsx`) and two routes (now in `modules/platform/routes.tsx`), because the gate must be the server's (a firm with corporate 0 must get 404, not a hidden link). Recommendation: accept; say if you want the reads elsewhere.
2. Every Sample plan allows corporate cases (solo 5, team 30, firm 120; PF-15's seed), so every Sample firm shows the Corporate section, Film 1's firm included. P-1040 says Film 1 stays without corporate. Recommendation: a Sample plan decision for the founder (a plan with corporate 0 for the Film 1 firm), in CORP-GOLDEN or its own row; nothing changed here.
3. A position counts as a worker's case whenever it names a permit case (`linked_case_id`), whatever its status (a position that moved on from CASE_LINKED to WORKING still has its case). Recommendation: keep.
4. No route writes `linked_case_id` or a `corp_case_link` yet (the test seeds them in SQL), so a firm cannot link a worker's case to an employer file from the screen today. Recommendation: a later row; CORP-GOLDEN seeds the Sample.
5. The employer page links an employer filing to `/cases/<id>`; the case page has no employer-file view yet (CS-98's screens). Recommendation: keep the link, the case page opens.

---
_Generated by [Claude Code](https://claude.ai/code)_
