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

**Migration (for the Lead's read before Ready, P-600, P-601):** `prisma/migrations/20261213140000_shared__ag17_offer`, its own folder. It is stamped after main's newest (20261213010000) and after CS-98b's open 20261213120000.
* `ALTER TYPE "FoRetainerKind" ADD VALUE 'JOB_OFFER'`.
* The new table `corp_job_offer`:
  * keyed to `corp_job` by (case_id, firm_id), so it can never name another firm's file;
  * checks: the hash shapes, the PDF's key and hash together, the send's three columns together;
  * a write-once trigger: only the send's columns are set, once, and a sent offer never changes;
  * PF-12's forced wall, the firm-first gate, and CS-98a's `corp_firm_fixed`.
* A check on `fo_retainer`, `kind::text <> 'JOB_OFFER'`: a retainer is never a job offer, because `fo_retainer.kind` shares the enum.
* `rollback.sql`: an enum value cannot be dropped, so it stays unused.
* Read first, not additive-only: it adds a function, triggers and a check.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md for AG17-OFFER, "job offer", "offer letter" and JOB_OFFER; the open PRs (title, branch, body); remote branches; main's api/src, prisma/schema and web/src; qa/BUGS.md. Found #6760 only, this row's own questions record (Lead 5: "that build PR is the row's one product PR").

## Done when (the row's own column, word for word)
`tests/check_ag17_offer_generate.ts`, each with a pass and a fail: a JOB_OFFER template with an unknown placeholder is refused at upload, named; generating on a file with job details stores one document whose text holds the wage, hours and location; a file with no job details → 422 naming the missing fields; Send for signature creates one signature request to the company's signatory, and none when the company has no signatory (the existing "no signatory" message); another firm's file → 404; `agent/case:edit` needed to generate. Stop after 3 tries.

**PASS/FAIL: `tests/check_ag17_offer_generate.ts` 20 passed, 0 failed** (Done-when lines D1-D6, each with its passes and fails, plus the migration M and the seed S).

| Done-when line | pass | fail |
|---|---|---|
| D1 unknown placeholder refused at upload, named | a JOB_OFFER template with the job placeholders is accepted | `{job.salary}` refused 422, named, nothing stored; also `{job.wage_hourly}` in a retainer and `{fees.total}` in a job offer are refused |
| D2 one document with the wage, hours and location | one offer whose Word text holds "CAD 31.25", "37.5 hours a week" and "Head office, 1 Sample Street, XX"; PDF, hashes and an ids-only audit line | a retainer template named → 422, no second document |
| D3 no job details → 422 naming the fields | the file with a job lists no missing job field | 422 `NO_JOB_DETAILS`, every job field named, nothing stored |
| D4 one request to the signatory, none without one | one OTHER request, prospect null, to the SIGNATORY contact, one adapter send, recorded on the offer | no signatory → 422 with the existing message, no request; a second send 409; the database refuses an edit of a sent offer |
| D5 another firm's file → 404 | own file lists its offer | generate, send and list on another firm's file → 404; a malformed id → the same 404 |
| D6 `agent/case:edit` to generate | user-R (Owner) → 201; read-only reads the list | read-only → 403, nothing stored |

Tries: 1 run of the test past the fixtures (2 earlier runs stopped on my test fixtures before any check: a missing tsconfig include for the new folder, and a case number of the wrong shape).

## Plan
1. Schema and migration (above). 2. Job placeholders, kind-aware check (`retainers/placeholders.ts`), upload and new version taking JOB_OFFER (`retainers/service.ts`); `agreementKind` narrows a retainer's kind where the shared enum widened it (`retainers/service.ts`, `signing/service.ts`), behaviour unchanged. 3. `AnyDocuments.sendForCompany` sharing `send`'s core (`dispatch`). 4. `api/src/case-delivery/corporate/job-offer.ts` + `features/case-job-offer.ts`. 5. Seed line in `platform/identity/sample-seed.ts`. 6. The test.

Touch list (Lead 5's widened one): `front-office-retainers.prisma`, `case-corporate.prisma` (one back-relation line on CorpJob and the new model), the migration folder, `retainers/placeholders.ts`, new `case-delivery/corporate/job-offer.ts`, `signing/any-document/service.ts`, the seed line, the test. Also, from the type change: `retainers/service.ts` and `signing/service.ts` (`agreementKind` and the JOB_OFFER upload); `api/tsconfig.json` (`src/case-delivery/**/*.ts`, the same line CS-98b #6749 adds, so they merge cleanly); `features/case-job-offer.ts`; the module-card row files and `qa/built/AG17-OFFER.md`.

## Checks
* `tests/check_ag17_offer_generate.ts` 20/0; `check_fo6d_any_document.ts` 42/0; `check_fo5_retainers.ts` 248/0 (exit 0 each).
* Type check (`product/tools/typecheck.mjs`): no new type errors (15 known, 0 fixed), exit 0. eslint on the changed files: exit 0.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 explicit `any`, 413 at the base, no rise.
* `run-suites.sh --changed` selects ALL (`api/tsconfig.json` is shared), so per `/next` §4 the suites of the touched files ran here, every one exit 0; the PR's GitHub check runs the rest:
  * `check_cs98a_corporate_schema` 33/0; `check_pf12_walls` 111/0; `check_features_registry` 27/0.
  * Each on its own isolated copy, started and stopped in one command: `check_pf28_inputs` 52/52, `check_pf28_a5_case_ids` 10/10, and `check_pf4_identity` 121/121 (its copy runs the start-up Sample seed with the new seed line; no `job_offer_starter_failed`).
  * `check_fo3c_consultation_agreement` 51/0, `check_fo3c2_consultation_agreement` 66/0, `check_fo5b_retainer_checklist` 31/0, `check_fo5d_decline_withdraw` 41/0, `check_fo5f2_template_safety` 72/0, `check_fo5p_preview` 25/0.
  * `check_fo6_signing_api` 71/0, `check_fo6_4d_signed_downloads` 25/0, `check_fo6v_bind` 30/0, `check_pf24w_environment` 28/0, `check_fo2w_won_event` 19/0.
* **Two suites this row had broken, fixed in tests the runtime lane owns:**
  * `check_pf12_walls` named the new write-once trigger function. It is now on the allow-list beside `corp_firm_fixed`: an INVOKER function, `search_path` pinned, comparing the old and new row only and reading no table.
  * `check_cs98a_corporate_schema` DW6 applied every other migration before CS-98a's, so a later migration building on `corp_` tables (this one, and CS-98b's #6749) ran before `corp_job` existed. Later `corp_` migrations are now left out of that comparison, on both sides.
* Walk at 1440 px: not applicable, no screen in this row (API only; the buttons are AG17-12's).

## On the demo
After the merge, on :4400 as the Sample firm, try: `GET /api/front-office/retainer-templates` lists "LMIA job offer, Sample" (kind JOB_OFFER). On an LMIA file with a job, `POST /api/runtime/cases/<id>/job-offers` generates the offer, and `POST …/job-offers/<offerId>/send` sends it to the company's signatory. The buttons come with AG17-12.

## Questions
None open. Lead 5 answered the three on #6760.

Card: rows `api/src/front-office/MODULE.rows/AG17-OFFER.md`, `api/src/MODULE.cases.rows/AG17-OFFER.md`.
Cost: US$0 (live AI off; fake signing adapter, fake mail, the text PDF). Context share: about 45%.
Docs read: none (no new library API; docxtemplater, PizZip and Nest are used as the existing retainer, assessment and milestone code uses them).
