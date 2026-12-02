// PF-113 part 1 (R1.113; SA-12-20, SA-12-22, SA-12-25): platform-wide maintenance mode. The maintenance guard is one global
// check registered here, never in main.ts: MaintenanceGuard installs it on the HTTP server when the app is built, before
// every Nest guard (guard.ts says why it is not an APP_GUARD); our console's two routes; the state's cache over the one
// definer any session may call (api/src/platform/maintenance/). The Platform Owners' notices go through MessagePort (PF-19p).
import { Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { MaintenanceGuard } from "../platform/maintenance/guard.ts";
import { MaintenanceController } from "../platform/maintenance/routes.ts";
import { MAINTENANCE_CACHE, MAINTENANCE_PORT, MaintenanceCache, PlatMaintenance, readMaintenance } from "../platform/maintenance/state.ts";
import { MESSAGE_PORT } from "./platform-messages.ts";

export default {
  controllers: [MaintenanceController],
  providers: [PlatformClock, { provide: MAINTENANCE_CACHE, useFactory: (db: Db, clock: PlatformClock) => new MaintenanceCache(readMaintenance(db), () => clock.now()), inject: [Db, PlatformClock] },
    { provide: MAINTENANCE_PORT, useExisting: MESSAGE_PORT }, PlatMaintenance, MaintenanceGuard],
} satisfies Feature;
