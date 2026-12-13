Entry points: AG17-OFFER: `POST retainer-templates` takes kind `JOB_OFFER` (the job placeholders only, `retainers/placeholders.ts` `JOB_PLACEHOLDERS`; a retainer never names them); `GET retainer-templates/placeholders` adds `jobOffer`; `AnyDocuments.sendForCompany` (`signing/any-document/service.ts`, no route): the same send to a company's live contacts, no prospect
Tables: fo_retainer_template (kind JOB_OFFER), fo_retainer (check: never JOB_OFFER), fo_signing_document (prospect_id null for a company send)
Tests: tests/check_ag17_offer_generate.ts
