// PF-26 part 4 (R1.34): client money registers its sections of one person's export (api/src/client-money/person-export.ts)
// into the one registry (features/platform-person-export.ts).
import type { Feature } from "../features.ts";
import { clientMoneyExporter } from "../client-money/person-export.ts";
import { PersonExportRegistry } from "../platform/person-export/registry.ts";

/** The registration's token (one provider: Nest builds it once, at start-up). */
export const MONEY_PERSON_EXPORT = Symbol("ClientMoney.personExport");

export default {
  providers: [{ provide: MONEY_PERSON_EXPORT, useFactory: (registry: PersonExportRegistry) => { registry.register(clientMoneyExporter); return true; }, inject: [PersonExportRegistry] }],
} satisfies Feature;
