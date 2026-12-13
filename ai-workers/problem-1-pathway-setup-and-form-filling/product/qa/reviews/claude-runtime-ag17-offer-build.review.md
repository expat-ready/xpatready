Reviewer: Changes 938fcd10a825524803cb16109e0bc463f0ed2087

# Review: AG17-OFFER build (PR #6780), round 1

3 Important, 2 Nit, 0 Pre-existing

Round 1, the whole diff at its head commit (`git diff origin/main...938fcd10a8`), under root `REVIEW.md`. This is a **risky PR** (§5: a schema change, a migration and a new permission-keyed route), so every Important must be fixed, or resolved with a one-line reason, before Approve.
No screen, so there is no walk and no journey score: the row is API only, and its buttons ride AG17-12.

What I ran (Postgres 127.0.0.1:54329, never :4400, US$0):
* `tests/check_ag17_offer_generate.ts`: **20 passed, 0 failed**.
* `tests/check_fo6d_any_document.ts`: **42 passed, 0 failed**. `send` behaves as before the `dispatch()` refactor. Its audit `detail` only gains `companyId` when one is set, so a prospect send writes the same line as before.
* A scratch copy of the row's test, kept outside the repository, with six parallel `POST …/job-offers/:offerId/send` calls on one new offer. Output:
  `RACE all 409:ALREADY_SENT ×5, 201` → `requests added 2, adapter sends 2`. The offer was sent to the provider **twice**: two live OTHER requests and two please-sign emails. One of the two requests is attached to no offer, and its caller got a 409. This proves I1 and I2.

What holds up:
* **Firms are kept apart on every read.** `caseOf` checks the case by `firm_key` and then by firm id; the company, contact, job, template and offer reads are all filtered by `firmId`. The FK `(case_id, firm_id) → corp_job` means an offer can only point at a job in its own firm.
* **Route keys:** list needs `agent/case:show`; generate needs `agent/case:edit`; send needs both `agent/case:edit` and `agent/portal:request-work` (the guard requires every key named).
* **The migration** is additive. It has the PF-12 (firm wall) forced RLS, the firm-first gate and `corp_firm_fixed`. The write-once trigger compares OLD and NEW only. The `fo_retainer` check compares as text, so it does not use the new enum value in the same transaction. `rollback.sql` drops what the migration added.
* **Audit lines carry ids and codes only:** `pdfFailure` is a `PdfFailure` code, and summaries carry only the case number. No immigration value is invented: the starter template is labelled Sample, and the occupation comes from the reference list or the stored code.
* **422 and 409 words:** `NO_SIGNATORY` reuses the retainer path's words. `NO_JOB_DETAILS` names every field. 409 is used for `ALREADY_SENT`, `NO_PDF`, `NO_TEMPLATE` and the missing-file cases.

## Important

**I1. Two concurrent sends can both send: the in-process guard is set too late.** Bug class: race / check-then-act.
`api/src/case-delivery/corporate/job-offer.ts:172` checks `this.sending.has(o.id)`, but `this.sending.add(o.id)` only happens at `:179`. Between the two lines are two awaits: `this.employer(c)` at `:174` and `this.files.get` at `:177`.
* **What goes wrong:** a double click, or two staff pressing Send, means both requests pass `:172` before either reaches `:179`. Both then call `sendForCompany`, which creates two provider envelopes, two `fo_signature_request` rows and two emails asking the signatory to sign. The conditional `updateMany` at `:183` only catches the loser after everything has gone out. My scratch run above shows this: 2 adapter sends for 1 offer.
* **Fix:** claim the offer synchronously in the same tick as the check: `if (o.signatureRequestId || this.sending.has(o.id)) conflict(...); this.sending.add(o.id);`. Then wrap everything from `:173` to the end in the `try/finally`. Add a failing-first test to `check_ag17_offer_generate.ts` (D4): N parallel sends give exactly one adapter send and one request, and the rest get 409 `ALREADY_SENT`. I2 is the database-side fix.

**I2. The offer is marked as sent outside the send's transaction, so if that step fails the request stays live and nothing cancels it.** Bug class: non-atomic external side effect.
`job-offer.ts:181-187`: `sendForCompany` (through `dispatch()`, `signing/any-document/service.ts:143-176`) commits its rows and emails the signatory before `job-offer.ts:182` opens a separate transaction to write `signature_request_id` on the offer.
* **What goes wrong:** that second transaction can fail. Causes include `n.count !== 1` (I1's loser, or a second process, which P-562 does not rule out on a restart overlap), a database error, the write-once trigger, or the audit insert. In every case the caller gets a 409 or 500, but the envelope, the request and the email are already out, and nothing cancels them.
* **Knock-on:** the offer still reads "not sent", so the next press of Send sends a third request. This is a stale read: the offer was read at `:171` and acted on after another request had changed it (A622).
* **Fix:** let `dispatch()` take an optional `inTx(tx, requestId)` hook and run it inside its own transaction (`any-document/service.ts:156-167`). `sendForCompany` passes the `corp_job_offer` conditional update and the `case.job_offer_sent` audit line through it, and throws when `count !== 1`. The existing catch at `:168-170` then cancels the provider envelope, and the emails at `:174` are never sent. `send` passes no hook, so its behaviour stays the same. Test it with a forced failure in the hook (for example, an offer already sent): no request is committed, the adapter records one `cancel`, and no mail is sent.

**I3. A signing request with no prospect skips the visibility check on the any-document read and download routes.** Bug class: missing auth check.
`signing/any-document/service.ts:183`: `if (d.prospectId) await this.prospect(ctx, d.prospectId);` When the prospect is null, no visibility check runs at all.
* **Why it matters now:** before this PR every OTHER request had a prospect (`send` always sets one). `sendForCompany` is the first path that writes `prospect_id` null, which makes this branch reachable.
* **What goes wrong:** `GET /api/front-office/signature-requests/:id` (`agent/prospect:show`, `routes.ts:53`) returns the state, including signer names. `POST …/download-link` plus `GET signing-files/:token` (`agent/document:show`, `routes.ts:57-65`; through `fileKey` → `state` and `assertKeyVisible` → `state`, `service.ts:210-223`) hand out the job offer PDF itself, which shows the wage, location and signatory. Any staff member with those keys gets these for a job-offer request, even when their prospect scope is own-only (`OwnOrAll("agent/prospect")`) and they have no `agent/case:show`.
* **Inconsistency:** the same codebase already treats a prospect-less item as seen-by-all only (`person-documents.ts:33`, `vis.seesAll || (!!id && …)`).
* The request id is a uuid that only the case route lists, so exploiting this means learning an id. The rule is still broken, and the PR is in the permissions class.
* **Fix:** in `state()`, when `d.prospectId` is null, refuse with the same 404 unless the person holds `agent/case:show`. Better, record the job-offer link and check case read; at minimum require `(await visibilityOf(this.db, ctx)).seesAll`, as `person-documents.ts` does. Add a pass and a fail to the test: an own-scope staff member without `agent/case:show` gets 404 on the state and the download link of a sent job offer, and R gets 200.

## Nit

**N1. Rollback leaves JOB_OFFER templates in place that the old app cannot read.** Bug class: incomplete rollback. `prisma/migrations/20261213140000_shared__ag17_offer/rollback.sql:3`.
The start-up Sample seed (`sample-seed.ts:41`) adds "LMIA job offer, Sample" to `sample-firm` on every start. After a rollback, that row still holds `kind = 'JOB_OFFER'`. The old Prisma client throws on an enum value it does not know, so `GET /api/front-office/retainer-templates` breaks for that firm until someone deletes the row by hand, as the comment says.
Fix: put the delete in the script, as the firm-aware statement (`DELETE FROM fo_retainer_template WHERE kind::text = 'JOB_OFFER'`, run as a role that bypasses the wall). Or at least name the exact command in the comment.

**N2. `isHttp` is exported but never used.** Bug class: dead code. `api/src/case-delivery/corporate/job-offer.ts:241`: nothing in `api/src` or `tests` imports it. Fix: remove it, and the `HttpException` import with it.

## Done-when lines against the test

| Line | Proved? |
|---|---|
| D1 unknown placeholder refused at upload, named | Yes: a pass, plus fails for `{job.salary}` and for cross-kind placeholders. |
| D2 one document with the wage, hours and location | Yes: checked against the Word text, the hashes, and an audit line holding ids only. |
| D3 no job details gives a 422 naming the fields | Yes. |
| D4 one request to the signatory, none without one | **Sequential only.** "One request" is not proved under concurrency (I1 and I2). Add the parallel-send and forced-failure cases. |
| D5 another firm's file gives a 404 | Yes: generate, send, list, and a malformed id. |
| D6 `agent/case:edit` needed to generate | Yes: read-only gets 403 and R gets 201. The test proves "a key is needed" through the READ_ONLY role, not this key in particular, which is acceptable. |
| M (migration) and S (Sample seed) | Yes. The rollback is checked by reading it, not by running it (see N1). |

## Questions (left-out work, P-582)
* `corp_job_offer.signature_request_id` is a plain uuid with no FK, and nothing writes the signed or declined outcome back onto the offer. Status is only reachable through the any-document routes, and I3 is about those routes. If the file screen needs a "signed" state on the offer, that needs a row (the Lead decides).
* `ON DELETE CASCADE` from `corp_job` removes offers that were already sent, along with the job. Nothing in `api/src` deletes `corp_job` today, so this is not a finding. Name it if a later row adds a job reset.

Reviewer: Changes 938fcd10a825524803cb16109e0bc463f0ed2087
