Title: runtime: R1.35 AG18-CASE — open cases import as real cases (migration; shared contract: ports/import-target.ts)

Migration: `20261214055200_cases__ag18_case` (renamed from `20261212173000_…`, then `20261213050000_…`, then `20261213150000_…` after main gained `20261213010000`, `20261213140000` and `20261213150100`: pr-rules "migration slots"; the content is unchanged) adds four columns to `runtime_case` (`old_system_number`, `automation_state` default `ACTIVE`, `start_stage`, `submitted_on`), their checks and one partial index; nothing existing changes; it ships a `rollback.sql`. Changed shared contract: `ports/import-target.ts` gains the optional `resolve`, `ruleWords` and `lines` on a target and `ImportContext.rowNumber` (every existing target is unchanged; the engine calls them only where a target has them).

**Moved by Lead 14 (answer on this row, 12 Dec):** finding the client by its **Old system number** (M-1043) is not in this PR. It needs the client field that AG18-PEOPLE creates, so that lookup joins AG18-PEOPLE's Done when. Here the client is found by **email inside the firm**, and Client B's test uses the email.

## Explainer
What changed: a firm can now import its open cases from a spreadsheet as real cases. Each row finds its client by email among the firm's clients and takes its program from the program map the importer confirmed. It opens a real case marked imported and Not started, at Submitted when the row has a submission date or else at the first delivery stage. The old system's case number is kept and can be searched. A row with no owner, or a deactivated one, makes an unassigned case. The trial run shows "Starts at: <stage>" on every case row.
Why: R1.35 (GJ13 data migration, wave 2): a firm only switches when its open files come with it (AG-18-23). AG7-IMPORTCASE (#6424) built the case side's imported opening and AG18-CLOSEDa (#6425) built the program map. This row is the import target that joins them.
What could break: (1) Every case now has `automation_state` (default ACTIVE). Nothing reads it yet; AG18-QUIET will use it at the real send. (2) The case search also matches an exact Old system number, so a number-like search can now also return an imported case. (3) The engine calls a target's `resolve` in the dry run and again in the row's write. Today only `case` has one: the person target and the check-only target are unchanged (pf10b, pf10t and AG18-CLOSEDa suites green). (4) The case opens in its own transaction (createCase's), outside the engine's row transaction, so the batch-and-row key on the opening is what stops a second case after a crash (DW6).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md, open PRs (records PRs too), branches, main's code (`grep -rn "CaseImportTarget\|old_system_number\|legacyCaseRef" api/src prisma`: none) and qa/BUGS.md for AG18-CASE; none. Read origin/main 1bac7b091b at 17:45 IST; branched from 59ed8fbe08.
Waits on: AG18-CLOSEDa merged (#6425, d84367c07b) and AG7-IMPORTCASE merged (#6424): both read on origin/main first.

## What and why
R1.35, row AG18-CASE (AG-18-23, AG-18-24, AG-18-95, AG-18-102; decisions P-967, AG18-D45, AG18-D38; Lead 14's two answers).
* **Target `case` ("Open cases")** on the one engine, registered by `features/case-import-targets.ts`. Its columns: client's email (required), program (the PROGRAM field), Old system number, submission date, status in the old system, case owner's email, country, and the five corporate columns. The corporate columns are only read and checked here; AG18-DUP's LMIA check reads them from the file (rule 10).
* **Client** (rule 1; Lead 14 (1)): a person client of the firm whose front-office person has the email, and not a merged-away person. No client is a row error ("Client's email: no client of your firm has this email (a case import never creates a client)"). Two clients with one email is also a row error. Another firm's client is never found: the firm filter plus PF-12's walls.
* **Program** (rule 3): a confirmed group's pack program, i.e. its combination with a released version, not retired. A firm service opens on its linked program; a service with no program is a row error (a firm-service case is not built). A name mapped to nothing is **skipped** with the engine's "No program or service: not imported as a case", and the client is untouched.
* **Opening** (rules 2, 7, 13): `Runtime.createImportedCase` as the importing staff member, read from the job's actor with their own keys (`staffActorOf`). Origin IMPORT, the batch, today's release pin, no proposals (the row carries no answer values). In the same opening transaction: the Old system number, `automation_state = NOT_STARTED` (Lead 14 (2): AG7-IMPORTCASE had no such field, so this migration adds it), the starting stage, and one case-side audit line "case created by import, … starting at <stage>" with the batch and row.
* **Starting stage** (AG-18-95; AG-7-63 rule 8): SUBMITTED when the row carries a submission date (kept as `submitted_on`), otherwise FIRST_DELIVERY. A status naming a later step (Approved, Refused, …) has no date column here, so it gets a warning. So does a submission status with no date, and a status text this target does not know. The database refuses SUBMITTED without its date and a starting stage on a case made in the app.
* **Re-run key** (rule 14): the engine writes each (batch, RUN, row) once, and the opening carries `idempotencyKey = import:<batch>:<row>`. A case committed before the engine's row was written is found again when the job resumes (DW6).
* **Owner** (rule 11): an active staff member who works on cases becomes the case officer. No owner, or a deactivated one, means an unassigned case: the default officer row is ended in the opening transaction, so the case appears in PF-29c's Unassigned-cases count. An unknown owner email is a row error (BR-2); an owner whose role has no case editing is a row error too.
* **Country** (rule 4, BR-4): a cell other than the firm's country, given as its code or its name, is a row error.
* **Search** (AG-18-102 rule 2): `search/party-search.ts` also matches the whole Old system number, in upper case, using the index. The find door hands "OF-2219" over as a number.
* **Dates**: 2026-10-12, 12 Oct 2026 or October 12, 2026. A digits-only date with slashes (03/04/2026) is refused, because day and month cannot be told apart (AG-18 scene 4 has the importer choose; that choice step is not built). A date after today is refused (the clock is injected).

## Plan
1. Port and engine: `resolve`, `ruleWords`/`lines`, `rowNumber` (done). 2. Migration and schema (done). 3. The target, its feature and the search (done). 4. `tests/check_ag18_case.ts`, a pass and a fail per line, fixed clock (done, 25/25). 5. Mutations (below). 6. Reviewer (Opus) and breaker (schema and money-free, but schema plus a case-creating job) on the exact head.

## Done when; stop after 3 tries on the same test, then "Question for the tech lead" here
`tests/check_ag18_case.ts`, fixed clock (Tue 17 Nov 2026), on a fresh isolated copy, each with a pass and a fail:
* **DW1** Client B's row (found by **email**, Lead 14; old case OF-2219, "PR" mapped, submission date 12 Oct 2026) → one case for that client, imported, Not started, at Submitted, findable by "OF-2219" (OF-9999 finds nothing); the trial run says "Starts at: Submitted".
* **DW2** a row with no dates → the first delivery stage.
* **DW3** a row "Approved" with no decision date → the stage its dates support and a warning.
* **DW4** an unknown client → a row error and no case.
* **DW5** an unmapped program → "No program or service: not imported as a case", the client unchanged.
* **DW6** the same batch resumed after a crash → no second case.
* **DW7** a row with a deactivated owner → unassigned.
* **DW8** another firm's client email → a row error. (The row text says "client number"; it moved with the old-number match, Lead 14.)
* **DW9** (rule 4; scene 4) another country → a row error; 03/04/2026 → a row error naming the field.
* `tests/check_pf10*` pass unchanged.

## Checks and results
* pr-suites on `556cc4d5` (code causes, fixed with this push): `check_csw3_firm_scope` (the census: the new case-side file `case-import-target.ts` must be on a list) and `check_csw4_walls` (it reads that list): `case-import-target` added to CS-W3's PROVEN with its evidence, and the census counts (71 files, 59 PROVEN) follow; `check_case_rq07_case_links` M2 hashed whole `runtime_case` rows, so this migration's new columns read as "changed": it now compares every column the cases had before, value for value. Fresh copies: `check_csw3_firm_scope` 165/165 exit 0, `check_case_rq07_case_links` 23/23 exit 0; `check_csw4_walls` (scratch database) 65 passed exit 0.
* After the migration's rename (no code change): `bash -c 'zsh tools/isolated.sh ag18_slot2 4751 start --ttl 60 && trap "… stop" EXIT && tsx --tsconfig api/tsconfig.json tests/check_ag18_case.ts 4751 xr_studio_ag18_slot2'`: **35/35 passed, exit 0**; `check-migration-additive.sh` 59 passed.
* Round 3 code (`92007f92f7`), fresh copy started and stopped in one command: `zsh tools/isolated.sh ag18_r3b 4747 start --ttl 60 && trap '… stop' EXIT && tsx --tsconfig api/tsconfig.json tests/check_ag18_case.ts 4747 xr_studio_ag18_r3b`: **35/35 passed, exit 0** (round 2 head: 34/34; round 1 head: 25/25).
* `tests/check_ag7_importcase.ts` on a copy of this branch: 23/23, exit 0. `tests/check_css1_search.ts` 62 passed, `tests/check_fo13c_conflict.ts` 46 passed (the search change), each exit 0.
* `tests/check_pf10a_import_schema.ts` 82 passed, `tests/check_pf10b_import_engine.ts` 72 passed (re-run after each engine change, last at `92007f92f7`), `tests/check_pf10t_targets.ts` 38 passed, `tests/check_ag18_closeda_program_map.ts` 43 passed: each exit 0, 0 failed.
* `npm run typecheck`: no new type error (api, web). `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 = 413 at base.
* `run-suites.sh --changed origin/main..HEAD`: see the comment after this push.
* Walk at 1440 px: the import page's case target is not a new screen (PF-10s's existing wizard lists every registered target); it is walked by the reviewer's journey on the copy.

Mutation: (M1) drop the opening's `import:<batch>:<row>` key → DW6 pass and fail FAIL (23/25); (M2) never end the default officer → DW7 pass FAIL (24/25); (M3) always the first delivery stage → DW1 pass and DW3 fail FAIL (23/25); (M4) drop the Old system number clause from the case search → DW1 search FAIL (24/25). Each restored, then 25/25. Round 1 fixes: (M5) the client email back to ILIKE → B1 FAIL (33/34); (M6) no recovery in the engine → M1 and M2 FAIL (32/34); (M7) the old number only in the find door's shape → M3 FAIL (33/34); (M8) a refusal back to "could not be saved" → m1 FAIL (33/34). Each restored from the commit, then 34/34. Round 2 fixes: (M9) no recovery before the re-decision → I4 FAIL (34/35); (M10) a recovered row's reasons empty → M1 FAIL (34/35). Each restored, then 35/35.

Docs read: none (no new library API; Nest's `HttpException.getResponse()`/`getStatus()` as already used in api/src/platform/import/engine.ts's callers and runtime.ts).

Card unchanged: the cards' frozen lines are untouched; this row's items are in `api/src/MODULE.cases.rows/AG18-CASE.md`, `api/src/platform/MODULE.rows/AG18-CASE.md` and `api/src/features/MODULE.rows/AG18-CASE.md` (P-712). `MODULE.cases.md` is 41 lines on main already (pre-existing).

On the demo: nothing changes on the demo copy until this merges. After the merge, at http://localhost:4400 › Platform › Import, "Open cases" is a target: upload a CSV with a client's email, a program and a submission date, map "PR" to a program in Programs, run the preview (each row says "Starts at: …"), run it, then search the old number in Find.

Cost: US$0 (no model call, live AI off, P-175). Context share: about 45% of this session.

Sample values: the status word lists and the "First delivery stage" label are Sample (AG-07's stage list is not built); the client login a case still names (`user-P`, NewCase.clientActor, the prototype's simulated questionnaire login) is Sample scaffolding, as `sample-case.ts` uses it. No immigration value is set.

## Review rounds
* Round 1 on `656d8761`: reviewer Changes (I1, I2, I3; N1-N3; P1), breaker Block (B1; M1-M3; m1-m4). Reports: `product/screens/AG18-CASE/review.md`, `break-report.md`. Answers:
  * B1 / I1 (emails as wildcards): plain equality (both columns are lower-case by their database checks); test with `j_doe-…`, `%-…` and owner `%@%.%`. Fixed in `d93a5cbd1b`.
  * M1 (slow opening orphaned) and M2 (resume after a change orphaned), N1: the engine asks a target with `recover()` (shared contract, optional) for the record the row's key already committed and records the row as created; the case target's row transaction outlasts the opening's 15 s. Tests for both. Fixed in `d93a5cbd1b`.
  * M3 (old numbers of other shapes): the case finder passes the text as typed too; tests with no dash, digits only, slashes and spaces. Fixed in `d93a5cbd1b`.
  * I2 and m1 (refusals not foreseen): a Corporate program is a trial-run error (`client_kind_mismatch`); at the write, an opening's refusal is the row's named reason (plan limit, client kind, no default representative, the importer's own), through `ImportRowRefused` (shared contract). Fixed in `d93a5cbd1b`; a program that is not startable stays a named `case_refused` at the write.
  * I3 (four columns): Question (1) below; no code change until the tech lead answers.
  * m2 (month names), m3 / N3 (the firm's day): fixed in `d93a5cbd1b`. m4: Not started only on an imported case, in the database, `f081296cb9`; a submission date in the future stays the app's check (a CHECK cannot read today), and an IMPORT case without a starting stage is allowed because AG7-IMPORTCASE's imported cases have none.
  * N2 (the opening's own audit line names the default officer of an unassigned case): the import's own line, in the same transaction, says "unassigned"; createCase's line is AG7-IMPORTCASE's and is left as it is.
  * P1 (pre-existing: `createImportedCase` always passes `inTx`, so the open-offer guard is skipped): not this row's; for the tech lead.
  * Reviewer's question on an unknown status with a submission date: the dates decide the stage (AG-18-95 rule 4 as read here: "the stage the dates support"), with the "status not known" warning.

* Round 2 on `8cfb57f6` (diff only): reviewer Block (I4 Important, N4 Nit; I3 still open), breaker Changes (M2-r2 Major, m5 Minor). Round 1's B1, M1, M3, I1, I2, m1-m4 confirmed fixed by both. Answers:
  * I4 / M2-r2 (a resumed row re-decided as an error, e.g. the program no longer offered, the client's email changed, the combination retired, orphaned the crashed row's case): the engine now asks `recover()` first, inside the row's transaction after its lock and before any re-decision; the catch-path recovery stays for a slow opening. Test: crash, then the program no longer offered, then the resume → `CREATE|<crashed case>`, the batch COMPLETED, one case. Fixed in `92007f92f7`.
  * m5 (a recovered row's words were the re-decision's): both recovery paths write the trial run's reasons for that row; the M1 test checks them. Fixed in `92007f92f7`.
  * N4 (doc comment above the wrong class): moved back. Fixed in `92007f92f7`.
  * I3: answered by the tech lead (Lead 15, comment 7653407107): the four columns are accepted, each with its source; recorded in review.md. Round 3 allowed (comment 7653406869): diff only since `8cfb57f6`.
* Round 3 on `1bf51c8d` (diff only, allowed by the tech lead): **reviewer Approve** (0 Important; Nit N5), **breaker Approve** (M2-r2 and m5 confirmed fixed under four changes after a crash, three jobs at once, missing trial-run rows, a foreign case with the row's key and an 8 s slow opening; Minor m6). Reports: the "Round 3" sections of `review.md` and `break-report.md`.
  * N5 / m6 (a recovered row shows the trial run's words, which can differ from the case the opening made if the firm changed between the preview and a crash): left as it is, said here. The case, the counts and the no-orphan guarantee are right; the opening's own audit line ("case created by import, …, starting at …[, unassigned]") records what the opening did, on the case's activity. Storing the opening's own notes on the row would need a new field on the shared contract for a rare words-only difference. **Recommendation:** a follow-up only if qa sees it.
  * Commits after `1bf51c8d` change only `product/screens/AG18-CASE/` and `product/qa/reviews/` (review files, the PR body and the gate lines); no code.

## Questions
* Question for the tech lead (1), answered (Lead 15: accepted, see "Review rounds"): the row allows "at most one additive column"; this migration adds four on `runtime_case`. Old system number is the row's own column and Not started is Lead 14 (2). The starting stage and its submission date have no home on main: no delivery-stage list, and a `case_milestone` key "submitted" does not exist; a filing record needs an application number the file does not carry. **Recommendation:** keep `start_stage` and `submitted_on` here until AG-07's stage list lands, then move them in one migration.
* Question for the tech lead (2): the scaffolding `features/import-check-target.ts`, `front-office/import-targets/sample-matter-check.ts` and `IMPORT_CHECK_TARGET` say "AG18-CASE removes" them. The row's touch list does not name them, and the two AG18-CLOSEDa checks need rewriting onto `case` (a case row needs an existing client, never merges). **Recommendation:** a follow-up row (S) after this merges.
* Question for the tech lead (3): undoing an imported case is not this row's (AG-18-39 for cases). Here an undo keeps each case and lists it ("Record: is a case: an undo keeps the cases an import opened"). **Recommendation:** leave it to the undo chapter's case row.
* Question for the tech lead (4): a COMPANY client (Corporate row) is not matched by email here, because a company has no email of its own; its contact's email would need a rule. **Recommendation:** AG18-PEOPLE's client reference (old number) covers both kinds; until then, Corporate rows report "no client".

Stop after 3 tries.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRyMbdCzqZkTfx7dEc
