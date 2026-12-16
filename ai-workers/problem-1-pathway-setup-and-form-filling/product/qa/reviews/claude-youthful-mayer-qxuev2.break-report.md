# Break report, round 1: AG7-IMPORTCASE (R1.35, import: a case opened by an import), PR #6424

Head attacked: ed6b01318d60399ee5e113d98475b4981e8a1f6d. **Verdict: Changes** (2 Major, 5 Minor, no Blocker).
Setup: the shared checkout moved while I worked. Its HEAD went to 44146163 (a PR-body commit), and another session left uncommitted edits to `case-import.ts`, `runtime.ts`, `rollback.sql` and the test. Because of that, every result below comes from a clean `git archive` of ed6b0131 in my scratchpad, served as isolated copy `brk_ag7` on :4752 (PLATFORM_IDENTITY=local; started and stopped in the same command; never :4400). On that copy `tests/check_ag7_importcase.ts` passed 13/13. The attacks ran as an in-process Runtime (as the row test does), over HTTP with simulated people (`x-actor`), and in SQL as `xr_app` with `app.firm_id` set.
Paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`. `M` = `prisma/migrations/20261212030000_cases__ag7_importcase/migration.sql`.

## Findings

**F1, Major: an import can store a value that can never be confirmed, and nothing can ever clear it.**
`writeProposals` (`api/src/case-import.ts:157-161`) only checks that the fact is in the release's `canonical_fields`. It does not check what `saveAnswer` will demand when the value is confirmed (`api/src/runtime.ts:483` → `saveAnswer`, `runtime.ts:833-845` and the 4000-character limit). The import is accepted with 200 and the value is stored as PROPOSED, but the confirm is always refused:
* a case-level fact sent for the principal (`case.visit_contact_address_in_canada`, subject `principal`): confirm 422 "This is asked once for the application, not for a person.";
* a fact asked in rows (`person.education_city`): confirm 422 "Name the row this answer belongs to";
* a value of 1,000,000 characters: confirm 400 "An answer is at most 4000 characters."
The value then stays PROPOSED for the life of the case. The guard (`M:69-77`) allows only PROPOSED → CONFIRMED. There is no reject route. The unique key (case, subject, fact) (`M:64`) blocks a corrected re-import. The rule that a proposal fills no form until confirmed holds, but the officer's Verify imported values list keeps an item that can never be resolved.
Reproduce: `runtime.createImportedCase(officer, opening, { batchId: BA, sourceName: "s", importedBy: "staff:x", values: [{ subject: "principal", fact: "person.education_city", value: "x" }] })` returns 200. Then `POST /api/runtime/cases/:id/imported-values/:v/confirm` as user-O returns 422, every time.

**F2, Major: replaying an idempotency key ignores the import part and silently returns a different case.**
`createImportedCase` (`runtime.ts:459`) hands `{ batchId }` to `createCase`. `createCase`'s replay check (`runtime.ts:325-336`) fingerprints only the opening body: it does not cover the batch, the values, or whether the case is DIRECT or IMPORT. Two cases show it:
* Key K is first used by a direct `createCase`. `createImportedCase` with the same body and K then returns 200 with the **DIRECT** case (`origin: "DIRECT"`, `created: false`) and 0 proposals. No refusal, so the import target believes it imported.
* Key K2 is first used by an import with batch BA. A replay of K2 with batch BA2 and a different value returns 200 `created: false` with the first case: the batch is still BA and the new values are dropped without a word.
Expected: 409 "already used for a different case request", the same as a changed body gets.

**F3, Minor: the database rules on `case_imported_value` leave gaps for xr_app.**
The comments at `M:11-14` and `M:68` say an officer confirms and "nothing else changes". As `xr_app` in firm A:
* a PROPOSED value can be set to CONFIRMED by SQL with `confirmed_by='nobody'` and a random `answer_id` (`update case_imported_value set state='CONFIRMED', confirmed_by='nobody', confirmed_at=now(), answer_id=gen_random_uuid() …` succeeds). `answer_id` has no key into `client_canonical_answer`, and the guard checks only the state change.
* `DELETE` works on any value, PROPOSED or CONFIRMED (no guard on delete).
* `INSERT` works into a DIRECT case, and with a `subject_id` that is not one of the case's people (`subject_id` has no key or check, `M:48`).
None of these is a path in the app code. The test calls the database the backstop (DW1), and these three holes are in that backstop.

**F4, Minor: "An imported value is never empty" lets empty-looking values through.**
The check at `case-import.ts:138` refuses only `undefined`, `null` and `""`. The values `"   "`, `{}` and `[]` are accepted as proposals. Confirming them returns 201, and each fills four form boxes on IMM 5257, SCH1, 5475 and 5476 (the IRCC application forms). The confirm step accepting them is old `saveAnswer` behaviour: a direct `PUT …/answers` with `{}` is also 200. The import's own rule is new, and it misses these.

**F5, Minor: confirming replaces a newer answer without warning.**
On an imported case the officer typed `OfficerTyped` (PUT 200). Confirming the import afterwards returned 201, and the current answer is now `Importedsurname`. The confirm reads the current answer id (`runtime.ts:482-483`), so the optimistic check never stops it. The officer is never told that the proposal differs from an answer already given.

**F6, Minor: the confirm runs as two writes outside one transaction.**
`saveAnswer` (`runtime.ts:483`), the second `currentOf()` read, and then `updateMany` (`runtime.ts:485`) run as separate statements, with no transaction around them. Six concurrent confirms held: one 201, five 409, one answer row, and `answer_id` pointed to it. Two risks remain:
* a failure between the writes leaves the answer saved and the value still PROPOSED, so a retry writes it again;
* if another writer saves the same fact in between, `currentOf()` can record that writer's answer as `answer_id`.

**F7, Minor: who imported is caller text, and the PR body describes a key that does not exist.**
* `importedBy` (`case-import.ts:134`) is free text, never checked against `by` or the actor. `<script>alert(1)</script>` was accepted and is shown as "by …" on every proposal.
* The PR body says the case is "keyed (firm_id, import_batch_id) into plat_import_batch (firm_id, id)". The migration has no such key: there is an insert-time trigger (`M:24-32`) and a comment that a key would be schema drift.

## What held
* **Cross-firm:**
  * The firm A officer reading or confirming firm B's case got 404 "No such case."
  * Firm B's value under a firm A case path, and another firm A case's value under this case's path, got 404 "No such imported value on this case."
  * user-S and user-Q on firm A's case got 404.
  * `xr_app` in firm A sees 0 of firm B's values, and inserting a row with firm B's firm_id fails row-level security.
  * Writing a case directly with firm B's batch is refused by `case_import_batch_of_firm`.
* **Roles:**
  * Client user-P got 403 on both the list and the confirm.
  * Configuration person user-A got 403.
  * No person, or an unknown name, got 401.
  * A read-only staff member (keys `agent/case:show` and `agent/case:view.all`, no `agent/case:edit`) has no case duty, and the confirm is refused 403.
* **Confirm twice:** 409. Six concurrent confirms gave exactly one success (see F6 for what is still open).
* **Before confirm, nothing leaks:** 0 rows in `client_canonical_answer`, and the value does not appear in `GET /cases/:id`, the client's questionnaire or the Agent view. After the confirm it fills the forms.
* **Origin and batch are fixed:** as `xr_app`, changing origin to DIRECT or the batch to another batch of the same firm is refused by `case_origin_fixed`. As `xr_app`, `value_json`, CONFIRMED → PROPOSED and re-confirming a confirmed value are all refused by the guard. A batch that is in use cannot be deleted (plat_import_batch's own guard; `xr_app` has no DELETE on it).
* **Bad ids:**
  * A malformed case id got 404 (an existing global response).
  * A malformed value id, an unknown value id, `%20` and an unknown case id all got 404 in words.
  * Upper-case UUIDs resolve to the same rows (harmless).
* **Bad inputs:** a malformed batch, an empty `sourceName`, 201 values, subject `spouse`, the same fact twice and a null import were all refused with 400 or 422, nothing written. Non-English values and source names (`Müller-Łukasz 王 محمد`, `старый.csv`) went through intact.
* **Rollback:** `rollback.sql` applied cleanly after `migration.sql` in one transaction (columns, functions and table gone), applied cleanly a second time, and `migration.sql` then re-applied cleanly. The whole transaction was rolled back afterwards.
