# Fresh review: CP9-3, the employer's roster read (branch `claude/runtime-cp9-3`, #6779, 915fd86cab25235de783d326cf826d0777665463)

0 Important, 2 Nit, 1 Pre-existing

Scope: the whole head of this row, `git diff origin/claude/runtime-cp9-2...915fd86cab` (13 files; CP9-2, #6740, is approved there and not reviewed again). This is a fresh reviewer under REVIEW.md §6: no earlier round on this PR in this context. Rounds 1 and 2 (`claude-runtime-cp9-3.review.md`) and the break (`.break.md`) were read for context only. Risky PR (REVIEW.md §5): a migration, sign-in, and cross-party permissions.
Judged against BACKLOG CP9-3 (Done when) and concept `screens/CP-9-employer-portal` BR-1, BR-3, BR-6, BR-7, BR-8, BR-12, §6.

## Checks run by the reviewer (PostgreSQL 127.0.0.1:54329, scratch databases; never :4400; US$0)
* `npx tsx --tsconfig api/tsconfig.json tests/check_cp9_3_employer_roster.ts`: **46 PASS, 0 FAIL**.
* Neighbours on the touched files: `check_pf4p_client_identity.ts` 67/0 (with its one changed rollback-list line), `check_pf12_walls.ts` 111/0, `check_pf4pa_activation.ts` 82/0 (sign-in door), `check_cp9_2_company_seats.ts` 55/0 (`seatAccess`).
* `node product/tools/graph.mjs --check`: exit 0.
* Journey score (journey-test skill, reviewer role): **not applicable, no score given**. This row is API only and has no page; the skill walks a page as a person, with no API shortcuts, so there is nothing to walk. CP9-4 walks CP9-C's E1-E3 journeys. No score is invented.

## Focus points, each checked
* **Cross-company, cross-firm and worker leaks: none found.** Every Prisma read goes through firmScope (`employer.ts:57,70,78,90-93`, `sign-in.ts:141`). The raw SQL in `seatOnlyEnded` (`sign-in.ts:134-137`) filters `firm_id` in all three subqueries. The request runs under PF-12's wall (FirmWallsInterceptor). `views()` (`employer.ts:98-100`) keeps a row only if the case's client is the roster company and the file has a `corp_job`, so a worker's case or another company's file on a roster never shows. The suite seeds those wrong rows (`(CO, WK)`, `(CO, FX)`, `(C2, FA1)`). Another firm's id, a malformed id and an id with no seat all reach the same `notInFirm("file")`.
* **List and file agree.** I traced each case against `files()`/`file()`: own company with an ACTIVE seat, scoped or not; a file on two rosters, either seat newer (R1 r2 I4); a paused own seat with an active seat elsewhere (list omits, file answers 403 SEAT_SUSPENDED, per BR-7). The list shows a file exactly when `file()` would answer 200 for it: `seats()` and `seatAccess` use the same order (live seat first), and both routes apply the own-company check.
* **Scope LISTED.** `readable()` filters by `listings.some.seatId` (`employer.ts:77`). The trigger keeps each listing on the seat's own company's roster in the same firm. CP9-1's triggers fix `seat.fo_company_id` and the roster row's company and case once written (`cp91_seats/migration.sql:72,116`), so a listing cannot drift. A file leaving the roster cascades its listings away (BR-12, R4 fail).
* **Contract and counts.** Each answer is built field by field to §6 (`employer.ts:103-106`); R3 strict-parses 13 answers and runs the canary. Counts come from `positions_approved` only and appear only once it is set (BR-6). `notApproved` cannot go negative (`cs98a_lmia_file/migration.sql:237`: approved ≤ requested). WITHDRAWN comes from `close_outcome`.
* **Migration.** Additive: one new table. `0_pf12_firm_first` sorts ahead of `cp93_client_seat_file_ok`. RLS is forced with the `pf12_firm` policy. The definer function is owned by `xr_wall_reader` and its search_path is pinned, as CP9-1's. Updates are refused. The seat is referenced by the composite (firm, seat) key; the roster file by id, with its firm checked in the trigger. The stamp is later than main's newest. `rollback.sql` drops the table (its triggers and policy go with it), then the function, then the migration's row. R9 proves the rollback runs in one transaction and the migration applies again. `check_pf4p_client_identity.ts` rolls CP9-3 back before PF-4p. CP9-1's suite measures right after its own migration, so it needs no change.
* **Sign-in change.** The new refusal is decided inside the account-locked transaction, only after the right password, only for an account with seats, none of them live, and no case where its person is the principal client (the same test `ownCases` uses). A paused seat still signs in, and so does a person with their own case (R8 covers both). A wrong password stays the one 401. A seat granted between the decision and the words gets the one 401, never a seat row (`sign-in.ts:117`). The try stays counted, as for the other account-state refusals.

## Done when, each proved with a pass and a fail
| Done when (BACKLOG CP9-3) | Pass | Fail | Holds |
|---|---|---|---|
| a seat sees 2 roster files and not the third | R1 pass (FA1, FA2) | R1 fail: FA3 not listed and 404; another company's file 404 | yes |
| no counts before the decision; after 3 of 4 approved "requested 4, approved 3, not approved 1" | R2 pass: list and file `{4,3,1}`; unchanged by a later position status | R2 fail: `counts: null` before; the undecided file stays null | yes |
| no worker name, candidate or change request field (schema check) | R3 pass: 13 answers parse `.strict()`; canary absent | R3 fail: an added `workers` / `changeRequests` key is refused | yes |
| a scoped seat sees only its file | R4 pass: only FA2 | R4 fail: FA1 404; last listed file leaves → `[]` | yes |
| a worker's account sees no employer file, and the employer sees no worker case | R5 pass: worker `[]`, own case 200 | R5 fail: worker → FA1 404; WK (seeded on CO's roster) not listed and 404 on both routes | yes |

## Findings

### 1. Nit: the listings relation filter carries no firm of its own
* **Bug class:** firm scope, defence in depth.
* **Where:** `api/src/platform/client-identity/employer.ts:77`, `listings: { some: { seatId: s.id } }`.
* **Why it matters:** `firm-scope.ts:13-15` says a relation filter that reaches another table's list "takes its own firmScope". No leak: the seat id comes from a firm-scoped read, the trigger keeps listings within the firm, and the table's RLS is forced.
* **Fix:** `listings: { some: firmScope(firmId, { seatId: s.id }) }`, as `scan-job.ts:268` does for `grants`.

### 2. Nit: the list's comment says the newest seat's state is given, but the code gives the first by status
* **Bug class:** comment and code disagree.
* **Where:** `employer.ts:4-5` and `:46`.
* **What happens:** `seats()` orders by status first (`ACTIVE < SUSPENDED < REVOKED`), so with seats paused at C2 and ended at CO, the 403 is SEAT_SUSPENDED for C2 even when CO's ended seat is newer. Paused first is the sensible answer (the access may come back).
* **Fix:** reword the comment to "a paused seat's state first, else the newest ended one".

### 3. Pre-existing: CP9-1's roster trigger accepts any case of the firm
* **Bug class:** unchecked link at write.
* **Where:** `prisma/migrations/20261208160000_platform-client-identity__cp91_seats/migration.sql:114-125` (`cp91_client_roster_ok` checks only the firm).
* **Status:** this diff did not cause it, and this row's read now ignores such rows (`employer.ts:98-100`, tested). It was raised as the PR's Question 3; it is logged here for CP9-2b's writer, or a CP9-1 trigger fix, to refuse at write.

## Questions (left-out work, so the Lead adds rows; P-582)
* `decidedOn` is always null, and `itemsOwed`/`items` are null even with `employer_items_on` (BR-5, BR-6's decision day; the row's text names the items). Each waits on CS-98d or CS-98s3a, as the PR's Question 1 says. Those rows' Done when should add the fields with tests in `check_cp9_3_employer_roster.ts`.
* `occupation` is the raw `occupation_ref` key (`employer.ts:103`), not a display name. CP9-4 should not render the key to the employer. Its row or an occupation-label row should place this.
* With an active seat at one company and a paused seat at another, the list silently leaves out the paused company's files. BR-7 says "drawn in place" but does not cover two companies. Is this for CP9-4's page (CP9-C m6) to place?
* Switching a seat's scope from LISTED to ALL_ROSTER and back brings back its old listings. That is the writer's (CP9-2b) to clear or keep.
* The BACKLOG row still says "no migration"; the table is the Lead's ruling on #6740. The row text is the Lead's to align (raised in round 1, not repeated as a finding).

## Summary
The read keeps each seat to its own company's roster files (and to its listed files when scoped), within its firm, with §6's fields only. Counts come only from the recorded decision. The list and the file agree on every path traced. The migration is additive, walled, triggered and rolls back cleanly. The sign-in change refuses only a seat-only account whose seats all ended, and only after the right password. Each Done when line has a pass and a fail, and the suite is green, as are the four neighbouring suites. No Important is open, so this risky PR can be approved (REVIEW.md §5).

Verdict: Approve 915fd86cab25235de783d326cf826d0777665463
