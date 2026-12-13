Breaker: Changes ce93a6197916eb0f902d0285898ff481bfbdb548

# AG17-OFFER (the LMIA file's job offer): break report, round 2

PR #6780, branch claude/runtime-ag17-offer-build, head ce93a61979 (fixes in 54096ce99e). API and database only; there is no screen.
Harness: a scratch copy of `studio/tests/check_ag17_offer_generate.ts` plus attacks (`/tmp/claude-0/s/522009222187/scratchpad/atk2.mts`,
not committed). It uses a scratch database on 127.0.0.1:54329, every migration, the Nest app with PF-4's guard, the fake signing adapter
and fake mail. A **second Nest app** on the same database stands in for a second process. The suite's own 29 checks pass in the copy.
Port 4400 was never used. Cost: US$0, no network, no live AI. `tests/check_as2c_client_copy.ts` (the other user of `textPdf`): 39/0.

## Round 1, re-run
| Round 1 | Re-run | Fixed? |
|---|---|---|
| M1 parallel sends | 10 sends at once in one process: one 201, nine 409; one request, one envelope, one email. 4+4 sends across two apps, 4 rounds: one 201 each time; one request, one email; the losing process's envelope cancelled (2 made, 1 cancelled); no live unlinked request | Fixed |
| M2 delete a sent offer / its job | As xr_app: the sent offer, its job and its case are each refused ("a sent offer never changes"); an unsent offer still deletes | Fixed, but see Major 1 |
| m3 "/XFA", "/Encrypt" in duties | Also "/NeedsRendering", "/AcroForm /UR3", "/FlateDecode stream", a URL and "2027/03/01": none appears raw in the PDF; `textPdfLines` reads them back exactly; send 201 | Fixed |
| m4 non-Latin duties | "Développeur — 開発者": the Word file is kept, there is no PDF, send 409 NO_PDF, nothing sent. Curly quotes, "—", "œ", "€" and the no-break space still print | Fixed (see Minor 4) |
| m5 the oldest signatory has no email | The newer signatory, who has an email, is printed and signs | Fixed at generate (see Major 2) |
| m6 cross-firm template, fake request id | Both refused by the new keys (as xr_app) | Fixed (see Minor 3) |
| m7 a prospect-less request without `agent/case:show` | `state()` and the file answer 404 | Fixed |
| n8 an array body | `[]` 422; `5`, `"x"`, `null` 400 from the body parser; `{"templateId":null}` 422 | Fixed |
| n9 a future `valid_from` | SIGNER_NOT_ON_COMPANY | Fixed |

## Breaks

**Major 1: once one job offer has been sent, the demo reset fails, because the new DELETE guard refuses the case cascade.**
Steps: send an offer on a Sample-firm LMIA file. Then run the demo reset's own delete, `withFirm(A, tx.case.deleteMany({ where: { workspaceId,
firmId } }))` (`api/src/demo.ts:672`, called from `wipe()` at `:593` with no catch). As xr_app, `delete from runtime_case where id = <file>`
does the same.
Actual: `P0001 corp_job_offer: a sent offer never changes`. The cascade runtime_case → corp_job → corp_job_offer reaches the trigger
(`migration.sql:60`, now `BEFORE UPDATE OR DELETE` at `:68`). The transaction rolls back and the reset stops with a 500. Every reset after that fails too,
until someone deletes the row by hand. The Sample firm is seeded with "LMIA job offer, Sample" (`sample-seed.ts:41`) so that this flow
gets walked in the demo.
Expected: the case's own delete still works. The fix the round 1 report pointed to already handles this: `case_milestone_refuse_change` (CS-DL3 migration, line 63)
lets a DELETE through when `NOT EXISTS (runtime_case where id = OLD.case_id)`, "as the demo reset deletes cases". A direct delete of
a sent offer, or of its job alone, stays refused.

**Major 2: the person who signs can differ from the signatory printed in the offer.**
`send()` picks the signatory again at send time (`job-offer.ts:179`, `employer()` `:86`). It never compares that person with the one printed at generate.
(a) Company with Older (2020, no email) and Newer (2021, email). Generate: the offer prints "Signed for Sample Employer Drift: Newer Sample".
Add an email to Older, then send. Actual: 201, and the signer is **Older**. The signed PDF still says "Newer Sample".
(b) Generate with First as the only signatory. End First's contact and add Second. Send. Actual: 201 to Second; the PDF names First.
Case (a) comes from round 2's new rule ("oldest with an email"). Case (b) existed in round 1, and I missed it.
Expected: the offer records the signatory's person id when it is generated, and send goes to that person. If that person is no longer a live
signatory with an email, send answers 409 (for example SIGNATORY_CHANGED: "generate again"). No document is signed by someone it does not name.

**Minor 3: an unsent offer can be linked to any existing request of the firm, and two offers can then share one request.**
Steps (xr_app, firm A): `update corp_job_offer set signature_request_id = '<another offer's request>', sent_by = 'staff:x', sent_at = now()
where id = '<unsent offer>'`. Actual: accepted. `select signature_request_id, count(*) … having count(*) > 1` returns that request with 2.
A RETAINER request id would also be accepted. Expected: `UNIQUE (signature_request_id)` on corp_job_offer. The new key (`migration.sql:47`)
only proves that the request exists. Also: an `insert` with `template_version = 99` on a template at version 1 is accepted (Nit: the key is to the
template, not to a version).

**Minor 4: whitespace that prints fine still blocks the send; the refusal never names the character.**
Steps: set duties to `"Duty one\tDuty two"` (a tab, as pasted from Word), or `"Line one\r\nLine two"` (CRLF). Generate, then send.
Actual: `pdf: false`, and send answers 409 NO_PDF. `refuseUnprintable` (`client-copy-template.ts:139`) tests each line before `wrap()`,
and `wrap()` would have turned the tab or CR into a space. A plain "\n" passes (docxtemplater makes it `<w:br/>`). U+202F (the French thousands space), U+200B (a zero-width space from a web paste) and an emoji are also
refused. Refusing those is correct, but the message ("Fix the job details' text or the template") does not say which character.
The generate answer is 201 with `pdf: false` and no reason; only the audit line says FAILED.
Expected: whitespace counts as a space before the check. The refusal names the character, or at least the field.

**Minor 5: the rollback says a later deploy applies the migration again, but it cannot.**
Steps: apply the migration, then `psql -1 -f rollback.sql` (works: table and JOB_OFFER templates gone), then apply `migration.sql` again.
Actual: `migration.sql:16: ERROR: enum label "JOB_OFFER" already exists`. The rollback's own words say the opposite (`rollback.sql:2`) and
also say the value stays (`:2-3`). Expected: `ADD VALUE IF NOT EXISTS 'JOB_OFFER'`, or rollback words that say a re-deploy needs a hand step.

**Nit 6:** each send that loses (to another process, or because the transaction timed out) leaves its stored files under `signing/documents/<id>/`
on disk, with no row pointing to them (`any-document/service.ts:148` stores before the transaction). Measured: +2 orphan files for each
cross-process loser and for the 6 s hook below.
**Nit 7:** `sendForCompany` called with a context without `agent/case:show` commits the send and sends the email, then answers 404 from
`this.state()` (`service.ts:178`). Measured: one request and one email, answer 404. No seeded role has case:edit and request-work without case:show, so the route cannot reach this today.
**Nit 8:** a signed job offer is listed on the signatory's person record (`person-documents.ts`) to any `seesAll` viewer, with no case check.
The list shows the title, which includes the case number, and the hashes. The download link still goes through `state()`'s check.

## What held
- `inTx`: a hook that throws rolls back the whole send. A hook slower than Prisma's 5 s transaction limit also rolls back: no request, no document
  row, no email, and the envelope cancelled. The losing process's guarded update finds no row, and nothing it made stays live.
- New keys: deleting a JOB_OFFER template under any offer is refused (RESTRICT). Deleting a signature request is refused (FO-6's own no-delete,
  and now the key). Another firm's template, or a request id that does not exist, is refused.
- `textPdf` "/" as `\057`: the client copy's suite (AS-2c, 39/0, including the DocumentPdfPort contract) still passes. `textPdfLines`
  decodes the escape. No other module imports this `textPdf` (client-money has its own).
- Rollback: run in one transaction, it drops the table, then deletes the JOB_OFFER templates, and clears its own row.
- Body shapes, roles and firm walls as in round 1. The audit lines still hold ids and codes only.
