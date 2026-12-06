// R1.79 part 1 (CS-R1 part 1): the case side's dashboard numbers, registered on PF-R1's one reporting door at start-up.
// Registration only: the case side has no report route (batch 5). The registration lives here, not in case-reports.ts,
// since CS-W3 part 4 (R1.3): that file's case reads then run only inside the door's requests (POST
// /api/platform/reports/query and its export, staff routes whose request middleware sets the session's firm,
// platform/firm-scope.ts), so it is on the census's PROVEN list.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Feature } from "../features.ts";
import { caseMetrics } from "../case-reports.ts";
import { Db } from "../core.ts";
import { MetricRegistry } from "../platform/reports/registry.ts";

/** Registers the case numbers on the one reporting door at start-up. */
export class CaseReports implements OnModuleInit {
  constructor(private readonly registry: MetricRegistry, private readonly db: Db) {}
  onModuleInit() { for (const m of caseMetrics(this.db)) this.registry.register(m); }
}
Injectable()(CaseReports);
[MetricRegistry, Db].forEach((t, i) => Inject(t)(CaseReports, undefined, i));

export default { providers: [CaseReports] } satisfies Feature;
