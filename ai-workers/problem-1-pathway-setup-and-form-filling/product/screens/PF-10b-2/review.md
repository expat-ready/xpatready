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
