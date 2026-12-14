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

Mutation: drop the `client_in_use` test in `person.ts` `workedOnSince` → `tests/check_ag18_people.ts` DW4 fails (16/17: kept 0, removed 50). Restored, then 17/17.

## Checks and results
* `tsx --tsconfig api/tsconfig.json tests/check_ag18_people.ts 4731 xr_studio_ag18_people` on an isolated copy with the migration: **17/17 passed, exit 0**.
* pf10a, pf10b, pf10t: see the comment after this push.
* `npm run typecheck`: see the comment after this push. `node product/tools/graph.mjs --check`, `count-any.mjs --against origin/main`: see the comment after this push.

Docs read: none (no new library API: Prisma client calls and `$queryRaw` as used in person.ts and clients.ts).

Card unchanged: the cards' frozen lines are untouched; this row's items are in `api/src/MODULE.cases.rows/AG18-PEOPLE.md` and `api/src/front-office/MODULE.rows/AG18-PEOPLE.md` (P-712).

On the demo: nothing changes until this merges. After it merges, at http://localhost:4400 › Platform › Import › People: upload a CSV with names, an email, a "Client" column set to yes, a "Client number" and a "File owner" (a staff email). The preview says "Becomes a client" on each row. Run it, and the clients appear under Clients with new CL- codes. Then import their open cases (Open cases) by the same emails.

Cost: US$0 (no model call, live AI off, P-175). Context share: about 40% of this session.

Sample values: the aliases and the yes/no words are Sample. No immigration value is set.

## Questions
* Question for the tech lead (1): the row says "a file owner from the row, **or one question for the whole batch**". The engine has no batch-level answer today; it would need a change to the `Mapping` contract in `ports/import-target.ts` and to the import screen. This PR does the row's column, and a client with no file owner has none, with a note on each such row. My recommendation: the batch question becomes its own small follow-up row (engine + `import-flow.tsx`), because it touches a shared contract and a screen.
* Question for the tech lead (2): while building the check, AG18-CASE's opening refused an owner on a **newly made** firm: "Choose case officers from your firm." The officer is an active CASE_OFFICER seeded like the Sample firms' staff. The check therefore imports the 10 matters unassigned. On the Sample firm the same column works (check_ag18_case DW7). My recommendation: a qa probe on a firm made through sign-up; it is not this row's.
* Question for the tech lead (3): two rows in one file with the same old number both pass the trial run. At the run, the second gets "already another client's old system number" (resolve runs again in each row's write). My recommendation: leave it for point (1)'s duplicate work.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKHBNNzfY8y25rymm2Y
