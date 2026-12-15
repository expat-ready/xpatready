// PF-29c (R1.75 part 2b; concept r2.1 BR-1, -2, -4, -11, -12; AG-13-5, AG-13-62, AG-13-67, AG-11-115; P-806 (2), (3)):
// the task queues. My Tasks (assigned to me, or made by me for someone else), Unassigned (open, no assignee, no lead task;
// `view.all` or `:assign`, AG-13-62), Home (mine, due by the end of today, at most 20 with the total) and the badge
// (unassigned work for people who can reassign). Windows are worked out in the reader's own office zone (windows.ts).
// Pages are keyset pages on (due, id; due times at minute precision, as the service writes them), due first and no date last, which is also window order; the database pages,
// never an in-memory scan of the firm's tasks. My own tasks are always listed: a host I cannot see shows "Restricted".
// An Unassigned task is listed only when its host is visible to the reader (AG-13-62 SA6-D6(a)).
import { handedFrom } from "../identity/handed-from.ts";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { firmScope, notInFirm } from "../firm-scope.ts";
import { forbidden, type StaffContext } from "../identity/keys.ts";
import { KEY, maker, OPEN_STATUSES, parse, PRIORITIES, type TaskDeps, type TaskRow, type Tasks, type TaskView } from "./service.ts";
import { CONTEXT_TYPES, HOST_TYPES, refKey, type HostView } from "./hosts.ts";
import { receivers } from "./handover.ts";
import { mergedLineage } from "../messages/staff-routes.ts";
import { edgesAt, rangeOf, windowOf, WINDOW_WORDS, WINDOWS, type Edges, type Window } from "./windows.ts";

export const STATUSES = ["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
const CASE_ASSIGN = "agent/case:assign";
const HOME_CAP = 20;
/** The unassigned rows counted for a total or the badge; past it the count says "at least" (`totalCapped`). */
const COUNT_CAP = 2000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const list = <T extends readonly [string, ...string[]]>(values: T) => z.string().max(200).transform((v) => v.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean)).pipe(z.array(z.enum(values)).min(1)).optional();
const Cursor = z.string().max(200).transform((v, ctx) => {
  try {
    const c = JSON.parse(Buffer.from(v, "base64url").toString("utf8")) as { d: unknown; i: unknown };
    // #4470 review I3: a due time near the years a due date may have (2000-2100 local, so 1999-2101 in UTC; break r2 m2), else a forged link reaches PostgreSQL.
    const d = typeof c.d === "string" ? new Date(c.d) : null, y = d?.getUTCFullYear() ?? 0;
    if ((c.d === null || (d && !Number.isNaN(d.getTime()) && y >= 1999 && y <= 2101)) && typeof c.i === "string" && UUID.test(c.i)) return { d, i: c.i.toLowerCase() };
  } catch { /* below */ }
  ctx.addIssue({ code: "custom", message: "A page link from this list" }); return z.NEVER;
}).optional();
const Filters = {
  status: list(STATUSES), priority: list(PRIORITIES), window: list(WINDOWS),
  hostType: z.enum(HOST_TYPES).optional(), hostId: z.string().regex(UUID, "A record id").transform((s) => s.toLowerCase()).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(), cursor: Cursor,
};
export const MineQuery = z.strictObject({ who: z.enum(["to", "by"]).optional(), ...Filters });
export const UnassignedQuery = z.strictObject({ priority: Filters.priority, window: Filters.window, hostType: Filters.hostType, hostId: Filters.hostId, limit: Filters.limit, cursor: Filters.cursor });
/** PF-29f part p5 (BR-9): one record (a host and, for a person, the lead or prospect it is open as). */
export const OnQuery = z.strictObject({ type: z.enum(HOST_TYPES).exclude(["firm"]), id: z.string().regex(UUID, "A record id").transform((s) => s.toLowerCase()),
  contextType: z.enum(CONTEXT_TYPES).optional(), contextId: z.string().regex(UUID, "A record id").transform((s) => s.toLowerCase()).optional() })
  .refine((q) => !q.contextType === !q.contextId, "A context names its type and id together");
/** At most this many tasks on one record; past it `more` says so. */
const ON_CAP = 200;
/** The most task rows one record's read looks through (its readable ones kept), then `more`. */
const ON_SCAN = 2010;
export type OnRecord = { record: Pick<HostView, "label" | "zone">; items: QueueItem[]; more: boolean; zone: string };
type Common = { status?: string[]; priority?: string[]; window?: Window[]; hostType?: string; hostId?: string };

export type QueueItem = TaskView & { window: Window; windowWord: string };
/** P-806 (1): an after-filing case item in its officer's My Tasks: read-only, no due date, done on the filing page. */
export type CaseItemView = { id: string; source: "case_filing"; readOnly: true; title: string; status: "OPEN"; window: "NONE"; windowWord: string;
  host: { label: string; url: string; typeLabel: null }; action: { label: "Open the filing"; url: string }; createdAt: string };
export type Page = { items: (QueueItem | CaseItemView)[]; total: number; totalCapped?: boolean; next: string | null; zone: string };

const ORDER: Prisma.PlatTaskOrderByWithRelationInput[] = [{ dueAt: { sort: "asc", nulls: "last" } }, { id: "asc" }];
const cursorOf = (r: TaskRow) => Buffer.from(JSON.stringify({ d: r.dueAt?.toISOString() ?? null, i: r.id })).toString("base64url");
/** Rows after the cursor in (due asc, no date last, id) order. */
function after(c: { d: Date | null; i: string } | undefined): Prisma.PlatTaskWhereInput {
  if (!c) return {};
  if (c.d === null) return { dueAt: null, id: { gt: c.i } };
  return { OR: [{ dueAt: { gt: c.d } }, { dueAt: c.d, id: { gt: c.i } }, { dueAt: null }] };
}
/** The filters as a where: statuses (open by default), priorities, windows (as due ranges) and the host. */
function filtered(f: Common, e: Edges, openOnly: boolean): Prisma.PlatTaskWhereInput[] {
  const and: Prisma.PlatTaskWhereInput[] = [{ archivedAt: null }, { status: { in: openOnly || !f.status ? [...OPEN_STATUSES] : f.status } }];
  if (f.priority) and.push({ priority: { in: f.priority } });
  if (f.window) and.push({ OR: f.window.map((w) => { const r = rangeOf(w, e); return r === null ? { dueAt: null } : { dueAt: r }; }) });
  if (f.hostType) and.push({ hostType: f.hostType });
  if (f.hostId) and.push({ hostId: f.hostId });
  return and;
}

export class TaskQueries {
  constructor(private readonly tasks: Tasks, private readonly deps: TaskDeps) {}
  private now() { return this.deps.now ? this.deps.now() : new Date(); }
  private item(v: TaskView, e: Edges): QueueItem { const w = windowOf(v.dueAt === null ? null : new Date(v.dueAt), e); return { ...v, window: w, windowWord: WINDOW_WORDS[w] }; }

  /** GET mine: `who=to` (default) assigned to me; `who=by` made by me and given to someone else or no one. Never filtered by
   *  the Individual / Corporate view (AG17-D6). */
  async mine(s: StaffContext, query: unknown): Promise<Page> {
    const q = parse(MineQuery, query);
    const zone = await this.tasks.readerZone(s), e = edgesAt(this.now(), zone);
    const me = s.staffId, actor = this.tasks.actor(s);
    const who: Prisma.PlatTaskWhereInput = q.who === "by" ? { createdBy: actor, OR: [{ assigneeStaffId: null }, { assigneeStaffId: { not: me } }] } : { assigneeStaffId: me };
    const where = firmScope(s.firmId, { AND: [who, ...filtered(q, e, false)] }) as Prisma.PlatTaskWhereInput;
    const take = q.limit ?? 50;
    // #4470 review I2 (break r2 M1): a record filter lists only tasks whose record the reader can see, so a Restricted
    // task's record type or id is never confirmed by being listed (AG-13-67 (c)); read like Unassigned, page by page.
    if (q.hostType || q.hostId) {
      const got = await this.scan(s, where, q.cursor, take), counted = await this.countVisible(s, where);
      return { items: (await this.tasks.views(s, got.rows)).map((v) => this.item(v, e)), total: counted.total, ...(counted.capped ? { totalCapped: true } : {}), next: got.next, zone };
    }
    const [rows, total] = await Promise.all([
      this.deps.db.platTask.findMany({ where: { AND: [where, after(q.cursor)] }, orderBy: ORDER, take: take + 1 }),
      this.deps.db.platTask.count({ where }),
    ]);
    const page = rows.slice(0, take);
    // Every row here is the reader's own (assignee or maker): views() keeps them all, Restricted when the host is hidden.
    const items = (await this.tasks.views(s, page)).map((v) => this.item(v, e));
    const next = rows.length > take ? cursorOf(page[page.length - 1]!) : null;
    // P-806 (1): the case officer's after-filing items close My Tasks (assigned to me) under "No due date", on its last page,
    // when no filter leaves them out (they are open, have no due date, priority or record filter).
    const listed = q.who !== "by" && !q.priority && !q.hostType && !q.hostId && (!q.window || q.window.includes("NONE")) && (!q.status || q.status.includes("OPEN")) ? await this.deps.hosts.caseItemsOf(s, this.deps.db) : [];
    const caseItems = listed.slice(0, 200).map((c): CaseItemView => ({ id: c.id, source: "case_filing", readOnly: true, title: c.title, status: "OPEN", window: "NONE", windowWord: WINDOW_WORDS.NONE,
        host: { label: c.caseLabel, url: c.url, typeLabel: null }, action: { label: "Open the filing", url: c.url }, createdAt: c.createdAt.toISOString() }));
    // Break p2c r1 m3: at most 200 after-filing items; past that the total says "at least" (totalCapped).
    const capped = listed.length > 200;
    return { items: next ? items : [...items, ...caseItems], total: total + caseItems.length, ...(capped ? { totalCapped: true } : {}), next, zone };
  }

  private gateUnassigned(s: StaffContext) {
    if (!(s.keys.includes(KEY.all) || s.keys.includes(KEY.assign))) forbidden("Only people who can see everyone's tasks or assign tasks can open Unassigned.");
  }
  /** Open, no assignee, not archived, never a lead's task (AG-13-62: Unassigned leads is AG-2-13c's own list). */
  private unassignedWhere(s: StaffContext, f: Common, e: Edges): Prisma.PlatTaskWhereInput {
    return firmScope(s.firmId, { AND: [{ assigneeStaffId: null }, { OR: [{ contextType: null }, { contextType: { not: "LEAD" } }] }, ...filtered(f, e, true)] }) as Prisma.PlatTaskWhereInput;
  }
  /** Rows of `where` after `cursor` whose record this reader can see, up to `take`, reading at most COUNT_CAP rows (in
   *  batches of at least 200) before giving a short page; `next` resumes after the last row given or read. */
  private async scan(s: StaffContext, where: Prisma.PlatTaskWhereInput, from: { d: Date | null; i: string } | undefined, take: number): Promise<{ rows: TaskRow[]; hosts: Map<string, HostView>; next: string | null }> {
    const kept: TaskRow[] = [], seen = new Map<string, HostView>(), batch = Math.max(take * 2, 200);
    let cursor = from, scanned: TaskRow | null = null, stopped: TaskRow | null = null, exhausted = false;
    for (let read = 0; read < COUNT_CAP && !stopped && !exhausted; read += batch) {
      const rows = await this.deps.db.platTask.findMany({ where: { AND: [where, after(cursor)] }, orderBy: ORDER, take: batch });
      exhausted = rows.length < batch;
      const hosts = await this.tasks.hostsOf(s, rows);
      for (const r of rows) {
        scanned = r;
        const h = hosts.get(r.id);
        if (h) { kept.push(r); seen.set(r.id, h); }
        if (kept.length === take) { stopped = r; exhausted = exhausted && r === rows[rows.length - 1]; break; }
      }
      if (scanned) cursor = { d: scanned.dueAt, i: scanned.id };
    }
    const nextRow = exhausted ? null : stopped ?? scanned;
    return { rows: kept, hosts: seen, next: nextRow ? cursorOf(nextRow) : null };
  }
  /** How many of `where`'s rows this reader can see the record of, up to COUNT_CAP rows read (host columns only). */
  private async countVisible(s: StaffContext, where: Prisma.PlatTaskWhereInput): Promise<{ total: number; capped: boolean }> {
    const rows = await this.deps.db.platTask.findMany({ where, select: { id: true, hostType: true, hostId: true, contextType: true, contextId: true }, orderBy: ORDER, take: COUNT_CAP + 1 });
    const hosts = await this.tasks.hostsOf(s, rows.slice(0, COUNT_CAP) as TaskRow[]);
    return { total: hosts.size, capped: rows.length > COUNT_CAP };
  }

  /** GET unassigned: `view.all` or `:assign` (403 otherwise). Read in batches until the page is full of visible rows. */
  async unassigned(s: StaffContext, query: unknown): Promise<Page> {
    this.gateUnassigned(s);
    const q = parse(UnassignedQuery, query);
    const zone = await this.tasks.readerZone(s), e = edgesAt(this.now(), zone);
    const where = this.unassignedWhere(s, q, e), take = q.limit ?? 50;
    const got = await this.scan(s, where, q.cursor, take);
    const { total, capped } = await this.countVisible(s, where);
    // PF-29f p4 review r1 I4: the makers by name (one read), so the task panel says who made it.
    const people = await this.tasks.people(this.deps.db, s.firmId, got.rows.map(maker));
    // AG1-LEAVER (AG-1-50): a task a leaver's hand-over left unassigned says "From <name>".
    const from = await handedFrom(this.deps.db, s.firmId, "plat.task.handover", ["plat.task.assign", "plat.task.take", "plat.task.bulk.reassign"], got.rows.map((r) => r.id));
    return { items: got.rows.map((r) => { const m = maker(r); return { ...this.item({ ...this.tasks.view(r, got.hosts.get(r.id)!, null), createdByPerson: m ? people.get(m) ?? null : null }, e), ...(from.has(r.id) ? { handedFrom: from.get(r.id)! } : {}) }; }), total, ...(capped ? { totalCapped: true } : {}), next: got.next, zone };
  }


  /** GET home (AG-11-115, BR-11): mine, open, due by the end of today in my zone; urgent or overdue first (oldest due
   *  first), then by due time; at most 20 with the total, the same set as My Tasks' "Due today or overdue". */
  async home(s: StaffContext): Promise<Page> {
    const zone = await this.tasks.readerZone(s), e = edgesAt(this.now(), zone);
    const base: Prisma.PlatTaskWhereInput = firmScope(s.firmId, { assigneeStaffId: s.staffId, archivedAt: null, status: { in: [...OPEN_STATUSES] }, dueAt: { lt: e.endOfToday } }) as Prisma.PlatTaskWhereInput;
    const first = await this.deps.db.platTask.findMany({ where: { AND: [base, { OR: [{ priority: "URGENT" }, { dueAt: { lt: e.now } }] }] }, orderBy: ORDER, take: HOME_CAP });
    const rest = first.length < HOME_CAP ? await this.deps.db.platTask.findMany({ where: { AND: [base, { priority: { not: "URGENT" } }, { dueAt: { gte: e.now } }] }, orderBy: ORDER, take: HOME_CAP - first.length }) : [];
    const total = await this.deps.db.platTask.count({ where: base });
    return { items: (await this.tasks.views(s, [...first, ...rest])).map((v) => this.item(v, e)), total, next: null, zone };
  }

  /** GET on (PF-29f part p5, BR-9): the tasks on one record this reader may read, open first (due first, no date last),
   *  then done and cancelled; at most 200 with `more`. The record must be one the reader can see now, else 404 (a hidden
   *  record is never confirmed). A lead lists its own tasks; a prospect every task on its person (the lead-time ones
   *  included: each names its own context); a case or a client every task on it. */
  async on(s: StaffContext, query: unknown): Promise<OnRecord> {
    const q = parse(OnQuery, query);
    const ref = { id: q.id, contextType: q.contextType ?? null, contextId: q.contextId ?? null };
    const host = (await this.deps.hosts.see(s, [{ type: q.type, ...ref }], this.deps.db)).get(`${q.type}|${refKey(ref)}`);
    if (!host) return notInFirm("record");
    const zone = await this.tasks.readerZone(s), e = edgesAt(this.now(), zone);
    // p5a review r1 I1: a person merged into this one keeps its tasks on its own id (host_id), so a person's tasks are read
    // on every id merged into it (messages' QA-808 lineage); a lead's are its own (its context), whoever its person is now.
    const ids = q.type === "fo_person" ? await mergedLineage(this.deps.db, s.firmId, q.id) : [q.id];
    const base: Prisma.PlatTaskWhereInput[] = [{ hostType: q.type, hostId: { in: ids }, archivedAt: null }, ...(q.contextType === "LEAD" ? [{ contextType: "LEAD", contextId: q.contextId }] : [])];
    // p5a review r2 nit, break r1 m1/r2: read in batches until `want` readable rows or the end, so tasks the reader may
    // not read never push out the ones they may; past ON_SCAN rows read, it stops and says `more` (never silent).
    let scanned = 0, cut = false;
    const readable = async (open: boolean, want: number) => {
      const kept: TaskView[] = [];
      for (let skip = 0; kept.length < want; skip += ON_CAP + 1) {
        if (scanned >= ON_SCAN) { cut = true; break; }
        const rows = await this.deps.db.platTask.findMany({
          where: firmScope(s.firmId, { AND: [...base, { status: open ? { in: [...OPEN_STATUSES] } : { notIn: [...OPEN_STATUSES] } }] }) as Prisma.PlatTaskWhereInput,
          orderBy: open ? ORDER : [{ updatedAt: "desc" }, { id: "asc" }], skip, take: ON_CAP + 1 });
        scanned += rows.length;
        kept.push(...(await this.tasks.views(s, rows)));
        if (rows.length < ON_CAP + 1) break;
      }
      return kept;
    };
    const open = await readable(true, ON_CAP + 1);
    const closed = open.length > ON_CAP ? [] : await readable(false, ON_CAP + 1 - open.length);
    const all = [...open, ...closed], more = cut || all.length > ON_CAP;
    return { record: { label: host.label, zone: host.zone }, items: all.slice(0, ON_CAP).map((v) => this.item(v, e)), more, zone };
  }

  /** GET people (PF-29f p4, BR-8): whom a task may be given to, for the Assign… and Reassign… pickers: active staff of
   *  this firm whose role holds agent/task:view.own (as the deactivation's hand-over offers, PF-29e). `:assign` only. */
  async people(s: StaffContext): Promise<{ people: { id: string; name: string }[] }> {
    return { people: await receivers(this.deps.db, s.firmId, null) };
  }

  /** GET badge (P-806 (2), BR-12): unassigned tasks for `agent/task:assign` holders, unassigned cases for
   *  `agent/case:assign` holders; null where the reader holds neither key's count (no badge). */
  async badge(s: StaffContext): Promise<{ tasks: number | null; cases: number | null; tasksCapped?: boolean }> {
    const e = edgesAt(this.now(), "UTC");   // no window filter: the zone does not change the set
    const t = s.keys.includes(KEY.assign) ? await this.countVisible(s, this.unassignedWhere(s, {}, e)) : null;
    const cases = s.keys.includes(CASE_ASSIGN) ? await this.deps.hosts.unassignedCases(s, this.deps.db) : null;
    return { tasks: t ? t.total : null, cases, ...(t?.capped ? { tasksCapped: true } : {}) };
  }
}

