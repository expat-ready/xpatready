Breaker: Approve 144c00e17067978f9f2176dbe5a123030c5928b7

# AG17-OFFER (the LMIA file's job offer): break report, round 3

PR #6780, branch claude/runtime-ag17-offer-build, head 144c00e170 (code at 349d10439b). Scope: the diff ce93a61979..349d10439b only
(round 2's fixes I4, I5, I6 and the three Minors). API and database only; there is no screen.
Harness: a scratch copy of the PR's `studio/tests/check_ag17_offer_generate.ts`, with the attacks added before its S block
(`/tmp/claude-0/s/522009222187/scratchpad/atk3.mts`, not committed). It uses a scratch database on 127.0.0.1:54329, every migration,
the Nest app with PF-4's guard, the fake signing adapter and fake mail. Attacks run through the API, and as `xr_app` (not superuser,
no RLS bypass) with or without `app.firm_id`. The suite's own 35 checks pass in the copy. Port 4400 was never used.
Cost: US$0, no network, no live AI.

## Round 2, re-run
| Round 2 | Re-run | Fixed? |
|---|---|---|
| Major 1: the demo reset fails once an offer is sent | The reset's own step, `withFirm(A, $transaction(tx.case.deleteMany({ workspaceId, firmId })))`, deleted 25 cases, 8 of them with sent offers. No error; 0 offers and 0 cases left. As xr_app (firm A), deleting a sent offer, or its job, is still refused ("a sent offer never changes") | Fixed |
| Major 2: the signer can differ from the printed signatory | (a) The older signatory gains an email after generate: the printed one still signs (the suite's own check). (b) First, printed alone, is ended and Second is added: 409 SIGNATORY_CHANGED, no request | Fixed |
| Minor 3: two offers share one request | As xr_app, linking a second offer to a request another offer holds is refused by `corp_job_offer_signature_request_id_key`. 8 unsent offers (null) live side by side; 0 duplicate groups | Fixed (see Nit 4) |
| Minor 4: a tab or CRLF blocks the send | Tab, CRLF, U+2028, U+00A0 and U+202F now make a PDF (201, `pdf: true`), printed as a space. U+200B and emoji are still refused, which is right | Fixed for whitespace. The message still names no character (Nit 3) |
| Minor 5: no re-apply after the rollback | The suite runs the rollback and then the migration again: it applies (`ADD VALUE IF NOT EXISTS`) | Fixed |
| Nit 6: orphan files from a losing send | Kept by design (PR body) | Answered |
| Nit 7: send without `agent/case:show` | The route now needs it. The four roles that hold case:edit and request-work (OWNER, ADMIN, CASE_MANAGER, CASE_OFFICER) all hold case:show, so no role lost the send. The guard requires every listed key, so the new key only narrows access. Read-only: 403 MISSING_PERMISSION | Fixed |
| Nit 8: signed offer on the person record | Out of this row (PR body, noted for the Lead) | Answered |

## Attacks on the diff

**Delete guard (`NOT EXISTS runtime_case`, `migration.sql:66`).** runtime_case has a forced firm wall (`pf12_firm`), and
corp_job_offer has the same one. So a session sees the case whenever it sees the offer.
- Firm B as xr_app: `delete from runtime_case` (A's case) → 0 rows. `delete from corp_job_offer` (A's offer) → 0 rows. Firm B sees 0 of A's cases.
- xr_app with no firm: deleting the case → 0 rows.
- Hide the case from firm A's own session, then delete the offer: `update runtime_case set firm_id/firm_key` → refused ("new row violates
  row-level security", and `case_firm_fixed`). The offer stays.
- Delete the case and insert it again in one transaction: the only way to clear the guard is the case's own delete, which is the intended path.
Held: I found no way to remove a sent offer while its case exists.

**`signer_person_id` and SIGNATORY_CHANGED (`job-offer.ts:181-186`).**
- Printed signatory's role changed SIGNATORY → HR: 409 SIGNATORY_CHANGED. Contact ended, then the same person added again as SIGNATORY: 201, and the printed person signs. Held.
- Printed signatory's email removed after generate: 422 SIGNER_NO_EMAIL (from `sendForCompany`). No request, no envelope, no email, and the offer stays unsent. Held.
  A blank email cannot be stored (`fo_person_email_check`).
- No signatory at generate, one added later: 422 NO_SIGNATORY. The printed "Signed for …" line had no name, so nobody signs. Held.
- After generate, set `signer_person_id` on an unsent offer as xr_app: refused ("only the send is written after the insert"). Held.
- Nit 1: the person moved between companies. The same person is a signatory at company Seven and at company Eight. After generate (printed
  "Signed for Sample Employer Seven: Both Sample"), the case client's `fo_company_id` is re-pointed to Eight. The company merge's
  ClientMergePort does this (`duplicates/merge/columns.ts:49`). Send: 201, a request for Eight, signed by that person.
  The PDF still names Seven. The check compares the person only, not the company (`job-offer.ts:183`). This is reachable only through a merge, where both rows are one company.
- Nit 2: the printed signatory is renamed after generate ("Before Sample" → "After Renamed"). Send: 201, by the same person, while the PDF says "Before Sample". Same person, so this is not the Major 2 case.
- `signer_person_id` has no foreign key. As xr_app (firm A), an insert naming firm B's person is accepted. A send on that row
  would be 409, because the check filters by the firm. No harm; noted only.

**Unique key.** It held (above). Nit 4: as xr_app, an unsent offer can still be linked to a request that no offer holds. My test used a request made with
`sendForCompany` for the same company. The database does not say that the request is a job offer's. This is a hand-written SQL path only; the app never does it.

**The unprintable check on wrapped lines (`client-copy-template.ts:136-141`).**
- Long word (150 characters) plus a tab: cut at 92 characters, and every character is printed. Whitespace only: prints "Duties:", no refusal. Held.
- **Minor 1: a plain line feed in the duties prints the two lines as one word in the signed PDF.** Steps: duties `"Supervise staff\nPrepare payroll"`
  (a newline from a text box), then generate. The Word file has `staff</w:t>…<w:br/>…<w:t>Prepare`, a line break. The PDF reads
  **"Duties: Supervise staffPrepare payroll"**. `docxParagraphs` (`client-copy-template.ts:57`) joins a paragraph's runs with "" and ignores `<w:br/>`.
  CRLF prints "staff Prepare", because `\r` stays in the text and `wrap` makes it a space. So the plain LF case is the one that breaks.
  Expected: a line break prints as a new line, or at least a space. This was there before this diff; round 2 tested LF only for "no refusal" and missed it.
  Severity Minor: no character is lost and the signer is right, but the signed text is not the Word file's. No API writes `corp_job` yet (CS-98b is open).
- Nit 3: whitespace that has no width now prints as a visible space. With U+FEFF inside a word ("Super﻿vise"), Word shows "Supervise" and the PDF shows
  "Super vise". `wrap` splits on JS `\s`, which includes U+FEFF; round 2 refused this character. U+200B is still refused with the generic message,
  and generate still answers 201 `pdf: false` with no reason.
- Nit 5 (before this diff): duties with a control character (U+0007, or U+000B/U+000C) make generate answer **500**, with no audit line.
  No route writes duties today.

**The send route's extra `agent/case:show`.** Covered in the table (Nit 7). Held.

## What held
- The demo reset's real Prisma delete, and as xr_app, with sent offers present. A direct delete of a sent offer or of its job is refused. Another
  firm, or no firm, sees and deletes nothing. A case cannot be moved out of the session's sight.
- The send goes only to the printed person, and only while that person is a live SIGNATORY with an email; otherwise 409 or 422, and nothing is sent.
  `signer_person_id` is write-once.
- One request per offer. The two-process race in the PR's suite: one sent, one 409, one request, one email.
- Route keys: all keys are required; no seeded role lost the send; read-only gets 403.
- The PR's suite in the copy: 35 passed, 0 failed (the R2 rollback and re-apply included).
