// CORP-NAV (R1.80, P-1040): the corporate module's reads for the staff menu, the employer page and a worker's case
// (api/src/case-delivery/corporate/employers.ts). Read only; behind PF-4's guard with agent/case:show.
import type { Feature } from "../features.ts";
import { CaseEmployerController, CorporateEmployers, CorporateModuleController } from "../case-delivery/corporate/employers.ts";

export default { controllers: [CorporateModuleController, CaseEmployerController], providers: [CorporateEmployers] } satisfies Feature;
