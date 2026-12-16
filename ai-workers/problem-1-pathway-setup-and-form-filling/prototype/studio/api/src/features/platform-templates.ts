// PF-19c part 1 (thin, carried by PF-19s; R1.46): the firm's message templates under /api/platform/templates (list,
// open, publish, preview, the leads to preview with). The preview's leads come from the front office
// (front-office/sales/template-records.ts), and (SA5-CASE-FIELDS) the cases' from the case side
// (case-template-records.ts), bound here so platform code never imports front-office or case code.
import type { Feature } from "../features.ts";
import { CaseTemplateRecordsProvider } from "../case-template-records.ts";
import { LeadTemplateRecords } from "../front-office/sales/template-records.ts";
import { TemplatesController } from "../platform/messages/templates/routes.ts";
import { CASE_TEMPLATE_RECORDS, TEMPLATE_RECORDS } from "../platform/messages/templates/templates.ts";

export default {
  controllers: [TemplatesController],
  providers: [LeadTemplateRecords, { provide: TEMPLATE_RECORDS, useExisting: LeadTemplateRecords },
    CaseTemplateRecordsProvider, { provide: CASE_TEMPLATE_RECORDS, useExisting: CaseTemplateRecordsProvider }],
} satisfies Feature;
