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

# Review round 2: diff only, `git diff 2f11f85eac..a1520a39b3` (P-277, REVIEW.md §6)

1 Important, 0 Nit, 0 Pre-existing

Scope: only the two commits since round 1 (ff36356674 runtime fix, a1520a39b3 records). Paths `api/src/platform/client-identity/` below. Risky PR (REVIEW.md §5: a migration, sign-in, permissions).

## Checks run by the reviewer
* `npx tsx --tsconfig api/tsconfig.json tests/check_cp9_3_employer_roster.ts`: **44 PASS, 0 FAIL** (PostgreSQL 127.0.0.1:54329, never :4400, US$0).
* A probe made from a temporary copy of that suite, deleted after the run and never committed. Account AM's CO seat was set to ALL_ROSTER and its C2 seat made the newer of the two, with FA1 on both rosters as the suite seeds it. Result: `files(tM)` = `[FX]` only, while `file(tM, FA1)` = **200**. With the CO seat made the newer one instead, FA1 is listed. **1 FAIL** (finding 4).
* Journey score: **not applicable**, as in round 1. The row is API only and has no screen; nothing is scored.

## Round-1 findings, each checked
* **1 (Important, I1 / break m2): fixed for the reads, with one gap (finding 4).** `views()` (`employer.ts:98`) now drops a row unless the case's client is the roster company and the file has a `corp_job`. `file()` reads the case's own company first (`employer.ts:58`). The fail test `R1 fail (review I1)` seeds `(CO, WK)` and `(CO, FX)` and asserts that neither is listed and both answer 404. Root cause, as the read can fix it; the writer is Question 3.
* **2 (Nit, N2 / break M1): the detail read is fixed, but the list is not; see finding 4.** `file()` now reads a file only through its own company's seat, and the tests `R4 pass/fail (break M1)` cover the LISTED+ALL_ROSTER case. The PR's claim "list and file agree" is not true in general.
* **3 (Nit, N3 / break m4): fixed.** `sign-in.ts:115-118`: `seatAccess` throws its 403 (`problem` is `never`, `identity/keys.ts:62`). If a seat was granted in the meantime it returns, and the door now answers `refused()` (the one 401), never a seat row. It has no test (a timing window); that is accepted.
* **Break m1: fixed as stated.** `file()` checks `readable()` before `seatAccess` (`employer.ts:62-64`). The test `R6 fail (break m1)` sends a paused seat to FA3 and WK and gets the one 404 for each. Files added after a seat ended still answer 403 for that seat. That is the BR-7 reading the PR body names, and I accept it.
* **Break m3: fixed.** `status` is WITHDRAWN when `close_outcome = 'WITHDRAWN'` (`employer.ts:103`). The sort now keys on `closedOn`, so a withdrawn file sorts after open ones. Tests `R2 pass/fail (break m3)` cover both the WITHDRAWN and the CLOSED outcome.
* **Nothing new leaks.** The new `case.findFirst` and the widened `case.findMany` both go through firmScope. The added select (`closeOutcome`, `clientOfFirm.foCompanyId`) is used only to decide, and the answer is still built field by field (BR-3; the R3 strict parse and the canary still pass). Counts still come from `positions_approved` only (BR-6). Another firm's or another company's id is still the one 404.

## Findings

### 4. Important: a company's own file can drop out of its full-roster seat's list (BR-1); the list and the file still disagree
* **Bug class:** list/detail mismatch. The change introduces it: the filter runs after the dedupe.
* **Where:** `employer.ts:84` dedupes the listed rows by `caseId`, keeping the first, before `employer.ts:98` drops rows whose company does not own the case. `files()` gathers the rows in seat order (`employer.ts:47`; `seats()` sorts newest first).
* **What happens:** an account has ACTIVE ALL_ROSTER seats at CO and at C2, the C2 seat is the newer one, and FA1 (CO's file) also sits on C2's roster (the suite's own seed row). The dedupe keeps the `(C2, FA1)` row, the I1 filter then drops it, and FA1 disappears from the list. `GET …/files/FA1` still answers 200 through CO. The result depends on which seat is newer. It fails closed, so nothing leaks, but BR-1 (a seat sees its company's roster files) breaks. This is the same click-a-row/ghost-row mismatch as break M1, the other way round. The M1 test does not catch it because its CO seat is LISTED with nothing listed.
* **Fix (root cause):** apply the own-company check before the dedupe. One way is to look up each listed case's `clientOfFirm.foCompanyId` and filter `listed` to rows where it equals `l.companyId`, then dedupe. Another is to make `readable()` return only rows whose case's client is the roster company (`case: { clientOfFirm: { foCompanyId: s.foCompanyId } }` in its `where`), which also gives `file()` the same rule. Add the fail test: both seats ALL_ROSTER, the C2 seat newer, FA1 on both rosters; assert that FA1 is listed once under CO and that `file(tM, FA1)` is 200.

## Summary
The round-1 Important (I1) is fixed, and so are N3, m1 and m3. The fix for N2/M1 leaves a new, order-dependent list/file mismatch (finding 4). This is a risky PR, and finding 4 is open after round 2, so the verdict is Block; the tech lead decides (REVIEW.md §6). The fix is a few lines and one test.

Verdict: Block a1520a39b30c51a032b7dbe289fb4e0e61b12a4c

## Round after 873b6fe5bd: diff-only (merge of main + UTC-day fix), head 04ece731883a2c07a0fa01a1b33e5c9e4a4a15ea

Scope (P-293, a push after Approve is a diff-only review of that push): `699d105f` (merge of origin/main) and `git diff 699d105f..HEAD` (f00097bf, 04ece731). c102414d was a restamp only. Nothing outside this diff is raised.

**0 Important, 0 Nit, 0 Pre-existing.**

### Checks run by the reviewer
* **Merge is clean.** `git show --cc 699d105f` has no combined-diff (`@@@`) hunks, so no conflict was resolved by hand. origin/main is an ancestor of HEAD.
* **Migration order.** `migration-slots.py check origin/main..HEAD`: PASS. `20261213150200_platform-client-identity__cp93_seat_files` is the only new migration and is still after main's newest one (20261213150100).
* **Suite.** `npx tsx --tsconfig api/tsconfig.json tests/check_cp9_3_employer_roster.ts` (scratch DB `xr_studio_cp93_scratch_<pid>` on :54329, never :4400): 48 PASS, 0 FAIL, exit 0. This includes the two new `R2 pass/fail (firm day)` checks.
* **The test fails when the bug is back.** The reviewer put the UTC slice back in `employer.ts:96` (`d.toISOString().slice(0, 10)`) and reran: 46 PASS, 2 FAIL (both firm-day checks read `openedOn: "2026-06-02"`), exit 1. The file was then restored with `git checkout` and the tree is clean.
* **UTC-day check.** `python3 -I product/tools/utc-day-check.py origin/main`: `ok`. No added app-code line cuts a timestamp down to a day.

### The fix, checked
* **The day is right.** `employer.ts:96` uses `localDate(cal.zone, d)`, the same helper the firm calendar uses, for `openedOn` and `closedOn` (`employer.ts:108`). 03:30 UTC on 2 June is 23:30 on 1 June in Toronto, so the file reads 2026-06-01. This is the root-cause fix for the Lead's red, not a fix of the symptom: the module-level UTC `day` is removed.
* **The read stays inside the firm.** `readFirmCalendar(this.db, firmId)` (`employer.ts:93`) reads settings through `readSetting`, which runs `platformFirmSetting.findFirst({ where: firmScope(firmId, { key }) })`. It uses the same `this.db` and the same `firmId` as the other three reads in that `Promise.all`, so it sits under the same firm wall. A firm with no setting gets the registry default (the Sample America/Toronto).
* **Cost.** Each `views()` call makes up to three small keyed setting reads (zone, hours, closed days). They run once per call, not once per file, and in parallel with the existing reads. Only `zone` is used, so reading just the zone setting would save two reads. That is not worth a finding: `pay.ts` and `runtime.ts` already use the helper the same way.
* **Test hygiene.** `check_cp9_3_employer_roster.ts:197` saves `created_at` first and `:202` writes it back. The column is TIMESTAMPTZ, and the `psql -At` text it was saved as (with its offset) reads back to the same instant. The restore is not in a `finally`, but a throw ends the run and drops the scratch database, so later checks cannot see a stale value.

### Summary
The merge is clean, the migration is still the newest, and the UTC-day red is fixed at its root. A pass test and a fail test cover the fix, and the fail test was shown to go red when the old code is put back. No Important is open.

Verdict: Approve 04ece731883a2c07a0fa01a1b33e5c9e4a4a15ea
