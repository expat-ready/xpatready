// PF-11x: the case side's sections of the firm's full data download (api/src/case-export/firm-sections.ts), registered on
// the platform's PgFirmExport (features/platform-firm-export.ts) from the case side's own feature file, as the front
// office's (features/front-office-firm-export.ts); no edit to the platform's files.
import type { Feature } from "../features.ts";
import { CASE_FIRM_MODULE, caseFirmSections } from "../case-export/firm-sections.ts";
import { PgFirmExport } from "../platform/firm-export/registry.ts";

export const CASE_FIRM_EXPORT_REGISTERED = "CASE_FIRM_EXPORT_REGISTERED";
export default {
  providers: [{ provide: CASE_FIRM_EXPORT_REGISTERED, useFactory: (port: PgFirmExport) => { port.register(CASE_FIRM_MODULE, caseFirmSections); return true; }, inject: [PgFirmExport] }],
} satisfies Feature;
