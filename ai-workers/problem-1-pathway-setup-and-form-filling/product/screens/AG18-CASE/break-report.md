# AG18-CASE break report, round 1 (R1.35: open cases import as real cases)

Head `656d8761` on `claude/runtime-ag18-case`; isolated copy `brk_ag18case`, port 4771 (stopped and removed afterwards). Baseline: `tests/check_ag18_case.ts 4771 xr_studio_brk_ag18case` gives
25/25 on this copy. The probes ran from a scratch script built on that file's in-process harness (same ImportService, the
real CaseImportTarget and Runtime, fixed clock 17 Nov 2026). The script was deleted afterwards and nothing was committed.

## Findings

**B1 (Blocker): the client and owner emails are matched with SQL wildcards, so a case can open for the wrong client.**
`case-import-target.ts:146` (client) and `:159` (owner) use Prisma `email: { equals, mode: "insensitive" }`. Prisma runs this
as `ILIKE`, so `_` and `%` in the file's cell act as wildcards. `normaliseEmail` (ports/matching.ts:16) accepts both characters.
- Repro 1: the firm has one client, `jxdoe-<tag>@sample.invalid`. The file row says `j_doe-<tag>@sample.invalid`, mapped to PR.
  Expected: an error, "no client of your firm has this email". Actual: the preview says **CREATE** ("Starts at: First delivery
  stage"), and running the import would open the case for jxdoe. A real pair like `john_smith@…` and `john.smith@…` matches the same way.
- Repro 2: the client email cell is `%-<tag>@sample.invalid` and the firm has the client `ab_cd-<tag>@…`. Expected: an error.
  Actual: **CREATE** for that client.
- Repro 3: the owner cell is `%@%.%`. Expected: "Case owner's email: is not a staff member of your firm". Actual: resolve picks
  `_officer = user-T`, an arbitrary staff member (findFirst has no order).
- Effect: a case, and later the client's personal data, lands on a person the file does not name. Matching stays inside the
  firm, so this is not a firm-isolation leak. The same pattern elsewhere is not this row's.

**M1 (Major): a case committed by a slow opening is reported as "nothing imported", and running the file again makes a
second case.** The engine's row transaction (`engine.ts:345`, Prisma's default 5 s timeout) wraps `create()`. `create()` opens
the case in createCase's own transaction (`runtime.ts:435`, 15 s). If the opening takes more than 5 s, the case commits but
the engine's transaction has already expired. The catch then writes `write_failed` (`engine.ts:370`), whose words are
"could not be saved (nothing of it was imported)".
- Repro: preview one row (CREATE) and click Run. From psql, hold
  `pg_advisory_xact_lock(hashtext('case-open:sample-firm'))` for 8 s (any other opening in the firm takes this lock), then run
  `work()`.
- Actual: the RUN row is `ERROR` with rule `write_failed` and recordId null. The batch reads `FAILED|0 created|1 error`. But
  `select count(*) from runtime_case where import_batch_id=<batch>` returns **1**.
- Effect: a resumed job does not retry ERROR rows, so the case is orphaned. The importer is told nothing was imported and
  re-imports, which makes a duplicate case. The batch-and-row key (DW6) never gets a chance to help. A 400-row import while
  colleagues open cases is enough to trigger this.

**M2 (Major): a crash followed by any change to the row's inputs before the job resumes gives the same orphaned case.**
The opening's idempotency fingerprint covers the whole body: client, principal name, officers and combination
(`case-import-target.ts:206-207`, `runtime.ts:328,338`).
- Repro: run the DW6 crash setup, i.e. `target.create` for row 1 with no engine row. Then rename the client
  (`update case_client set display_name=…`) and run `work()`.
- Actual: createCase answers 409 "idempotency key was already used for a different case request". The RUN row is
  `ERROR write_failed` (again "nothing of it was imported"), and 1 case exists for the batch with no row pointing to it.
- Deactivating the owner or retiring the combination between the crash and the resume changes the body the same way.
- DW6 only holds while nothing in the firm changes between the crash and the resume.

**M3 (Major): the Old system number can be searched only when it has the find door's number shape (AG-18-102 rule 2:
"searchable").** `party-search.ts:114` compares the number exactly, but it only ever receives `findQueryOf().number`.
`ports/find.ts:40,47` sets that only for letters, dash, digits, and inserts a dash after the letters.
- Repro: import 7 rows with the old numbers below, run the import, then search each number as typed through
  `findQueryOf` and `CasePartySearch.find`.

- Found only: `of-117238` and `OF-117240` (1 case each). Not found: `OF117234` (the door makes it `OF-117234`), `117235`
  (no number), `OF/117236`, `OF-117237A`, `OF 117239`.
- Old systems' numbers are very often digits only or have no dash. The PR's "matches the whole Old system number" holds only
  for the `OF-2219` shape the test uses.

**m1 (Minor): rows the preview shows as CREATE can fail at the write with words that do not say why.**
- A plan limit: repro with `fakeEntitlements({active_individual_cases:0})` set after the preview. Every row says "row: could
  not be saved (nothing of it was imported)", and PLAN_LIMIT_REACHED is not named.
- From code, not reproduced because the seed has no released Corporate combination: a PERSON client mapped to a Corporate
  program (`runtime.ts:403` CLIENT_KIND_MISMATCH; `resolve` checks neither the program's group nor the plan).
- Also from code: a firm with several representatives and no default (`engine/runtime/team.ts:43`; the import sends no representative).

**m2 (Minor): `readDate` accepts text that is not a date** (`case-import-target.ts:76-77`).
- "12 Octopus 2026" reads as 2026-10-12 and "1 Marchxyz 2026" as 2026-03-01: the `startsWith` check only compares the first
  3 letters.
- "Junk 12 2026" reads as **2026-06-12** and "Mayday 1 2026" as 2026-05-01: the month-first form has no such check at all.
- Expected: not_date. These rows start at Submitted with a wrong date.

**m3 (Minor): "after today" is measured on the UTC day, not the firm's day** (`:131` `toISOString().slice(0,10)`).
- A firm at UTC-5 at 21:00 on 17 Nov can import a submission date of 18 Nov.
- A firm at UTC+5:30 at 02:00 on 18 Nov has its own today refused as a future date.

**m4 (Minor): the migration's checks leave gaps when a row is changed by an update.** Each test below ran in a transaction
that was rolled back.
- `update runtime_case set automation_state='NOT_STARTED'` on a DIRECT case is accepted. The column comment says NOT_STARTED
  is an imported case's.
- `start_stage=null` on an IMPORT case is accepted.
- `start_stage='SUBMITTED', submitted_on='2099-01-01'` is accepted: no future-date guard in the database, only in the app.

## What held
- **Firm isolation:** another firm's client email gives a row error (DW8). Owner and service lookups are firm-scoped, and
  createImportedCase refuses another firm's batch.
- **Uppercase and non-English text:** an uppercase client email matches. "Canada" by name passes the country rule. Greek
  and CJK client names import. Cyrillic `Номер-1` imports.
- **Bad cell text:** an old number of 101 characters gives "is too long". A cell with U+202E gives "has characters that
  cannot be saved". A blank old number is left empty.
- **Two jobs at once on one batch:** three `work()` calls together on 6 rows gave exactly 6 cases and COMPLETED 6/0
  (the unique key, then a replay).
- **Importer deactivated after Run:** the row error is written and no case is opened.
- **Search attacks:** the number is a bound parameter, so `' OR 1=1 --` and `%` find 0. Hidden cases are only counted
  (`caseVisibleSql`).
- **Database checks:** the old number is refused on a DIRECT case and when it is blank or has edge spaces. A submission date
  is refused without SUBMITTED, a null automation_state is refused, and origin cannot be changed (`case_origin_fixed`).
- **Rollback:** `rollback.sql` drops the 4 columns and the migration row, and `migration.sql` applies again cleanly.
- **Words:** no reason or audit line carries a cell's value. `reasonWords` uses `Object.hasOwn`, so a rule named after a
  prototype key reads as its name.

Verdict: Block 656d8761122a3570f08af0a21027ac83a678140c

## Round 2 (head `8cfb57f6`)

Diff `656d8761..8cfb57f6` (studio only). Isolated copy `brk2_ag18`, port 4791 (stopped and removed afterwards). Baseline:
`tests/check_ag18_case.ts 4791 xr_studio_brk2_ag18` gives 34/34. Probes ran from a scratch script on the same in-process harness,
real CaseImportTarget, Runtime and Postgres locks. The script was deleted and nothing was committed. Note: during this round another
session left uncommitted edits in this folder (engine.ts, ports/import-target.ts, the harness, review.md, 14:27 UTC, "review r2 I4").
They are not in `8cfb57f6`, the probes loaded modules before they appeared, and nothing below covers them.

### Round 1 repros re-run
- **B1 fixed.** `j_doe-…` and `%-…` give client_not_found, owner `%@%.%` gives owner_not_found. Upper-case cells still match: both
  columns are lower-case by CHECK (`fo_person_email_check`, `platform_staff_email_lower`).
- **M1 fixed.** Held `case-open:sample-firm` from psql. At 8 s: CREATE, 1 case, COMPLETED|1. At 17 s and 25 s: createCase's own 15 s
  transaction expires first, so the row is ERROR write_failed with **0 cases**, still 0 after the lock is released. "Nothing of it
  was imported" is true there. The engine's callback awaits `create()`, so a case that commits late is still found by `recover`.
- **M2 partly fixed.** The cases that now pass: client renamed (harness), owner deactivated and plan limit 0 after the crash. Each
  gives 409, then recover, then CREATE with the crashed case and one case in all.
- **M3 fixed.** Old numbers `OF117234…`, digits only, `OF/…`, `OF-…A`, `OF …` and `of-…-x` are each found once through `findQueryOf`.
- **m1 fixed.** A real `fakeEntitlements({active_individual_cases:0})` set after Run gives "row: could not be opened: your plan's
  limit of active cases is reached", and no case opens.
- **m2 fixed.** "12 Octopus/Octo/Mai 2026", "Junk 12 2026", "Mayday 1 2026" and "June 31 2026" give null. "12 sept. 2026",
  "Sept 12 2026", "12 MAY 2026" and "12 Oct. 2026" read correctly.
- **m3 fixed.** The future-date check uses the firm's zone: 21:00 in Toronto on 17 Nov is still 17 Nov; 02:00 in Kolkata is 18 Nov.
- **m4 fixed as answered.** NOT_STARTED on a DIRECT case is refused. A future `submitted_on` and an IMPORT case with no stage are
  still accepted, as the PR body explains.

### Findings
**M2-r2 (Major): a crash followed by a change that makes the row an error still orphans the case.** `recover` is called only from
the catch (`engine.ts:384` on head). A row that `decide()` now refuses is written as ERROR inside the transaction without asking
`recover`, and so is a program no longer offered (`programGone`, engine.ts ~356/361 on head).
- Repro: the DW6 crash setup (`target.create` for row 1, no engine row), then before `work()`:
  - (a) the client's email is changed (or the client is merged): row 1 is `ERROR client_not_found` and the batch FAILED|0|1;
  - (b) the combination is retired: `ERROR program_unavailable`, FAILED|0|1.
  In both, `runtime_case where import_batch_id=<batch>` = **1**, and no row points to it.
- Round 1 named "retire the combination" as an M2 repro. The importer is told nothing was imported and re-imports, which opens a duplicate.

**m5 (Minor): a recovered row can describe a case it does not match.** On the recovered path the row keeps the reasons of the
*resume's* decide (`decided`, engine.ts:387), not those of the opening that made the case.
- Repro: crash with an active owner, deactivate the owner, resume. The row says "The owner is deactivated: the case is
  unassigned", but the case has **1** current case officer (user-O).

### New code that held
- **No foreign attach:** a DIRECT case opened with idempotency key `import:<batch>:1` is not adopted. The row gives 409, then
  `case_refused`, and 0 cases for the batch: `recover` also filters on `importBatchId`.
- **Two jobs at once on the recovered path:** a crash and a rename, then three `work()` calls together. Result: rows 1 and 2
  CREATE (row 1 = the crashed case), 2 cases, 2 RUN rows, COMPLETED|2|0, one "finished" audit line.
- **No hidden refusal:** a refusal is recovered only when a case with this batch's row key exists (plan limit 0 after a crash:
  CREATE with the crashed case, which is true). With no such case, the refusal keeps its name (plan_limit above).
- **Empty-string guard:** `''/''`, `''` alone, spaces, a tab, NUL, `" \u0000 "`, NBSP, ZWSP, `null/null` and `''` plus an unknown
  old number each find 0 cases and 0 hidden (30 cases in the firm). `%` and `_` find 0. The guard is `number <> ''` plus the CHECK
  that an old number has 1 to 100 characters.
- **ImportRowRefused words:** all five rules (plan_limit, no_representative, importer_cannot_open, case_refused,
  client_kind_mismatch) are fixed text with field `row`/`program`, and no cell value appears. Non-HTTP errors stay write_failed.

Verdict: Changes 8cfb57f628fde9e8cfb1fd5713e727463003473e

## Round 3 (head `1bf51c8d`)

Diff `8cfb57f6..1bf51c8d` (studio only: the pre-check `recover` in the row's transaction, engine.ts:345-356, and the trial run's
reasons on both recovered paths, engine.ts:353 and :386). Isolated copy `brk3_ag18`, port 4793 (stopped and removed afterwards).
Baseline: `tests/check_ag18_case.ts 4793 xr_studio_brk3_ag18` gives 35/35. Probes ran from a scratch script on the same in-process
harness (real CaseImportTarget, Runtime and Postgres) inside the copy's own folder; it was deleted, and nothing was committed.

### Round 2 repros re-run
- **M2-r2 fixed.** The DW6 crash (`target.create` for row 1, no engine row), then before `work()`:
  (a) the client's email changed; (b) the client merged (its person tombstoned, so a fresh decide gives client_not_found);
  (c) the combination retired (a fresh decide gives program_unavailable); (d) the program no longer offered (`offeredCheck` false).
  In each case: row 1 is `CREATE|<the crashed case>`, 1 case for the batch, and the batch COMPLETED|1|0.
- **m5 fixed as reported.** A crash with an active owner, then the owner deactivated, then the resume. The row says only "Starts at:
  First delivery stage", and the case has 1 current case officer.

### New pre-check: attacks that held
- **Three jobs at once on a crashed batch.** Rows 1 and 2 were crashed, row 3 was new and row 4 was an unknown client. All three
  `work()` calls finished. Rows 1 and 2 are their crashed cases, row 3 is its own case and row 4 is ERROR. Result: 4 RUN rows,
  3 cases, PARTIAL|3|1, and one "finished" audit line. The same with the client's email changed after the crash (so only the
  pre-check can record row 1): row 1 is the crashed case, row 2 is ERROR client_not_found, 1 case, PARTIAL|1|1, one audit line.
  Note: case rows have no natural key (case-import-target.ts:161), so no advisory lock is taken for them (engine.ts:348). What keeps
  concurrent jobs apart is the RUN row's unique key (a P2002 sends the job to the catch, which finds the other job's row).
- **The trial run's rows missing.** The database refuses the delete while the batch is RUNNING (`pf_import_row_open`: "DELETE of a
  DRY_RUN row refused"). Forced with `session_replication_role = replica`, the resume still records `CREATE|<crashed case>` with
  no words, COMPLETED|1|0. There is no crash and no error.
- **A case made in the app with the key `import:<batch>:1`** (DIRECT, no import batch) is not claimed. The row is ERROR case_refused,
  0 cases for the batch, FAILED|0|1: `recover` also filters on `importBatchId`.
- **M1 slow opening, 8 s hold** (`case-open:sample-firm` held from psql): the job waited 7.6 s, then CREATE, 1 case, COMPLETED|1|0.

### Findings
**m6 (Minor): the trial run's words can contradict the case that was recorded.** Both recovered paths copy the DRY_RUN row's reasons
whatever that row said (engine.ts:353-354, :386-387). Those reasons describe the firm at preview time, not the case the Run made.
- Repro A (owner): the trial run happens while the owner is deactivated. The owner is reactivated, then Run, then the crash (the case
  opens with the officer), then the resume. The row is CREATE and says "The owner is deactivated: the case is unassigned", but the
  case has **1** current case officer. This is m5 the other way round.
- Repro B (client): the trial run gives row 1 `ERROR client_not_found`. The email is then added to Client B, then Run, then the crash,
  then the resume. The row is `CREATE|<case>` and its only words are "Client's email: no client of your firm has this email (a case
  import never creates a client)". Batch COMPLETED|1|0.
- Expected: the words of a recovered row describe the case it points to. At least, a DRY_RUN reason that is not a CREATE note (an
  error rule, or an owner note the case contradicts) is not shown on a created row. Impact: the result list only; the case, the
  count and the "no orphan" guarantee are correct.

Verdict: Approve 1bf51c8d62505ad8e4abae41854b3133b56f4481
