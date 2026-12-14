migration: runtime: AG17-OFFER — the LMIA file's job offer from a firm template, sent for signature (GJ7)

## What and why
Row AG17-OFFER (golden journey GJ7, a Must; AG-17-81; P-954, P-967), built on Lead 5's answers on #6760 (the questions record):
* A firm template of the new kind **JOB_OFFER** beside RETAINER and CONSULTATION: the same upload, placeholder check and versioning (`fo_retainer_template`). Its placeholders are `job.title`, `job.occupation`, `job.wage_hourly`, `job.hours_weekly`, `job.location`, `job.duties`, `job.start`, `job.duration_months`, `employer.name`, `employer.signatory` and `firm.name`. A JOB_OFFER template knows only these, and a retainer never knows them.
* `job.title` prints the occupation's label from `corp_rule_reference_list`, as `job.occupation` does, and says so on the placeholder list (ruling 1). When the list has no label, it prints the stored occupation code.
* **Generate job offer:** `POST /api/runtime/cases/:id/job-offers`, key `agent/case:edit`. It fills the firm's active JOB_OFFER template (or the one named) from the file's `corp_job`, its location and the employer, renders it through the retainer module's docx worker and converts it with DocumentPdfPort. It stores the Word file, the PDF and the printed values in the new table `corp_job_offer` (ruling 2).
* A file with no job details answers 422 `NO_JOB_DETAILS`, naming every missing field.
* **Send for signature:** `POST …/job-offers/:offerId/send`, keys `agent/case:edit` and `agent/portal:request-work`. It sends the offer's PDF to the company's live SIGNATORY contact through the any-document path, using the new `AnyDocuments.sendForCompany` beside `send` (ruling 3). The same checks and rows apply, with no prospect.
* No signatory answers 422 `NO_SIGNATORY` with the existing message ("This company has no signatory contact. Pick who signs from its contacts."). Nothing is sent.
* No PDF answers 409 `NO_PDF`. A second send answers 409 `ALREADY_SENT`.
* `send`'s own behaviour is unchanged: `check_fo6d_any_document.ts` passes 42 of 42.
* **Seed:** one Sample starter, "LMIA job offer, Sample", for the demo firm `sample-firm`. It runs in the start-up Sample seed, once. The wording is Sample and not legal advice (Unconfirmed: no counsel).
* The check that the offer matches the job (wage, hours, location) belongs to CS-98c (AG-17-32) and is not repeated here. The two buttons ride AG17-12's action bar (screens lane); this PR is API only.

**Migration (for the Lead's read before Ready, P-600, P-601):** `prisma/migrations/20261214200000_shared__ag17_offer`, its own folder. Re-stamped on the tech lead's word each time main moved past it: 20261213140000, 20261213150000, 20261213150300, 20261214095000 and now 20261214200000 (Lead 2, 15 Dec 01:56 IST, comment 7712824906: after main's newest 20261214101500 and the in-flight 20261214170000 (#7058), 20261214180000 (#7032) and 20261214190000 (#6891)). The migration body is byte-identical through every re-stamp since 20261213150000 (the first re-stamp, 349d1043, came with the round-2 fixes to the body); `rollback.sql` names the current folder; `migration-slots.py check origin/main..HEAD` passes.
* `ALTER TYPE "FoRetainerKind" ADD VALUE IF NOT EXISTS 'JOB_OFFER'` (IF NOT EXISTS so a re-apply after the rollback runs).
* The new table `corp_job_offer`:
  * keyed to `corp_job` by (case_id, firm_id), so it can never name another firm's file;
  * checks: the hash shapes, the PDF's key and hash together, the send's three columns together;
  * keyed to its template by (firm_id, template_id) → `fo_retainer_template` and to its request by (firm_id, signature_request_id) → `fo_signature_request`, both RESTRICT (round 1, break m6);
  * `signer_person_id`: the signatory printed at generate, the person the send goes to (round 2);
  * a unique key on `signature_request_id`: one offer per request (round 2);
  * a write-once trigger, BEFORE UPDATE OR DELETE: only the send's columns are set, once; a sent offer never changes and is never deleted, by itself or through its job's cascade; an unsent offer may be deleted (round 1, break M2). Once its case row is gone (the case's own delete, as the demo reset), the cascade takes the offer, as `case_milestone_refuse_change` does (round 2);
  * PF-12's forced wall, the firm-first gate, and CS-98a's `corp_firm_fixed`.
* A check on `fo_retainer`, `kind::text <> 'JOB_OFFER'`: a retainer is never a job offer, because `fo_retainer.kind` shares the enum.
* `rollback.sql`: drops the table, the function and the check, deletes the JOB_OFFER templates (round 1, review N1) and the migration's row; an enum value cannot be dropped, so it stays unused.
* Read first, not additive-only: it adds a function, triggers and a check.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md for AG17-OFFER, "job offer", "offer letter" and JOB_OFFER; the open PRs (title, branch, body); remote branches; main's api/src, prisma/schema and web/src; qa/BUGS.md. Found #6760 only, this row's own questions record (Lead 5: "that build PR is the row's one product PR").

## Done when (the row's own column, word for word)
`tests/check_ag17_offer_generate.ts`, each with a pass and a fail: a JOB_OFFER template with an unknown placeholder is refused at upload, named; generating on a file with job details stores one document whose text holds the wage, hours and location; a file with no job details → 422 naming the missing fields; Send for signature creates one signature request to the company's signatory, and none when the company has no signatory (the existing "no signatory" message); another firm's file → 404; `agent/case:edit` needed to generate. Stop after 3 tries.

**PASS/FAIL: `tests/check_ag17_offer_generate.ts` 35 passed, 0 failed** (Done-when lines D1-D6, each with its passes and fails, plus the migration M, the seed S, 9 checks R1 for round 1's review and break and 6 checks R2 for round 2's).

| Done-when line | pass | fail |
|---|---|---|
| D1 unknown placeholder refused at upload, named | a JOB_OFFER template with the job placeholders is accepted | `{job.salary}` refused 422, named, nothing stored; also `{job.wage_hourly}` in a retainer and `{fees.total}` in a job offer are refused |
| D2 one document with the wage, hours and location | one offer whose Word text holds "CAD 31.25", "37.5 hours a week" and "Head office, 1 Sample Street, XX"; PDF, hashes and an ids-only audit line | a retainer template named → 422, no second document |
| D3 no job details → 422 naming the fields | the file with a job lists no missing job field | 422 `NO_JOB_DETAILS`, every job field named, nothing stored |
| D4 one request to the signatory, none without one | one OTHER request, prospect null, to the SIGNATORY contact, one adapter send, recorded on the offer | no signatory → 422 with the existing message, no request; a second send 409; the database refuses an edit of a sent offer |
| D5 another firm's file → 404 | own file lists its offer | generate, send and list on another firm's file → 404; a malformed id → the same 404 |
| D6 `agent/case:edit` to generate | user-R (Owner) → 201; read-only reads the list | read-only → 403, nothing stored |

Tries: 3 runs of the test past the fixtures (the build, round 1's fixes, round 2's fixes) (2 earlier runs stopped on my test fixtures before any check: a missing tsconfig include for the new folder, and a case number of the wrong shape).

## Plan
1. Schema and migration (above). 2. Job placeholders, kind-aware check (`retainers/placeholders.ts`), upload and new version taking JOB_OFFER (`retainers/service.ts`); `agreementKind` narrows a retainer's kind where the shared enum widened it (`retainers/service.ts`, `signing/service.ts`), behaviour unchanged. 3. `AnyDocuments.sendForCompany` sharing `send`'s core (`dispatch`). 4. `api/src/case-delivery/corporate/job-offer.ts` + `features/case-job-offer.ts`. 5. Seed line in `platform/identity/sample-seed.ts`. 6. The test.

Touch list (Lead 5's widened one): `front-office-retainers.prisma` (the enum value; round 1: one back-relation line), `front-office-signing.prisma` (round 1: one back-relation line), `case-corporate.prisma` (one back-relation line on CorpJob and the new model), the migration folder, `retainers/placeholders.ts`, new `case-delivery/corporate/job-offer.ts`, `signing/any-document/service.ts`, the seed line, the test. Also, from the type change: `retainers/service.ts` and `signing/service.ts` (`agreementKind` and the JOB_OFFER upload); `api/tsconfig.json` (`src/case-delivery/**/*.ts`, the same line CS-98b #6749 adds, so they merge cleanly); `features/case-job-offer.ts`; round 1: `assessment/client-copy-template.ts` (the "/" escape and the `refuseUnprintable` option); the module-card row files and `qa/built/AG17-OFFER.md`.

## Round 1 (reviewer and breaker, both Changes on 938fcd10a8), each answered
| Finding | Answer | Test (R1) |
|---|---|---|
| Break M1 / review I1: parallel sends made several requests and emails | The offer is claimed in the process before any await; the offer's record of the send now runs inside the send's own transaction, so a send that loses (another process) rolls back, its envelope is cancelled and no email goes | six parallel sends → one 201, five 409, one request, one envelope, one email |
| Review I2: the post-send update was outside the send's transaction | `AnyDocuments.dispatch` takes an `inTx` hook run in its transaction; `sendForCompany` passes it | a forced failure in the hook → no request or document row, envelope cancelled, no email |
| Review I3 / break m7: a request with no prospect skipped visibility | `state()` (and so the file and download-link routes) needs `agent/case:show` for a request with no prospect, else the one 404 | state and file without the key → 404, with it → read |
| Break M2: a sent offer could be deleted, also through the job's cascade | The trigger is BEFORE UPDATE OR DELETE and refuses a sent offer; the cascade from `corp_job` meets it | deleting a sent offer, and its job, refused; an unsent offer deletes |
| Break m3: "/XFA" or "/Encrypt" in the duties refused the send | The text PDF writes "/" as `\057` in its strings (one line in the shared `textPdf`), so printed text never reads as a PDF name; the checks still run on the file | such duties generate and send (201) |
| Break m4: non-Latin text printed "?" in the signed PDF | The job offer's converter refuses a document with characters its font lacks (`docxTextPdf({ refuseUnprintable: true })`): the Word file is kept, no PDF, the audit says FAILED; the send is 409 `NO_PDF` with words saying why. Other users of the text PDF are unchanged | such duties → offer with no PDF, send 409, nothing sent |
| Break m5: the oldest signatory was picked even with no email | The oldest signatory with an email is picked, else the oldest | two signatories, the older with no email → the newer signs and is printed |
| Break m6: no keys to the template or the request | Two foreign keys (above) | another firm's template, and a request that does not exist, refused |
| Break n8: an array body read as `{}` | The body goes to `parseInput` as sent | `[]` → 422 |
| Break n9: `sendForCompany` did not check `valid_from` | Live means `valid_from <= now` too | a contact from 2099 → `SIGNER_NOT_ON_COMPANY` |
| Review N1: the rollback kept JOB_OFFER templates | Deleted in the rollback | the M fail check reads the line |
| Review N2: unused `isHttp` | Removed | — |
| Review questions: the signed or declined outcome is not written back on the offer; deleting a job cascaded to sent offers | The second is answered by M2. The first: the offer links its request, whose status the signing path keeps (`fo_signature_request.status`), so the offer reads it through the link; a copy on the offer is not built. Raised for the tech lead below | — |

## Round 2 (reviewer and breaker, both Changes on ce93a61979), each answered
Every round-1 finding was confirmed fixed by both. The new findings, from the round-1 fixes:
| Finding | Answer | Test (R2) |
|---|---|---|
| Review I4 / break Major 1: a case with a sent offer could not be deleted (the demo reset, `demo.ts:672`) | The delete guard lets the delete through once the case row is gone, as `case_milestone_refuse_change`; `check_pf12_walls`' note says the function reads whether its case exists | deleting the case succeeds and takes its offers; deleting its job alone is still refused |
| Review I5 / break Major 2: the person who signs could differ from the one printed | The offer keeps `signer_person_id`, the signatory printed at generate; send goes to that person; when they are no longer a live signatory, 409 `SIGNATORY_CHANGED` ("Generate the offer again.") and nothing is sent | the older signatory gains an email after generate → the printed one still signs; the printed signatory's contact ends → 409, no request |
| Review I6 / break Minor 4: a tab or CRLF blocked the PDF | The unprintable check runs on the lines as printed (after `wrap`) | duties with a tab and a CRLF → PDF made |
| Break Minor 3: two offers could share one request | Unique key on `signature_request_id` | refused by `corp_job_offer_signature_request_id_key` |
| Break Minor 5: a re-apply after the rollback failed on the enum | `ADD VALUE IF NOT EXISTS` | the rollback runs, then the migration applies again |
| Review N3: the two-process race was not in the suite | Added: two services (each its own in-process guard) send one offer at once | one sent, one 409, one request, one email |
| Break nit: a send without `agent/case:show` committed then answered 404 | The send route also needs `agent/case:show` | (route keys) |
| Break nit: a losing send leaves its stored files | Kept: files are written before the transaction, as `send` does for prospects (FO-6d); no row names them | — |
| Break nit: a signed offer's title shows on the signatory's person record with no case check | Out of this row: the person's signed documents are FO-6d part 2's read (`person-documents.ts`); noted for the Lead | — |

## Round 3 (the tech lead allowed it, diff-only ce93a61979..349d10439b; on 144c00e170)
Breaker: Approve. Reviewer: Block, for one new Important; under §6 the tech lead decides.
| Finding | Answer |
|---|---|
| Review I7: `corp_job_offer.signer_person_id` was in neither person-column inventory, so `check_fo9b_merge` failed 88/1 | Placed in both inventories. Person merge (`duplicates/merge/columns.ts`): STAYS, as `fo_retainer.signer_person_id`. Person export (`person-export/columns.ts`): EXCLUDED, because the offer is the employer's file record, and the person's own signing rows are exported in `front-office.services` signing. **For the Lead:** I first placed it as LATER, but `check_pf26` holds the named gaps at exactly two, and a third is the Lead's call, so I chose EXCLUDED with the written reason. Now `check_fo9b_merge` is 89/0 and `check_pf26_services_money_export` is 19/0 |
| Review N4: an offer generated with no signatory keeps answering NO_SIGNATORY after a signatory is added | Not changed in this push: the refusal is right (the offer names nobody) and §6 is past its rounds; the words "Pick who signs from its contacts" are the existing message the row's Done-when names. A follow-up can add "Generate the offer again" |
| Breaker nits: a renamed signatory, or a signatory moved between companies by a merge, still signs while the PDF shows the old name or company; no FK on `signer_person_id`; a hand-written SQL link to an unheld request; U+FEFF prints as a space | Kept, as nits: send checks the live SIGNATORY link to the file's company, not the printed words; the column is write-once and set by the service. Noted for the Lead |
| Breaker Minor 1 (from before this diff): a plain line feed in the duties prints glued in the PDF, because `docxParagraphs` ignores `<w:br/>` | From before this diff (round 1's shared text PDF), so not fixed here; noted for the Lead as a follow-up on the stand-in converter. No route writes duties yet |
| Reviewer and breaker (from before this diff): a vertical tab or U+0007 in the duties makes generate answer 500 | From before this diff; no route writes duties yet (CS-98b's setup will); noted for the Lead |

## Checks
* `tests/check_ag17_offer_generate.ts` 35/0; `check_fo6d_any_document.ts` 42/0; `check_fo5_retainers.ts` 248/0 (exit 0 each).
* Type check (`product/tools/typecheck.mjs`): no new type errors (15 known, 0 fixed), exit 0. eslint on the changed files: exit 0.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 explicit `any`, 413 at the base, no rise.
* `run-suites.sh --changed` selects ALL (`api/tsconfig.json` is shared), so per `/next` §4 the suites of the touched files ran here, every one exit 0; the PR's GitHub check runs the rest:
  * `check_cs98a_corporate_schema` 33/0; `check_pf12_walls` 111/0; `check_features_registry` 27/0.
  * Each on its own isolated copy, started and stopped in one command: `check_pf28_inputs` 52/52, `check_pf28_a5_case_ids` 10/10, and `check_pf4_identity` 121/121 (its copy runs the start-up Sample seed with the new seed line; no `job_offer_starter_failed`).
  * `check_fo3c_consultation_agreement` 51/0, `check_fo3c2_consultation_agreement` 66/0, `check_fo5b_retainer_checklist` 31/0, `check_fo5d_decline_withdraw` 41/0, `check_fo5f2_template_safety` 72/0, `check_fo5p_preview` 25/0.
  * After round 3: `check_fo9b_merge` 89/0, `check_pf26_services_money_export` 19/0 (the two inventories), eslint exit 0.
  * After round 2: `check_pf12_walls` 111/0, `check_cs98a_corporate_schema` 33/0, `check_fo6d_any_document` 42/0, `check_fo5_retainers` 248/0, `check_as2c_client_copy` 39/0, `check_features_registry` 27/0; type check no new errors (15 known); eslint, graph exit 0; `count-any` 413; `check-migration-additive` 59/0; `migration-slots.py check origin/main..HEAD` PASS.
  * After round 1 (on the new head): `check_fo6d_any_document` 42/0, `check_fo5_retainers` 248/0, `check_pf12_walls` 111/0, `check_cs98a_corporate_schema` 33/0, `check_features_registry` 27/0; for the shared text PDF's "/" escape, `check_as2c_client_copy` 39/0, `check_c65_mrz_reader` 36/36, and on isolated copies `check_csd5_preview` 23/23, `check_file_problems` 18/18, `check_c64_storage_api` 48/48. Type check: no new errors (15 known); eslint exit 0; graph exit 0; `count-any` 413, no rise.
  * `check_fo6_signing_api` 71/0, `check_fo6_4d_signed_downloads` 25/0, `check_fo6v_bind` 30/0, `check_pf24w_environment` 28/0, `check_fo2w_won_event` 19/0.
* **Two suites this row had broken, fixed in tests the runtime lane owns:**
  * `check_pf12_walls` named the new write-once trigger function. It is now on the allow-list beside `corp_firm_fixed`: an INVOKER function, `search_path` pinned, comparing the old and new row only and reading no table.
  * `check_cs98a_corporate_schema` DW6 applied every other migration before CS-98a's, so a later migration building on `corp_` tables (this one, and CS-98b's #6749) ran before `corp_job` existed. Later `corp_` migrations are now left out of that comparison, on both sides.
* Walk at 1440 px: not applicable, no screen in this row (API only; the buttons are AG17-12's).

## On the demo
After the merge, on :4400 as the Sample firm, try: `GET /api/front-office/retainer-templates` lists "LMIA job offer, Sample" (kind JOB_OFFER). On an LMIA file with a job, `POST /api/runtime/cases/<id>/job-offers` generates the offer, and `POST …/job-offers/<offerId>/send` sends it to the company's signatory. The buttons come with AG17-12.

## Questions
Lead 5 answered the three on #6760, and round 1's on #6780: keep the link only. The signature request is the one record of signed or declined, and GJ7 reads it through the link. None open.

Card: rows `api/src/front-office/MODULE.rows/AG17-OFFER.md`, `api/src/MODULE.cases.rows/AG17-OFFER.md`.
Cost: US$0 (live AI off; fake signing adapter, fake mail, the text PDF). Context share: about 45%.
Docs read: none (no new library API; docxtemplater, PizZip and Nest are used as the existing retainer, assessment and milestone code uses them).
