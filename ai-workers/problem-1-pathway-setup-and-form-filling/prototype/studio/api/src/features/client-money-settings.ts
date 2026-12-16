// L-60: the firm's payment settings, created once by the Owner (api/src/client-money/settings/), on the app's database,
// AuditPort's adapter over audit_event and the platform clock (step-up reads it).
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { PaymentSettingsController } from "../client-money/settings/routes.ts";
import { PaymentSettingsSetUp } from "../client-money/settings/service.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { PlatformClock } from "../platform/identity/port.ts";
export default { controllers: [PaymentSettingsController], providers: [
  { provide: PaymentSettingsSetUp, useFactory: (db: Db, c: PlatformClock) => new PaymentSettingsSetUp(db, auditEvent, { now: () => new Date(c.now()) }), inject: [Db, PlatformClock] }] } satisfies Feature;
