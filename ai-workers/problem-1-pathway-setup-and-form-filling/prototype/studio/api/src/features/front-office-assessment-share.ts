// AS-2c: "Share with client" (api/src/front-office/assessment/share.ts). The renderer is FO-5's DocxRender on the default
// template; Word to PDF is PF-Fp's Gotenberg when DOCUMENT_PDF=gotenberg (pdfFromEnv: never under CI), else the
// copy's own text PDF (docxTextPdf: readable, where PF-Fp's fake prints only a fingerprint); the file store is
// the front office's LocalFiles provider (the retainers feature's: EntitledFiles behind the scan gate).
import { Inject } from "@nestjs/common";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { LocalFiles } from "../front-office/files.ts";
import { pdfFromEnv } from "../front-office/render/gotenberg.ts";
import { clientCopyRender, docxTextPdf } from "../front-office/assessment/client-copy-template.ts";
import { Assessments } from "../front-office/assessment/service.ts";
import { AssessmentShareController, AssessmentShares, SHARE_DOCUMENT_PDF, SHARE_DOCUMENT_RENDER } from "../front-office/assessment/share.ts";

[Db, Assessments, SHARE_DOCUMENT_RENDER, SHARE_DOCUMENT_PDF, LocalFiles].forEach((t, i) => Inject(t)(AssessmentShares, undefined, i));
export default {
  controllers: [AssessmentShareController],
  providers: [{ provide: SHARE_DOCUMENT_RENDER, useFactory: clientCopyRender }, { provide: SHARE_DOCUMENT_PDF, useFactory: () => (process.env.DOCUMENT_PDF === "gotenberg" ? pdfFromEnv() : docxTextPdf()) }, AssessmentShares],
} satisfies Feature;
