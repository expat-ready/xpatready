// R1.79 part 1 (CS-R1 part 1): the case side's dashboard numbers, registered on PF-R1's one reporting door at start-up.
// Registration only: the case side has no report route (batch 5). CS-W3 part 4 (access): the registration moved here word
// for word from case-reports.ts, so that file holds only the reads, which run in the reporting door's request (its firm).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { caseMetrics } from "../case-reports.ts";
import { Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { MetricRegistry } from "../platform/reports/registry.ts";

/** Registers the case numbers on the one reporting door at start-up. */
export class CaseReports implements OnModuleInit {
  constructor(private readonly registry: MetricRegistry, private readonly db: Db) {}
  onModuleInit() { for (const m of caseMetrics(this.db)) this.registry.register(m); }
}
Injectable()(CaseReports);
[MetricRegistry, Db].forEach((t, i) => Inject(t)(CaseReports, undefined, i));

export default { providers: [CaseReports] } satisfies Feature;
