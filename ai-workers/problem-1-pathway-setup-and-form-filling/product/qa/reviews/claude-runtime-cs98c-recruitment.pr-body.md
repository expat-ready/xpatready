Title: CS-98c part 1 (R1.80): the LMIA recruitment record: channels, the advertising clock, candidates, the ad check and the report (API)
Migration: `20261216010000_shared__cs98c_recruitment` (re-dated in round 3, and again in round 5 after main's newest, 20261215230000; its key and CHECK in PF-8b F7's guarded DO block since round 4) (area file `prisma/schema/case-corporate.prisma`, for the Lead's migration read, P-601, P-823): four nullable columns on `corp_recruitment_channel` (the ad as posted), one composite key to the same firm's employer location, one CHECK. Additive only; no existing row changes. Shared contract: `contracts/case-corporate.ts` gains one optional field, `fingerprint`, on CS-98b's waive and acknowledge bodies (third fresh review I1; additive, existing callers unchanged). The recruitment bodies live in `recruitment.ts`.

**CS-98c part 1 (R1.80, GJ7 Employer and LMIA, the chain's second link after CS-98b, #6749), runtime lane.** Live AI off, US$0.

## Explainer
What changed: staff can now keep an LMIA file's recruitment record through the API. They log advertising channels with dates and proof, log applicants with residence status, outcome and rejection reason, and read the advertising clock ("day 10 of 28", "minimum met", "window closing", "expired", "satisfied") with the earliest recruitment-complete date and the latest submission date. They mark where an ad's wage, hours or location differ from the job, and tick whether its duties match. They can download the final recruitment report as a PDF. The recruitment warnings join the file's own warnings list, so they are waived or acknowledged as CS-98b's are.
Why: GJ7's "recruitment evidence bundle" is this record with its report (the Lead's answer to the shaping file's Q3). CS-98d and CS-98s1 read it next.
What could break: (1) `summary.ts`'s `factsOf` now reads the channel and candidate rows (it counted them) and adds the recruitment warnings to the file's list. CS-98b's suite passes unchanged (47/47). (2) The new columns are nullable, so no existing row changes. (3) No screen changes.

## What and why
Row **CS-98c** (BACKLOG; brief `design/briefs/CS-98c.md` with Lead 4's amendment of 22 Nov). Requirements: AG-17-22@2d297de3, AG-17-23@616923e8, AG-17-24@e402b00f, AG-17-26@e0210523, AG-17-27@e41b355f, AG-17-28@9778fee0, AG-17-29@d2cad3df, AG-17-30@ab4f1961, AG-17-32@7c77d1f8; AG-17 BR-2, BR-7, BR-8; AG17-D28 (no new key).
* **Routes** (`api/src/case-delivery/corporate/recruitment.ts`), behind PF-4's keys, in the session's firm; another firm's file, or one the viewer may not see, is 404. None is under `/api/portal`:
  * `GET /api/runtime/cases/:id/corporate/recruitment` (show): the clock, channels, candidates (with the release's labels) and the recruitment warnings.
  * `POST …/recruitment/channels`, `PATCH …/recruitment/channels/:channelId` (edit): kind from the release's CHANNEL_KIND list, where posted, link, start and end, active until the decision, proof documents (each must be a document of this file), and the ad's facts. A kind of the other stream → 400 `OTHER_STREAM` (BR-8).
  * `POST …/recruitment/candidates` (edit): one or up to 200 at once. A name already on the file, or twice in the batch (case, punctuation and accents ignored), → 409 `SAME_NAME` with "<Name> is already logged (received <date> via <channel>). Same person?", and nothing is written. `differentPerson: true` saves them (AG-17-26). `PATCH …/recruitment/candidates/:candidateId` (edit). Residence status, outcome and reason must be on the release's lists.
  * `POST …/recruitment/report` (show): the PDF through `DocumentRenderPort` (`case.corporate.recruitment_report`), with one audit line. A render failure → 502 `RENDER_FAILED`, nothing written.
  * Every write locks the case row, writes, writes one audit line (applicants by id and count, never by name) and calls `recomputeStep` in its transaction.
* **The clock** (`advertising-clock.ts`, pure, on `ClockPort`'s day; no immigration value in code):
  * The requirements are the pinned release's advertising rows whose channel kind belongs to the file's band (the CHANNEL_KIND list's `flags.stream`). The band of the confirmed combination is read as CS-98b's proposal reads it: a combination a wage-threshold row serves is high-wage. A ONE_OF group is one requirement.
  * A day counts once it has passed: started 10 days ago → "day 10 of 28". Channels of one kind make one run, and a one-day gap restarts it.
  * An ended run that met the minimum has a latest submission date of end + window − minimum + 1, the last day its minimum still fits the window. A run still posted has none. A run carries dates only if it can reach the minimum: it already has, or it is still posted with no recorded end before the minimum. A run that ended short (too short), or an ad recorded to end short, never completes, so it carries neither date and gives the file none (fresh reviews I1 on 8b5ed3b69e and 2c03d4953a).
  * The file's clock is its least-advanced requirement (AG-17-23). The earliest recruitment-complete date is the latest of the requirements' (start + minimum); the latest submission date is the earliest of theirs (AG-17-24).
  * "Window closing" shows 7 days before the latest submission date. That margin is **Sample** (`CLOSING_DAYS`, no official source: a working margin, not a rule).
* **Warnings** (AG-17-29, §3.4), in the file's list through checks.ts's `warn` (fingerprinted, passed the CS-98b way): `ADVERTISING_EXPIRED` and `ADVERTISING_TOO_SHORT` (CRITICAL); `REQUIRED_CHANNEL_MISSING` (CRITICAL, once advertising has started); `PROOF_MISSING` (one combined MAJOR); `REJECTION_REASON_MISSING` (one combined CRITICAL for candidates whose residence status is flagged `needs_rejection_reason`, not hired, with no reason: AG-17-27, BR-7); `AD_DIFFERS` (CRITICAL per field, naming wage, hours, location or duties and the ad: AG-17-32, BR-2).
* **The report** (`report.ts`): channels with dates and proof, applicant counts by residence status and outcome, and every candidate with outcome and rejection reason. A candidate carries only the file's fields; the free-text note is never printed (AG-17-30). The wording is a Sample starter text until PF-19c registers the kind.

## Plan
1. Duplicate check (below). 2. Migration and schema (done). 3. Clock, warnings, service, routes, report (done). 4. Test: a pass and a fail per Done-when line on a fixed clock, plus mutations (done). 5. Opus reviewer (the row says breaker: no; the schema change is said under Deviations). 6. Stage the Approve line and push this body; the qa PR opener App opens the PR.

## Done when (BACKLOG CS-98c, word for word); stop after 3 tries on any failing step
Tested with a pass and a fail each, on a fixed clock (FakeClock on `RECRUITMENT_CLOCK`, 2027-01-20), in `tests/check_cs98c_recruitment.ts`:
* "a channel started 10 days ago against a Sample 28-day minimum shows "day 10 of 28", and at day 28 shows "minimum met";" → `CS-98c DW1` (pass: day 10 of 28; pass: at day 28 minimum met; fail: not day 11, and 9 days reads day 9; fail: at day 27 still running; gap: a one-day gap restarts the run) and `CS-98c DW2` (the file's clock is the least-advanced channel)
* "a channel whose window passed before submission → CRITICAL "expired";" → `CS-98c DW3` (pass: CRITICAL expired on both channels; pass/fail: submitted on 3 Dec → expired, on 2 Dec → satisfied; fail: inside the window, no warning; on its last day "window closing")
* "three rejections with one reason → one combined warning, not three;" → `CS-98c DW4`, read as the brief rewords it (AG-17-27, BR-7): pass: three flagged candidates with no reason → ONE combined CRITICAL (count 3); fail: unflagged → none; reasons recorded → gone
* "an ad whose wage differs from the job's → CRITICAL;" → `CS-98c DW8` (pass: CRITICAL naming "wage" and the ad; fail: the same wage, hours and location → none; pass: location and duties each CRITICAL)
* "after Change stream the new file's clock starts at "not started";" → `CS-98c DW6` (pass: the new low-wage file reads "not started"; fail: the old file's channel counts nothing towards the new stream, and logging it there → 400 OTHER_STREAM). Change stream itself is CS-98b part 2, not on `main`: the test opens the new file and writes the STREAM_CHANGED link as Change stream will (Question 2).
* "the report PDF lists every channel and candidate with outcomes and carries no candidate's personal data beyond the file's fields;" → `CS-98c DW10` (pass: a PDF with every channel, its dates and proof, every candidate with outcome and reason, counts by status; fail: the note and another file's candidates absent; fail: a render failure → 502, nothing written)
* "a client-portal read of candidates → refused" → `CS-98c DW7` (fail: the case's client actor, or a token that is not a staff session → 401, no candidate in the answer, no route under /api/portal; pass: the firm's staff 200, another firm 404)
* Also: `CS-98c DW5` (the same-name offer; Different person saves) and `AG-17-22` (one audit line per write; the stored step equals a fresh recompute, Advertising & recruitment).

Mutation: api/src/case-delivery/corporate/advertising-clock.ts runOf counting today as a full day (`yesterday = upTo`) -> check_cs98c_recruitment.ts fails (DW1 and DW2 FAIL, 26/31, exit 1)
Mutation: api/src/case-delivery/corporate/recruitment.ts write's `await recomputeStep(tx, caseId)` removed -> check_cs98c_recruitment.ts fails (AG-17-22 FAIL, 30/31, exit 1)
Mutation: api/src/case-delivery/corporate/advertising-clock.ts one REJECTION_REASON_MISSING per candidate instead of one combined -> check_cs98c_recruitment.ts fails (DW4 pass FAIL, 30/31, exit 1)

## Checks and results
* `tests/check_cs98c_recruitment.ts` on a fresh isolated copy (`isolated.sh rt_cs98c 4699`): **38 passed, 0 failed, exit 0** after review round 1 (31/31 on c01953c8fb).
* On the same copy: `check_cs98b_lmia_setup.ts` **47/47, exit 0**; `check_cs98a_corporate_schema.ts` **33 passed, 0 failed, exit 0** (its re-stamp check leaves later corp_ migrations out).
* `tsc -p api/tsconfig.json`: no error in the changed files. `eslint` on the changed files: clean. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 413, unchanged.
* `module-cards.py tree`: the same 33 FAILs as on `main` (`MODULE.cases.md` was already 41 lines); the card row is `api/src/MODULE.cases.rows/CS-98c.md`, and the frozen lines are untouched.
* Duplicate check: searched BACKLOG (CS-98*, CS-DL1, PF-19c, PF-18np, X-20), the open PRs (`recruitment`, `advertising`, `candidate`), `main`'s code (`git grep recruitment|corpCandidate|advertising-clock`: only CS-98a's tables and CS-98r's rule rows) and `qa/BUGS.md` (none); none.
* Docs read: none (no new library API; Nest's `StreamableFile` is already used by `platform/audit/access/report.ts`).
* Card: `api/src/MODULE.cases.rows/CS-98c.md` (Entry points, Tables, Tests).
* Size: about 830 changed lines after review round 1 (730 on c01953c8fb), about 420 of them code; the review's fixes take it just over 800, and the brief's part 2 still holds reminders, the import and the offer.

## Deviations (said, not silent)
* **A migration outside the touch list** (Question 1). AG-17-32's ad check needs the ad's wage, hours, location and duties tick stored somewhere, and CS-98a's channel table has no such columns. I added four nullable columns to `corp_recruitment_channel` (null = pre-filled from the job, the same). The row's breaker line says "no"; this makes it a schema PR.
* **One PR, not the brief's two parts.** The Lead's message named `report.ts` and the row's whole Done-when for this PR, so the report and the ad check are here. Still part 2: reminders on the two dates through CS-DL1's jobs (AG-17-73), the CSV import (X-20, Lead 61's ruling), and the job offer's check (AG17-OFFER's, with the same rule).
* **The report is a download, not yet a stored case document** (Question 3). AG-17-28 says it is stored on the file. A case document needs a person and a document type of the release (`case-documents.ts`), and an LMIA file has none for this yet.
* **"day X of Y" counts passed days**: started 10 days ago is day 10, as the row's example reads; the posting day counts once it has passed.

## Questions for the tech lead
1. The four ad columns on `corp_recruitment_channel` (above): keep them here, or move the ad check to part 2 behind its own schema row? *Recommendation:* keep them. They are additive and nullable, and the row's Done-when needs the check.
2. DW6 stands in for Change stream (CS-98b part 2, not on `main`): the test writes the STREAM_CHANGED link itself. *Recommendation:* CS-98b part 2's suite adds the same assertion through its real route.
3. Storing the report as a case document: which person and document type does an LMIA file's document hang on? *Recommendation:* part 2 stores it through FilesPort under a corporate document type that CS-98s3a's checklist names, and keeps the download.

## Review round 1 (reviewer on c01953c8fb: Changes; answered on the next head)
Report: `qa/reviews/cs98c-review-r1.md`.
* I1 (an earlier run that met the minimum was dropped after a repost): fixed. `runsOf` keeps every run; the requirement reads its best run (open first, then the latest submission date), and "day X of Y" from the current run only while no run still counts. Tests: `review r1 I1` pass (46 days then a repost: satisfied at submission, "minimum met" before) and fail (a met run out of its window does not count: the repost reads day 3; submitted → expired).
* I2 (a ONE_OF group joined two kinds into one run): fixed. Runs are counted per kind. Tests: `review r1 I2` fail (a 15 days then b 15 days → day 15 of 28) and pass (one kind 30 days → minimum met).
* I3 (the summary items were left out, and recruitment warnings showed under Set-up): fixed in `summary.ts`. Advertising & recruitment now lists the clock (its words, due on the latest submission date), the candidate log, rejection reasons, ads matching the job, and the recruitment warnings. Set-up's warnings item no longer counts the recruitment codes. Tests: `review r1 I3` pass and fail. The summary is CS-98b's route on the system day, so its clock words are checked by shape.
* Nit, no index for the new key: added (`corp_recruitment_channel_firm_id_ad_location_id_idx`, same migration).
* Nit, a rename skipped "Same person?": fixed (409 `SAME_NAME`, `differentPerson` to go on). Test: `review r1 nit`.
* Nit, DW7 uses a header and a token that is not a staff session, not a real client session: kept. A client token is 403 on every case-side route by `core.ts`'s plane rule, which `check_pf4p_client_identity.ts` already proves. This test proves the recruitment routes declare no portal access and sit outside `/api/portal`.

On the demo: API only, no screen yet (CS-98s1 is next). Cost: US$0. Context share: about 35%.

## Review round 2 (reviewer on 5a6a99a2f9: Approve)
Report: `qa/reviews/cs98c-review-r2.md`. The three round-1 Importants are fixed at the root; no new Important. Two nits are left for part 2, each with its reason: the summary test checks the clock item by shape only, because the summary route reads the system day, not the fixed clock; and a patch carrying only `differentPerson` writes an empty audit line.

Reviewer: Approve 5a6a99a2f92e94e680bc41ea7ed28f1385cf0e06

## Main merged, migration re-stamped; fresh whole-head review (Approve on af522e383c)
The tech lead's ruling: origin/main merged in (clean: main touched no corporate file), the migration re-stamped to `20261215040000` (`migration-slots.py check`: PASS). Because the head moved after round 2's Approve, a fresh reviewer read the whole head. Report: `qa/reviews/cs98c-review-fresh.md`. No Important; three Nits, all for part 2: the submitted-date read into the clock is tested on the pure function only; one BR-8 sub-check passes either way (its neighbours prove the filter); the proof-document rule has no pass or fail test and matches on the file's people, not the file. This commit adds records only.

Fresh reviewer: Approve af522e383c211d2f434c9a8b43e9c6b60847b797

## Second fresh review (reviewer on 9211aefcb1: Changes); answered on the next head
Report: `qa/reviews/cs98c-review-fresh2.md`. One Important:
* I1, a waiver carried over to a different applicant (REJECTION_REASON_MISSING's fingerprint held only the count): fixed. The warning's detail and fingerprint now name the sorted ids of the applicants missing a reason, as PROOF_MISSING does with channel ids. Its smaller twin is fixed too: AD_DIFFERS's detail now carries the job's value. Tests: `fresh2 I1 fail` (A, B, C waived does not cover A, B, D), `fresh2 I1 pass` (the same applicants in another order keep it), and `fresh2` AD_DIFFERS (a changed job wage raises it again).

Mutation: api/src/case-delivery/corporate/advertising-clock.ts REJECTION_REASON_MISSING fingerprinted on the count only (the 9211aefcb1 code) -> check_cs98c_recruitment.ts fails (fresh2 I1 fail FAIL, 40/41, exit 1)

Checks on this head: `check_cs98c_recruitment.ts` **41/41** and `check_cs98b_lmia_setup.ts` **47/47** on the isolated copy; `npm run typecheck`: PASS, no new type errors (15 known); eslint on the changed files: clean.

## Third fresh review (reviewer on 2181e1fda7: Changes); answered on the next head
Report: `qa/reviews/cs98c-review-fresh3.md`. It confirmed the second fresh review's I1 fixed at the root. Stored passes on existing files still match, because neither new code exists on main. It raised one new Important:
* I1, a waiver could land on the wrong warning: fixed. This PR is the first to raise one code more than once (AD_DIFFERS per channel and field; the clock's codes per requirement), and CS-98b's waive/acknowledge route picked the first open warning by code. The two bodies now take an optional `fingerprint` (`contracts/case-corporate.ts`). With it, only that warning is passed. Without it, a code open more than once is 409 `WHICH_WARNING` and nothing is stored. The audit line names the fingerprint. This is a line change in CS-98b's `setup.ts` (said here, as it is outside this row's touch list). Tests: `fresh3 I1 fail` (two AD_DIFFERS, no fingerprint → 409, nothing stored) and `fresh3 I1 pass` (the location's fingerprint waives only it; duties stays open; the audit line names it).
* Nit, a route-level waive-then-swap test for REJECTION_REASON_MISSING: left open. The pure test proves the fingerprint changes, and `fresh3 I1` proves the route matches on the fingerprint.

Mutation: api/src/case-delivery/corporate/setup.ts the WHICH_WARNING refusal removed -> check_cs98c_recruitment.ts fails (fresh3 I1 fail and pass FAIL, 41/43, exit 1)

Checks on this head: `check_cs98c_recruitment.ts` **43/43** and `check_cs98b_lmia_setup.ts` **47/47** on the isolated copy; `npm run typecheck`: PASS (no new errors); eslint on the changed files: clean.

## Main merged again (tech lead's ruling); the report adapter's port contract
* origin/main (05413e435c) is merged in, with no conflict, and main touched none of this PR's files. The migration still sorts after main's newest, 20261214210000 (`migration-slots.py check`: PASS). The fourth fresh review approved 2ef290be12 (0 Important, 3 Nits; its report is on the PR as a comment).
* Found while running the suites on the merged head: PF-18np's DW4 (`tools/check-port-contracts.mjs`) failed because `RecruitmentReportDocuments`, a real DocumentRenderPort adapter, ran no contract. Fixed: `check_cs98c_recruitment.ts` now runs `documentRenderPortContract` on it (3 of 3 cases), and `check-port-contracts.mjs` reports no FAIL.
* On the isolated copy, merged head: `check_cs98c_recruitment.ts` **47/47**, `check_cs98b_lmia_setup.ts` **47/47**, `check_cs98a_corporate_schema.ts` **33 passed, 0 failed**, `check_pf18np_port.ts` **11 passed, 0 failed**; `npm run typecheck` PASS (no new errors); eslint clean.

## Fresh review on 8b5ed3b69e (Changes); answered on the next head (the tech lead's ruling)
* I1 (a too-short run gave the file false dates): fixed. In `clockOf`, a run that ended short of its minimum (TOO_SHORT, before or at submission) now carries no earliest-complete or latest-submission date, so `fileClockOf` takes none from it. The report and the summary's due date read the same values. Tests: `fresh review I1` pass (a run of 10 days of 28: no dates on the channel or the file, even with another channel posted and past its minimum) and fail (the same channel run for 29 days: both dates). With the fix taken out, the pass check fails (48/49).
* N1 (a future-start channel still raises "No channel is logged"), N2 (DW7's portal refusal uses `x-actor`) and the Pre-existing renderer point (characters outside Latin-1 print as "?", the reused invoice renderer: PF-19c or a renderer row) are left as they are; they are on the PR in the reviewer's comment.
* Checks on this head, isolated copy: `check_cs98c_recruitment.ts` **49/49**, `check_cs98b_lmia_setup.ts` **47/47**; `tools/check-port-contracts.mjs` 0 problems; `npm run typecheck` PASS (15 known, no new); eslint on the changed files: clean.

## Fresh review on 2c03d4953a (Changes); answered on the next head
* I1 (the same fault on a run still posted: an ad posted 10 Jan to 25 Jan, minimum 28, showed earliest complete 7 Feb, a date its own record makes impossible): fixed at the root. `runsOf` now keeps the latest recorded end date of a run still posted (`end`, null when a channel of it has none), and `clockOf` gives a run dates only if it can reach the minimum (`reaches`: it already has, or it is posted with no recorded end before the minimum). This covers the ended short run too. Tests: `second fresh review I1` pass (posted 10 days ago, recorded to end in 5: "day 10 of 28", no date on the channel or the file) and fail (recorded to end in 20 days, or with no end: start + 28). With the fix taken out, the pass check fails (50/51).
* N1 (an expired requirement's past dates print as plain dates in the report) is left as it is; it is in the reviewer's comment on the PR.
* Checks on this head, isolated copy: `check_cs98c_recruitment.ts` **51/51**, `check_cs98b_lmia_setup.ts` **47/47**; `tools/check-port-contracts.mjs` 0 problems; `npm run typecheck` PASS (15 known, no new); eslint on the changed files: clean.

## Round 3 (tech lead, Lead 3 comments 7727063657, 7728428237, 7731210137; Lead 4): the firm-wall census and the migration date
* origin/main merged in again, with no conflict. Main had changed both census suites and added a migration.
* The CS-W3 firm-wall census now holds `case-delivery/corporate/recruitment` on PROVEN, with its reason. The file is staff requests only, behind PF-4's guard on `/api/runtime/*`, with no start-up, timer or queue entry. `reach()` finds the file by `caseScopeWhere` and `ctx.firmId` before any use. Three queries that did not name the firm themselves now do: the row lock (`and firm_id`), the proof check's participant list (`firmId`) and the report's employer name (`firmId`). The census counts move from 82 to 83 files and from 69 to 70 PROVEN.
* New pass/fail pair in `check_cs98c_recruitment.ts`. Pass: another firm's staff get 404 on both channel writes, both candidate writes and the report, with no row and no audit line written. Fail: the same write by the file's own firm reaches it, so the 404 is not a blanket refusal.
* The migration folder is re-dated from `20261215040000` to `20261215110000`, after main's newest (`20261215100000_client-money__cp1_portal_pay`). Its SQL is unchanged (a rename, 100% similar).
* Checks on fresh isolated copies:
  * `check_csw3_firm_scope.ts` **166/166**; its planted-file fail case still fails the census.
  * `check_csw4_walls.ts` **65 passed, 0 failed**.
  * `check_cs98c_recruitment.ts` **53/53**; `check_cs98b_lmia_setup.ts` **47/47**.
  * `prisma migrate status`: up to date.
  * `tools/check-port-contracts.mjs`: 0 problems. `npm run typecheck`: PASS (15 known, no new). eslint on the changed files: clean.

## Round 4 (tech lead, Lead 4): the migration's key and CHECK in PF-8b F7's guarded shape
* PF-8b F7's `check_pf8b_f7_data_walls.ts` failed on this PR's migration, so CI's parts (6) was red. The new composite foreign key and the CHECK on `corp_recruitment_channel`, a walled table (FORCE row security), read every existing row to validate it. On a runner that is neither superuser nor BYPASSRLS, they would read no rows and still "succeed".
* Fixed in the migration. Both statements now sit in one DO block in F7's one shape, as `20261211053000_shared__sa1_country`'s keys do. The block names `corp_recruitment_channel` and `corp_employer_location` (which the key reads) in its ARRAY, tests `rolsuper OR rolbypassrls`, lifts FORCE (and the firm-first trigger) before the statements and puts both back after them. The columns and the index are unchanged; the constraints' names and definitions are unchanged.
* Checks:
  * `check_pf8b_f7_data_walls.ts` **17/17** (67 guarded statements in 32 migrations).
  * On a fresh isolated copy: the migration applies, both constraints exist, FORCE is back on both tables, `prisma migrate status` is up to date, and `prisma migrate diff` (database against the schema) is empty.
  * `check_cs98c_recruitment.ts` **53/53**, `check_cs98b_lmia_setup.ts` **47/47**.
  * `check_csw3_firm_scope.ts` **166/166** (fresh copy), `check_csw4_walls.ts` **65/0**.
  * `check-migration-additive.sh` PASS. migration-slots PASS (after main's newest, 20261215100000).
* A local demo database that applied this migration under its old name, `20261215040000`, sees the re-dated folder as new and stops on "column already exists". Only a lane's own demo database can have that, because this PR has never merged; a fresh copy and CI apply it cleanly.

## Round 5 (tech lead, Lead 4): the migration re-dated again
* #7032 merged `20261215230000_client-money__connect_disputes_refunds` into main, so this PR's `20261215110000` was older than main's newest, and pr-rules' migration-order rule failed. The folder is re-dated to `20261216010000_shared__cs98c_recruitment`, with `migration.sql` byte-identical (a 100% rename). Main's new migration touches only client-money tables. Nothing else changes in this commit.
