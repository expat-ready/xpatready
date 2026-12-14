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
