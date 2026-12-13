Breaker: Changes 938fcd10a825524803cb16109e0bc463f0ed2087

# AG17-OFFER (the LMIA file's job offer): break report

PR #6780, branch claude/runtime-ag17-offer-build. Only the API and the database were attacked; there is no screen. The harness is a copy of
`studio/tests/check_ag17_offer_generate.ts`: a scratch database on 127.0.0.1:54329, every migration, the Nest app with PF-4's guard,
the fake signing adapter and fake mail, and the suite's own fixtures plus extra ones. Port 4400 was never used. Cost: US$0, no network.

## Breaks

**Major 1: one offer sent several times at once makes several signature requests and emails.**
Steps: generate an offer on F1, then fire 6 `POST /api/runtime/cases/F1/job-offers/<offerId>/send` calls in parallel as user-R.
Actual: one 201 and five 409 ALREADY_SENT. Even so, the run made **4** `fo_signature_request` rows, **4** adapter envelopes and
**4** "Please sign" emails to the signatory. 3 SENT requests are not linked to any `corp_job_offer`. They stay live and can be signed,
and nothing cancels them.
Cause: `job-offer.ts:172` checks `this.sending.has(o.id)`, but `this.sending.add(o.id)` only runs at `:179`, after the awaits for
`employer()` and `files.get`. Every request in that window gets past the check. `sendForCompany` commits its own transaction and sends the email (`:181`).
The guarded `updateMany` at `:184` then only answers 409 to the losers and does not cancel their envelopes.
Expected: one request, one envelope and one email per offer, whatever the timing. For example, claim the offer in the database first
(`update … set sending … where signature_request_id is null`) before calling the adapter, or cancel the envelope and end the request
when `n.count !== 1`. A plain double-click in the browser is enough to trigger this.

**Major 2: anyone writing as the app can delete a sent offer; deleting the job deletes it too.**
Steps (as xr_app, `app.firm_id` = firm A): `delete from corp_job_offer where id = '<sent offer>'` deletes the row.
`delete from corp_job where case_id = '<file with a sent offer>'` also removes the sent offer, through `ON DELETE CASCADE`
(migration line 43).
Actual: the signature request is still live, but the file no longer records that an offer was sent, which template version it used or
the values it printed. The write-once trigger (migration line 62) is `BEFORE UPDATE` only.
Expected: "a sent offer never changes" should cover DELETE as well. Other write-once tables here guard it: `case_milestone_no_delete`,
`msg_*_write_once` and `fo_dup_merge_no_delete` all use BEFORE UPDATE OR DELETE. The foreign key to `corp_job` should then be RESTRICT
for a sent offer (or for any offer), not CASCADE.

**Minor 3: duty text can stop the send with the government-form refusal.**
Steps: set the file's `corp_job.duties` to "Maintain the /XFA forms and /Encrypt keys of the office", generate, then send.
Actual: generate answers 201 with a PDF. Send answers 422 GOVERNMENT_FORM: "Government forms are not sent for signature this way…".
The cause: the text PDF holds the duty words as raw bytes, and `checkPdf` (`any-document/service.ts:51`) scans the raw bytes for `/XFA`.
Words containing `/Encrypt` would give PDF_PROTECTED in the same way.
Expected: the offer's own PDF is not refused because of words the file holds. At least, the refusal should not claim it is a government form.

**Minor 4: in the PDF sent for signature, non-Latin text is printed as "?".**
Steps: duties = "Développeur logiciel — 開発者 — مطور برمجيات — Ünïcödé", generate, send.
Actual: the Word file is correct. The PDF reads `D\351veloppeur logiciel \227 ??? \227 ???? ??????? \227 \334n\357c\366d\351`,
and that PDF is the one sent and signed (send 201). The stand-in `docxTextPdf` causes this; the real converter is out of scope.
However, generate does not record any loss (`pdfFailure` null), and send accepts a PDF that differs from the Word file.
Expected: when characters cannot be printed, either no PDF is made (so the send is refused with NO_PDF), or the PDF is marked as lossy.

**Minor 5: the signatory picked is the oldest live one, even when that person has no email.**
Steps: company with two live SIGNATORY contacts, the older one with no email and the newer one with an email. Generate, then send.
Actual: 422 SIGNER_NO_EMAIL "First Sample has no email address". The offer also prints the older person as signatory. There is no way
to choose the other signatory (`job-offer.ts:83-84`).
Expected: prefer a signatory who has an email, or let the person choose. Otherwise the error should say that another signatory exists.

**Minor 6: the table does not link the offer to its template or its signature request.**
Steps (xr_app, firm A): `insert into corp_job_offer (case_id, template_id, template_version, …)` with firm B's template id and version 7
is accepted. `update corp_job_offer set signature_request_id = gen_random_uuid(), sent_by='staff:x', sent_at=now()` on an unsent offer
is also accepted, and the offer is then permanently "sent", tied to a request that does not exist.
Expected: foreign keys `(template_id, firm_id)` → `fo_retainer_template` and `(signature_request_id, firm_id)` → `fo_signature_request`.

**Minor 7: a job offer's request state and PDF skip the visibility check.**
`AnyDocuments.state` (`any-document/service.ts:183`) checks visibility only `if (d.prospectId)`. A job offer's request has no prospect,
so any holder of `agent/prospect:show` in the firm reads its state (signer, status, title with the case number), with no case check.
With `agent/document:show`, the same person also gets a download link for its PDF. Tested: the read-only role got 200 on the state and
200 on the download link. Today every role also holds `agent/case:show`, so nothing leaks yet. If case visibility is ever narrowed,
this path will not follow it.
Expected: a request with a company and no prospect goes through the case's own check.

**Nit 8:** a JSON array body on generate (`[]`) is read as `{}` and answers 201 (`job-offer.ts:142`). Other routes answer 422 for it.
**Nit 9:** `sendForCompany` accepts a contact whose `valid_from` is in the future (`any-document/service.ts:132` checks only
`valid_to`). Today it cannot be reached, because `employer()` filters on `validFrom`, but the method is public.

## What held
- Another firm's case: generate, send and list each answered 404. An offer id from another case of the same firm: 404.
  A template from another firm: 404. A CONSULTATION template: 422 NOT_A_JOB_OFFER_TEMPLATE. An inactive template: 422.
  No active template: 409 NO_TEMPLATE. An extra body field: 422.
- Roles: billing and read-only got 403 on send; no token got 401.
- A contact whose validity ended, or starts in the future: NO_SIGNATORY. A signatory with no email: SIGNER_NO_EMAIL. Nothing was sent in any of these cases.
- docxtemplater abuse at upload: a loop (`{#job.duties}`), raw XML (`{@…}`), change-delimiter (`{=<< >>=}`), nested sections and a
  retainer placeholder in a JOB_OFFER template were all refused with UNKNOWN_PLACEHOLDER. A new version naming `{fees.total}` was refused.
  An inverted section works harmlessly.
- Markup in duties (`</w:t>…<script>`) is escaped in the Word file and in the PDF. 3.6 MB of duties was generated in 0.6 s.
  "IMM 5476" in the duties is not refused.
- Database as xr_app: editing a sent offer is refused, and so is editing an unsent offer's values. Firm B sees 0 of firm A's rows;
  with no firm set the count is 0. Inserting into firm A as firm B, and changing `firm_id`, are refused by row-level security.
- `fo_retainer.kind = JOB_OFFER` is blocked by the CHECK `fo_retainer_kind_not_job_offer`. I read the constraint; the insert test was
  stopped by other NOT NULL columns. The retainer draft routes refuse JOB_OFFER through `DraftBody`'s KIND and `templateFor`'s kind check.
- Audit: no audit line or detail holds a printed value (wage, location, duties, signatory, injected text). The actions logged are
  `case.job_offer_generated`, `case.job_offer_sent` and `signing.request_sent`.
- Run: `npx tsx --tsconfig studio/api/tsconfig.json /tmp/claude-0/s/522009222187/scratchpad/atk.mts` (a scratch copy, not committed).
