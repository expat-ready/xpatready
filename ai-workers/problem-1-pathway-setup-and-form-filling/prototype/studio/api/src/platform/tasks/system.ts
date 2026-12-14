// AG11-DOCCHASE (R1.63; AG-11-96; AG-13-1): a task the system makes for a module's own event (no person asked for it),
// in the caller's transaction. Once per firm and source (plat_task.source_key, unique per firm): the same event read
// again makes none. Its assignee is an active staff member of the firm or nobody (Unassigned), never someone the firm
// deactivated (AG-1-47); the person given it is told (TASK_ASSIGNED), and one audit line names the system door.
import type { Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../../ports/notifications.ts";
import { firmScope } from "../firm-scope.ts";
import { valuesOf } from "./service.ts";

type Tx = Prisma.TransactionClient;
export type SystemTask = {
  firmId: string;
  /** `system:<door>` (AuditActor's system words). */
  by: `system:${string}`;
  /** Unique per firm: the event the task is made for (`doc.received:<document id>`). */
  sourceKey: string;
  host: { type: "case" | "case_client"; id: string };
  title: string;
  description?: string | null;
  category?: string | null;
  /** A staff id of the firm; inactive or not the firm's → Unassigned. */
  assigneeStaffId?: string | null;
};

/** Makes the task, or returns null when the firm already has a task for this source. */
export async function systemTask(tx: Tx, audit: AuditPort<Tx>, notify: NotificationPort<Tx> | undefined, t: SystemTask): Promise<{ id: string; assigneeStaffId: string | null } | null> {
  const firmId = firmScope(t.firmId).firmId;
  const had = await tx.platTask.findFirst({ where: firmScope(firmId, { sourceKey: t.sourceKey }), select: { id: true } });
  if (had) return null;
  const who = t.assigneeStaffId ? await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: t.assigneeStaffId, status: "ACTIVE" as const }), select: { id: true } }) : null;
  const made = await tx.$queryRaw<{ id: string }[]>`INSERT INTO plat_task (firm_id, host_type, host_id, title, description, category, assignee_staff_id, assigned_by, source_key, created_by)
    VALUES (${firmId}::uuid, ${t.host.type}, ${t.host.id}::uuid, ${t.title}, ${t.description ?? null}, ${t.category ?? null}, ${who?.id ?? null}::uuid, ${who ? t.by : null}, ${t.sourceKey}, ${t.by})
    ON CONFLICT (firm_id, source_key) DO NOTHING RETURNING id`;
  if (!made.length) return null;
  const row = await tx.platTask.findFirstOrThrow({ where: firmScope(firmId, { id: made[0].id }) });
  await audit.record(tx, { firmId, actor: t.by, action: "plat.task.create", entity: "plat_task", entityKey: row.id, summary: "Task added",
    detail: { taskId: row.id, hostType: row.hostType, version: row.version, status: row.status }, before: null, after: valuesOf(row) });
  if (row.assigneeStaffId && notify) await notify.notify(tx, { staffId: row.assigneeStaffId }, NOTIFICATION_KIND.TASK_ASSIGNED, { kind: "task", id: row.id });
  return { id: row.id, assigneeStaffId: row.assigneeStaffId };
}
