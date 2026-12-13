Title: runtime: R1.98 CP9-3 — the employer's roster read (GET /api/portal/employer/files and /files/:caseId)

Migration: `prisma/migrations/20261213060000_platform-client-identity__cp93_seat_files` (one new table `platform_client_seat_file`, later than main's newest `20261213010000_platform-client-identity__cp1_portal_switch`; for the Lead's migration read before Ready, P-600, P-601). No shared contract changed.
Built on CP9-2's branch: #6740 (`claude/runtime-cp9-2`) is up and not merged, so this branch starts from `origin/claude/runtime-cp9-2` (the tech lead ruled CP9-3 may start once CP9-2's PR is up); main is merged in once #6740 lands. Until then this PR's diff shows CP9-2's commits too.

## Explainer
What changed: an employer's people who hold a portal seat (CP9-2) can now read their company's LMIA files through the portal API: the list of files the firm put on the company's portal, and one file. Each file shows its number, the company, occupation, work site, the step it is at (AG-17-14's words), whether it is open, decided or closed, and, only once the decision is recorded, how many positions were requested, approved and not approved. A seat limited to "Only these files" sees only its listed files. Nothing about workers, positions, candidates or change requests is ever in an answer. A person whose company access has ended and who has no case of their own is now told so at sign-in ("Your access to <company>'s files has ended.").
Why: BACKLOG CP9-3 (GJ7 Employer and LMIA, Major bug QA-1072, R1.98): AG-15-11, AG-15-12, AG-15-51, AG-17-21 (portal part), AG-17-90, charter CP-9; concept `screens/CP-9-employer-portal` BR-1, BR-3, BR-6, BR-7, BR-12, §6. The Lead's rulings on #6740: (1) BR-7's sign-in refusal after a revoke goes into CP9-3; the recommendation taken on CP9-2's Question 1 (recorded in `qa/reviews/claude-youthful-brown-ok51dm.pr-body.md`): CP9-3 adds `platform_client_seat_file` beside its read.
What could break: nothing that runs today: there is no employer page yet (CP9-4) and no staff screen writes seats or the roster (CP9-2b, CP9-5). The one changed path that runs today is the portal's password sign-in: it now refuses only an account that has company seats, all of them ended, and no case of its own (a paused seat and a person with their own case still sign in).

## What and why
* `api/src/platform/client-identity/employer.ts` (new), `EmployerRoster`:
  * `files(c)`: the account's seats; none → `[]` (BR-8: the Home's one extra read, no `/me` change); seats but none ACTIVE → CP9-2's `seatAccess` for the newest (403 `SEAT_SUSPENDED` / `SEAT_REVOKED`); else the roster files of each company where the seat is ACTIVE, a LISTED seat only its listed files (AG-15-12). Open first, then newest.
  * `file(c, caseId)`: read only through the file's own company (its case's client): a malformed id, a file not on that company's roster, a file outside a scoped seat's list, another firm's, a worker's case → the one 404 ("No such file.", nothing from the address); a paused or ended seat → `seatAccess`'s 403, only for a file that seat could read (break m1).
  * A roster row counts only for its own company's LMIA file (the case's client is that company and the file has its job): a row naming a worker's case or another company's file is never shown, in the list or the file (review I1, break M1, m2: CP9-1's roster trigger checks only the firm).
  * Each answer is built field by field from §6's contract (BR-3): `caseId, fileNumber, company {id, name}, occupation, location, step, status (OPEN, DECIDED, WITHDRAWN from `runtime_case.close_outcome`, CLOSED), openedOn, decidedOn, closedOn, itemsOwed, counts`, and `items` on the file. Counts only once `corp_job.positions_approved` is recorded (the decision as recorded, which CS-98d writes; never today's position statuses: BR-6, M3); `notApproved = requested − approved`.
  * `STEP_LABEL`: AG-17-14's step names (AG17-D27) plus Closed.
* `routes.ts`: one route block, `PortalEmployerController` (`GET api/portal/employer/files`, `GET api/portal/employer/files/:caseId`, `@PortalClient`; no write route). `features/platform-client-identity.ts`: registers the controller and `EmployerRoster`.
* `sign-in.ts` (BR-7, the Lead's ruling (1) on #6740): after the right password, a seat-only account (it has seats, none live, and its person is the principal client of no case: CP9-2's Q2 rule) → one `platform.client.sign_in_refused` line (status `SEAT_REVOKED`) and `seatAccess`'s own 403 `SEAT_REVOKED` "Your access to <company>'s files has ended."; a wrong password stays the one 401; a seat granted between the refusal and its words → the one 401 (review N3).
* Migration `20261213060000_platform-client-identity__cp93_seat_files` and `PlatClientSeatFile` in `prisma/schema/platform-client-identity.prisma`: `(seat, roster file)`, once per seat and file; the seat by composite key (firm, seat); trigger `cp93_client_seat_file_ok`: the roster file is on the seat's own company's roster, a listing never changes; a file leaving the roster takes its listings with it (cascade: a scoped seat then sees an empty roster, never other files, BR-12); PF-12's forced policy and firm-first trigger; definer owned by `xr_wall_reader` as CP9-1's. `rollback.sql` beside it. `prisma migrate diff` from a freshly migrated scratch database to the schema: "No difference detected."
* `tests/check_pf4p_client_identity.ts`: its rollback check rolls back the later client-identity migrations first; CP9-3's (which references the seat) joins that list (one regex word and its comment).
* `MODULE.rows/CP9-3.md`: entry points, table, test.

## Plan
1. Migration + schema for the scoped seat's files. 2. `employer.ts` and the route block. 3. `tests/check_cp9_3_employer_roster.ts`, every rule a pass and a fail. 4. BR-7 at the password door (the Lead's ruling). 5. Neighbouring suites (sign-in, portal, walls, CP9-1, CP9-2) green.

## Done when; stop after 3 tries
Done when (BACKLOG CP9-3, word for word): `tests/check_cp9_3_employer_roster.ts`: a seat sees 2 roster files and not the third; before the decision no counts, after 3 of 4 approved "requested 4, approved 3, not approved 1"; the response has no worker name, candidate or change request field (schema check); a scoped seat sees only its file; a worker's account sees no employer file and the employer sees no worker case
Stop after 3 tries on the same failing test, then "Question for the tech lead".
* a seat sees 2 roster files and not the third: **R1 pass** (FA1, FA2 listed); **R1 fail** the third file (not on the roster) not listed and → 404; another company's roster file → 404. **PASS**
* before the decision no counts, after 3 of 4 approved "requested 4, approved 3, not approved 1": **R2 fail** `counts: null` before (list and file); **R2 pass** `{requested: 4, approved: 3, notApproved: 1}`, status DECIDED, step "Decision"; a later position status change leaves the counts. **PASS**
* the response has no worker name, candidate or change request field (schema check): **R3 pass** every 200 answer (8+) parses with §6's `.strict()` schema; **R3 fail** the schema refuses an added `workers` / `changeRequests` key; the seeded worker's name is in no answer. **PASS**
* a scoped seat sees only its file: **R4 pass** only FA2; **R4 fail** FA1 → 404; its file leaves the roster → `[]`, never the others. **PASS**
* a worker's account sees no employer file and the employer sees no worker case: **R5 pass** the worker's roster `[]`, their own case 200; **R5 fail** the worker opening FA1 → 404; the employer's roster has no worker case, and `employer/files/<worker case>` and `cases/<worker case>` → 404. **PASS**
* Also: R6 seat states (paused 403 `SEAT_SUSPENDED`, ended 403 `SEAT_REVOKED`, list and file), another firm 404 both ways, malformed ids 404, no session 401, no write route; R7 the table's trigger and wall; R8 BR-7 at the password door; R9 the rollback (P-601).

## Checks
* `tsx --tsconfig api/tsconfig.json tests/check_cp9_3_employer_roster.ts`: **46 passed, 0 failed** (exit 0) after round 2's fix (37/0 at round 1's 2f11f85eac, 44/0 at round 2's a1520a39b3; round 2's two new tests fail on a1520a39b3's code: 44/2); after round 1 `check_pf4pa_activation.ts` 82/0, `check_cp1_password.ts` 55/0, `check_pf4p_client_identity.ts` 67/0 again.
* Neighbours (the suites naming the touched files): `check_cp9_2_company_seats.ts` 55/0, `check_pf4p_client_identity.ts` 67/0 (65/2 before its rollback list named CP9-3's migration: fixed), `check_pf4pa_activation.ts` 82/0, `check_cp1_password.ts` 55/0, `check_pf4pw_portal_access.ts` 74/0, `check_pf4ps_portal_stream.ts` 34/0, `check_cp1_portal_switch.ts` 34/0, `check_pf12_walls.ts` 111/0, `check_csw4_walls.ts` 65/0, `check_features_registry.ts` 27/0, `check_cp9_1_seat_schema.ts` Part A 47/0 (Part B needs the isolated copy: the pack step).
* `run-suites.sh --changed origin/main..HEAD` selects every suite (a migration is a shared file); per `/next` §4 only the touched files' suites ran here (above); the PR's GitHub check runs the rest.
* `prisma migrate diff` (scratch database, every migration) → schema: No difference detected.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* Type check: the whole-project `tsc --noEmit` is killed for memory in this container (exit 134), as on CP9-2; the suite runs the changed files through tsx.
* Walk at 1440 px: no screen in this row (the employer's pages are CP9-4); API-only, walked by the suite's HTTP calls as a seat, a scoped seat, a worker and another firm.

Duplicate check: searched `BACKLOG.md` and `history/BACKLOG-done-*.md` (CP9-3 only as this row), open PRs and remote branches naming CP9-3 (none; #6740 is CP9-2, #6749 CS-98b part 1), `qa/BUGS.md` (QA-1072 maps GJ7 to the CP9 rows), `main`'s code (the portal reads own person cases only, `client-identity/service.ts` `ownCases`; no employer read, no `platform_client_seat_file`); none.
Docs read: none (no new library API: NestJS decorators, Prisma client and zod as already used in `client-identity/service.ts` and `staff/company-seats.ts`).
Card: `api/src/platform/MODULE.rows/CP9-3.md` (entry points, table, test).
Mutation: not run (no mutation suite named for this area).

On the demo: nothing to click yet (no employer page until CP9-4). Through the API at :4400, signed in on the portal as a seated contact: `GET /api/portal/employer/files`.
Cost: US$0 (no model call, live AI off).
Context share: about half of one session.

## Not built here (each waits on a named row; written, not silent)
* `decidedOn` is always `null`: no table records the decision day before CS-98d (the decision record). Counts come from `corp_job.positions_approved`, the one decision value on main, which CS-98d writes.
* `itemsOwed` and `items` are `null` even with `employer_items_on`: the employer's items (CS-98s3a, `corp_rule_action_line`) do not exist yet. The row's "waits on" names CS-98s3a; the Done when does not test items.
* `occupation` is the job's occupation key (`occupation_ref`), not a display name: no occupation label table on main.

## Review and break
* Round 1 (fresh Opus reviewer, `qa/reviews/claude-runtime-cp9-3.review.md`) on 2f11f85eac: **Changes**: I1 a roster row naming a case that is not that company's LMIA file (a worker's case, another company's file) reached the employer; N2 a file on two companies' rosters listed but 404 on open; N3 the sign-in's seat words read after its transaction. All fixed in ff36356674 with fail tests (R1 I1, R4 M1).
* Break round 1 (permissions, `qa/reviews/claude-runtime-cp9-3.break.md`) on 2f11f85eac: 0 Blocker, 1 Major, 4 Minor. M1 (= N2) fixed: a file is read only through its own company; m1 fixed (a paused or ended seat's state is said only for a file it could read; files added to the roster after a seat ended still answer 403 for that seat, as BR-7 reads); m2 = I1, fixed; m3 fixed (WITHDRAWN from `close_outcome`); m4 = N3, fixed (no test: a timing window).

* Round 1's `Reviewer: Changes 2f11f85eac…` PR comment: the lane's comment post on #6779 was refused in this session ("Permission for this action was denied … [Undermining Oversight]"); quoted here, not routed around (P-892).
* Round 2 (diff since 2f11f85eac) on a1520a39b3: **Block** (REVIEW.md §6: only Approve or Block after round 2): I4 the list deduplicated files before dropping not-own roster rows, so a company's own file could drop out of its own seat's list when a newer seat at another company had the same file on its roster (BR-1). Fixed in the next commit: once per file and company, so the own row always stays; fail test R1 r2 I4 (seats at CO and C2, C2's newer). I1, N2/M1, N3/m4, m1, m3 confirmed fixed. A fresh reviewer reads the whole head next (§6).
* Fresh reviewer, whole head 915fd86cab (`qa/reviews/claude-runtime-cp9-3.review-fresh.md`): **Approve**, 0 Important; Nits 1 (`employer.ts` the `listings` relation filter without its own `firmScope`; no leak today) and 2 (a comment says "newest seat", the code says a paused one first), left as written so the approved code stays the reviewed code (a follow-up or the next push); Pre-existing 3 = Question 3 (CP9-1's roster trigger). Neighbours re-run by the reviewer: PF-4p 67/0, PF-12 walls 111/0, PF-4pa 82/0, CP9-2 55/0, graph exit 0.
* Approve lines for the label guard (`Fresh reviewer: Approve 915fd86cab25235de783d326cf826d0777665463`, then `Reviewer: Approve <head>` on this records-only head): not posted, as the lane's PR comments are refused (above); the PR stays a draft, unlabelled, for the Lead's migration read and those lines (P-600, P-601, P-318).

## Questions
Question for the tech lead 1 (items, decision day): the nulls above wait on CS-98d and CS-98s3a, which are not built. Recommend: CS-98d's row adds `decidedOn` to this read (`employer.ts` `views`, a few lines) and CS-98s3a's adds `itemsOwed` and `items`, each with its test in `check_cp9_3_employer_roster.ts`; CP9-4 draws "Position counts are shown once ESDC decides." until then.
Question for the tech lead 3 (the roster's writer): CP9-1's trigger lets a roster row name any case of the firm; this read now ignores a row that is not the company's own LMIA file. Recommend: CP9-2b's roster route (or a CP9-1 trigger fix) refuses such a row at write.
Question for the tech lead 5 (the fresh reviewer's notes): `occupation` is the raw key (CP9-4 should not show it as is); an account with an active seat at one company and a paused one at another gets the active company's files only, with no word about the paused one; a seat moved from LISTED to all files and back gets its old listings back; the BACKLOG row still says "no migration". Recommend: the first two to CP9-4's page, the third to CP9-2b's scope route (clear listings on a move to all files), the fourth to the Lead's records.
Question for the tech lead 4 (company merge): this read follows `seat.fo_company_id`; a merged-away company's seats are CP9-2's Question 3 (the merge row revokes them). Recommend: no change here.
Question for the tech lead 2 (BR-7 at the stand-in door): the refusal is at the password door (`sign-in.ts`, BR-7 "after the password matches"); the local stand-in door (`POST /api/portal/session/local`, local copies only) still signs a seat-only ended account in, and its reads answer 403 `SEAT_REVOKED`. Recommend: leave the stand-in as it is (no password, local only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotC9T6KHghPDpvWJoj
