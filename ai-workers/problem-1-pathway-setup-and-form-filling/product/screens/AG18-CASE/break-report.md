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
