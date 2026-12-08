// CS-98r: the corporate (LMIA) rule tables as cited data, imported through the configurator's guarded change and released on snapshots.
import type { Feature } from "../features.ts";
import { CorporateRules, CorporateRulesController } from "../library-corporate-rules.ts";
export default { controllers: [CorporateRulesController], providers: [CorporateRules] } satisfies Feature;
