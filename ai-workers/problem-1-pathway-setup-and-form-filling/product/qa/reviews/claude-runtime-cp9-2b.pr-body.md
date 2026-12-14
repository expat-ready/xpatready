Title: runtime: R1.80 CP9-2b — the staff routes behind the seats panel (roster toggle per LMIA file, employer-items switch, panel and file reads)

No migration: writes CP9-1's `platform_client_roster_file` and `platform_client_case_visibility.employer_items_on` only. No shared contract changed. Shared file touched: `api/src/platform/client-identity/staff/routes.ts` (one new route block at the end; PF-4pw's routes unchanged).

## Explainer
What changed: staff now have the server side of the company's "Portal access" panel. They can read the panel (the plan extra, the company's seats, the company's LMIA files with step, "on the portal" and "employer items"), put one of the company's LMIA files on its portal roster or take it off, read a file's "on the roster?" line for its header, and switch "Show the employer's items in the portal" per file. Each change writes one audit line; a click that changes nothing writes nothing.
Why: BACKLOG CP9-2b (GJ7 Employer and LMIA, R1.80): concept `screens/CP-9-employer-portal` §7 Q4 (challenge M1, Lead 68), BR-9, BR-12 (roster toggle, AG-15-11), BR-13 (the file's switch, AG-17-21, AG-15-47, §7 Q3).
What could break: nothing that runs today: new routes only, no screen calls them yet (CP9-5). Taking a file off the roster removes it from every seat at once, which is the rule (BR-12).

## What and why
* `api/src/platform/client-identity/staff/company-roster.ts` (new), `CompanyRoster`:
  * `panel` — `GET /api/platform/client-identity/companies/:companyId/portal` (`agent/portal:list`): `{ companyId, extraOn, seats: [{seatId, contactId, personId, name, email, kind, status, scope, accountStatus, lastSignIn}], files: [{caseId, fileNumber, occupation, step, onRoster, itemsOn}] }` (concept §6; this company's seats and LMIA files only, open files first then newest). An LMIA file = a firm case with an LMIA job (`corp_job`, CS-98b) whose client is this company.
  * `setRoster` — `PUT …/portal/roster/:caseId { on }` (`agent/portal:manage`, BR-12): one statement each way on the roster's unique key (`insert … on conflict do nothing returning` / `delete … returning`), so a repeat or two clicks at once write one row and one line. Off removes the file from every seat (they read the roster; CP9-3's per-seat listings cascade with the row). Answers the panel.
  * `filePortal` — `GET /api/platform/client-identity/files/:caseId/portal` (`agent/portal:list`): `{ caseId, company: {id, name}, onRoster, employerItemsOn }` for the file header (BR-13's line and the m3 chip).
  * `setEmployerItems` — `PUT …/files/:caseId/portal/employer-items { on }` (`agent/portal:manage`): `employer_items_on` (off by default); CP1-PORTAL-SWITCH's row pattern (row made if missing, locked, one line per change); `portal_on` is never written here. Allowed while the file is off the roster (m3); sends nothing.
  * Only files the caller may see (`caseScope`, CS-S1's one rule: `view.all`, or `view.own` with file owner or a team row): any other is left out of the panel and is the one 404 on the header, toggle and switch (review I1, break m2).
  * After a company merge (FO-9b keeps the file's client on the merged-away company): "off" works through the file's own company id, answering the file header's line; "on" needs a live company (break M1). "Off" on a file never switched makes no row (break m1).
  * 404 for another firm's company or file, a merged-away company, another company's file, a case with no LMIA job, a malformed id (PF-28's order: id 404, then body 422, then the record 404). Audit actions: `platform.client.roster_file_added` / `_removed`, `platform.portal.employer_items_on` / `_off`, each with the case id, no name or email.
* `staff/routes.ts`: `CompanyRosterController`, the four routes, keys as BR-9.
* `features/platform-company-roster.ts` (new): registers it (CP9-2's feature file unchanged, so its provider-count check holds).
* `MODULE.rows/CP9-2b.md`: the card's entry points, tables, test.

## Plan
1. `company-roster.ts` + route block + feature. 2. `tests/check_cp9_2b_staff_routes.ts`, each rule pass and fail. 3. Checks, review, break (permissions).

## Done when; stop after 3 tries
Done when (BACKLOG CP9-2b, word for word): `tests/check_cp9_2b_staff_routes.ts` proves CP9-C BR-12 and BR-13: toggle and switch need `agent/portal:manage` (403 with `agent/case:edit` only); another firm's file → 404; each write leaves one audit line; the panel read lists seats and files of this company only
Stop after 3 tries on the same failing test, then "Question for the tech lead".
* toggle and switch need `agent/portal:manage` (403 with `agent/case:edit` only): **K fail** ×2 (Case Officer, who holds `agent/case:edit` and `agent/portal:list`, not `:manage`: 403, nothing written); **K pass** the reads with `:list`.
* another firm's file → 404: **F fail** (another firm's file or company, either direction; also another company's file, a plain case, an individual's case, a malformed id).
* each write leaves one audit line: **R pass**/**S pass** one line each; **R fail**/**S fail** a repeat and a race write none extra; **A pass** 6 lines in all, on firm A, each with the case id; **A fail** no name or email.
* the panel read lists seats and files of this company only: **P pass** one seat (not C2's), two LMIA files (not the plain case, not C2's file); **P fail** another firm's staff → 404.

## Checks
* `tsx … tests/check_cp9_2b_staff_routes.ts`: **32 passed, 0 failed** (exit 0).
* Mutation: `lmiaFile` without the company match (`if (!co)`) → 3 FAIL; without `caseScope` → 4 FAIL (I1, M1 rows); the switch without its row lock → the 8-click race FAIL in 2 of 3 runs; each restored → 32/0.
* Suites of the touched files (`run-suites.sh --changed` chose 215 suites on shared risk tags; stopped after 22 min per `/next` §4, the PR's GitHub check runs the rest): `check_cp9_2_company_seats.ts` 55/0, `check_pf4pw_portal_access.ts` 74/0, `check_features_registry.ts` 27/0, `check_pf12_walls.ts` 111/0, `check_csw4_walls.ts` 65/0, `check_csw3_firm_scope.ts` 166/166 on a fresh isolated copy built from the branch (`isolated.sh rt_cp92b 4496 start --ttl 60` … stop in the same command), each exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* Walk at 1440 px: no screen in this row (the panel is CP9-5); API-only, walked by the suite's HTTP calls.
* Type check of the changed files and their imports (`tsc --noEmit`, a files-only tsconfig): exit 0 (the whole project runs out of memory in this container).

Duplicate check: searched `BACKLOG.md` and `history/BACKLOG-done-*.md` (CP9-2b only as this row), open PRs (#6779 CP9-3 is the employer's read; it touches neither `staff/routes.ts` nor a staff route), `main`'s code (`client-identity/staff/routes.ts` has portal invite/manage for principals only; `company-seats.ts` no read or roster route; nothing writes `platform_client_roster_file` or `employer_items_on`), `qa/BUGS.md` (none); none.
Docs read: none (no new library API: NestJS decorators, Prisma client and zod as already used in `company-seats.ts` and `portal-switch.ts`).
Card: `api/src/platform/MODULE.rows/CP9-2b.md`.

On the demo: nothing to click yet (no screen until CP9-5). Through the API at :4400 as Owner: `GET /api/platform/client-identity/companies/<company id>/portal`.
Cost: US$0 (no model call, live AI off).

## Review and break
* Round 1 (reviewer, `qa/reviews/claude-runtime-cp9-2b.review.md`) on 482c093403: **Changes**: I1 no `caseScope` → fixed (both reads and all writes, test pair K fail/K pass); I2 no race on the switch → 8-click race test; N3 id-before-body order → tested; P1 (Pre-existing) `portal-switch.ts` `ownCase` also skips `caseScope`: not this row (CP1-PORTAL-SWITCH's file), question 3.
* Break round 1 (`qa/reviews/claude-runtime-cp9-2b.break.md`) on 482c093403: 0 Blocker, 1 Major, 2 Minor: M1 merged company → fixed ("off" through the file's own company; tests); m1 "off" made a row → fixed (test); m2 = I1.
* Round 2 (reviewer, diff since 482c093403) on 629c106b94: **Approve**, 0 Important; mutations re-run (lock, scope, order) caught. Nit 5: `PUT …/roster/:caseId` answers the panel, or the file's header line when "off" goes through a merged-away company (whose panel is a 404): stated here, for CP9-5 (no code change after the Approve).
* Break round 2 on 629c106b94: **Approve**: M1, m1, m2 fixed (probes re-run: merged "off" ×10 parallel one line; 120 parallel mixed writes consistent; scope with team row, file owner, ended team row). Observation: one unreproduced 30/2 harness run in 51; this lane then ran the suite 10 more times: 10 × 32/0.

## Questions for the tech lead
1. **Each seat's listed files (`files[]` in §6's seat row).** They live in CP9-3's `platform_client_seat_file` (#6779, queued, not on main yet). Recommend: this PR ships the panel without the per-seat list; the seat's scope is in it; the list is one line in `panel` once #6779 is on main (CP9-5 needs it, so either a one-line follow-up here or CP9-5 adds it).
2. **Route names.** §6 names `PUT /api/runtime/cases/:id/corporate/portal-switch` for the file's switch; the row says "under the client-identity staff routes". Recommend the row: `PUT /api/platform/client-identity/files/:caseId/portal/employer-items` (and `GET …/files/:caseId/portal`), so it never mixes with CP1-PORTAL-SWITCH's `…/cases/:caseId/portal-switch` (the client's own portal switch).
3. **`caseScope` on CP1-PORTAL-SWITCH's route** (review P1, pre-existing on main): `portal-switch.ts` `ownCase` reads by firm only. Recommend a small row for it (not this PR's file).
4. **The survivor's panel after a company merge** (break M1's rest): the survivor's panel does not list the merged-away company's files or seats; they stay reachable through the file header and the old company's id for "off". Recommend the merge rule for seats and roster is settled with FO-9b's owner (follow `merged_into_id` or move the rows at merge), as one row.
