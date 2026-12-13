// PF-29e (R1.75 part p3; shape screens/tk-tasks/shape-r175.md p3; concept r2.1 BR-13; AG-13-62, -63, -64, BR-19): a
// leaver's open tasks. `GET /api/platform/staff/:id/open-tasks` reads them first (the count, the first 10 as the reader
// may see them, and who may receive them: active staff of this firm whose role holds agent/task:view.own, never the
// leaver). The deactivate request carries the choice, `tasks: { to: <staff id> } | "unassign"`, and PF-6's deactivation
// applies it in its own transaction (handOverOnDeactivate), tasks opened meanwhile included: open tasks only (completed
// and cancelled keep their owner), one audit line per task, and a refusal or a failure anywhere moves none. No choice →
// nothing moves (the person shows "(Inactive) <name>" on them). Suspending moves nothing (AG-13-64): only deactivation
// calls this.
import { Controller, Get, HttpException, Inject, Injectable, Param, Req } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../core.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { firmScope, notInFirm } from "../firm-scope.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../http/input.ts";
import { holdsKey } from "../identity/catalogue.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../identity/keys.ts";
import { healed, KEY, OPEN_STATUSES, Tasks, type TaskView } from "./service.ts";
import { registerWorkHandover, type WorkHandoverPort } from "../../../../ports/work-handover.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIRST = 10;

/** The deactivate request's `tasks`: to one colleague, or back to Unassigned. */
export const TasksChoice = z.union([z.literal("unassign"), z.strictObject({ to: z.string().regex(UUID, "Choose a member of your firm").transform((s) => s.toLowerCase()) })]);
export type TasksChoice = z.output<typeof TasksChoice>;

const refused = (detail: string, field: string): never => {
  throw new HttpException({ type: "https://expatready.local/problems/task-handover-refused", title: "Nothing changed", status: FIELD_ERROR_STATUS, detail, code: "INVALID", fields: { tasks: field } }, FIELD_ERROR_STATUS);
};
const openOf = (firmId: string, staffId: string) => firmScope(firmId, { assigneeStaffId: staffId, archivedAt: null, status: { in: [...OPEN_STATUSES] } });

/** Who may receive a leaver's tasks: active staff of the firm whose role holds agent/task:view.own, never the leaver;
 *  with no leaver (PF-29f's Assign… and Reassign… pickers), everyone who may receive a task. */
export async function receivers(db: PrismaClient | Tx, firmId: string, leaverId: string | null): Promise<{ id: string; name: string }[]> {
  return db.$queryRaw<{ id: string; name: string }[]>`
    select s.id::text, s.display_name as name from platform_staff s
     where s.firm_id = ${firmScope(firmId).firmId}::uuid and s.status = 'ACTIVE' and (${leaverId}::uuid is null or s.id <> ${leaverId}::uuid)
       and exists (select 1 from platform_role_grant g join platform_role_permission rp on rp.role = g.role
                    where g.firm_id = s.firm_id and g.staff_id = s.id and g.ended_at is null and rp.permission_key = ${KEY.own})
     order by s.display_name, s.id`;
}

/** Applies the choice inside the deactivation's transaction (after the person's status changed). `undefined` → nothing
 *  moves. A target that is the leaver, of another firm, not active or without task keys → 422, so the deactivation
 *  rolls back with it. Returns the number moved. */
export async function handOverOnDeactivate(tx: Tx, c: { firmId: string; actor: string; leaverId: string; leaverName?: string }, raw: unknown): Promise<{ moved: number; to: string | null } | null> {
  if (raw === undefined) return null;
  const p = TasksChoice.safeParse(raw);
  if (!p.success) refused("Choose who gets their open tasks, or leave them unassigned.", Object.values(fieldsOf(p.error))[0] ?? "Choose a colleague, or \"unassign\".");
  const choice = p.data!, to = choice === "unassign" ? null : choice.to;
  if (to) {
    if (to === c.leaverId) refused("Choose someone other than the person leaving.", "Choose someone else.");
    // The receiver's row is held (for share) to the end, so they cannot be deactivated meanwhile (as Tasks.activeStaff).
    const [r] = await tx.$queryRaw<{ status: string }[]>`select status::text from platform_staff where firm_id = ${firmScope(c.firmId).firmId}::uuid and id = ${to}::uuid for share`;
    if (!r) refused("Choose a member of your firm.", "Choose a member of your firm.");
    if (r!.status !== "ACTIVE") refused("Choose an active member of your firm.", "This person is not active: choose someone else.");
    if (!(await holdsKey(tx as never, c.firmId, to, KEY.own))) refused("Choose someone who can see tasks.", "This person's roles give them no tasks: choose someone else.");
  }
  // #4745 review (no N+1): the leaver's open tasks read and locked in one query, moved in one update; only a row part 1
  // saved with blank-looking padding is written on its own (healed, so the table's padding checks pass). The audit lines
  // stay one per task, each through AuditPort (AG-13-63; the port writes one line per call).
  const rows = await tx.$queryRaw<{ id: string; title: string; category: string | null; status: string; version: number }[]>`
    select id::text, title, category, status::text, version from plat_task where firm_id = ${firmScope(c.firmId).firmId}::uuid and assignee_staff_id = ${c.leaverId}::uuid
       and archived_at is null and status::text in ('OPEN', 'IN_PROGRESS') order by created_at, id for update`;
  const data = { assigneeStaffId: to, assignedBy: to ? c.actor : null, version: { increment: 1 } };
  const padded = rows.filter((r) => Object.keys(healed(r)).length > 0), plain = rows.filter((r) => !padded.includes(r));
  if (plain.length) await tx.platTask.updateMany({ where: firmScope(c.firmId, { id: { in: plain.map((r) => r.id) } }), data });
  for (const r of padded) await tx.platTask.update({ where: { id: r.id }, data: { ...healed(r), ...data } });
  for (const r of rows) {
    await auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: "plat.task.handover", entity: "plat_task", entityKey: r.id,
      summary: to ? "Task handed over (its owner was deactivated)" : "Task unassigned (its owner was deactivated)",
      detail: { taskId: r.id, from: c.leaverId, ...(c.leaverName ? { fromName: c.leaverName } : {}), to, version: r.version + 1, status: r.status },
      before: { assignee: c.leaverId, version: r.version }, after: { assignee: to, version: r.version + 1 } });
  }
  return { moved: rows.length, to };
}

/** AG1-LEAVER (ports/work-handover.ts): the tasks part of "Hand all open work to ___", the same move as above (skip →
 *  Unassigned, the audit line's `fromName` naming the leaver for "From <name>"). */
export const taskWorkHandover: WorkHandoverPort = {
  kind: "tasks",
  keys: [KEY.own],
  async open(db, c) {
    const rows = await (db as Tx).platTask.findMany({ where: openOf(c.firmId, c.leaverId), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { title: true } });
    return { kind: "tasks", label: "Open tasks", count: rows.length, first: rows.slice(0, 5).map((r) => r.title), notes: [] };
  },
  async apply(tx, c) {
    const r = await handOverOnDeactivate(tx as Tx, { firmId: c.firmId, actor: c.actor, leaverId: c.leaverId, leaverName: c.leaverName }, c.to ? { to: c.to } : "unassign");
    const n = r?.moved ?? 0;
    return { kind: "tasks", moved: c.to ? n : 0, unassigned: c.to ? 0 : n, needs: [] };
  },
};
registerWorkHandover(taskWorkHandover);

@Injectable()
export class TaskHandover {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Tasks) private readonly tasks: Tasks) {}

  /** GET open-tasks (agent/staff:manage, the deactivate key): the count, the first 10 the reader may read (the rest of
   *  the first 10 counted in `hidden`, never named), and who may receive them. Another firm's or a malformed id → 404. */
  async openTasks(s: StaffContext, staffId: string): Promise<{ count: number; first: TaskView[]; hidden: number; receivers: { id: string; name: string }[] }> {
    if (!UUID.test(staffId)) return notInFirm("staff member");
    const id = staffId.toLowerCase();
    if (!(await this.db.platformStaff.findFirst({ where: firmScope(s.firmId, { id }), select: { id: true } }))) return notInFirm("staff member");
    const where = openOf(s.firmId, id);
    const [count, rows, people] = await Promise.all([
      this.db.platTask.count({ where }),
      this.db.platTask.findMany({ where, orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }], take: FIRST }),
      receivers(this.db, s.firmId, id),
    ]);
    const first = await this.tasks.views(s, rows);
    return { count, first, hidden: rows.length - first.length, receivers: people };
  }
}

@Controller("api/platform/staff")
export class TaskHandoverController {
  constructor(@Inject(TaskHandover) private readonly h: TaskHandover) {}
  @Get(":id/open-tasks") @PermissionKeys("agent/staff:manage")
  openTasks(@Req() r: { platform?: StaffContext }, @Param("id") id: string) { return this.h.openTasks(staffOf(r), id); }
}
