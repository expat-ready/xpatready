# AG18-PEOPLE point (2): break report (schema and permissions)

Commit `539d57fc762b16fb1302cb8362882bbfae250328` (branch `claude/people-import-client-assign-m39j5n`), 14 Dec 2026.
Copy on port 4731 (`xr_studio_ag18_people`); probes in process as `tests/check_ag18_people.ts`, each on a new Sample
firm (scratch `b1.mts`, `b2.mts`). No live AI, no browser. Paths are relative to `prototype/studio/`.

## Findings

**F1 Major: an undo silently deletes notes staff wrote on the imported client.**
How to reproduce: import one row with Client = yes and a file owner, which makes the client. Write a client note on that
client (the staff route `POST /api/runtime/clients/:id/notes`, CS-NT1 part 3; the probe inserted the same `case_note` row
with `case_client_id` set). Then undo the batch.
Expected: the person and the client are kept as worked on since. This is AG-18-41 (an undo keeps a record someone has
worked on since the import), the same way `client_in_use` keeps a client that a case uses.
Actual: the undo row is "Removed" (`1:CREATE`), and the client, its note and the person are all deleted (`0/0/0`). The
note goes through the `case_note_follow_client` AFTER DELETE trigger, which deletes the client's notes. No line says a
note was lost.
Where: `api/src/case-clients/import-client.ts:65` treats a client as in use only when a case points at it.
`api/src/front-office/import-targets/person.ts:247` relies on that check. Its `LINKS` list covers only person columns, so
`case_note.case_client_id` is never checked.

**F2 Major: two imports running at the same time can give two clients the same old system number.**
How to reproduce: in one firm, make two people batches with one row each. The rows are different people and carry the
same old number (`RACE-n`). Start both, then run `svc.work` for both at once (`Promise.all`).
Expected: one client gets the number. The other row is refused with `old_number_taken` ("is already another client's
old system number in your firm"), which is the rule the PR states.
Actual: both clients got the number in 6 of 6 tries. One firm now has `RACE-0` on clients 10 and 11, `RACE-1` on 12 and
13, and so on.
Where: `old_number_taken` is only a read in `resolve()` (`person.ts:163`, `import-client.ts:29`). The row lock is per
person (`api/src/platform/import/engine.ts:347`, keyed by email or phone), so two different people never wait for each
other. The index is not unique (`migration.sql:12`). Nothing stops two people imports running at the same time:
`run()` has no "another import is running" guard, only `undo()` does. A later match on the old number (AG18-CASE,
BACKLOG AG18-PEOPLE (6)) would find two clients.

**F3 Minor: the trial run misses a repeated old number inside one file.**
How to reproduce: one file has the rows `DUP-1` and `dup-1`, two different people, both marked as clients.
Expected: the trial run marks the second row as an error, as the run does. The engine already does this for a repeated
email (`duplicate_in_file`).
Actual: the preview shows `1:CREATE`, `2:CREATE`. The run then writes `1:CREATE`, `2:ERROR:old_number_taken`, so the
run differs from what the importer approved.
Where: `person.ts:163`. The repeat is only caught against rows already written.

**F4 Minor: the new suggested columns take over ordinary CRM columns and make whole files fail.**
How to reproduce: `suggestMapping(people, ["First name","Last name","Email","Type","Owner","Client ID"])` maps Type to
Client, Owner to File owner's email, and Client ID to Old system number. Preview rows with Type = `Lead`, `Client` or
empty, an owner, and an id.
Expected: a column the importer did not choose is left unmapped (as before this commit), or a "type" value such as
"Client" is read.
Actual: every row is an error. `Lead` and `Client` give `not_allowed_value`. A row with an empty Type gives
`needs_client` twice. A people file that imported cleanly yesterday now fails until the importer unmaps three columns.
Where: the aliases at `person.ts:75-77` (`"type"`, `"contact type"`, `"owner"`, `"responsible"`, `"client id"`).

**F5 Minor: an old number without a letter or digit is dropped with no word.**
How to reproduce: a client row with Client number `---`, or `#`.
Expected: an error, or a note that the number was left out.
Actual: the preview shows only `client_new/client_no_owner`. The client is made with `old_system_number` null.
Where: `person.ts:96`. `text()` returns undefined when `hasWord` fails, so the row is not refused and no note is written.

**F6 Minor: the display name is cut by UTF-16 units, which can split an emoji.**
How to reproduce: Given names = 199 × `a` followed by `😀`, Family name `bbbbb`, Client = yes.
Expected: the name is cut by characters, as the person's own fields are (`[...t].length`).
Actual: `display_name` ends in `61 61 EF BF BD`, which is a stored U+FFFD replacement character.
Where: `import-client.ts:54`, `a.displayName.trim().slice(0, 200)`.

**F7 Minor: when one person is made a client by two imports at the same time, the loser reads "could not be written".**
How to reproduce: one person. Batch A matches them by email and batch B by phone, both with Client = yes, run at the
same time.
Expected: the person ends up with one client, and the second row reads "Already a client" (`client_already`).
Actual: there is one client (this held, 4 of 4), but the second row is `ERROR:write_failed` every time. The file is then
PARTIAL or FAILED for a row that had nothing wrong with it.
Where: `import-client.ts:51` throws a plain Error, which the engine records as `write_failed`.

## What held
* **Firm walls.** Another firm's staff email as file owner gives `owner_not_found`. `clientOf`, `oldNumberTaken`,
  `fileOwnerOf` and `ofBatch` all read within the firm (`firmScope`). Another firm's old numbers do not count as taken,
  and its people and case imports cannot see the new firm's clients (the PR's DW6, re-read).
* **File owner.** A READ_ONLY staff member gives `owner_not_case_staff`. An owner email in upper case matches. The value
  stored is the staff id, the same meaning `case-access.ts:43`, `clients.ts:131` and `documents/chase.ts:210` read.
* **Who can import.** Only OWNER and ADMIN hold `agent/import:run`, and both also hold `agent/client:create`, so the
  import gives no one a way to make clients that they lack today.
* **Undo order.** A later batch that made a client on a person from an earlier batch blocks the earlier batch's undo
  (`LATER_IMPORT`). Undoing the later batch removes only its client and keeps the person.
* **One client per person.** Two imports reaching the same person (by email and by phone) made one client, never two.
  The `fo_person` row lock at `import-client.ts:50` does this.
* **Odd cells.** A control character or a zero-width space gives `not_text`. 101 characters gives `too_long`, and 100
  are kept. Spaces and non-breaking spaces are trimmed. ` YES ` and `Oui` are read as yes, and `Client` is refused with
  words. Arabic-Indic digits are kept. "Taken" ignores case (`old-1` against `OLD-1`). A row that is not a client but
  has an old number or an owner gives `needs_client`. A deactivated owner is noted, never an error.
* **Check constraint** (tried in transactions that rolled back): it refuses a number with no batch, a tab, padding
  spaces, an empty value and 101 characters. It does accept a leading NBSP or a trailing zero-width space, but the app's
  `text()` stops both before they are written.
* **Migration.** Its `rollback.sql` and then its `migration.sql` ran cleanly inside one transaction that was rolled
  back. Both new columns are nullable, so existing rows are unchanged.
* **Not run, read only.** An undo racing a case being opened: `ofBatch` locks the client row `FOR UPDATE`, which an
  opening's foreign key has to wait for, and `runtime_case` RESTRICTs the delete. A person merged since the import:
  `workedOnSince` returns `merged_since` before any client step. The probe could not set `merged_into_id` directly
  because a check on `fo_person` refused it.

Verdict: Changes 539d57fc762b16fb1302cb8362882bbfae250328
