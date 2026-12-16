# Break report, round 2: AG7-IMPORTCASE (R1.35, import: a case opened by an import), PR #6424

Head attacked: fb33869fcb41fe8257168ce0dabaef80ddb222c3. **Verdict: Changes** (1 Major, 2 Minor, no Blocker).
Setup: a clean `git archive fb33869fcb` in my scratchpad, served as isolated copy `brk2_ag7` on :4754 (PLATFORM_IDENTITY=local; started and stopped in the same command each time; never :4400). On that copy `tests/check_ag7_importcase.ts` passed 19/19. The attacks ran as an in-process Runtime, as the row test does, plus HTTP with `x-actor` and a second psql session for the lock race.
Paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

## Round 1 findings, re-tested
| r1 | Result on fb33869fcb |
|---|---|
| F1 (a value no confirm can save) | **Fixed for the cases I raised.** A case fact sent for the principal, a fact asked in rows, 1,000,000 characters and an 11-deep value are each refused 422, nothing written. A 3,998-character string (JSON length 4,000) is accepted, and 3,999 is refused, the same limit saveAnswer uses. A valid case fact sent as `case` and a non-English principal value are both accepted and both confirm. **The same harm can still happen after the import: see N1.** |
| F2 (a reused key ignored the import) | **Fixed.** Direct first, then import with the same key: 409. Import first, then the other batch: 409. Import key reused for a direct opening: 409. An identical replay still returns the first case (`created: false`, same id). A replay that differs only in `importedBy` or spacing in `sourceName` also returns it, which is harmless. |
| F3 (database gaps for xr_app) | Not changed. **I agree with the deferral** to AG7-IMPORTCASE-HARDEN. No path in the app reaches these gaps, the firm walls hold, and the new confirm writes `answer_id` only from inside the answer's own transaction. |
| F4 (blank-looking values) | **Fixed.** Refused 400: `"   "`, `{}`, `[]`, `[""]`, `{a:"  "}`, `[[]]`, NBSP, BOM and tab. A zero-width space is refused 422 as a control character. Still accepted, correctly: `0`, `false`, `{a:false}`. |
| F5 (confirm replaced a newer answer) | **Fixed.** The list shows `current`. Each of these confirms got 409 and left the proposal PROPOSED and the typed answer in place: `expectedId: null` while an answer exists, a random UUID, another subject's answer id, a superseded id of the same fact, and the right id in upper case. In the upper-case case the 409 body gives the id in canonical form, so the officer can recover. Each of these got 400: `""`, a missing key, no body (also over HTTP), an extra key `value` (strict object) and an array body. |
| F6 (confirm not atomic) | **Fixed.** Confirm raced against a normal save, both sending `expectedId: null`, over 15 rounds (one round in three the client saved, otherwise the officer): every round had exactly one 200 and one 409. When the confirm won, the proposal names the answer holding the imported value. When it lost, the proposal stayed PROPOSED. Six confirms at once, ×5: `200,409×5` each time, 1 answer, linked. Lock race: a second psql session held the proposal row `FOR UPDATE` and confirmed it while the app's confirm was inside its transaction. The app got 409 "confirmed by someone else at the same moment", and **0 answers were written**: the `inTx` refusal rolls the answer back. |
| F7 (`importedBy` free text; PR body wording) | **Partly fixed.** Markup, a leading `-`, non-ASCII and more than 80 characters are refused 400, and the PR body wording is corrected. The rest is still open: see N2. |

## New findings

**N1, Major: a case-level proposal can no longer be confirmed once the case starts its next stage. It stays PROPOSED for good, and the app's words tell the officer to retry.**
`writeProposals` stores a `case` value on the opening stage's application subject (`api/src/case-import.ts:67`). After "Start next stage", that subject belongs to an ended stage. The participants filter drops it (`api/src/runtime.ts:115`), and `subjectFor` answers 409 "This case moved to its next stage while you answered … Read the case again; nothing was saved." (`runtime.ts:280`). This happens on every confirm, whatever `expectedId` is sent, including the `current` id from the 409 body. Meanwhile the list shows the item with `person: null` and `current: null` (`runtime.ts:467-476`). There is no reject or dismiss, and the guard allows only PROPOSED → CONFIRMED. The result is the problem round 1 named and the builder's own rule (`case-import.ts:50-56`) forbids: "a proposal only ever moves to CONFIRMED, so one that cannot be confirmed would wait for good". Here it comes from a state change after the import rather than at the import. Person-level proposals were not affected: `person.family_name` confirmed with 200 after the move and filled the next stage's forms.
Reproduce (configured checkpoint, Sample route "Study, then work"):
1. `createImportedCase(officer, { combinationId: <sp.outside>, … }, { batchId: BA, sourceName: "s", importedBy: "staff:x", values: [{ subject: "case", fact: "case.representative_form_action", value: "Stage one value" }] })` returns 200.
2. `POST /api/runtime/cases/:id/stages/next` as user-O with `{ from_stage, stage_version, key_details: { "person.uci": "12345678", "stage.permit_valid_until": "2027-06-30" }, reason: "…" }` returns 201.
3. `confirmImportedValue(officer, id, v, { expectedId: null })` returns 409. A retry with the 409's `current` also returns 409.
4. `select state from case_imported_value` shows PROPOSED.
Possible directions (the builder's choice): refuse "Start next stage" while case-level proposals wait; or end or dismiss them with the stage, in words, with AG-7-117 §6's Dismissed state (already the AG7-IMPORTCASE-HARDEN question); or at least say on the item that its application has ended, so the 409 does not invite a retry.

**N2, Minor (left over from r1 F7): `importedBy` is still caller text, never tied to the actor or `by`.**
`case-import.ts:29` checks only the shape. `importedBy: "staff:someone-else"` and `"user-O"` are both accepted on an import made by user-O, and the proposal line then reads "by staff:someone-else". Meanwhile the audit line uses `by` (`runtime.ts:461`), so the two records can name different people for the same import. No HTTP route reaches `createImportedCase` today (only AG18-CASE's import target will), which keeps this Minor. Possible direction: drop the field and write `by`, or refuse an `importedBy` that is not `by`.

**N3, Minor (from reading the code, not reproduced): "Uses a representative" is refused at the import even where saveAnswer would accept it.**
`case-import.ts:80` refuses `case.uses_representative` every time. saveAnswer refuses it only while the case has a LEAD_REPRESENTATIVE (`runtime.ts:839`). On a case with no representative of record, a correct imported value is therefore refused with a 422 that blames "the case team". I could not reproduce it: both Sample firms gave every opening a lead representative, even with none in the body (count 1). The rule's comment also differs from saveAnswer's actual rule. Possible direction: make the import rule match saveAnswer's, or note in the comment that it deliberately goes further.

## What held
* **Other saveAnswer callers** (`inTx` is optional, `runtime.ts:899`):
  * An officer PUT returned 200.
  * A stale officer PUT returned 409.
  * The client's PUT with the current id returned 200.
  * The races above include plain PUTs from both the client and the officer. Each PUT that lost got the existing 409 wording, and each PUT that won saved as before.
* **Fingerprint:** a direct request's fingerprint is unchanged (`runtime.ts:327`). A direct replay with the same key still returns `created: false`.
* **Idempotent import retry:** an identical retry returns the same case and writes no second set of proposals.
* **Values whose answer was removed:** there is no route to remove a single answer ("leave it unanswered"), and row facts are refused at the import, so I found no path that leaves a dangling `answer_id`. When an officer edits after a confirm, the list shows the new `current` while `answer_id` keeps the confirmed one, which is a correct history.
* **Non-English values** went through the import and the confirm intact, and filled IMM 5257, SCH1, 5475 and 5476 (the IRCC application forms).
* **Rollback:** the row test's rollback line passed. I did not re-apply it by hand this round (round 1 did, and the file only gained BEGIN/COMMIT and its `_prisma_migrations` delete).
