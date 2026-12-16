# CS-98c part 1: fresh review of PR #7083 (REVIEW.md §6)

Head reviewed: `af522e383c211d2f434c9a8b43e9c6b60847b797` (branch `claude/runtime-cs98c-recruitment`), the whole PR (`git diff origin/main...HEAD`), by a reviewer with no earlier round on this PR. The earlier reports (r1, r2) were not read before this view was formed. Risky PR (a migration): Approve only with no open Important.

**0 Important, 3 Nit, 0 Pre-existing**

## What was checked, with evidence
* **The test run:** `tsx --tsconfig api/tsconfig.json tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c` on the isolated copy: **38/38 passed**, exit 0. Never :4400 or the demo database.
* **Schema against the database:** `prisma migrate diff --from-config-datasource --to-schema prisma/schema` on the copy (its newest applied migration is `20261215040000_shared__cs98c_recruitment`): "This is an empty migration", so the schema and the migration agree.
* **Migration safety** (`prisma/migrations/20261215040000_shared__cs98c_recruitment/migration.sql`): it only adds things. Four nullable columns, one index, one composite foreign key and one CHECK. Every existing row is null in the new columns, so the key and the CHECK both pass on them. The key `(firm_id, ad_location_id)` points at `corp_employer_location(firm_id, id)`, which is unique there (`@@unique([firmId, id])`). A null location is not checked (MATCH SIMPLE). The table is small, so a plain `CREATE INDEX` is fine. An earlier image still runs on the new schema, so no `rollback.sql` is needed (RUNBOOK-deploy.md:118 asks for one only when a change is not additive).
* **Migration stamp:** `20261215040000` is later than main's newest. At the merge base that was `20261214190000`. `origin/main` has moved on since then to `20261214210000_shared__sa1b_validity`, and the stamp is later than that too. That migration touches only `document_type` and `filing`, so nothing overlaps.
* **The main merge:** `git diff HEAD origin/main` on the PR's files (`case-delivery/corporate/*`, `features/case-corporate.ts`, `case-corporate.prisma`) shows only this PR's own lines. Main's later commits touch none of them. The merge commit `de6bb21dd0` changed none of the PR's code, and the test passes on the head.
* **Advertising-clock arithmetic** (`advertising-clock.ts`), worked through by hand:
  * A day counts once it has passed. The run is `start..min(end, upTo−1)` inclusive, so a channel started 10 days ago is day 10. A channel that ended yesterday is closed with `last = end`. One that ends today is still open and counts up to yesterday.
  * The latest submission is `last + window − min + 1`. The submitted-mode check `inWindow` counts `[max(start, S−window), last]`. Both reduce to `last − (S − window) + 1 ≥ min`, so they agree. Worked example: Sep 1 to 30, 28 days in a 90-day window gives 2 Dec as the last day (Sep 3 to 30 is 28 days), and 3 Dec is expired (27 days). The test asserts exactly this.
  * The earliest complete date is `start + min`, the day the run reaches `min`. DW1 asserts it is day 18.
  * Runs are counted per kind, and the best valid run wins (review r1 I1 and I2 are kept).
  * The file's clock is the least-advanced requirement: by state order first, then by `day/min` (AG-17-23, the clock follows the least-advanced required channel).
  * AG-17-24 (the two computed dates): the earliest recruitment-complete date is the latest of the requirements' dates, and the latest submission date is the earliest of theirs.
  * "Window closing" uses `CLOSING_DAYS = 7`, which is labelled Sample (AGENTS rule 4).
* **BR-8 (advertising does not carry across streams):** the clock reads only `corp_recruitment_channel where caseId` (`summary.ts:45`). The requirements are the pinned snapshot's rows, which `rulesFor` has already filtered to this combination, then narrowed to the file's band (`requirementsOf`). A channel kind belonging to the other stream gets 400 `OTHER_STREAM` (`recruitment.ts:131-132`). DW6 asserts that the new file's requirement keys are only `lw.bank` and that its channel list is empty.
* **AG-17-30 (candidates are never shown to the employer; no names in audit lines):**
  * Every route sits under `api/runtime/cases/:id/corporate/recruitment` with `@CaseRead` and `agent/case:*` keys.
  * The guard refuses non-`agent/*` keys on firm routes when the app starts (`guard.ts:59-60`), and a client token on a case route gets 403 (proven in `check_pf4p_client_identity.ts`).
  * `factsOf` and `summaryOf` are called only from staff services (`setup.ts`, `step.ts`, `recruitment.ts`). Nothing under the portal reads them.
  * Audit lines carry ids, counts, kinds, dates and the names of changed fields, never an applicant's name (`recruitment.ts:157, 170, 204, 219, 236`).
  * The report maps each candidate to name, date received, channel, status, outcome and reason only. The note is dropped (`report.ts:21`), and DW10 proves the note is absent.
* **Auth and firm scoping:** every route goes through `reach()`. It checks `caseScopeWhere(scope)` plus `firmId: ctx.firmId` and answers 404 otherwise; DW7 proves another firm gets 404. Reads need `agent/case:show`, writes need `agent/case:edit`, and the report (`show`) only reads and writes an audit line.
* **Transactions:** `write()` runs `reach(tx, …, lock=true)`, so the `select … for update` on `runtime_case` comes before `factsOf(tx)`. It then refuses a closed file, writes, logs exactly one audit line, and calls `recomputeStep(tx, caseId)`, all in one transaction. A same-name 409 is thrown inside it, so nothing is written. The test asserts one audit line and the stored step equal to a fresh recompute. The report calls the renderer before it writes its audit line, so a 502 stores nothing (DW10 fail).
* **Done-when to test** (each would fail without the change: none of the routes or the clock exist on main):

  | Done-when line | Test that proves it |
  |---|---|
  | day 10 of 28 / minimum met | DW1, DW2 |
  | expired | DW3 |
  | one combined warning | DW4 |
  | ad wage → CRITICAL | DW8 |
  | Change stream → not started | DW6 |
  | report PDF with no data beyond the file's fields | DW10 |
  | client read refused | DW7 |

  The PR body lists one mutation run for each of DW1/DW2, AG-17-22 and DW4. Gaps are listed under Nits.

## Findings

**N1 (Nit, untested wiring):** `summary.ts:47,56`, the earliest `filing_record.submitted_on` that feeds `submittedOn`, is never exercised through a route. The route case for DW3 (file G) has no filing, so it tests only the before-submission state. The submitted cases ("2 Dec → satisfied, 3 Dec → expired") run only on the pure `clockOf`, at `tests/check_cs98c_recruitment.ts:161-163`. If `submittedOn` were always null, every test would still pass. A file submitted inside its window would then show a false CRITICAL "expired" once the date passed. The code reads correctly today. *Fix:* in part 2, insert a `filing_record` for G with `submitted_on` set to 2026-11-15, then assert SATISFIED through `GET …/recruitment`. With 2026-12-03, assert EXPIRED.

**N2 (Nit, assertion proves nothing on its own):** at `tests/check_cs98c_recruitment.ts:224-226`, `carried.words === "not started"` holds whether or not `requirementsOf` filters by stream. Without the filter, the high-wage kinds join as requirements, but the unstarted `lw.bank` still sorts as least-advanced, so the clock still reads "not started". The BR-8 proof is carried by line 223 (the requirement keys are `lw.bank` and the new file's channel list is empty) and by the `OTHER_STREAM` 400. *Fix:* assert `carried.channels.map(c => c.key).join() === "lw.bank"`, or use a fixture kind with no `stream` flag logged on the old file, as the brief's "a fixture that counts it makes the test fail" intends.

**N3 (Nit, untested validation):** `recruitment.ts:134-137`, "each proof must be a document of this file", has no pass or fail test. The check also matches by the file's participant subjects, not by the file itself. A document held by the same person on another file of the firm therefore passes. *Fix:* in part 2, add a pass (a document of this file's participant) and a fail (another file's document → 400 on `proofDocumentIds`). Tighten the check to the file once `case_document` carries a case link (this goes with Question 3 on storing the report).

## Questions (left-out work, named for the Lead)
The PR body already names these: reminders on the two dates (AG-17-73, CS-DL1), the CSV import (X-20), the job offer's check (AG17-OFFER), and storing the report as a case document (AG-17-28, Question 3). Nothing else is left out silently.

## Journey test
Not applicable: the PR is API only, with no screen (CS-98s1 is next), so there is no browser walk and no journey score for this head, as the caller instructed.

**Verdict: Approve.** No Important is open, and the migration is additive, stamped later than main's newest, and matches the schema. The three Nits are for part 2.

Fresh reviewer: Approve af522e383c211d2f434c9a8b43e9c6b60847b797
