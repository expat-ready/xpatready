Entry points: AG17-OFFER: `GET|POST /api/runtime/cases/:id/job-offers` (keys agent/case:show, agent/case:edit) and `POST …/job-offers/:offerId/send` (agent/case:edit and agent/portal:request-work), `case-delivery/corporate/job-offer.ts`: generate from the firm's JOB_OFFER template (no job: 422 NO_JOB_DETAILS naming the fields), send the PDF to the company's SIGNATORY (none: 422 NO_SIGNATORY); `seedJobOfferStarter` ("LMIA job offer, Sample" for sample-firm, start-up seed)
Tables: corp_job_offer (write-once but its send, set once; PF-12 walled)
Tests: tests/check_ag17_offer_generate.ts
