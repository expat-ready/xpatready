// AG17-OFFER (golden journey GJ7): the LMIA file's job offer, generate and send for signature
// (api/src/case-delivery/corporate/job-offer.ts). Word to PDF is the copy's own text PDF (docxTextPdf, as the assessment
// share binds it; the real converter is FO-5p part 2's, never here); the file store is the front office's LocalFiles
// provider; the send goes through the any-document feature's AnyDocuments.
import type { Feature } from "../features.ts";
import { JOB_OFFER_FILES, JOB_OFFER_PDF, JobOffers, JobOffersController } from "../case-delivery/corporate/job-offer.ts";
import { docxTextPdf } from "../front-office/assessment/client-copy-template.ts";
import { LocalFiles } from "../front-office/files.ts";

export default {
  controllers: [JobOffersController],
  providers: [{ provide: JOB_OFFER_PDF, useFactory: () => docxTextPdf({ refuseUnprintable: true }) }, { provide: JOB_OFFER_FILES, useExisting: LocalFiles }, JobOffers],
} satisfies Feature;
