// PF-26 parts 2 and 3a (R1.34): the front office registers its person-export sections (the person record; its sales) (api/src/front-office/person-export/) into
// the one registry (features/platform-person-export.ts).
import type { Feature } from "../features.ts";
import { PersonExportRegistry } from "../platform/person-export/registry.ts";
import { personRecordExporter } from "../front-office/person-export/person.ts";
import { salesExporter } from "../front-office/person-export/sales.ts";

/** The registration's token (one provider: Nest builds it once, at start-up). */
export const FO_PERSON_EXPORT = Symbol("FrontOffice.personExport");

export default {
  providers: [{ provide: FO_PERSON_EXPORT, useFactory: (registry: PersonExportRegistry) => { registry.register(personRecordExporter); registry.register(salesExporter); return true; }, inject: [PersonExportRegistry] }],
} satisfies Feature;
