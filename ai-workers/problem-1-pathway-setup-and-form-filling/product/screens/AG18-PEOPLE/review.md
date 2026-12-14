# AG18-PEOPLE point (2): review round 1

Row AG18-PEOPLE (2), the people import makes case clients (R1.35, the import row of the release map; AG-18-85; AG18-D13).
Branch `claude/people-import-client-assign-m39j5n`, head `539d57fc762b16fb1302cb8362882bbfae250328`, diff `origin/main...539d57fc76`.
Risky PR (schema and migration, REVIEW.md §5): every Important must be fixed, or resolved with a one-line reason, before Approve.

**2 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship after fixes (Changes).**

## What I ran
* `tsx tests/check_ag18_people.ts 4731 xr_studio_ag18_people` on the isolated copy: **17/17 passed** (6.6 s, new firm each run).
* `tsx tests/check_pf10t_targets.ts` (its own scratch database): **38 passed, 0 failed**. The live person target now has the client port and the undo checks still hold.
* Read the database of the copy on :4731 (port 54329): the foreign keys to `case_client` and the triggers on `case_client` and `case_note`.

## What holds (checked against the code)
* **Re-run idempotence:** `find()` reports `client: "yes"` and `"kept"` for a person who is already a client, and `fills()` drops the `_` keys, so a re-run gives `nothing_new` plus "Already a client" (DW3 proves the counter is unchanged).
* **Two batches, one person:** the engine takes `pg_advisory_xact_lock(import:<firm>:person:<key>)` for each row write (engine.ts:347), and `make()` locks the `fo_person` row and checks `clientOf` again (import-client.ts:50-51). A second client for one person needs both locks to fail.
* **Merge writes only person columns:** `cols`/`before` filter on `COLUMNS` (person.ts merge). Before this change a client field would have gone into `foPerson.updateMany`, and DW5's merge would fail without the fix. `restore` uses `filledBy` with `k in before`, so it never empties a client field.
* **Undo against a new case:** `ofBatch` takes `FOR UPDATE` on the client, which conflicts with the `KEY SHARE` taken by the `runtime_case` foreign key, so a case opened at the same moment waits or gets counted. `remove` drops the client before the person. The mutation named in the PR (drop `client_in_use`) fails DW4.
* **Version 2:** it applies only when the port is wired. A dry run saved under v1 is refused by the engine's hash rule (`t.key@t.version`, engine.ts:172/303). That refusal is intended and the PR says so.
* **Firm walls:** every adapter read is `firmScope`d or keyed by an id read in the firm. `platformRolePermission` is the platform's role table, which is not per firm. DW6 proves both sides.
* **Migration:** two nullable columns, a CHECK that every existing (null) row passes, partial indexes and no rewrite. `rollback.sql` runs in one transaction and says that the old numbers are lost.

## Findings (ranked)
1. **Important: undo deletes work done on the client since the import** (bug class: undo loses later work, i.e. an incomplete "worked on since" test).
   - `api/src/case-clients/import-client.ts:65` treats a client as "in use" only when `case.count({clientId}) > 0`, and `person.ts:247` relies on that.
   - The database trigger `case_note_follow_client` (AFTER DELETE ON case_client) runs `DELETE FROM case_note WHERE case_client_id = OLD.id`. So staff notes written on the imported client after the run (CS-NT1 part 3, notes on a case or a person; they also show on the person's timeline, `case-notes/person-timeline.ts`) are deleted without warning when the batch is undone. Those notes are insert-only and kept everywhere else.
   - `corp_employer_location` points to `case_client` with `ON DELETE RESTRICT`. A client that has one fails the undo as `undo_failed` and is not kept with a reason.
   - This breaks the engine's own contract (ports/import-target.ts:89-95: work since keeps the record, AG-18-41).
   - Fix: in `ofBatch`, treat as in use, or add a second reason such as `client_worked_on`, any `case_note` with `case_client_id = c.id`, any `corp_employer_location.client_id = c.id`, and an edit of the client since the run if `case_client` has a usable time or content to compare. Add a DW4 fail case: a note on a removable imported client, then undo, and the client and its note are kept.
2. **Important: the "old number already taken" rule is a read-then-insert with no unique index** (bug class: duplicate under race, stale read A622).
   - `person.ts:163` and `import-client.ts:29-31` count, then `make()` inserts later in the same transaction. The new index (`migration.sql:12`) is a plain `CREATE INDEX`.
   - Two people imports running at the same time in one firm, for different people (different advisory-lock keys) with the same old number, both pass and both write. Point (6) later matches on this number, so a duplicate makes that match ambiguous.
   - Fix: make it `CREATE UNIQUE INDEX … ON case_client (firm_id, upper(old_system_number)) WHERE old_system_number IS NOT NULL`. In `make()`, map a P2002 on it to `ImportRowRefused({field:"oldSystemNumber", rule:"old_number_taken"})`. Add a check that inserts the same number twice directly and expects the refusal.
   - Two rows with the same number in one file are already the builder's Question 3. That stays a question and is not part of this finding.
3. **Nit: the header suggestions guess too widely.**
   - `person.ts:75`: the aliases `"type"` and `"contact type"` map a CRM "Type" column (Lead, Client, Prospect) to Client, and then every row fails with `not_allowed_value`.
   - `person.ts:77`: `"owner"` maps a sales-owner column to File owner, and then rows fail with `owner_not_case_staff`.
   - Suggest dropping `type`, `contact type` and `owner`. Mapping is only a suggestion and can be changed, so this does not block.
4. **Nit:** `import-client.ts:73-74` reads and deletes the client by id alone. That is safe because the id was read in the firm, but `firmScope(firmId, { id })` would match the rest of the file.
5. **Pre-existing: the database has no rule of one client per person.**
   - No unique constraint covers `case_client (firm_id, fo_person_id)` for `PERSON`.
   - `prospect-won.ts` (one client per prospect) and `clients.ts` newClient do not take the `fo_person` lock that this PR takes, so a won prospect can still add a second client for a person who was imported as a client.
   - Log it for a later row. It is not this PR's to fix.

## Questions (work left out, named for the Lead, P-582)
* Q1 (builder's): one file-owner question for the whole batch. This PR offers only the column; a follow-up row is needed (engine Mapping contract and `import-flow.tsx`).
* Q3 (builder's): the dry run does not catch two rows with the same old number in one file. The run refuses the second row. The dry run's promise ("Becomes a client") is wrong for that row until point (1) is done.
* Q2 (builder's): the AG18-CASE opening refused an officer on a newly made firm. That is outside this row, and a qa probe is proposed.

## D1-D20 and the BIC scorecard
This row adds no screen and changes no page: `import-flow.tsx` is untouched, and the new fields reach the existing import screen through `/targets`. So D1-D20 and BIC-01-BIC-20 (EXPERIENCE.md §6) are **N/A** for this row, apart from these:
* D-words (plain words): met. DW5 checks the words: "Becomes a client: a client number from your firm's counter", "is for client rows only (say yes in the Client column)".
* Correct data: not met until finding 1 is fixed.
* D17 and D20: simulated only. No intended user walked it.

## Journey test (reviewer role, the one score for this check)
I wrote the journeys from the row, walked them through the engine as DW1-DW6, and added a break pass from the code.
* **J1 main:** the firm's admin imports 50 people marked client, then sees CL- codes in the preview. Held (DW1).
* **J2 next screen:** 10 open matters through AG18-CASE land on the right clients. Held (DW2).
* **J3 re-run:** nothing new. Held (DW3).
* **J4 error rows:** an old number without the mark, a taken number, a staff member not found, "perhaps". All held (DW5).
* **J5 undo:** clients in use are kept. Held. With a note on a removable client, the note is lost (finding 1).
* **J6 wrong firm:** the other firm sees nothing. Held (DW6).
* **J7 break:** two concurrent batches with the same old number both write (finding 2, from the code).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | DW1, DW2: 50 clients made, 10 cases on the right clients |
| Next step obvious | ½ | Preview lines are clear; not seen on the screen in a browser |
| Plain words | 1 | DW5 word check |
| Feedback and state | 1 | Per-row notes: no owner, deactivated owner, already a client |
| Correct data | ½ | Undo deletes client notes (finding 1); duplicate old number possible (finding 2) |
| Error recovery | ½ | Undo with a used client is kept with a reason; a client with a location gives `undo_failed` |
| Accessibility and sizes | ½ | No screen change; not tested (no browser on this machine) |
| Speed | 1 | The whole check, 50+10+re-run+undo, in 6.6 s |
| Visual quality | ½ | Not seen; screen unchanged |
| Trust and sources | 1 | Aliases and yes/no words labelled Sample; old number kept apart from the client number (AG18-D13) |

**Journey score: 7.5 / 10, no criterion at 0.** It is below the pass mark of 8. Fixing finding 1 raises "Correct data" and "Error recovery". A browser walk of the import screen with a client column would settle the ½ scores for "Next step obvious", "Accessibility" and "Visual quality".

## What I could not check
* I did not walk the import screen in a browser: no Playwright browser is installed here.
* I did not run `graph.mjs`, because it writes `qa/GRAPH.md` and this review may edit only this file.
* No screen reader was used, and no intended user walked it (D17 and D20 stay with the founder).
* The working tree has an uncommitted change to `tests/check_csw3_firm_scope.ts` that is not in this commit. I did not review it.

Fix list for Approve: findings 1 and 2, each with a failing test first.

Reviewer: Changes 539d57fc762b16fb1302cb8362882bbfae250328

---

# Round 2 (diff only, P-277: round 2 reads only the commits since round 1)

Head `39cb037c1d8132f3c9839bae1d50a69b9e577ca4`, diff `git diff 539d57fc76..39cb037c1d` (two commits: `5ade510901`, which adds the file to the CS-W3 census (the firm-wall check of every case-side file), and `39cb037c1d`, the round-1 fixes). Still a risky PR (schema and migration, REVIEW.md §5).

**0 Important, 3 Nit, 0 Pre-existing.** Both round-1 Importants are fixed at the root cause, and each has a test that fails without its fix. Round 1's Pre-existing item (finding 5, no database rule of one client per person) is still open and still not this PR's.

## What I ran
* `tsx tests/check_ag18_people.ts 4734 xr_studio_ag18_people2` on the isolated copy at this head: **19/19 passed** twice. The first run took 2 min 15 s (a cold tsx start). The second took 6 s.
* I read the copy's database (port 54329, `xr_studio_ag18_people2`):
  * The foreign keys that point to `case_client` come only from `runtime_case` and `corp_employer_location`.
  * The only other column that names a client is `case_note.case_client_id`, which has no foreign key and is held by triggers.
  * The new unique index `case_client_firm_id_old_system_number_key` is there.
  * The bodies of `case_note_check_insert` and `case_note_follow_case`.
* CS-W3 census: `csw3-spike.sh census` lists 79 files, and `case-clients/import-client.ts` is among them. PROVEN has 66 entries, SETS_FIRM 13 and ALLOW 0, so 66 + 13 = 79. The no-entry pattern (`NO_ENTRY`) does not match the file.

## Round-1 findings
* **I1 (finding 1): fixed, root cause.**
  * `import-client.ts:74-78` now counts the client as in use when any row names it: a case, a client note or an employer work location. That is every table that points at `case_client` (checked in the database above).
  * `person.ts:251` returns `client_in_use` for a created row and for a merged row alike. So an undo keeps the client and its person with a reason, and never deletes notes or ends in `undo_failed`.
  * Race: `ofBatch` takes `FOR UPDATE` on the client first (`import-client.ts:74`). The note insert trigger takes `FOR KEY SHARE` on the same client row, and so does the location foreign key. A note or location written at the same moment therefore waits, or it came first and is counted (stale read, A622: closed).
  * Fail test: `check_ag18_people.ts:237-251`. It writes a note on client 11, undoes, and expects 11 kept, 39 removed and the note still there.
  * The test fails without the fix. Without the `case_note` clause, client 11 is removed and the `case_note_follow_client` trigger deletes the note, so `kept === 11` and the note count both fail. I worked this out from the code and did not run the mutation, because this review may edit only this file.
  * Also tightened: `removeOfBatch` now reads and deletes through `firmScope` and the batch (`import-client.ts:86-88`), which closes round-1 Nit 4.
* **I2 (finding 2): fixed, root cause.**
  * `migration.sql:12` is now `CREATE UNIQUE INDEX … (firm_id, upper(old_system_number)) WHERE old_system_number IS NOT NULL`, and `rollback.sql` drops it by its new name.
  * `make()` turns a P2002 (unique violation) into `ImportRowRefused(oldSystemNumber, old_number_taken)` (`import-client.ts:59-62`).
  * The engine records that refusal in a fresh write after the row's transaction rolls back (`engine.ts:390`). So the losing row of two imports at once gets the named row error, not `write_failed`, and nothing is left half written.
  * Fail test: `check_ag18_people.ts:215-226`. A direct second write is refused by the index's name, and the adapter's `make()` with a taken number returns `oldSystemNumber:old_number_taken`. With a plain index, both writes succeed and the check fails.
  * The migration is still safe: no existing row has an old number (the column is new in this same migration), so building the unique index cannot fail on old data.
* **Nit 3 (header suggestions): done.** `person.ts:76-78` drops "type", "contact type", "owner", "responsible", "assigned to" and "client id".
* **Nit 4: done** (see I1).

## What the fix could break (checked)
* **Breaker F5:** `person.ts:148-149`. An old number with no letter or digit is now a row error. Blank cells never reach this code: the engine drops a cell that is empty once trimmed (`engine.ts:249`, `:409`, the same rule in the trial run and the run). DW1's rows without an old number and DW5 row 4 still pass as CREATE. DW5 row 7 (`---`) proves the new error.
* **Breaker F6:** the name is cut by code points (`[...s].slice(0, 200)`), which matches Postgres `char_length`. A trimmed name that is not empty stays not empty.
* **Undo of a merged person:** the new in-use rule also applies there (`workedOnSince` runs before both `remove` and `restore`), so a merge's client with a note is kept rather than refused.

## Findings (new, all in the diff)
1. **Nit: the work-location path has no test** (bug class: claim not covered by a test).
   - `import-client.ts:77` and the PR body both say a work location keeps the client. DW4 covers only the note.
   - If that clause were dropped, the result would be `undo_failed` (the foreign key `ON DELETE RESTRICT` stops the delete), not lost data, so this does not block.
   - Fix: one `corp_employer_location` row on a second removable client in DW4.
2. **Nit: the note query does not name the firm** (bug class: firm wall written in two forms).
   - `import-client.ts:76` reads `case_note` by `case_client_id` alone. The census reason added in `5ade510901` (`check_csw3_firm_scope.ts:1274`) says "every query names the row's firm through firmScope".
   - It is safe, because the client id was read inside the firm. But the census reason is now slightly untrue.
   - Fix: add `firm_id = ${firm}::uuid`, as the other two checks in the same query do.
3. **Nit: every P2002 is reported as "old number taken"** (bug class: wrong error name).
   - `import-client.ts:60` maps any unique violation on the insert to `old_number_taken` whenever the row has an old number. That includes `case_client_workspace_id_firm_key_client_number_key`.
   - That index cannot fire today because the client number comes from the firm's counter.
   - Fix: also check that the error names `case_client_firm_id_old_system_number_key` (in `e.meta?.target` or the message).

## Journey test (reviewer role; this round's score replaces round 1's)
The same journeys as round 1 (J1-J7), walked again through DW1-DW6 at this head.
* **J5, undo:** now holds with a note on a removable client. The client and the note are kept, with "is kept: the client this import added has a case, a note or a work location now".
* **J7, break:** the second write with the same old number is refused by the database and named on the row.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | DW1, DW2 |
| Next step obvious | ½ | Preview lines are clear; still not seen in a browser |
| Plain words | 1 | DW5 words; the new `no_letter_or_digit` and `client_in_use` lines read plainly |
| Feedback and state | 1 | Per-row notes and errors, including the race loser's named error |
| Correct data | 1 | Notes survive an undo (DW4 fail test); old number unique in the database (DW5 race) |
| Error recovery | 1 | A client in use, whether by a case, a note or a location, is kept with a reason, never `undo_failed` |
| Accessibility and sizes | ½ | No screen change; not tested in a browser |
| Speed | 1 | 6 s for the whole check |
| Visual quality | ½ | Screen unchanged; not seen |
| Trust and sources | 1 | Sample labels unchanged; the old number is kept apart from the client number |

**Journey score: 8.5 / 10, no criterion at 0** (round 1: 7.5). It meets the pass mark of 8. The three ½ scores wait for a browser walk of the import screen, which this machine cannot do (no Playwright browser).

## What I could not check
* I did not run the mutations: the I1 and I2 test failures are worked out from the code above.
* No browser, screen reader or intended user (D17 and D20 stay with the founder).
* I did not run `check_csw3_firm_scope.ts` end to end, because it needs a copy started with local identity. I checked its census counts by hand against the census script (79 = 66 + 13 + 0).

**Verdict: Approve.** Nothing Important is open. Both round-1 Importants on this risky PR are fixed, each with a failing-first test. The three Nits are optional.

Reviewer: Approve 39cb037c1d8132f3c9839bae1d50a69b9e577ca4

## Round 3 (diff only: `1c3f7c206e..ae65e1184e`)
The tech lead started this round after CI went red on `1c3f7c206e`. The failure was PF-0c (each port has a contract test): `ImportClientPort` had a real adapter, `CaseImportClients`, and no contract. I did not see the `Lead allows round 3:` line myself (REVIEW.md §6); the tech lead confirms it. The migration is unchanged in this diff, so the Lead's "Lead read the diff" line still has to be carried to `ae65e1184e`.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.** This is a fix PR and it fixes the root cause: it adds the missing contract and its run by the one adapter. It does not just quiet the check.

Diff scope: four files. `ports/contracts/import-client-port.contract.ts` (new), `tests/check_ag18_people.ts` (+14), the PR body and the comments file. No app code, no migration and no port signature changed.

What I checked:
* **The cases follow the port file's promises (`ports/import-client.ts`) and are not vacuous.** Each case has positive and negative checks:
  * `make`: numbers come from the counter (CL-, one after another); a second client for one person is refused.
  * `oldNumberTaken`: compares in upper case. The stored value `T-xxxxxxxx` is checked with its lower-case form, so the case test really runs. The number is not taken in another firm.
  * The second `make` is refused only as `ImportRowRefused` with `old_number_taken` / `oldSystemNumber`, so a plain error does not pass.
  * `fileOwnerOf`: returns an id for an active member, `owner_inactive` for a deactivated one (the harness's `former-` account is DEACTIVATED at line 85) and `owner_not_found` for an unknown email.
  * `ofBatch`: returns `inUse` false or true, and null for another batch.
  * `removeOfBatch`: removes an unused client; for a client in use it refuses and the client stays.
* **Firm walls are firm.** Another firm sees none of the clients (`clientOf`), cannot find this firm's staff (`fileOwnerOf`) and does not see the old number as taken. Each check runs through `h.run(otherFirmId, …)` inside `withFirm`, so it goes through the real firm scope.
* **It follows the pattern.** It uses `defineContract`, `expect` and `expectRefused` from `contract.ts`, has a typed harness, uses only Sample values and imports only `ports/` files (rule 3). That matches `work-handover-port.contract.ts` and `mail-port.contract.ts`.
* **The harness is sound.** Each run is one `db.$transaction` inside `withFirm`, so a refusal rolls it back. Each case uses new people and batch ids, so there are no collisions with the main test's 50 rows. `use` writes a real `case_note`, which is one of the three in-use reasons in `ofBatch`. The call is `runContract(..., "CaseImportClients", harness, ok)`, inside the `try`, so a broken case reports red.
* **Commands I ran myself:**
  * `node tools/check-port-contracts.mjs`: 51 ports, `ImportClientPort ×1`, 0 problems.
  * `npm run typecheck`: 0 `error TS`.
  * I did not run the DB check again; the builder reports 26/26 on a fresh copy.

Findings (all Nit; optional follow-ups, no new round needed):
1. **Nit: test gap.** `ports/contracts/import-client-port.contract.ts:22,62-67`: the `owner_not_case_staff` branch of `FileOwnerOf` is a port promise, but no case covers it. Fix: add a `staff.noCase` email to the harness (a staff member with no case duty) and expect `owner_not_case_staff`.
2. **Nit: test gap.** `ports/contracts/import-client-port.contract.ts:33-34`: every `make` passes `fileOwner: null`, so "the file owner as given" is never checked with a real id. Fix: pass the id from `fileOwnerOf(staff.active)` in case 1 and expect `found.fileOwner` to equal it.
3. **Nit: the case name claims more than it checks.** `ports/contracts/import-client-port.contract.ts:50`: the name says "another firm may hold it", but the case only checks that `oldNumberTaken` is false in the other firm. Fix: either do a `make` with the same number in `otherFirmId`, or change the name to "not taken in another firm".

Journey score: there is no screen change in this round, so round 2's **8.5 / 10** stands.

**Verdict: Approve.** Nothing Important is open; the three Nits are optional.

Reviewer: Approve ae65e1184e02b8f1d4c41113275ee6f86365e161
