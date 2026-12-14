Title: runtime: R1.35 AG18-PEOPLE (2) — a people-import client row becomes a case client (migration)

Migration: `20261214101500_cases__ag18_people_client` (after main's newest, `20261214055200_cases__ag18_case`) adds two nullable columns to `case_client`: `old_system_number` (with a check: an imported client only, 1-100 characters, trimmed, no control characters) and `import_batch_id`, plus two partial indexes. Nothing existing changes; it ships a `rollback.sql`. No shared contract changes: `ports/import-target.ts` is untouched. A new port file, `ports/import-client.ts`, is added and only this row uses it.

**Scope (Lead 2, 14 Dec): only point (2) of the AG18-PEOPLE row.** Points (1) "already on file", (3) time zone, (4) family, (5) the lead pointer and (6) the Old-system-number match in AG18-CASE are not in this PR.

## Explainer
What changed: on the people import, a row can now say it is a **client** (a "Client" column, yes or no). That person then becomes one of the firm's case clients. The client number comes from the firm's own client counter, never from the file. The file's number is kept as **Old system number**. A "File owner's email" column makes that staff member the file owner; with no file owner the client has none, and the trial run says so. The trial run shows "Becomes a client: a client number from your firm's counter" on each client row. If you undo the import, the clients it made are removed with their people, except a client that a case now uses: that client, and its person, are kept and listed with the reason.
Why: AG18-CASE's case import finds a client by email only among case clients, so people imported from a firm's old system could not have their open matters imported (QA-1250 on PR 7099, QA-1069 (Major, GJ3), PL-12 (M3)). AG-18-85 and AG18-D13: "The client number is never imported; ExpatReady assigns it from the counter; the source number is kept as 'Old system number'".
What could break: (1) The live people target now offers three more fields and its version is 2, so a dry run saved under version 1 must be run again before its run (the engine's own version rule). (2) In the person undo's "worked on since" test, a `case_client` link made by this same batch no longer counts as work on the person. Only a link made by another batch or by hand does. (3) A merge now writes only the person's own columns. Before, it wrote every filled field except consent; today those were the same set.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (AG18-PEOPLE, "client number", "Old system number", "case client" import), open PRs including records PRs (none touches `person.ts` or `case_client`), main's code (`grep -rn "old_system_number\|oldSystemNumber" api/src prisma`: only AG18-CASE's `runtime_case` column; `grep -rn "caseClient.create" api/src`: newClient and prospect-won only) and qa/BUGS.md (QA-1250, QA-1069 name this gap; neither is a fix); none.
Waits on: AG18-CASE merged (#6661; read on origin/main f383b08e10).

## What and why
R1.35, row AG18-PEOPLE point (2) (AG-18-85; AG18-D13, AG18-D19; P-992, P-170).
* **Fields** (offered only when the case side's port is wired, as in the app): `client` ("Client", yes/no; aliases "is client", "contact type"…), `oldSystemNumber` ("Old system number"; aliases "client number", "client id", "client's old number"…), `fileOwner` ("File owner's email"). Any value other than yes or no is a row error, never a default. An old number or a file owner on a row that is not marked client is a row error ("is for client rows only").
* **Client** (`api/src/case-clients/import-client.ts`, the case side's adapter for `ports/import-client.ts`): a PERSON `case_client` linked to the row's `fo_person`. Its number comes from `case_client_next_number` (the same counter an opening and a won prospect use). The name is the person's names. It carries the old number, the file owner's staff id and the batch. One case-side audit line ("Client CL-00001 added by an import…"). No `client.created` event: that event is the won prospect's (Lead 61, as for a directly made client). The person's row is locked first, so two batches cannot make two clients for one person.
* **Rules in the trial run** (`resolve`, read-only, again in the row's write): another client of the firm already has the old number (compared whole, upper case) → row error. A file owner not on the firm's staff, or one whose role has no case work → row error. A deactivated file owner → a note, and no owner. A person already a client → "Already a client: the client stays as it is" and nothing is written.
* **Re-run**: on a known person, the client fields read as already set when the person is a client, so a second run of the same file finds nothing new. A known person who is not yet a client, marked client in a later file → MERGE: the client is made and the person's empty fields are filled.
* **Undo**: the client a batch made is not work on the person. `remove` removes that client, then the person. `restore` (a merge) removes only that client. A client a case uses keeps both the client and the person (`client_in_use`), and the adapter refuses to remove it in any case.
* **Firm walls**: every read and write goes through `firmScope` and runs as the row's firm. Another firm's clients are never seen (DW6).

## Plan
1. Migration and schema (done). 2. `ports/import-client.ts` and the case-side adapter (done). 3. The person target's fields, `resolve`, find/fills, create/merge, undo (done). 4. Wiring in `features/front-office-import-targets.ts` (done). 5. `tests/check_ag18_people.ts` (done, 17/17). 6. Opus reviewer, plus the breaker (schema and permissions), on the exact head.

## Done when; stop after 3 tries on the same test, then "Question for the tech lead" in the comments file
`tests/check_ag18_people.ts` on a fresh isolated copy, on a **new firm** made by the check (Sample), each with a pass and a fail:
* **DW1** 50 people, all 50 marked client → the trial run writes nothing and says "Becomes a client" on each. The run makes 50 people and 50 clients, numbered 1..50 from the counter, each on its person, old number kept, 25 with the officer as file owner and 25 with none.
* **DW2** 10 open matters through AG18-CASE on the same firm → all 10 cases open with the right client. Fail: before the people run, the same 10 rows are "no client of your firm" errors.
* **DW3** the people file run again → nothing added (no person, no client, the counter unchanged).
* **DW4** undo of the people batch → the 10 clients a case uses are kept with their people (`client_in_use`), and the other 40 are removed with their clients and an audit line each. A merge-made client is removed by its batch's undo, and the person is kept.
* **DW5** an old number without the client mark, another client's old number, a file owner not on the staff, "perhaps" → row errors; a deactivated owner → a note and no owner; a "no" row → a person only.
* **DW6** the other Sample firm sees none of these clients. Its case import cannot find them, and its people import treats the email as new.
* `tests/check_pf10a_import_schema.ts`, `check_pf10b_import_engine.ts` and `check_pf10t_targets.ts` pass. pf10t is changed in one line only: `Workspace` is added to its providers, because the front office's feature now builds the client adapter with it.

Mutation: (M1) drop the `client_in_use` test in `person.ts` `workedOnSince` → `tests/check_ag18_people.ts` DW4 fails (16/17: kept 0, removed 50). (M2) drop the client-note clause from `ofBatch`'s in-use test → DW4 and its note line fail (16/19). (M3) make the old-number index not unique → DW5 race fails (18/19). Each restored, then 19/19.

## Checks and results
* Round 1 fixes, on a fresh isolated copy: `zsh tools/isolated.sh ag18_people2 4734 start` then `tsx --tsconfig api/tsconfig.json tests/check_ag18_people.ts 4734 xr_studio_ag18_people2`: **19/19 passed, exit 0**. The first head passed 17/17.
* `tests/check_pf10t_targets.ts` 38 passed, `check_pf10b_import_engine.ts` 72 passed, `check_pf10a_import_schema.ts` 82 passed: exit 0 each. pf10t was re-run after the round 1 fixes.
* `--changed` selected every suite because of the migration, so I ran only the suites of the touched files; the PR's check runs the rest. `check_csw3_firm_scope.ts` (own copy) 166/166, `check_csk1_client.ts` (own copy) 65/65, `check_csw4_walls.ts` 65 passed, `check-migration-additive.sh` 59 passed (re-run after round 1): exit 0 each.
* `npm run typecheck`: no new type error. `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 = 413.
* CS-W3's census: `case-clients/import-client` is added to PROVEN with its evidence (79 files, 66 PROVEN).
* pr-suites `parts (6)` was red on `7be7187231`. The QA-621 sweep (`check_qa621_persona_door_production.ts`) allowed only `clients.ts` and `prospect-won.ts` to write `case_client`. It now names `case-clients/import-client.ts` as the third writer; the people import's routes need the staff key `agent/import:run`, so the persona door cannot reach it. Locally: 21/21.
* Merge of main (PR 6805, CP1-PORTAL-Q, merged at 21:40 IST): the one conflict was the CS-W3 census in `check_csw3_firm_scope.ts`. I kept main's lines and added ours: 80 files and 67 PROVEN (CP1-PORTAL-Q is 79 files and 66 PROVEN, AG18-PEOPLE 80 and 67). On a copy started with `PLATFORM_IDENTITY=local`: 166/166. Typecheck: no new error. Port contracts: 51. Our migration `20261214101500` still sorts after main's newest, `20261214055200`.
* pr-suites `parts (12)` was red on `4782161bd3`: `check_ag18_closeda_program_map.ts` exited 1 with no FAIL line. It registers `FrontOfficeImportTargets`, which now needs `Workspace` for the people import's clients, and the suite did not provide it, so Nest stopped at start. The fix is the same one-line provider change made earlier in `check_pf10t_targets.ts`. Locally: 43 passed, exit 0; without the fix, exit 1 as in CI. No other test constructs `FrontOfficeImportTargets`.
* PF-0c (CI `fast`/`ci` were red on `1c3f7c206e`: "ImportClientPort has a real adapter (CaseImportClients) and no contract"): `ports/contracts/import-client-port.contract.ts` adds `importClientPortContract` (6 cases: next number and clientOf; a second client refused; an old number once per firm, any case, another firm may hold it; file owner active / deactivated / unknown / other firm; a batch client removed while unused, never once in use; another firm sees none). `tests/check_ag18_people.ts` runs it against `CaseImportClients` (`runContract`). Fresh copy 4735: **26/26 passed** (19 + 6 contract cases + the contract's total), exit 0. `node tools/check-port-contracts.mjs`: 51 ports with a contract, 0 problems. `npm run typecheck`: no new type error.

Docs read: none (no new library API: Prisma client calls and `$queryRaw` as used in person.ts and clients.ts).

Card unchanged: the cards' frozen lines are untouched; this row's items are in `api/src/MODULE.cases.rows/AG18-PEOPLE.md` and `api/src/front-office/MODULE.rows/AG18-PEOPLE.md` (P-712).

On the demo: nothing changes until this merges. After it merges, at http://localhost:4400 › Platform › Import › People: upload a CSV with names, an email, a "Client" column set to yes, a "Client number" and a "File owner" (a staff email). The preview says "Becomes a client" on each row. Run it, and the clients appear under Clients with new CL- codes. Then import their open cases (Open cases) by the same emails.

Cost: US$0 (no model call, live AI off, P-175). Context share: about 55% of this session.

Sample values: the aliases and the yes/no words are Sample. No immigration value is set.

## Review rounds
* Round 1 on `539d57fc76`: reviewer Changes (I1, I2; 2 Nits; 1 Pre-existing), breaker Changes (F1, F2 Major; F3-F7 Minor). Reports: `product/screens/AG18-PEOPLE/review.md`, `break-report.md`. Answers:
  * I1 / F1 (an undo deleted the notes on an imported client; a work location made it `undo_failed`): "in use" now means a case, a client note or an employer work location names the client, which covers every row that points at `case_client`. Then the client and the person are kept (`client_in_use`), and the adapter refuses to remove one in use. Test: a note on client 11 → kept, and the note survives. Mutation M2. Edits to the client's own fields after the import are not detected: no column records them, and the client keeps no edit history today.
  * I2 / F2 (two imports at once could give one old number twice): the index is now **unique** on the firm and the upper-case old number. The adapter turns the database's refusal into the row error "old_number_taken". Test: a direct second write is refused by the index's name, and the adapter's write names the row. Mutation M3.
  * Nit / F4 (column names that catch other columns): "type", "contact type", "owner", "responsible", "assigned to" and "client id" are dropped from the suggested names.
  * Nit (read and delete by id alone): both now go through `firmScope`, and the delete also needs the batch.
  * F5 (an old number with no letter or digit was dropped with no word): now a row error, "has no letter or digit". Test row 7.
  * F6 (the name cut by UTF-16 units): now cut by whole characters (code points).
  * F3 (a repeated old number in one file): Question (3) below.
  * F7 (two imports reaching one person at once: the loser reads "could not be written"): only one client is ever made; the wording is Minor and left for point (1)'s match work.
  * Pre-existing (no database rule of one client per person; a won prospect does not take the person lock): not this row's; for the tech lead.
* Round 2 on `39cb037c1d` (diff only since `539d57fc`): reviewer **Approve**, 0 Important (3 Nits); breaker **Approve**, 0 Major (F3, F7 and R2-1 Minor, listed above). The 3 Nits are left as follow-ups, because a code change now would need another round. They are: (1) the work-location reason has no test of its own (without it the result is `undo_failed`, never lost data); (2) the note check in `ofBatch` does not name the firm (safe: the note is found by the firm's own client id); (3) every unique refusal on create is named `old_number_taken`, not only the old-number index's (the other unique keys cannot collide in practice, breaker R2). R2-1 (edits to the imported client's own fields are not kept by an undo) is the limit stated under I1.
* Round 3 (after the Lead's read on `1c3f7c206e`): CI found the missing PF-0c contract. The fix adds only the contract file and its run in the test; no app code and no migration change. It needs the Lead's "Lead allows round 3:" line or a fresh reviewer's whole-head review, and the Lead's read carried to the new head.
* Round 4 (after the Lead's lines on `4782161bd3`): pr-suites found `check_ag18_closeda_program_map.ts` missing the `Workspace` provider (above). The fix changes only that test's providers. Reviewer Approve `7be7187231`, 0 findings; Lead lines posted.
* Round 5: pr-suites `parts (6)` (the QA-621 sweep, above). Reviewer Approve `6febcde78f`, 0 Important, 1 Nit: the suite's header comment still names two writers; left as is. Lead lines posted.
* Round 6: the merge of main (above). The diff-only review is posted on the PR.

## Questions
* Question for the tech lead (1): the row says "a file owner from the row, **or one question for the whole batch**". The engine has no batch-level answer today; it would need a change to the `Mapping` contract in `ports/import-target.ts` and to the import screen. This PR does the row's column, and a client with no file owner has none, with a note on each such row. My recommendation: the batch question becomes its own small follow-up row (engine + `import-flow.tsx`), because it touches a shared contract and a screen.
* Question for the tech lead (2): while building the check, AG18-CASE's opening refused an owner on a **newly made** firm: "Choose case officers from your firm." The officer is an active CASE_OFFICER seeded like the Sample firms' staff. The check therefore imports the 10 matters unassigned. On the Sample firm the same column works (check_ag18_case DW7). My recommendation: a qa probe on a firm made through sign-up; it is not this row's.
* Question for the tech lead (3): two rows in one file with the same old number both pass the trial run. At the run, the second gets "already another client's old system number" (resolve runs again in each row's write). My recommendation: leave it for point (1)'s duplicate work.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKHBNNzfY8y25rymm2Y
