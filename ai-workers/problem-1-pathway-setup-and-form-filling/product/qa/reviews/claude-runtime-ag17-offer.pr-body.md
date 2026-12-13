runtime: AG17-OFFER — job offer from a firm template, sent for signature (migration: planned, not written yet)

## What and why
Row AG17-OFFER (golden journey GJ7, a Must): a firm template of a new kind `JOB_OFFER`, filled from the LMIA file's job details, stored on the file and sent for signature to the company's signatory. The tech lead (Lead 2, 13 Dec) ruled it may start now (P-600).

**Status: stopped before building, on three questions (below).** The row as written needs facts and scope that main does not have; `/next` §2 says to ask, never invent a value or scope (P-604, A73, P-502). No code on this branch yet; this PR carries the plan and the questions only.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md for AG17-OFFER, "job offer", "offer letter", JOB_OFFER; the open PRs (title, branch, body); remote branches; `main`'s api/src, prisma/schema, web/src; none (the branch `claude/forms-d2-live-fails-offer-saved` is about a saved offer of the forms lane, not this row).

## Done when (the row's own column, word for word)
`tests/check_ag17_offer_generate.ts`, each with a pass and a fail: a JOB_OFFER template with an unknown placeholder is refused at upload, named; generating on a file with job details stores one document whose text holds the wage, hours and location; a file with no job details → 422 naming the missing fields; Send for signature creates one signature request to the company's signatory, and none when the company has no signatory (the existing "no signatory" message); another firm's file → 404; `agent/case:edit` needed to generate. Stop after 3 tries.

PASS/FAIL: 0 of 6 run (not built: questions open).

## Plan (once the questions are answered)
1. `prisma/schema/front-office-retainers.prisma`: `JOB_OFFER` in `FoRetainerKind`; one migration folder of its own, stamped later than main's newest at push (additive: `ALTER TYPE … ADD VALUE`).
2. `api/src/front-office/retainers/placeholders.ts`: the ten job placeholders, known only for a `JOB_OFFER` template (a retainer naming `{job.wage_hourly}` stays refused); upload and new-version accept kind `JOB_OFFER`.
3. New `api/src/case-delivery/corporate/job-offer.ts`: Generate (key `agent/case:edit`; the file's firm or the one 404; no `corp_job` → 422 naming the missing fields) renders through the retainer module's docx worker (`renderDocx`) and stores the document; Send for signature through the any-document path to the company's SIGNATORY contact (none → the existing "no signatory" message, nothing sent).
4. One seed line: "LMIA job offer, Sample" for the demo firm.
5. `tests/check_ag17_offer_generate.ts`: the six lines above, each with a pass and a fail.
6. The two buttons: AG17-12's action bar (screens lane), not this PR.

## Questions
Question for the tech lead 1 — `job.title` has no source. `corp_job` holds `occupation_ref` (a key of the pack's occupation list) but no job title, on main and in CS-98b's open PR (#6749). Recommendation: (a) `job.title` prints the occupation's label from `corp_rule_reference_list` (the same as `job.occupation`) until a row adds a title field, said on the template's placeholder list; or (b) drop `job.title` from the row. I recommend (a).

Question for the tech lead 2 — "stores it as an employer document on the file" has no home. `case_document` is a person's document (`subject_id` an answer subject, on a checklist line) and its SQL check allows only PDF, JPEG and PNG (migration `20261102140000_c64_document_storage`); there is no employer-document table on the LMIA file (the EMPLOYER_DOCUMENTS step has no table). Recommendation: store the generated offer as `fo_signing_document` rows' sibling in a new firm-owned table `corp_job_offer` (case_id, template id and version, file key, sha256, who, when; one migration of its own, in `case-corporate.prisma`), which the file's documents list can read later; or name the employer-document store this should use. This widens the row's touch list (`case-corporate.prisma`), so it needs your word.

Question for the tech lead 3 — the any-document path takes a PDF from a prospect. `AnyDocuments.send` (`api/src/front-office/signing/any-document/service.ts`) refuses anything not `%PDF-` and checks signers against a prospect's people; the generated offer is a .docx and an LMIA file names a case client (`case_client.fo_company_id`), not a prospect. Recommendation: (a) convert with the DocumentPdfPort (`withPdf`, `fakePdf` in CI, as `assessment/share.ts` does) and refuse the send while there is no PDF; (b) add one exported `sendForCompany(ctx, { companyId, title, bytes, signerPersonId })` beside `send` in the any-document service, sharing its checks and writing the same rows with `prospect_id` null (the column is already nullable). This touches `signing/any-document/service.ts`, outside the row's touch list (front-office baton). I recommend (a) and (b) together.

## Checks
None run: no code yet.

## On the demo
Nothing yet.

Cost: US$0 (live AI off). Docs read: none (no new library API).
