// PF-29b (R1.75 part p1; concept r2.1 BR-3, -5, -8, -10, -19; AG-13-1, -2, -8, -62, -67): one task and its changes. Read: the
// assignee and maker always (a host they cannot see is "Restricted": no name, type or link), others need view.all and the
// host's own rule, else 404. Change (BR-8): edit, cancel, reopen need :edit; assign :assign; Take it :assign or view.all
// with :edit; Done the assignee or :edit; all but Done need the host visible. Assignees are active staff of the firm with
// task keys. Each change names its version (409 when stale; the first Take it wins, the second names the winner) and
// writes one audit line in its transaction.
import { HttpException } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { TZDate } from "@date-fns/tz";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { OfficeClockPort } from "../../../../ports/offices.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../../ports/notifications.ts";
import { firmScope, notInFirm } from "../firm-scope.ts";
import { fieldsOf, FIELD_ERROR_STATUS, idParam } from "../http/input.ts";
import { forbidden, type StaffContext } from "../identity/keys.ts";
import { TIME_ZONE } from "../settings.ts";
import { holdsKey } from "../identity/catalogue.ts";
import { lockRequestKey, requestHash } from "../idempotency.ts";
import { CONTEXT_TYPES, HOST_TYPES, refKey, type HostView, type TaskHosts } from "./hosts.ts";

type Tx = Prisma.TransactionClient;
type Row = Awaited<ReturnType<PrismaClient["platTask"]["findFirstOrThrow"]>>;
export const KEY = { own: "agent/task:view.own", all: "agent/task:view.all", create: "agent/task:create", edit: "agent/task:edit", assign: "agent/task:assign", bulk: "agent/task:bulk" } as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const OPEN_STATUSES = ["OPEN", "IN_PROGRESS"] as const;
export const CHANGED = "This task changed. Reload to see it.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Break m3: hidden and line-breaking characters refused; ZWJ and ZWNJ kept (Persian, Hindi, emoji); a letter or digit needed.
const HIDDEN = /[\p{Cc}\u00ad\u061c\u180e\u200b\u200e\u200f\u2028-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb\u{e0000}-\u{e007f}]/u;
const CONTROL = HIDDEN;
const LONG_CONTROL = { test: (s: string) => HIDDEN.test(s.replace(/[\t\n\r]/g, "")) };
/** The word rule's strip (part 2c review r1 I1): what remains once ASCII punctuation and spaces, blank-looking and hidden
 *  characters, symbol and emoji blocks are taken out must hold a letter or digit, so "①" or "々" alone is a 422 on the
 *  field. The service's rule alone: the table keeps no word check (Lead 13, option 1 on #4548). */
const TABLE_STRIP = new RegExp("[\\u{20}-\\u{2f}\\u{3a}-\\u{40}\\u{5b}-\\u{60}\\u{7b}-\\u{a0}\\u{ad}\\u{2000}-\\u{206f}\\u{3000}-\\u{303f}\\u{feff}\\u{3164}\\u{ffa0}\\u{2800}\\u{2190}-\\u{2bff}\\u{1f000}-\\u{1faff}\\u{e0000}-\\u{e007f}]", "gu");   // the migration's ranges; controls are refused before (HIDDEN), Hangul fillers and variation selectors (U+FE00-FE0F, emoji presentation) are stripped in HAS_WORD
const HAS_WORD = (s: string) => { const t = s.replace(/[\u115f\u1160\u3164\uffa0]/g, "").replace(/\p{Variation_Selector}/gu, ""); return /[\p{L}\p{N}]/u.test(t) && t.replace(TABLE_STRIP, "").length > 0; };
const chars = (s: string) => [...s].length;
/** #4421 carried item: blank-looking padding (no-break, ideographic and Hangul fillers, blank braille) is trimmed with
 *  ordinary spaces; zero-width and other hidden characters stay refused (HIDDEN), never silently dropped. */
const tidy = (s: string) => s.normalize("NFC").replace(/^[\s\u115f\u1160\u3164\uffa0\u2800]+|[\s\u115f\u1160\u3164\uffa0\u2800]+$/gu, "");

/** A title: what needs doing, 1-200 characters on one line (AG-13-1). */
const Title = z.string().transform(tidy).pipe(z.string().refine((s) => s.length > 0 && HAS_WORD(s), "Write what needs doing (up to 200 characters)").refine((s) => chars(s) <= 200, "Write what needs doing (up to 200 characters)").refine((s) => !CONTROL.test(s), "One line, no hidden characters"));
const Description = z.string().nullish().transform((v) => (v == null || !tidy(v) ? null : v.normalize("NFC").trimEnd())).refine((v) => v === null || chars(v) <= 5000, "Details: up to 5,000 characters").refine((v) => v === null || !LONG_CONTROL.test(v), "No hidden characters");
// Only an ordinary-blank category is "none"; one of blank-looking characters alone stays refused (break p2a m3).
const Category = z.string().nullish().transform((v) => (v == null || !v.trim() ? null : tidy(v))).refine((v) => v === null || chars(v) <= 40, "A category: up to 40 characters").refine((v) => v === null || !CONTROL.test(v), "One line, no hidden characters").refine((v) => v === null || HAS_WORD(v), "A category needs a letter or a digit");
/** A zone is one both sides know (#3635 review r2 M2, break m1; p1 review r3 N2, N4): a region name or UTC that the firm's
 *  setting accepts (settings.ts TIME_ZONE) and PostgreSQL lists (pg_timezone_names), kept as IANA spells it (Asia/Kolkata
 *  stays Asia/Kolkata; a retired name such as US/Pacific-New is in neither), matched in any letter case ("utc",
 *  "asia/kolkata"). The table's shape check (migration 20261130211100) is the same pattern. */
const ZONE_SHAPE = /^([A-Z][A-Za-z]*(\/[A-Za-z0-9_+-]+)+|UTC)$/;
const zoneRule = (z0: string) => ZONE_SHAPE.test(z0) && TIME_ZONE.schema.safeParse(z0).success;
export type ZoneNames = Map<string, string>;
/** One zone from the list, by any letter case, or null. */
export const zoneIn = (names: ZoneNames, z0: unknown): string | null => (typeof z0 === "string" && z0.length <= 64 ? names.get(z0.toLowerCase()) ?? null : null);
/** A due date in a zone (the record's office zone when none is named): a date, and a time or the end of that day. */
const Due = z.strictObject({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A date as 2026-11-25"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "A time as 17:30").nullish(),
  zone: z.string().max(64, "A time zone from the list").nullish(),   // checked against the list in zoneOf (PostgreSQL's names)
}).refine((d) => { const [y, m, day] = d.date.split("-").map(Number); const t = new Date(Date.UTC(y!, m! - 1, day!)); return t.getUTCFullYear() === y && t.getUTCMonth() === m! - 1 && t.getUTCDate() === day && y! >= 2000 && y! <= 2100; }, { message: "A real date between 2000 and 2100", path: ["date"] });
const StaffId = z.string().regex(UUID, "A staff member of this firm").transform((s) => s.toLowerCase());
const Version = z.number().int().min(1);

export const CreateTask = z.strictObject({
  host: z.strictObject({ type: z.enum(HOST_TYPES), id: z.string().regex(UUID).nullish(), contextType: z.enum(CONTEXT_TYPES).nullish(), contextId: z.string().regex(UUID).nullish() }),
  title: Title, description: Description.optional(), category: Category.optional(), due: Due.nullish(),
  assigneeStaffId: StaffId.nullish(), priority: z.enum(PRIORITIES).optional(),
});
export const EditTask = z.strictObject({ version: Version, title: Title.optional(), description: Description.optional(), category: Category.optional(), due: Due.nullish(), priority: z.enum(PRIORITIES).optional() });
export const AssignTask = z.strictObject({ version: Version, assigneeStaffId: StaffId.nullable() });
export const VersionOnly = z.strictObject({ version: Version });
export const CancelTask = z.strictObject({ version: Version, reason: z.string().transform(tidy).pipe(z.string().refine((s) => s.length > 0 && HAS_WORD(s), "Give a reason for cancelling").refine((s) => chars(s) <= 500, "A reason: up to 500 characters").refine((s) => !CONTROL.test(s), "One line, no hidden characters")) });

const refused = (detail: string, fields: Record<string, string> = {}): never => {
  throw new HttpException({ type: "https://expatready.local/problems/task-refused", title: "Task not saved", status: FIELD_ERROR_STATUS, detail, code: "INVALID", fields }, FIELD_ERROR_STATUS);
};
const keyReused = (): never => {
  throw new HttpException({ type: "https://expatready.local/problems/idempotency-key-reused", title: "Request key already used", status: FIELD_ERROR_STATUS, detail: "This request key was already used for a different task.", code: "IDEMPOTENCY_KEY_REUSED" }, FIELD_ERROR_STATUS);
};
const conflict = (detail: string, extra: Record<string, unknown> = {}): never => {
  throw new HttpException({ type: "https://expatready.local/problems/task-conflict", title: "Task not changed", status: 409, detail, ...extra }, 409);
};
export function parse<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const r = schema.safeParse(body ?? {});
  return r.success ? r.data : refused("Please check the highlighted details.", fieldsOf(r.error));
}

/** The instant of a due date in its zone; a date alone is due by the end of that day (23:59). */
export function dueInstant(d: { date: string; time?: string | null }, zone: string): Date {
  const [y, m, day] = d.date.split("-").map(Number), [h, mi] = (d.time ?? "23:59").split(":").map(Number);
  return new Date(new TZDate(y!, m! - 1, day!, h!, mi!, 0, zone).getTime());
}

/** PF-29f p4 review r1 I4: the staff id of a task's maker (`staff:<id>`), else null (a system maker). */
export const maker = (r: { createdBy: string }) => { const m = /^staff:([0-9a-f-]{36})$/i.exec(r.createdBy); return m ? m[1]!.toLowerCase() : null; };
/** A person as a task shows them: name, and whether they are still active (AG-7-42: "(Inactive) Name"). */
export type PersonView = { id: string; name: string; status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED" };
export type TaskView = {
  id: string; version: number; title: string; description: string | null; category: string | null;
  dueAt: string | null; dueZone: string | null; priority: string; status: string; cancelReason: string | null;
  completedAt: string | null; completedBy: string | null; assignee: PersonView | null; createdBy: string; createdAt: string;
  /** PF-29f p4 review r1 I4 (BR-10 "created by"): the maker by name, when a staff member made it and the read named them; null otherwise. */
  createdByPerson?: PersonView | null;
  hostType: string | null; host: HostView | "RESTRICTED"; context: { type: string; id: string } | null;
};
const cut = (d: string | null) => (d === null || d.length <= 3990 ? d : `${[...d].slice(0, 1990).join("")}…`);
export const valuesOf = (r: Row) => ({ title: r.title, description: cut(r.description), descriptionChars: r.description === null ? 0 : [...r.description].length, category: r.category, assignee: r.assigneeStaffId, dueAt: r.dueAt?.toISOString() ?? null, dueZone: r.dueZone,
  priority: r.priority, status: r.status, cancelReason: r.cancelReason, hostType: r.hostType, host: r.hostId, contextType: r.contextType, context: r.contextId, version: r.version });

export type { Row as TaskRow };
/** Part 2c review r1-r2 I2 (Lead 13, option 1 on #4548): every change also writes the title and category trimmed, so a row
 *  part 1 saved with blank-looking padding (String.trim kept Hangul fillers and blank braille) passes the table's padding
 *  checks on its next change instead of failing it (a 500). Only what differs is written; an emptied category is none. */
export function healed(r: Pick<Row, "title" | "category">): { title?: string; category?: string | null } {
  const title = tidy(r.title), category = r.category === null ? null : tidy(r.category) || null;
  return { ...(title !== r.title && title.length > 0 ? { title } : {}), ...(category !== r.category ? { category } : {}) };
}
/** Marks a create answered from an earlier request with the same Idempotency-Key (the route answers 200, not 201). */
export const REPEATED: unique symbol = Symbol("repeated");
export type TaskDeps = { db: PrismaClient; audit: AuditPort<Tx>; hosts: TaskHosts; offices: OfficeClockPort; now?: () => Date; notify?: NotificationPort<Tx> };

export class Tasks {
  constructor(private readonly deps: TaskDeps) {}
  private now() { return this.deps.now ? this.deps.now() : new Date(); }
  actor(s: StaffContext) { return `staff:${s.staffId}`; }
  private has(s: StaffContext, k: string) { return s.keys.includes(k); }
  private mine(s: StaffContext, r: Row) { return r.assigneeStaffId === s.staffId || r.createdBy === this.actor(s); }
  /** Who may read a task (BR-3, AG-13-67): its assignee or maker always; anyone else needs the host visible and view.all,
   *  or, for an open unassigned task that is not a lead's, agent/task:assign (AG-13-62: the Unassigned list is theirs to hand
   *  out; #4470 break M1). A closed one is view.all's (AG-13-62 lists open tasks only; break r2 m4). */
  canRead(s: StaffContext, r: Pick<Row, "assigneeStaffId" | "createdBy" | "status" | "contextType">, host: HostView | null | undefined): boolean {
    if (r.assigneeStaffId === s.staffId || r.createdBy === this.actor(s)) return true;
    if (!host) return false;
    // Break r2 m1: a lead's task is not in Unassigned (AG-2-13c's own list), so :assign alone does not open it.
    return this.has(s, KEY.all) || (this.has(s, KEY.assign) && r.assigneeStaffId === null && r.contextType !== "LEAD" && (OPEN_STATUSES as readonly string[]).includes(r.status));
  }

  /** The people named on these rows, as shown (one read). */
  async people(db: PrismaClient | Tx, firmId: string, ids: (string | null)[]): Promise<Map<string, PersonView>> {
    const want = [...new Set(ids.filter((i): i is string => !!i))];
    if (!want.length) return new Map();
    const rows = await db.platformStaff.findMany({ where: firmScope(firmId, { id: { in: want } }), select: { id: true, displayName: true, status: true } });
    return new Map(rows.map((p) => [p.id, { id: p.id, name: p.displayName, status: p.status }]));
  }

  /** The hosts of these rows as this reader may see them (hosts.ts), keyed by row id. */
  async hostsOf(s: StaffContext, rows: Row[], db: PrismaClient | Tx = this.deps.db): Promise<Map<string, HostView>> {
    const seen = await this.deps.hosts.see(s, rows.map((r) => ({ type: r.hostType, id: r.hostId ?? r.id, contextType: r.contextType as never, contextId: r.contextId })), db);
    const out = new Map<string, HostView>();
    for (const r of rows) { const v = seen.get(`${r.hostType}|${refKey({ id: r.hostId ?? r.id, contextType: r.contextType as never, contextId: r.contextId })}`); if (v) out.set(r.id, v); }
    return out;
  }

  /** Rows this reader may read, as shown; the others are left out (BR-3, AG-13-67). */
  async views(s: StaffContext, rows: Row[], db: PrismaClient | Tx = this.deps.db): Promise<TaskView[]> {
    // PF-29f p4 review r1 I4: the makers named in the same one read as the assignees.
    const [hosts, people] = await Promise.all([this.hostsOf(s, rows, db), this.people(db, s.firmId, [...rows.map((r) => r.assigneeStaffId), ...rows.map(maker)])]);
    const out: TaskView[] = [];
    for (const r of rows) {
      const h = hosts.get(r.id);
      if (!this.canRead(s, r, h)) continue;
      const m = maker(r);
      out.push({ ...this.view(r, h ?? "RESTRICTED", r.assigneeStaffId ? people.get(r.assigneeStaffId) ?? null : null), createdByPerson: m ? people.get(m) ?? null : null });
    }
    return out;
  }
  view(r: Row, host: HostView | "RESTRICTED", assignee: PersonView | null): TaskView {
    return { id: r.id, version: r.version, title: r.title, description: r.description, category: r.category, dueAt: r.dueAt?.toISOString() ?? null, dueZone: r.dueZone,
      priority: r.priority, status: r.status, cancelReason: r.cancelReason, completedAt: r.completedAt?.toISOString() ?? null, completedBy: r.completedBy,
      assignee, createdBy: r.createdBy, createdAt: r.createdAt.toISOString(), hostType: host === "RESTRICTED" ? null : r.hostType,
      // Restricted: no host name, page, type or context (AG-13-67 (c)).
      host, context: host === "RESTRICTED" || !r.contextType || !r.contextId ? null : { type: r.contextType, id: r.contextId } };
  }

  /** One task this reader may read, with whether its host is visible; otherwise 404. */
  private async readable(s: StaffContext, id: string, db: PrismaClient | Tx = this.deps.db): Promise<{ row: Row; host: HostView | null }> {
    if (typeof id !== "string" || !UUID.test(id)) return notInFirm("task");
    const row = await db.platTask.findFirst({ where: firmScope(s.firmId, { id: id.toLowerCase(), archivedAt: null }) });
    if (!row) return notInFirm("task");
    const host = (await this.hostsOf(s, [row], db)).get(row.id) ?? null;
    if (!this.canRead(s, row, host)) return notInFirm("task");
    return { row, host };
  }

  /** An active staff member of this firm, or the person's 422 (AG-13-2, BR-19: never suspended or deactivated). */
  async activeStaff(db: PrismaClient | Tx, firmId: string, staffId: string): Promise<void> {
    const p = await this.statusOf(db, firmId, staffId);
    if (p?.status === "ACTIVE" && !(await holdsKey(db, firmId, staffId, KEY.own))) refused("Choose someone who can see tasks.", { assigneeStaffId: "This person's roles give them no tasks: choose someone else." });
    if (!p || p.status !== "ACTIVE") refused("Choose an active member of your firm.", { assigneeStaffId: p ? "This person is not active: choose someone else." : "Choose a member of your firm." });
  }

  /** AG11-DEACT: true when the person is this firm's staff and deactivated or suspended (share-locked like activeStaff). */
  private async inactive(db: PrismaClient | Tx, firmId: string, staffId: string): Promise<boolean> {
    const p = await this.statusOf(db, firmId, staffId);
    return p?.status === "DEACTIVATED" || p?.status === "SUSPENDED";
  }
  /** The person's status in this firm, share-locked to the end of the transaction (review N2: one read for both checks). */
  private async statusOf(db: PrismaClient | Tx, firmId: string, staffId: string): Promise<{ status: string } | undefined> {
    const [p] = await db.$queryRaw<{ status: string }[]>`select status::text from platform_staff where firm_id = ${firmScope(firmId).firmId}::uuid and id = ${staffId}::uuid for share`;
    return p;
  }

  /** The zone list, read once per process from PostgreSQL (p1 review r3 N4: a failed read is an error, never "unknown";
   *  the next call reads again). */
  private names: Promise<ZoneNames> | null = null;
  zoneNames(): Promise<ZoneNames> {
    this.names ??= this.deps.db.$queryRaw<{ name: string }[]>`select name from pg_timezone_names`
      .then((rows) => new Map(rows.map((r) => r.name).filter(zoneRule).map((n) => [n.toLowerCase(), n] as const)))
      .catch((e: unknown) => { this.names = null; throw e; });
    return this.names;
  }
  /** The named zone (422 when it is not on the list), else the first given one on the list (the task's, the record's), else
   *  my office's, else the firm's; neither on the list → 422 (p1 review r3 N2: never a 500 from the table's check). */
  private async zoneOf(s: StaffContext, named: string | null | undefined, ...given: (string | null | undefined)[]): Promise<string> {
    const names = await this.zoneNames();
    if (named != null) return zoneIn(names, named) ?? refused("Please check the highlighted details.", { due: "Choose a time zone from the list." });
    for (const z0 of given) { const c = zoneIn(names, z0); if (c) return c; }
    return zoneIn(names, await this.deps.offices.zoneFor(s.firmId, await this.deps.offices.officeOfStaff(s.firmId, s.staffId)))
      ?? refused("Choose a time zone for this due date.", { due: "Name a time zone: your office's is not one on the list." });
  }

  /** PF-29c (P-806 (3), BR-2): the reader's own office zone, else the firm's, else UTC; read before any transaction. */
  async readerZone(s: StaffContext): Promise<string> {
    // Review N1: the firm's zone is read only when the office's is not usable.
    const names = await this.zoneNames();
    for (const read of [async () => this.deps.offices.zoneFor(s.firmId, await this.deps.offices.officeOfStaff(s.firmId, s.staffId)), () => this.deps.offices.zoneFor(s.firmId, null)]) { const c = zoneIn(names, await read()); if (c) return c; }
    return "UTC";
  }

  async get(s: StaffContext, id: string): Promise<TaskView> {
    const { row, host } = await this.readable(s, id);
    // Break p4 r2 m5: the maker by name here too, read with the assignee (one read).
    const m = maker(row), people = await this.people(this.deps.db, s.firmId, [row.assigneeStaffId, m]);
    return { ...this.view(row, host ?? "RESTRICTED", row.assigneeStaffId ? people.get(row.assigneeStaffId) ?? null : null), createdByPerson: m ? people.get(m) ?? null : null };
  }

  /** POST: a new task on a host the maker can see now (agent/task:create; the route checks the key). 201. With an
   *  Idempotency-Key (STANDARDS §4, platform/idempotency.ts; optional here: a caller without one makes a task each time),
   *  a repeat by the same person with the same body answers the task the first request made (marked REPEATED), and the
   *  same key with another body or person is 422 IDEMPOTENCY_KEY_REUSED; the key is per firm. */
  /** `opts.automation` (AG11-DEACT, AG-11-46): a task made by an automation for a person who is now deactivated or
   *  suspended is created Unassigned (in the Unassigned list and its badge; no notice to anyone) instead of refused; a
   *  person choosing an assignee still gets the 422 (BR-19). */
  async create(s: StaffContext, body: unknown, key?: string, opts: { automation?: boolean } = {}): Promise<TaskView & { [REPEATED]?: true }> {
    const b = parse(CreateTask, body);
    const firmId = firmScope(s.firmId).firmId;
    // Break p2c r1 m1: a repeat is answered before the record and permission checks, so it gets its task even when the
    // record has since been merged away or hidden (the locked check in the transaction below still decides a first request).
    if (key !== undefined) {
      const first = await this.deps.db.platTask.findFirst({ where: firmScope(firmId, { requestKey: key }) });
      if (first) {
        if (first.requestHash !== requestHash(body) || first.createdBy !== this.actor(s)) keyReused();
        return { ...this.view(first, (await this.hostsOf(s, [first])).get(first.id) ?? "RESTRICTED", first.assigneeStaffId ? (await this.people(this.deps.db, firmId, [first.assigneeStaffId])).get(first.assigneeStaffId) ?? null : null), [REPEATED]: true as const };
      }
    }
    const isFirm = b.host.type === "firm";
    if (isFirm !== !b.host.id) refused("Choose the record this task is on.", { host: isFirm ? "A firm task names no record." : "Name the record this task is on." });
    if (isFirm && (b.host.contextType || b.host.contextId)) refused("Choose the record this task is on.", { host: "A firm task has no context." });
    if (!b.host.contextType !== !b.host.contextId) refused("Choose the record this task is on.", { host: "A context names its type and id together." });
    const hostId = b.host.id?.toLowerCase() ?? null, contextType = b.host.contextType ?? null, contextId = b.host.contextId?.toLowerCase() ?? null;
    const seen = await this.deps.hosts.see(s, [{ type: b.host.type, id: hostId ?? firmId, contextType, contextId }], this.deps.db);
    const host = seen.get(`${b.host.type}|${refKey({ id: hostId ?? firmId, contextType, contextId })}`);
    if (!host) return notInFirm("record");
    // #4421 carried item: a person merged into another takes no new task; the survivor does (its old tasks still read).
    if (host.retired) refused("This record was merged into another. Add the task there.", { host: "Merged into another record: open that one." });
    if (b.assigneeStaffId && b.assigneeStaffId !== s.staffId && !this.has(s, KEY.assign)) forbidden("Only people who can assign tasks can give a task to someone else.");
    const zone = b.due ? await this.zoneOf(s, b.due.zone, host.zone) : null;
    const hash = key === undefined ? null : requestHash(body);
    return this.deps.db.$transaction(async (tx) => {
      if (key !== undefined) {
        await lockRequestKey(tx, "plat.task.create", firmId, key);
        const first = await tx.platTask.findFirst({ where: firmScope(firmId, { requestKey: key }) });
        if (first) {
          if (first.requestHash !== hash || first.createdBy !== this.actor(s)) keyReused();
          const v = this.view(first, (await this.hostsOf(s, [first], tx)).get(first.id) ?? "RESTRICTED", first.assigneeStaffId ? (await this.people(tx, firmId, [first.assigneeStaffId])).get(first.assigneeStaffId) ?? null : null);
          return { ...v, [REPEATED]: true as const };
        }
      }
      if (b.assigneeStaffId && opts.automation && (await this.inactive(tx, firmId, b.assigneeStaffId))) b.assigneeStaffId = null;
      if (b.assigneeStaffId) await this.activeStaff(tx, firmId, b.assigneeStaffId);
      const row = await tx.platTask.create({ data: {
        requestKey: key ?? null, requestHash: hash,
        firmId, hostType: b.host.type, hostId, contextType, contextId, title: b.title, description: b.description ?? null, category: b.category ?? null,
        assigneeStaffId: b.assigneeStaffId ?? null, assignedBy: b.assigneeStaffId ? this.actor(s) : null,
        dueAt: b.due && zone ? dueInstant(b.due, zone) : null, dueZone: zone, priority: b.priority ?? "MEDIUM", createdBy: this.actor(s),
      } });
      await this.audit(tx, s, row, "plat.task.create", "Task added", null);
      await this.told(tx, s, row.id, row.assigneeStaffId);
      return this.view(row, host, row.assigneeStaffId ? (await this.people(tx, firmId, [row.assigneeStaffId])).get(row.assigneeStaffId) ?? null : null);
    });
  }

  /** PATCH: title, details, category, due and priority (agent/task:edit; the host visible). */
  async edit(s: StaffContext, id: string, body: unknown): Promise<TaskView> {
    const b = (idParam(id, "task"), parse(EditTask, body));
    // #3635 round-3 N1: a due date's zone is read before the transaction (zoneOf's reads take their own connection), who-may first.
    const pre = b.due ? await this.readable(s, id) : null;
    if (pre && (!this.has(s, KEY.edit) || !pre.host)) forbidden("You can view this task but not change it.");
    const zone = pre && b.due ? await this.zoneOf(s, b.due.zone, pre.row.dueZone, pre.host!.zone) : undefined;
    return this.change(s, id, b.version, "plat.task.edit", "Task changed", async (row, host) => {
      if (!this.has(s, KEY.edit) || !host) forbidden("You can view this task but not change it.");
      if (pre && row.version !== pre.row.version) conflict(CHANGED, { code: "STALE", version: row.version });
      return { ...(b.title !== undefined ? { title: b.title } : {}), ...(b.description !== undefined ? { description: b.description } : {}), ...(b.category !== undefined ? { category: b.category } : {}),
        ...(b.priority !== undefined ? { priority: b.priority } : {}), ...(b.due === null ? { dueAt: null, dueZone: null } : b.due && zone ? { dueAt: dueInstant(b.due, zone), dueZone: zone } : {}) };
    });
  }

  /** POST assign: to an active colleague, or back to Unassigned (agent/task:assign; open tasks only). */
  async assign(s: StaffContext, id: string, body: unknown): Promise<TaskView> {
    const b = (idParam(id, "task"), parse(AssignTask, body));
    return this.change(s, id, b.version, "plat.task.assign", b.assigneeStaffId ? "Task assigned" : "Task unassigned", async (row, host, tx) => {
      if (!this.has(s, KEY.assign) || !host) forbidden("Only people who can assign tasks can do this.");
      if (!(OPEN_STATUSES as readonly string[]).includes(row.status)) conflict("Only an open task can be assigned. Reopen it first.");
      if (b.assigneeStaffId === row.assigneeStaffId) return {};
      if (b.assigneeStaffId) await this.activeStaff(tx, s.firmId, b.assigneeStaffId);
      return { assigneeStaffId: b.assigneeStaffId, assignedBy: b.assigneeStaffId ? this.actor(s) : null };
    });
  }

  /** POST take: an Unassigned open task to me; the first wins, the second reads who has it (BR-5). */
  async take(s: StaffContext, id: string): Promise<TaskView> {
    const { row, host } = await this.readable(s, id);
    if (!host || !(this.has(s, KEY.assign) || (this.has(s, KEY.all) && this.has(s, KEY.edit)))) forbidden("You can view these tasks but not take them.");
    return this.deps.db.$transaction(async (tx) => {
      await this.activeStaff(tx, s.firmId, s.staffId);   // #3635 round-6 nit 1: the person's share lock held to the end
      const n = await tx.platTask.updateMany({ where: firmScope(s.firmId, { id: row.id, assigneeStaffId: null, status: { in: [...OPEN_STATUSES] }, archivedAt: null }),
        data: { ...healed(row), assigneeStaffId: s.staffId, assignedBy: this.actor(s), version: { increment: 1 } } });
      const now = await tx.platTask.findFirstOrThrow({ where: firmScope(s.firmId, { id: row.id }) });
      if (n.count === 0) {
        // #3635 round-6 nit 2: taking my own open task again changes nothing and is no conflict.
        if (now.assigneeStaffId === s.staffId && (OPEN_STATUSES as readonly string[]).includes(now.status)) return this.view(now, host, (await this.people(tx, s.firmId, [s.staffId])).get(s.staffId) ?? null);
        if (now.assigneeStaffId) {
          const who = (await this.people(tx, s.firmId, [now.assigneeStaffId])).get(now.assigneeStaffId);
          conflict(`${who?.name ?? "Someone"} already has this task`, { code: "TAKEN", assignee: who ?? null });
        }
        conflict("Only an open task can be taken.");
      }
      await this.audit(tx, s, now, "plat.task.take", "Task taken", { ...now, assigneeStaffId: null, assignedBy: null, version: now.version - 1 });
      return this.view(now, host, (await this.people(tx, s.firmId, [s.staffId])).get(s.staffId) ?? null);
    });
  }

  /** POST complete: Done (the assignee, or agent/task:edit with the host visible). */
  async complete(s: StaffContext, id: string, body: unknown): Promise<TaskView> {
    idParam(id, "task");
    // P-806 (1): an after-filing case item is listed in My Tasks but done on its filing page, never here.
    if (UUID.test(id) && !(await this.deps.db.platTask.findFirst({ where: firmScope(s.firmId, { id: id.toLowerCase() }), select: { id: true } })) && (await this.deps.hosts.isCaseItem(s, id.toLowerCase(), this.deps.db)))
      conflict("Complete on the filing page.", { code: "CASE_ITEM" });
    const b = parse(VersionOnly, body);
    return this.change(s, id, b.version, "plat.task.complete", "Task done", async (row, host) => {
      if (!(row.assigneeStaffId === s.staffId || (this.has(s, KEY.edit) && host))) forbidden("Only the person it is assigned to, or someone who can change tasks, can mark it done.");
      if (!(OPEN_STATUSES as readonly string[]).includes(row.status)) conflict("This task is already closed.");
      return { status: "COMPLETED", completedAt: this.now(), completedBy: this.actor(s) };
    });
  }

  /** POST reopen: a done or cancelled task is open again (agent/task:edit). */
  async reopen(s: StaffContext, id: string, body: unknown): Promise<TaskView> {
    const b = (idParam(id, "task"), parse(VersionOnly, body));
    return this.change(s, id, b.version, "plat.task.reopen", "Task reopened", async (row, host, tx) => {
      if (!this.has(s, KEY.edit) || !host) forbidden("You can view this task but not change it.");
      if ((OPEN_STATUSES as readonly string[]).includes(row.status)) conflict("This task is already open.");
      const gone = row.assigneeStaffId ? (await this.people(tx, s.firmId, [row.assigneeStaffId])).get(row.assigneeStaffId)?.status !== "ACTIVE" : false;
      return { status: "OPEN", completedAt: null, completedBy: null, cancelReason: null, ...(gone ? { assigneeStaffId: null, assignedBy: null } : {}) };
    });
  }

  /** POST cancel: with a reason (agent/task:edit). */
  async cancel(s: StaffContext, id: string, body: unknown): Promise<TaskView> {
    const b = (idParam(id, "task"), parse(CancelTask, body));
    return this.change(s, id, b.version, "plat.task.cancel", "Task cancelled", async (row, host) => {
      if (!this.has(s, KEY.edit) || !host) forbidden("You can view this task but not change it.");
      if (!(OPEN_STATUSES as readonly string[]).includes(row.status)) conflict("This task is already closed.");
      return { status: "CANCELLED", cancelReason: b.reason };
    });
  }

  /** One change: read it (404 when not readable), let `decide` refuse or say what changes, write it only when the version
   *  is still the one named (409 otherwise), and audit it, all in one transaction. */
  private async change(s: StaffContext, id: string, version: number, action: string, summary: string,
    decide: (row: Row, host: HostView | null, tx: Tx) => Promise<Prisma.PlatTaskUncheckedUpdateManyInput>): Promise<TaskView> {
    return this.deps.db.$transaction(async (tx) => {
      const { row, host } = await this.readable(s, id, tx);
      const data = await decide(row, host, tx);
      if (row.version !== version) conflict(CHANGED, { code: "STALE", version: row.version });
      if (!Object.keys(data).length) return this.view(row, host ?? "RESTRICTED", row.assigneeStaffId ? (await this.people(tx, s.firmId, [row.assigneeStaffId])).get(row.assigneeStaffId) ?? null : null);
      const n = await tx.platTask.updateMany({ where: firmScope(s.firmId, { id: row.id, version }), data: { ...healed(row), ...data, version: { increment: 1 } } });
      if (n.count === 0) conflict(CHANGED, { code: "STALE" });
      const after = await tx.platTask.findFirstOrThrow({ where: firmScope(s.firmId, { id: row.id }) });
      await this.audit(tx, s, after, action, summary, row);
      if (after.assigneeStaffId !== row.assigneeStaffId) await this.told(tx, s, after.id, after.assigneeStaffId);
      return this.view(after, host ?? "RESTRICTED", after.assigneeStaffId ? (await this.people(tx, s.firmId, [after.assigneeStaffId])).get(after.assigneeStaffId) ?? null : null);
    });
  }

  /** PF-29c part 2c: the new assignee is told "a task was given to you" (TASK_ASSIGNED), in the change's transaction, when
   *  someone else gave it (never for Take it or a task I give myself); ids only (AG-7-39 r10); no port, no notice. */
  async told(tx: Tx, s: StaffContext, taskId: string, to: string | null | undefined): Promise<void> {
    if (!to || to === s.staffId || !this.deps.notify) return;
    await this.deps.notify.notify(tx, { staffId: to }, NOTIFICATION_KIND.TASK_ASSIGNED, { kind: "task", id: taskId });
  }
  audit(tx: Tx, s: StaffContext, after: Row, action: string, summary: string, before: Row | null) {
    return this.deps.audit.record(tx, { firmId: s.firmId, actor: this.actor(s), action, entity: "plat_task", entityKey: after.id, summary,
      detail: { taskId: after.id, hostType: after.hostType, version: after.version, status: after.status }, before: before ? valuesOf(before) : null, after: valuesOf(after) });
  }
}
