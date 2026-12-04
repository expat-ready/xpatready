// FO-7m (R1.58): the monthly trust check (api/src/client-money/monthly-check/), on the app's database, AuditPort's adapter
// over audit_event and the platform clock.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { MonthlyChecks } from "../client-money/monthly-check/service.ts";
import { MonthlyCheckController } from "../client-money/monthly-check/routes.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { PlatformClock } from "../platform/identity/port.ts";
export default { controllers: [MonthlyCheckController], providers: [
  { provide: MonthlyChecks, useFactory: (db: Db, c: PlatformClock) => new MonthlyChecks(db, auditEvent, { now: () => new Date(c.now()) }), inject: [Db, PlatformClock] }] } satisfies Feature;
