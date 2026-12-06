// R1.79 part 3 (PF-R2cm): client money's dashboard figures, registered on PF-R1's one reporting door at start-up.
// Registration only: no report route of their own (batch 5). The registration lives here, not in
// client-money/reports/metrics.ts, since CS-W3 part 4 (R1.3): that file's case reads then run only inside the door's
// requests (POST /api/platform/reports/query and its export, staff routes whose request middleware sets the session's
// firm, platform/firm-scope.ts), so it is on the census's PROVEN list.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { moneyMetrics } from "../client-money/reports/metrics.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { MetricRegistry } from "../platform/reports/registry.ts";

/** Registers client money's figures on the one reporting door at start-up. */
export class MoneyReports implements OnModuleInit {
  constructor(private readonly registry: MetricRegistry, private readonly db: Db, private readonly clock: PlatformClock) {}
  onModuleInit() { for (const m of moneyMetrics(this.db, () => new Date(this.clock.now()))) this.registry.register(m); }
}
Injectable()(MoneyReports);
[MetricRegistry, Db, PlatformClock].forEach((t, i) => Inject(t)(MoneyReports, undefined, i));

export default { providers: [MoneyReports] } satisfies Feature;
