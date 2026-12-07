// PF-11c parts 1 and 2 (R1.105): day 90, the firm is closed, archived first, never deleted early; then its live data
// leaves module by module (FirmPurgePort, the deletion record). Two daily sweeps on PF-14's runner, each asking PF-21b's
// legal holds (PgLegalHolds) first. The write-once archive (AuditArchivePort) has no real adapter until AUD-2's S3 part:
// CLOSURE_ARCHIVE is unset, and PF-11's full export (FullExportPort) does not exist yet, so a due firm is not closed and
// firm_closure_blocked is raised; with no closed firm there is nothing to purge, and until
// every table with a firm_id is named by a registered purger or kept on purpose (PURGE_KEPT_TABLES; part 2b) a closed
// firm's purge is blocked too. No route.
// Modules register their purger into FirmPurgeRegistry in their own feature's provider; the platform's is registered here.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import type { AuditArchivePort } from "../../../ports/audit-archive.ts";
import { BILLING_PORTS } from "../platform/billing/routes.ts";
import type { BillingPorts } from "../platform/billing/webhook.ts";
import { FirmClosure } from "../platform/firm-closure/closure.ts";
import { platformPurger } from "../platform/firm-closure/platform-purger.ts";
import { FirmPurge, PURGE_KEPT_TABLES } from "../platform/firm-closure/purge.ts";
import { FirmPurgeRegistry } from "../platform/firm-closure/purge-registry.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { currentAlerts } from "../platform/observability/alerts.ts";
import { PgLegalHolds } from "../platform/register/holds/adapter.ts";

/** The write-once archive's adapter, when one is wired (AUD-2's S3 part). */
export const CLOSURE_ARCHIVE = Symbol("FirmClosure.archive");

export default {
  providers: [
    FirmPurgeRegistry,
    { provide: FirmClosure, useFactory: async (db: Db, ports: BillingPorts, jobs: PlatformJobs, holds: PgLegalHolds, archive: AuditArchivePort | undefined) => {
      const closure = new FirmClosure({ db, audit: ports.audit, archive: archive ?? null, holds, fullExport: null, alerts: currentAlerts, now: () => ports.clock.now() });
      await closure.register(jobs);
      return closure;
    }, inject: [Db, BILLING_PORTS, PlatformJobs, PgLegalHolds, { token: CLOSURE_ARCHIVE, optional: true }] },
    { provide: FirmPurge, useFactory: async (db: Db, ports: BillingPorts, jobs: PlatformJobs, holds: PgLegalHolds, registry: FirmPurgeRegistry, archive: AuditArchivePort | undefined) => {
      registry.register(platformPurger);
      const purge = new FirmPurge({ db, audit: ports.audit, archive: archive ?? null, holds, registry, keptTables: PURGE_KEPT_TABLES, alerts: currentAlerts, now: () => ports.clock.now() });
      await purge.register(jobs);
      return purge;
    }, inject: [Db, BILLING_PORTS, PlatformJobs, PgLegalHolds, FirmPurgeRegistry, { token: CLOSURE_ARCHIVE, optional: true }] },
  ],
} satisfies Feature;
