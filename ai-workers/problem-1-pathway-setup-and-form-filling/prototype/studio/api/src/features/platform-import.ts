// PF-10b part 1 (R1.35): the one import engine's routes (api/src/platform/import/). Targets register on IMPORT_TARGETS
// (PF-10t registers people); until one does, the engine lists none and refuses every upload by name. The file store is
// the app's LocalFiles token (EntitledFiles: the plan's storage limit applies, front-office-retainers.ts); audit is
// PF-0p's AuditPort over audit_event; the run is a job on PF-14's PlatformJobs (STANDARDS §3), registered once. Part 2: the
// undo job, the PF-18n notification (NOTIFICATION_PORT) and the `import` item's labeller.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import type { FilesPort } from "../../../ports/files.ts";
import { ImportTargets, type ImportPrograms } from "../../../ports/import-target.ts";
import type { JobPort } from "../../../ports/jobs.ts";
import type { NotificationPort } from "../../../ports/notifications.ts";
import { LocalFiles } from "../front-office/files.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { ImportService, RUN_JOB, UNDO_JOB, VIEW_KEY } from "../platform/import/engine.ts";
import { firmScope } from "../platform/firm-scope.ts";
import type { StaffContext } from "../platform/identity/keys.ts";
import { NotificationLabels, type ItemLabel } from "../platform/notifications/labels.ts";
import { NOTIFICATION_PORT } from "../platform/notifications/store.ts";
import { ImportController } from "../platform/import/routes.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";

/** The registry every area adds its import targets to (one per app). */
export const IMPORT_TARGETS = Symbol.for("platform.ImportTargets");
/** AG18-CLOSEDa: what program names may be mapped to (features/import-programs.ts provides it). */
export const IMPORT_PROGRAMS = Symbol.for("platform.ImportPrograms");

const registered = new WeakSet<JobPort>();
/** Registers the run job's handler when the app starts (before PF-14's worker starts). */
export async function registerImportJobs(jobs: JobPort, svc: ImportService): Promise<void> {
  if (registered.has(jobs)) return;
  registered.add(jobs);
  await jobs.handle(RUN_JOB, async (job) => { if (job.firmId) await svc.work(job.firmId, String(job.payload.batchId)); });
  await jobs.handle(UNDO_JOB, async (job) => { if (job.firmId) await svc.undoWork(job.firmId, String(job.payload.batchId), String(job.payload.staffId)); });
}
/** PF-10b part 2 (AG-18-22): the words and page of an `import` notification — the reader's own firm's imports, for a
 *  reader who may view import reports; any other id is left out (labels.ts shows it unlabelled). */
export async function importLabels(db: PrismaClient, targets: ImportTargets<Prisma.TransactionClient>, reader: StaffContext, ids: string[]): Promise<Map<string, ItemLabel>> {
  const out = new Map<string, ItemLabel>();
  if (!ids.length || !reader.keys.includes(VIEW_KEY)) return out;
  const rows = await db.platImportBatch.findMany({ where: firmScope(reader.firmId, { id: { in: ids } }), select: { id: true, targetKey: true, sourceName: true, state: true } });
  const ended: Record<string, string> = { COMPLETED: "done", PARTIAL: "done with errors", FAILED: "nothing imported", UNDONE: "undone" };
  for (const b of rows) out.set(b.id, { label: `Import of ${(targets.get(b.targetKey)?.label ?? b.targetKey).toLowerCase()} from ${b.sourceName.slice(0, 80)}${ended[b.state] ? `: ${ended[b.state]}` : ""}`.slice(0, 200), link: `/platform/import/${b.id}` });
  return out;
}
@Injectable()
export class ImportNotificationLabels implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(IMPORT_TARGETS) private readonly targets: ImportTargets<Prisma.TransactionClient>, @Inject(NotificationLabels) private readonly labels: NotificationLabels) {}
  onModuleInit() { this.labels.register("import", (reader, ids) => importLabels(this.db, this.targets, reader, ids)); }
}
@Injectable()
export class ImportJobs implements OnModuleInit {
  constructor(@Inject(PlatformJobs) private readonly jobs: JobPort, @Inject(ImportService) private readonly svc: ImportService) {}
  onModuleInit() { return registerImportJobs(this.jobs, this.svc); }
}

export default {
  controllers: [ImportController],
  providers: [
    { provide: IMPORT_TARGETS, useFactory: () => new ImportTargets<Prisma.TransactionClient>() },
    { provide: ImportService, useFactory: (db: Db, files: FilesPort, targets: ImportTargets<Prisma.TransactionClient>, jobs: JobPort, notifications: NotificationPort<Prisma.TransactionClient>, programs?: ImportPrograms) => new ImportService({ db, audit: auditEvent, files, targets, jobs, notifications, programs }), inject: [Db, LocalFiles, IMPORT_TARGETS, PlatformJobs, NOTIFICATION_PORT, { token: IMPORT_PROGRAMS, optional: true }] },
    ImportJobs,
    ImportNotificationLabels,   // PF-10b part 2: the `import` item's words and page in the person's notifications
  ],
} satisfies Feature;
