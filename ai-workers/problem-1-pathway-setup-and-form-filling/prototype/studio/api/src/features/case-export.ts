// CS-X1 (R1.34, PF-26 part 4): the case side registers its sections of one person's export (api/src/case-export/) into the
// one registry (features/platform-person-export.ts).
import type { Feature } from "../features.ts";
import { caseSideExporter } from "../case-export/exporter.ts";
import { PersonExportRegistry } from "../platform/person-export/registry.ts";

/** The registration's token (one provider: Nest builds it once, at start-up). */
export const CASE_PERSON_EXPORT = Symbol("CaseSide.personExport");

export default {
  providers: [{ provide: CASE_PERSON_EXPORT, useFactory: (registry: PersonExportRegistry) => { registry.register(caseSideExporter); return true; }, inject: [PersonExportRegistry] }],
} satisfies Feature;
