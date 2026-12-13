# Review round 1: CP9-3, the employer's roster read (branch `claude/runtime-cp9-3`, 2f11f85eac7dff397090473659e0f74a6877f762)

1 Important, 2 Nit, 0 Pre-existing

Scope: only this row's diff, `git diff origin/claude/runtime-cp9-2...2f11f85eac` (11 files). CP9-2 (#6740) is not reviewed again here.
This is a risky PR under REVIEW.md §5: it adds a migration and touches sign-in and cross-party privacy.
Judged against BACKLOG CP9-3 (its Done when column) and concept `screens/CP-9-employer-portal` BR-1, BR-3, BR-6, BR-7, BR-8, BR-12 and §6.

## Checks run by the reviewer
* `npx tsx --tsconfig api/tsconfig.json tests/check_cp9_3_employer_roster.ts`: **37 PASS, 0 FAIL** (scratch database on 127.0.0.1:54329, never :4400).
* Neighbouring suites, to show an individual client's sign-in still works: `check_pf4pa_activation.ts` **82 passed, 0 failed**; `check_pf4p_client_identity.ts` **67 passed, 0 failed** (with its new rollback-list entry).
* Journey score: **not applicable**. This row is API-only with no screen, so there is no journey to walk; CP9-4 walks CP9-C's journeys E1-E3. Nothing is scored, so no score is invented.

## What holds up
* **firmScope (the firm filter) on every query.** Each Prisma read in `employer.ts` (lines 57, 70, 76, 87-90) and `newestSeatCompany` (`sign-in.ts:137`) goes through firmScope. The raw SQL in `seatOnlyEnded` (`sign-in.ts:131-134`) filters `firm_id` in all three subqueries, and the join `case_client`→`runtime_case` also matches on firm.
* **Scope LISTED.** `readable()` narrows a LISTED seat to its listings (`employer.ts:76`). Both directions are tested: R4 pass shows only FA2, and R4 fail sends FA1 to 404. When the last listed file leaves the roster the cascade empties the list and no other file appears (BR-12, R4 fail 2).
* **Contract (BR-3).** Each answer is built field by field, and none of the reads touches `corp_position`, candidates or change requests. R3 runs a strict parse on 8 answers, shows the parse rejects an extra key, and confirms the worker-name canary appears in no answer.
* **Counts (BR-6).** They come from `corp_job.positions_approved` only. R2 covers both sides: null before the decision, `4/3/1` after, unchanged by a later position status.
* **Migration.** It is additive. The trigger `cp93_client_seat_file_ok` keeps every listing on the seat's own company's roster in the same firm, and listings cannot be updated. It carries PF-12's wall (forced RLS policy, plus the firm-first trigger, which sorts ahead of `cp93_…`). The definer pattern copies CP9-1's. Deleting a roster file cascades to its listings. The stamp `20261213060000` is later than main's newest (`20261213010000_…cp1_portal_switch`). R9 proves the rollback runs in one transaction and the migration then applies again. The table itself is the Lead's ruling (`claude-youthful-brown-ok51dm.pr-body.md:55,65`), although the row says "no migration".
* **Sign-in (BR-7).** The new refusal applies only when an account has seats, none of them live, and its person is principal of no case. That "own case" test is the same one `ownCases` uses (`service.ts:154`, `case_client.fo_person_id`). An account with no seats passes straight through, and the two neighbouring suites stay green. R8 covers ended + right password (403), ended + wrong password (the one 401), paused (signs in) and ended + own case (signs in, employer reads answer 403).

## Findings

### 1. Important: the read shows any case the roster names, including a worker's case or another company's file (BR-1, BR-3)
* **Bug class:** cross-party leak (trusting an unchecked link).
* **Where:** `api/src/platform/client-identity/employer.ts:75-79` and `:86-103`.
* **What happens:** `readable()` and `views()` return every case that has a `platform_client_roster_file` row for the seat's company. Nothing checks that the case is that company's LMIA file. The only database rule on a roster row is CP9-1's `cp91_client_roster_ok`, and it checks the firm only (`20261208160000_…cp91_seats/migration.sql:114-125`). A roster row `(CO, worker's case WK)` or `(CO, company C2's file FX)` is therefore valid, and this read would hand CO's seats that file's `caseId`, `fileNumber`, open date and status, under the name "Sample Employer CO". BR-3 forbids exactly this ("worker … cases, … other companies' files"). Today nothing writes the roster, but CP9-2b's staff toggle will be its first writer, and this read is the employer-facing door.
* **Gap in the test:** the Done when line "the employer sees no worker case" is proven only because the test never puts WK on a roster (`tests/check_cp9_3_employer_roster.ts:130`, `:190-191`). That makes it the same check as R1's FA3, and it would pass whatever the read did with such a row.
* **Fix:**
  * In `views()`, keep a file only if it is a corporate file of that company: read `case.client.foCompanyId` (or `case_client.fo_company_id` through `runtime_case.client_id`) and require that it equals `l.companyId` and that a `corp_job` exists. Drop anything else, so it is the one 404 in `file()` and absent from `files()`.
  * Add a fail test: seed roster rows `(CO, WK)` and `(CO, FX)`, then assert that neither is listed and both answer 404 for `tP`.
  * Optionally, also refuse such rows at the database. That belongs in CP9-1's trigger and is a later row; it is not required here.
* **Fixes:** root cause for the read. The unchecked roster write is CP9-2b's and is named under Questions.

### 2. Nit: one file's company is picked by the first roster row with an ACTIVE seat, not by a seat that can actually read the file
* **Bug class:** list/detail mismatch.
* **Where:** `employer.ts:60-63`.
* **What happens:** take a file on the rosters of two of the account's companies, where the first one's ACTIVE seat is LISTED and does not list the file. `files()` shows the file through the second company, but `file()` answers 404.
* **Fix:** try each company with an ACTIVE seat and return the first one where `readable()` contains the file.
* Once finding 1 holds a case to its own company, a case can sit on only one company's roster, and this cannot happen.

### 3. Nit: stale read at the password door
* **Bug class:** stale read (A622).
* **Where:** `sign-in.ts:115`.
* **What happens:** `seatAccess` runs after the transaction that decided `SEAT_REVOKED`. If staff issue the account a new ACTIVE seat in between, `seatAccess` returns the seat row. The sign-in then answers 200 with `{id, kind, status, scope}` as its body, and no token.
* **Fix:** if `seatAccess` returns, answer `refused()` (or redo the sign-in). Alternatively, read the company name inside the transaction and call `problem(403, …, { code: "SEAT_REVOKED" })` directly.

## Questions (left-out work, so the Lead can add rows)
* The roster's writer (CP9-2b) must check that the case is the company's own LMIA file, or CP9-1's trigger must; see finding 1. CP9-2b's Done when should carry that fail test.
* `decidedOn` null, no WITHDRAWN, `itemsOwed`/`items` null, `occupation` as a key: each is named in the PR's "Not built here" and Question 1, against CS-98d and CS-98s3a, which are unbuilt. Their rows should add these fields with tests in this suite.
* Company merge (FO-9b): the Lead's answer on CP9-1 says the seat reads follow `merged_into_id`. This read uses `seat.fo_company_id` and that company's name as stored, so a seat on a merged-away company keeps reading the old company's roster under the old name. Whether this read or CP9-2's seat rule follows the merge is for the Lead to place.
* The PR's Question 2 (the local stand-in door does not apply BR-7) is reasonable as recommended.
* The BACKLOG row still says "no migration", while the PR adds one on the Lead's ruling. The row's text is the Lead's to align.

Verdict: Changes 2f11f85eac7dff397090473659e0f74a6877f762
