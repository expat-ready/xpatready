// PF-118 part 1: the Demo firm marker (api/src/platform/demo-firm/), set or cleared by our Platform Owner or Admin, audit real.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { DemoFirmController } from "../platform/demo-firm/routes.ts";
import { DemoFirms } from "../platform/demo-firm/service.ts";
import { SystemIdentity } from "../platform/system-identity/service.ts";
import { PlatformClock } from "../platform/identity/port.ts";

export default {
  controllers: [DemoFirmController],
  providers: [{ provide: DemoFirms, useFactory: (db: Db, identity: SystemIdentity, clock: PlatformClock) => new DemoFirms({ db, identity, audit: auditEvent, now: () => new Date(clock.now()) }), inject: [Db, SystemIdentity, PlatformClock] }],
} satisfies Feature;
