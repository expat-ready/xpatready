// CS-98b part 1 (R1.98): the LMIA file's set-up routes (api/src/case-delivery/corporate/); CS-98c: its recruitment record.
import type { Feature } from "../features.ts";
import { CorporateClientController, CorporateFileController } from "../case-delivery/corporate/routes.ts";
import { CorporateSetup } from "../case-delivery/corporate/setup.ts";
import { CorporateRecruitment, CorporateRecruitmentController, RECRUITMENT_CLOCK, RECRUITMENT_RENDER } from "../case-delivery/corporate/recruitment.ts";
import { RecruitmentReportDocuments } from "../case-delivery/corporate/report.ts";
import { systemClock } from "../../../ports/clock.ts";

export default { controllers: [CorporateClientController, CorporateFileController, CorporateRecruitmentController],
  providers: [CorporateSetup, CorporateRecruitment, { provide: RECRUITMENT_CLOCK, useValue: systemClock }, { provide: RECRUITMENT_RENDER, useClass: RecruitmentReportDocuments }] } satisfies Feature;
