// PF-29c (R1.75 part 2b; concept r2.1 BR-6, BR-8; AG-13-6, BR-14): bulk actions on up to 200 tasks — reassign,
// reprioritise, reschedule, complete, archive (soft: archived_at, only a closed task; never a delete). All or nothing in
// one transaction: the tasks are locked, then every one is checked as its single action would be (the host visible, the
// action's key, its state); one id that is not readable (another firm's, archived, unknown, hidden) or refused changes
// nothing. One audit line per changed task. The route needs `agent/task:bulk`; more than 200 ids is a 400.
import { HttpException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { FIELD_ERROR_STATUS, fieldsOf } from "../http/input.ts";
import { firmScope } from "../firm-scope.ts";
import type { StaffContext } from "../identity/keys.ts";
import type { HostView } from "./hosts.ts";
import { FIRM_TX } from "../identity/session/firm-lock.ts";
import { dueInstant, healed, zoneIn, type ZoneNames, KEY, OPEN_STATUSES, PRIORITIES, type TaskDeps, type TaskRow, type Tasks, type TaskView } from "./service.ts";

export const BULK_MAX = 200;
export const BULK_ACTIONS = ["reassign", "reprioritise", "reschedule", "complete", "archive"] as const;
type Action = (typeof BULK_ACTIONS)[number];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DueDate = z.strictObject({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A date as 2026-11-25"), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "A time as 17:30").nullish() })
  .refine((d) => { const [y, m, day] = d.date.split("-").map(Number); const t = new Date(Date.UTC(y!, m! - 1, day!)); return t.getUTCFullYear() === y && t.getUTCMonth() === m! - 1 && t.getUTCDate() === day && y! >= 2000 && y! <= 2100; }, { message: "A real date between 2000 and 2100", path: ["date"] });
const ACTION_WORDS = "Choose what to do: reassign, reprioritise, reschedule, complete or archive.";
const IDS = z.array(z.string().regex(UUID, "A task id")).min(1);
/** PF-28: every field any action takes, each checked by its own type, so an unknown field, a wrong action and every other
 *  field that needs a change are named; read together with the chosen action's own schema and refused once (QA-883 (b):
 *  a wrong or missing action no longer hides the rest, and a field the action needs is named with them, review r1 I1). */
const BulkKeys = z.strictObject({ action: z.custom<Action>((v) => (BULK_ACTIONS as readonly unknown[]).includes(v), ACTION_WORDS),   // custom: its words are kept (fieldsOf rewords an enum's)
  ids: IDS, assigneeStaffId: z.string().regex(UUID, "A staff member of this firm").nullable().optional(),
  priority: z.enum(PRIORITIES).optional(), due: DueDate.nullable().optional() });
export const BulkBody = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("reassign"), ids: IDS, assigneeStaffId: z.string().regex(UUID, "A staff member of this firm").transform((s) => s.toLowerCase()).nullable() }),
  z.strictObject({ action: z.literal("reprioritise"), ids: IDS, priority: z.enum(PRIORITIES) }),
  // Bulk "Due date…" keeps each task's own zone and sets the date in it (BR-2); null clears the due date.
  z.strictObject({ action: z.literal("reschedule"), ids: IDS, due: DueDate.nullable() }),
  z.strictObject({ action: z.literal("complete"), ids: IDS }),
  z.strictObject({ action: z.literal("archive"), ids: IDS }),
], { error: ACTION_WORDS });

const problem = (status: number, detail: string, ids: string[]): never => {
  throw new HttpException({ type: "https://expatready.local/problems/task-bulk-refused", title: "Nothing changed", status, detail, ids }, status);
};
/** The tasks' own 422 (as tasks/service.ts's parse answers), with every field named. */
const refuse = (fields: Record<string, string>): never => {
  throw new HttpException({ type: "https://expatready.local/problems/task-refused", title: "Task not saved", status: FIELD_ERROR_STATUS, detail: "Please check the highlighted details.", code: "INVALID", fields }, FIELD_ERROR_STATUS);
};
const tasksWord = (n: number) => (n === 1 ? "1 task" : `${n} tasks`);

export class TaskBulk {
  constructor(private readonly tasks: Tasks, private readonly deps: TaskDeps) {}
  private now() { return this.deps.now ? this.deps.now() : new Date(); }

  /** `changedIds` names every task changed; `items` only those the person may still read after it (break r2 m3: a task an
   *  :assign-only person hands to a colleague is no longer theirs to read). */
  async run(s: StaffContext, body: unknown): Promise<{ changed: number; changedIds: string[]; items: TaskView[] }> {
    const raw = (body ?? {}) as { ids?: unknown };
    if (Array.isArray(raw.ids) && raw.ids.length > BULK_MAX) problem(400, `Choose up to ${BULK_MAX} tasks at a time.`, []);
    // One 422 names every field: the fields' own types and the action's required fields together (review r1 I1).
    const k = BulkKeys.safeParse(body ?? {}), u = BulkBody.safeParse(body ?? {});
    if (!k.success || !u.success) refuse({ ...(u.success ? {} : fieldsOf(u.error)), ...(k.success ? {} : fieldsOf(k.error)) });
    const b = u.data!;
    const ids = [...new Set(b.ids.map((i) => i.toLowerCase()))];
    // Zones are read before the transaction (#3635 round-3 N1: never a second connection inside it).
    const myZone = b.action === "reschedule" ? await this.tasks.readerZone(s) : "UTC";
    // Fresh review nit: a record's zone is used only when it is on the zone list, as one task's edit does (zoneOf).
    const names = b.action === "reschedule" ? await this.tasks.zoneNames() : new Map<string, string>();
    const firmId = firmScope(s.firmId).firmId, actor = this.tasks.actor(s);
    return this.deps.db.$transaction(async (tx) => {
      await tx.$queryRaw`select id from plat_task where firm_id = ${firmId}::uuid and id = any(${ids}::uuid[]) and archived_at is null order by id for update`;
      const rows = await tx.platTask.findMany({ where: firmScope(firmId, { id: { in: ids }, archivedAt: null }) as Prisma.PlatTaskWhereInput });
      const hosts = await this.tasks.hostsOf(s, rows, tx);
      const byId = new Map(rows.map((r) => [r.id, r]));
      // Not readable = not found, as one task's read is (PF-3: another firm's or a hidden task is never named).
      const unseen = ids.filter((id) => { const r = byId.get(id); return !r || !this.tasks.canRead(s, r, hosts.get(id)); });
      if (unseen.length) problem(404, `Nothing changed: ${tasksWord(unseen.length)} could not be found.`, unseen);
      const refused = rows.filter((r) => !this.may(s, b.action, r, hosts.get(r.id) ?? null)).map((r) => r.id);
      if (refused.length) problem(403, `Nothing changed: you cannot do this to ${tasksWord(refused.length)}.`, refused);
      const open = (r: TaskRow) => (OPEN_STATUSES as readonly string[]).includes(r.status);
      const wrongState = rows.filter((r) => (b.action === "archive" ? open(r) : !open(r))).map((r) => r.id);
      if (wrongState.length) problem(409, b.action === "archive" ? `Nothing changed: only done or cancelled tasks can be archived (${tasksWord(wrongState.length)} still open).` : `Nothing changed: ${tasksWord(wrongState.length)} already closed. Reopen them first.`, wrongState);
      if (b.action === "reassign" && b.assigneeStaffId) await this.tasks.activeStaff(tx, firmId, b.assigneeStaffId);

      const out: TaskRow[] = [];
      for (const r of rows) {
        const data = this.change(b, r, hosts.get(r.id) ?? null, myZone, actor, names);
        if (!data) { out.push(r); continue; }
        await tx.platTask.updateMany({ where: firmScope(firmId, { id: r.id }) as Prisma.PlatTaskWhereInput, data: { ...healed(r), ...data, version: { increment: 1 } } });
        const after = await tx.platTask.findFirstOrThrow({ where: firmScope(firmId, { id: r.id }) as Prisma.PlatTaskWhereInput });
        await this.tasks.audit(tx, s, after, `plat.task.bulk.${b.action}`, `Task ${SUMMARY[b.action]} (bulk)`, r);
        if (after.assigneeStaffId !== r.assigneeStaffId) await this.tasks.told(tx, s, after.id, after.assigneeStaffId);
        out.push(after);
      }
      const changedIds = out.filter((r, i) => r !== rows[i]).map((r) => r.id);
      return { changed: changedIds.length, changedIds, items: await this.tasks.views(s, out, tx) };
    }, FIRM_TX);   // review N2: up to 200 changes and audit lines in one transaction (about 1 s measured)
  }

  /** Who may do it to one task: the single action's own rule (service.ts, BR-8). */
  private may(s: StaffContext, action: Action, r: TaskRow, host: HostView | null): boolean {
    const has = (k: string) => s.keys.includes(k);
    if (action === "complete") return r.assigneeStaffId === s.staffId || (has(KEY.edit) && !!host);
    if (action === "reassign") return has(KEY.assign) && !!host;
    return has(KEY.edit) && !!host;
  }

  /** What changes on one task, or null when nothing would. */
  private change(b: z.output<typeof BulkBody>, r: TaskRow, host: HostView | null, myZone: string, actor: string, names: ZoneNames): Prisma.PlatTaskUncheckedUpdateManyInput | null {
    switch (b.action) {
      case "reassign": return b.assigneeStaffId === r.assigneeStaffId ? null : { assigneeStaffId: b.assigneeStaffId, assignedBy: b.assigneeStaffId ? actor : null };
      case "reprioritise": return b.priority === r.priority ? null : { priority: b.priority };
      case "reschedule": {
        if (b.due === null) return r.dueAt === null ? null : { dueAt: null, dueZone: null };
        const zone = zoneIn(names, r.dueZone) ?? zoneIn(names, host?.zone) ?? myZone, dueAt = dueInstant(b.due, zone);
        // Break m4: the same due time in the same zone changes nothing (no version, no audit line).
        return r.dueAt?.getTime() === dueAt.getTime() && r.dueZone === zone ? null : { dueAt, dueZone: zone };
      }
      case "complete": return { status: "COMPLETED", completedAt: this.now(), completedBy: actor };
      case "archive": return { archivedAt: this.now() };
    }
  }
}

const SUMMARY: Record<Action, string> = { reassign: "reassigned", reprioritise: "priority changed", reschedule: "due date changed", complete: "done", archive: "archived" };
