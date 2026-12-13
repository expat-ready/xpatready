// CS-98b part 1 (R1.98): the LMIA file's set-up routes (api/src/case-delivery/corporate/).
import type { Feature } from "../features.ts";
import { CorporateClientController, CorporateFileController } from "../case-delivery/corporate/routes.ts";
import { CorporateSetup } from "../case-delivery/corporate/setup.ts";

export default { controllers: [CorporateClientController, CorporateFileController], providers: [CorporateSetup] } satisfies Feature;
