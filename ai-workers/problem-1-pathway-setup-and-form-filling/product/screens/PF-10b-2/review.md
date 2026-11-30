# Review: PR #4370, R1.35 PF-10b part 2 (result report, notification, undo)

Head reviewed: `3e8c06024819a3b9bc884cd27bf6603aaf1c1616` (branch `claude/adoring-maxwell-ju3hql`), round 1. Reviewer: a session that did not build it.
Scope: `git diff origin/main...3e8c06024` (15 files). Requirement text: `task-spec.py PF-10b` only (AG-18-17, -21, -22, -38 to -41).
Risky PR (schema and migration, permission keys): REVIEW.md §5 applies.

**4 Important, 2 Nit, 0 Pre-existing.** Verdict: **Changes** (screen-skill words: Ship after fixes).

## What holds
* **Migration** `20261130100000_platform-import__pf10b_undo`: `ADD VALUE IF NOT EXISTS 'UNDO'` with every check and trigger comparing `phase::text`, so the new value is never used in the transaction that adds it. It adds only to PF-10a's checks: the ERROR-without-record rule now leaves out UNDO, UNDO rows must name their record, and UNDO is inserted only while UNDOING. check_pf10a 82/82 passes on it.
* **Firm walls and keys:** report = view-report, undo = `agent/import:undo`, both through `batch()`'s firm scope. The labeller checks the key and the firm. DW7, DW8 and DW9 prove 403 and 404.
* **Audit** is written inside each transaction, so a failed audit write cancels the step. Lines hold counts and field names only. The DW7 and DW9 checks prove no value leaks.
* **CSV:** every cell, header included, goes through `safeCell`. The file's own cells are carried, and a `=HYPERLINK` cell is proved neutralised.
* **Notification** is sent inside the finish transaction (DW8 proves the rollback and the retry). Its kind, group and item kind are typed.
* **Two undo jobs at once:** the per-record advisory lock plus the unique (batch, UNDO, row) key make the second writer's insert fail with P2002. Its transaction rolls back and its ERROR fallback is swallowed, so each record ends with one outcome.

## Findings
**I1 Important: "worked on since" misses work done during the run, and restore can empty a field the import never filled.** Bug class: wrong time reference, data loss.
* `engine.ts:373` passes `since: b.finishedAt` (taken once after the last row, `engine.ts:255-257`). `person.ts:155` compares `updated_at`, and the link and consent checks (`:156`) use `created_at`, against that time.
* An edit, link or consent made between a row's write and the batch's finish counts as before the import. That gap can be long: up to 5,000 single-row transactions, or a RUNNING job that stops and resumes hours later.
* `person.ts:177` restores every field that was empty in the before-image, not the fields this merge filled.
* Failure scenario: a person has no phone and no language. Row 12 merges the phone. While the job is still writing rows, staff set language `fr`. Undo finds `updated_at < finishedAt`, so not worked on, and empties phone **and** language. The staff edit is lost, against AG-18-41 "any user edit". The same gap removes a created person edited during the run. Two rows of one batch merging into one person report the second as "Kept: edited since" although the first restore already emptied its fields.
* Clock: `finishedAt` is the app clock, `updated_at` the Prisma client clock, and the eraser writes the database's `now()`. The tests have to push `updated_at` one second ahead (`check_pf10t_targets.ts:205`, `j_35.ts` W9).
* Fix (root cause): store per RUN row what this write left: the filled field list and the record's `updated_at` after the write (in `before_image` or a new column). `workedOnSince` should test `updated_at <> left` and links created after the row's write. `restore` should empty only the stored filled fields. Add a test that edits a record between its row and the finish.

**I2 Important: undoing a merge leaves the person "withdrawn", not as before.** Bug class: before-image not restored, wrong consent state.
* `person.ts:185,191`: restore calls `ConsentPort.withdraw(... via: "STAFF")`. That writes a withdrawal row, and the batch's consent row stays, now withdrawn. `decide()` (`ports/consent.ts:223`) then returns `WITHDRAWN` for any existing row or withdrawal. `consentState` maps that to `"kept"` (`person.ts`, `consentState`).
* Before the import the person had **no** consent (`NO_CONSENT`), which is why the merge could fill it.
* Failure scenario: an Owner imports with the wrong consent column, undoes, fixes the file and imports again. The person's consent is silently never written ("kept"), and the record now claims staff withdrew the person's consent. AG-18-40 says "restore the before-image". AG-18-38 says the before-image is kept for undo.
* Traced through the code, not reproduced on the copy.
* Fix: end the batch's own consent as voided by an undo (a distinct `via`/basis that `decide` and `consentState` read as never given), or have ConsentPort expose a void-by-source. Add a test: undo, then a re-import of "yes" records a live consent.

**I3 Important: the "Kept by the undo" list shows only part of what was kept.** Bug class: pagination truncation, list wrong.
* `import-flow.tsx:281` fetches page 1 (50 rows, `engine.ts:39`) of all UNDO rows and filters SKIP and ERROR on the client.
* Failure scenario: a 200-person import where rows 120 and 150 were kept. The notice says "2 kept", but the table shows nothing (the component returns null). AG-18-41 says such records "SHALL be listed for the importer".
* Fix: query `outcome=SKIP` and `outcome=ERROR` (or a `kept` filter on the server) with paging, and a test with more than 50 rows.

**I4 Important: most of the person target's "worked on since" rules have no test.** Bug class: test proves nothing.
* Only `edited_since` is exercised (`check_pf10t_targets.ts:204-206`, j_35 W9). `linked_since` (the LINKS list, `person.ts` top), `messaged_since` (msg_outbox has no FK, so nothing else stops a delete), `consent_changed`, `merged_since` and `gone` can each be made to return null with every check still green.
* Failure scenario: a typo in a LINKS table name, or a dropped `messaged` clause, would let undo delete a created person who was already sent a client message. No check would fail. AG-18-41 names "a client-facing message sent about it".
* Fix: one pass and fail case each in DW7, at least for linked (a lead), messaged (an outbox row) and consent changed.

**N1 Nit:** `person.ts:156`: for a merged person, links on tables without `created_at` are never checked, so an identity check or signer added since does not keep it. The header says so. Name it under Questions below rather than leave it silent.
**N2 Nit:** after an undo, the run table still reads "Created · Imported from Old CRM" for a removed row (screenshot `j35-w9-undone-1440`). The undo's outcome is only in the CSV and the kept list.

## Questions (left out, for the Lead's X-row)
Untimed links for merged people (N1). The importer's locale for the report (en-CA fixed, AG-18-21). AG-18-40's "Minder registrations, tasks, timeline entries, filed documents" have no undo yet, because the people target makes none.

## D1–D20 (runtime row; screen parts scored where the PR adds UI)
D1 4/5 (report, notification and undo present; I1 and I2 break "restore the before-image") · D2 2/5 (I1, I2) · D3 5/5 (one engine, target hooks) · D4 3/5 (I1) · D5 4/5 (resume and two jobs at once hold; DW9 store-down) · D6 5/5 (audit per step, counts only) · D7 N/A · D8 4/5 (Undo with a confirmation, words plain) · D9 4/5 (I3) · D10 4/5 · D11 4/5 · D12 4/5 (axe clean at 375, 1024 and 1440) · D13 4/5 · D14 4/5 · D15 4/5 · D16 2/5 (I4, and no test for I1's window) · D17, D20 simulated only · D18 5/5 (report names each record) · D19 4/5.
**BIC-01 to BIC-20:** N/A (a platform screen, not case-side). **Graph:** both new routes are reached by check_pf10b's `call()`.

## Journey score (reviewer): 7/10, below the pass line. See `journey-test-reviewer-2026-11-30.md`.

## Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). Breaker scenarios with a live second worker process.

Reviewer: Changes 3e8c06024819a3b9bc884cd27bf6603aaf1c1616

## Round 2 (diff only, P-277): `git diff 3e8c060..428b99af312bce7a5fcd187e7cbb23344cb82c67`

Head reviewed: `428b99af312bce7a5fcd187e7cbb23344cb82c67`. Reviewer: the same reviewer context as round 1. It did not build this PR. Only the commits bae24e1 and 428b99a are read (6 code files). Risky PR (migration, permission keys): REVIEW.md §5. The migration and the keys are not changed in this diff.

**0 Important, 2 Nit, 0 Pre-existing.**

### Round-1 findings: checked one by one
* **I1 (and break F2's edit part): fixed, root cause.** `person.ts:163` now compares the record's own columns with what the row imported. `engine.ts:379,387` re-read the row from the stored file through the same `check()`. A made person must still hold every value as imported, with no time zone. A merged person must still hold each field the merge filled. `restore` (`person.ts:186-190`) empties only `filledBy(before, values)`, and only while each field still holds the imported value (guarded `updateMany`, otherwise it throws, which writes an UNDO ERROR row). It never empties a field the person had or one filled later. Mutation check: with the round-1 `api/src` and `ports` put back under the new tests, DW7 "review I1" fails (B's "fr" and P's new email emptied, `restored: 2`).
* **Break F1: fixed, root cause.** The test no longer reads `updated_at`. On the round-1 code, DW7 "break F1" fails with `{removed:0, kept:1}`. At this head it passes with `removed:1`.
* **Break F2 (links and consents during the run): fixed.** `since` is the RUN row's `writtenAt` (`engine.ts:389`), the database's time. Mutation check: putting `b.finishedAt` back makes DW9 "break F2" fail (and only that check). A consent given through another door after the row was written now gives `consent_changed`, so `withdrawBatchConsent` no longer ends it.
* **Normalisation regression (asked): none found.** `create` (`person.ts`, `create`) stores `check()`'s values unchanged. `check()` already applies NFC and trims names, lower-cases the email, turns the phone into E.164 and lower-cases the language. The undo re-runs the same `check()` on the same cells (`engine.ts:79-85`, the same trim and skip-empty as `decide`). `fo_person`'s only trigger (`fo_person_keys`) writes `phone_e164` and `name_key`, never the five compared columns. In the DW7 file a merge goes through with `B@client.test` and `416 555 0102`, and j_35 W9 puts back a phone imported as `416 555 0102`. Every other `fo_person` column a writer changes is either one of the five or `time_zone`. `phone_readable` changes only together with `phone`. So for a made person the content test misses no staff edit that `updated_at` caught.
* **I2 / break F3 (a merged person's consent ends "withdrawn", not "none"): resolution accepted (§5, one-line reason).** The consent ledger only grows (a withdrawal row, never a deletion). The state left is the privacy-safe one: the import's consent is not live. The withdrawal is recorded as the staff action it was. A real "void" needs a new ConsentPort operation in the consent area (PF-19a), outside this row's touch list. For a made person the I2 path now works, and DW7 "review I2" proves a fixed re-import writes a live consent. The tech lead's question in the PR stays open as an X-row (below).
* **I3: fixed.** `KeptList` (`import-flow.tsx:282-293`) asks the server `phase=UNDO&outcome=SKIP|ERROR&page=n`. It pages with `total/pageSize` and has an error state. The server filter was already proved (check_pf10b DW9 "kept … total === 1"). j_35 W9 reads the reason through the new list. See N3 for the paging itself.
* **I4: fixed.** check_pf10t DW7 has a pass and a fail for `linked_since` (a note), `messaged_since` (an outbox row), `consent_changed` (another batch's consent) and `merged_since`, plus the merged-person time rule (an older note gives null, a newer note gives `linked_since`). Each assertion names the rule, so a dropped clause or a mistyped LINKS table fails it.
* **Break F4: fixed.** `engine.ts:354-355` refuses with 409 IMPORT_RUNNING while another batch of the firm into the same target is RUNNING. DW9 "break F4" fails on the round-1 code (the batch went to UNDOING).
* **Break F5: fixed.** `import-flow.tsx:272` passes `returnFocus={() => opener.current}`. `Button` forwards its ref, and the shared Dialog's `onCloseAutoFocus` uses it (`controls.tsx:89`). After a successful undo the button is gone, so the ref is null and Radix's default applies. Not walked by keyboard in this round.
* **N1 / F6, N2:** left as documented. Under Questions.

### New in this diff
**N3 Nit: the kept list's paging has no test past 50 rows** (`import-flow.tsx:282-293`; bug class: test proves nothing). Round 1 asked for one. By reading the code the fix is right: the server filters and counts. But no check walks to page 2. Fix: in DW9 or j_35, more than 50 kept rows and one press on `[data-kept-next]`.

**N4 Nit: an undo whose file can no longer be read stays UNDOING for good** (`engine.ts:379`; bug class: check after state change). The job now needs the stored file, and `file()` throws 409 FILE_CHANGED inside the job, after `undo()` has already set UNDOING (`engine.ts:358`). The page then shows "Undoing…" with no Undo control. It cannot happen today: no code path deletes an import's file, and the run job has the same dependency. Fix: read `this.file(s, b)` in `undo()` before the UNDOING transaction, so the refusal comes in words to the person who asked.

### Questions (left out, for the tech lead's X-row)
1. I2/F3: an undo that **voids** an import's consent (a new ConsentPort operation, consent area). Until then, a merged person's undone import consent comes back only by express consent.
2. N1/F6: timeless link tables for merged people (documented).
3. AG-18-41 for merged records: the content rule now puts back a merged person whose **other** fields a user edited (only the import's own, unchanged fields are emptied; links, consents and messages after the row still keep the record). This reads AG-18-41's "SHALL NOT remove" as applying to removal and AG-18-40's before-image to merges. Confirm, or ask for "any user edit keeps a merged record too".
4. IMPORT_RUNNING when a RUNNING batch's worker was lost: undo of that target is refused until someone runs it again. The 409 does not say so.

### Re-run at this head
check_pf10b_import_engine 72/72 and check_pf10t_targets 37/37 (127.0.0.1:54329). j_35 21/21 with `JOURNEY_STRICT=1` on the isolated copy `rv35b` :4436, stopped and dropped afterwards. Mutations: the round-1 `api/src`+`ports` under the new tests fails I1, F1 and F4. `since: b.finishedAt` fails F2 only.

## Journey score (reviewer, round 2): 8.5/10, no 0: pass. See `journey-test-reviewer-2026-11-30.md`, "Round 2".

**Verdict: Approve.** No open Important. I2 is resolved with the reason above. Important findings to fix: none.

Reviewer: Approve 428b99af312bce7a5fcd187e7cbb23344cb82c67

## Fresh reviewer (REVIEW.md §6): whole head `4c62759ea0563274fbd4a3f8bdcc537b26dd85df`

This reviewer had no earlier round on this PR and did not build it. Scope: `git diff origin/main...4c62759ea` (18 files), read in full: the engine, the routes, the person target, the ports, the migration, the web flow and the tests. Requirement text: `task-spec.py PF-10b` only (AG-18-21, -22, -39, -40, -41). This is a risky PR (a migration and permission keys), so REVIEW.md §5 applies. The tech lead's rulings stand and are not raised again: Lead 3, comment 7268623379, on undo withdrawing rather than voiding a consent, and on time-less link tables for merged people.

**2 Important, 2 Nit, 1 Pre-existing.**

### What holds (checked by me)
* **Commit 4c62759ea, the CI fix: right and complete (root cause).** `CREATE OR REPLACE FUNCTION` keeps the owner and the ACL. It resets `prosecdef` and `proconfig`, and the migration's last block sets both again. The `ALTER FUNCTION ... SECURITY DEFINER SET search_path`, `OWNER TO xr_wall_reader` and `REVOKE ALL ... FROM PUBLIC` statements match PF-10a's loop (`20261124050000.../migration.sql:314-326`). They sit inside the GRANT/REVOKE CREATE pair that check_pf8b_f4 requires. On a non-superuser migrator, `CREATE OR REPLACE` of a function owned by xr_wall_reader is allowed because PF-12 makes the migrator a member of that role (`20261116013000.../migration.sql:149`). I ran `tools/rds-shape-check.sh 15461` (PostgreSQL 18, migrator NOSUPERUSER with rds_superuser): **all passed**. Every migration applied from empty, this one included. The walls hold as xr_app, and the reader holds no CREATE afterwards. pf_import_row_open is the only function this migration replaces.
* **The migration's other parts.** The enum value is used only through `phase::text`, so it is safe in the transaction that adds it. The outcome check is PF-10a's text with only the UNDO exception added. `undo_shape` holds for every row the job writes (the ERROR fallback names its record).
* **The keys.** `agent/import:undo` is PF-3's seeded row (Owner and Admin). Report uses view-report and undo uses undo, both through `batch()`'s firm scope. The labeller checks the key and the firm.
* **The CSV** passes every cell, the header included, through `safeCell`.
* **The notification** is sent in the finish transaction, so it is never sent twice.
* **Two undo jobs at once** cannot both write a record's outcome: the advisory lock and the unique (batch, UNDO, row) key stop the second.
* **`restore`** empties a field only while it still holds the import's value (`person.ts:186-190`).
* **j_35** at this head on an isolated copy (`rvf35` :4437, `JOURNEY_STRICT=1`): **21/21**. The copy was stopped and dropped afterwards.

### Findings
**F1 Important: undo deletes a person whom other records still point at.** Bug class: incomplete reference check (dangling reference).
* Where: `person.ts:34-43` (LINKS), as used by `workedOnSince` (`person.ts:166-172`) before `remove` (`person.ts:178`).
* The header (`person.ts:11-15`) and AG-18-41 promise that a person linked since the import is kept. But four tables that name an `fo_person` are not checked:
  * `money_trust_entry.payee_person_id`: a refund paid to another person (`client-money.prisma:542`; the check allows `payee_person_id <> person_id`).
  * `plat_complaint` (`subject_kind = 'FRONT_OFFICE_PERSON'`, `subject_id`; `platform-register.prisma:75`).
  * `auto_run` (`subject_kind = 'FO_PERSON'`, `subject_id`; `platform-automation.prisma:72-73`): an enrolment in a recipe, the AG-18-41 "switched ACTIVE" case.
  * `fo_retainer.signer_person_id` (`front-office-retainers.prisma:108`).
* None of these has a foreign key to fo_person (the database's FK list shows only fo_lead, fo_call, fo_note, fo_prospect, fo_company_contact and fo_arrival_receipt, all RESTRICT). So nothing in the database stops the delete either. All four tables are readable by xr_app.
* Failure scenario: an Owner imports people. A week later, a trust refund for client X is paid to imported person Y (payee Y, reason recorded). Y has no other link. The Owner then undoes the import. Y's content is unchanged, so `workedOnSince` returns null and `remove` deletes Y. The trust ledger entry, a money record kept for good, now names a person who no longer exists. The same happens to a complaint about Y, or to a recipe run enrolled on Y that has not sent yet: it stays enrolled on a deleted person.
* Fix:
  * Add `["money_trust_entry","payee_person_id",true]` and `["fo_retainer","signer_person_id",true]` to LINKS.
  * Add `plat_complaint` (FRONT_OFFICE_PERSON) and `auto_run` (FO_PERSON) as subject-kind exists clauses, beside msg_outbox.
  * Add one check in check_pf10t DW7: a payee or complaint row makes it `linked_since`.
  * Better: check the list against `information_schema` columns that name a person, so a new table cannot be missed silently.

**F2 Important: the migration records no rollback.** Bug class: broken house rule ([M] migration standard).
* Where: `prisma/migrations/20261130100000_platform-import__pf10b_undo/migration.sql:1-9`.
* `STANDARDS.md:34` says: "[M] Migrations expand → migrate → contract, preserve existing records, recorded rollback."
* Every migration since 25 Nov records one, as a `-- Rollback:` line or a `rollback.sql` (I checked all 14). PF-10a has a `rollback.sql`. This one has neither. Its rollback is not obvious:
  * the enum value cannot be dropped, so it stays, unused;
  * a restored PF-10a function body must again get SECURITY DEFINER, the pinned search_path and the owner hand-over inside the GRANT/REVOKE CREATE pair, or check_pf12_walls fails, exactly as CI did before 4c62759ea.
* Fix: a `-- Rollback (in this order):` block, or a `rollback.sql`, that:
  * refuses while any UNDO row exists;
  * drops `plat_import_row_undo_shape`;
  * restores PF-10a's `plat_import_row_outcome_shape` and function text, then re-applies the definer block inside the pair;
  * says the enum value stays.

**N1 Nit: `remove` deletes without the content check that `restore` has** (`person.ts:178` against `:188`). Bug class: check-then-act race.
* The content test (`person.ts:157-165`) reads the person without a lock. The delete re-checks only `id` and `merged_into_id`.
* Undo also runs while other imports run: `run()` (`engine.ts:197`) does not refuse while another batch of the target is UNDOING.
* Failure scenario: a staff edit, or another import's merge, commits between the read and the DELETE. It is then deleted with the person.
* The window is one record's transaction, so this is narrow. Fix: `SELECT ... FOR UPDATE` on the person first, or put the same column equality and `time_zone IS NULL` in the `deleteMany` where clause.

**N2 Nit: after an undo, the run table still says "Created · Imported from Old CRM"** for a person who was removed (screenshot `J-35/screenshots/j35-w9-undone-1440.png`). Round 1 raised this as N2. Here it only costs the visual-quality point below.

**P1 Pre-existing: PF-10a's trigger functions can lose their definer settings to any later `CREATE OR REPLACE`.** Only check_pf12_walls guards this, after the fact. Logged for a later row (a lint on migrations: a `CREATE OR REPLACE` of a function owned by xr_wall_reader must be followed by its ALTER block).

### Questions (left out, for the tech lead's X-row)
1. F1's generic form: a registry of what references a person, so FO-9b merge, PF-21 erasure and this undo read one list.
2. Round 2's Q3 and Q4 still stand: content-only restore for merged people, and IMPORT_RUNNING with a lost worker.

### Journey score (reviewer, fresh): 9/10, no 0: pass
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | j_35 W9 at this head: report saved, undo done |
| Next step obvious | 1 | |
| Plain words | 1 | |
| Feedback and state | 1 | "Undoing…" status, "Undone" notice, notification |
| Correct data | ½ | F1 (deletes a referenced person) |
| Error recovery | 1 | 409s in words, kept list paged by the server |
| Accessibility and screen sizes | 1 | axe clean at 375, 1024 and 1440 px |
| Speed | 1 | strict LCP and CLS passed |
| Visual quality | ½ | N2 |
| Trust and sources | 1 | origin and kept reasons shown |

Could not check: a real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder), or a headed walk by me (scripted replay only).

**Verdict: Changes.** Fix F1 and F2. Both are clear and small; on this risky PR each is fixed or resolved with a one-line reason (§5).

Fresh reviewer: Changes 4c62759ea0563274fbd4a3f8bdcc537b26dd85df
