// PF-29b (R1.75; concept r2.1 BR-1, BR-3; AG-13-67): the task hosts. The module that owns a record type (a front-office
// person, a case, a case client; the firm is built in) registers it at start-up, as notification labellers do: for a reader
// and some ids it returns the ones the reader may see now, with words, page, type label and office zone. One it leaves out
// is "Restricted" to the task's assignee or maker and absent for others; a host that throws sees nothing (logged).
import { Injectable, Logger } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { StaffContext } from "../identity/keys.ts";

export const HOST_TYPES = ["fo_person", "case", "case_client", "firm"] as const;
export type HostType = (typeof HOST_TYPES)[number];
export const CONTEXT_TYPES = ["LEAD", "PROSPECT", "CASE"] as const;
export type ContextType = (typeof CONTEXT_TYPES)[number];
/** A host as one reader may see it: its words (a lead's name and number), its app page, its type label (Individual or
 *  Corporate for a client or case, null for a lead), and the record's office zone (IANA) for due times, when it has one;
 *  `retired` when the record was merged into another (its tasks still read; a new task goes on the survivor). */
export type HostView = { label: string; url: string; typeLabel: string | null; zone: string | null; retired?: boolean };
/** #4421 carried item: words cut to at most `max` code points on a whole-character boundary (an emoji sequence, a letter
 *  with its marks: Intl.Segmenter graphemes), with "…" when cut. */
const GRAPHEMES = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export function cutText(s: string, max: number): string {
  if ([...s].length <= max) return s;
  let out = "", used = 0;
  for (const { segment } of GRAPHEMES.segment(s)) { const n = [...segment].length; if (used + n > max - 1) break; out += segment; used += n; }
  return `${out}…`;
}
/** An after-filing item as My Tasks shows it (P-806 (1)): what changed, the case it is on, and the page it is done on. */
export type CaseItem = { id: string; title: string; caseLabel: string; url: string; createdAt: Date };
export type CaseItems = { list: (reader: StaffContext, db: HostDb) => Promise<CaseItem[]>; owns: (reader: StaffContext, id: string, db: HostDb) => Promise<boolean> };
/** The ids a host is asked about: the record and the context it was made in (a prospect's task made while it was a lead). */
export type HostRef = { id: string; contextType: ContextType | null; contextId: string | null };
/** The database a host reads on: the caller's transaction when there is one (#4421 review r1 I1: never a second connection). */
export type HostDb = PrismaClient | Prisma.TransactionClient;
/** One module's host: the reader and some records of its type (all in the reader's firm) → the ones the reader may see,
 *  read on `db`. */
export type TaskHost = (reader: StaffContext, refs: HostRef[], db: HostDb) => Promise<Map<string, HostView>>;

/** An app path only: one leading slash, never "//" (a browser reads //host as another site; PF-18n break m3). */
const PAGE = /^\/(?!\/)[A-Za-z0-9/_-]{1,200}$/;
/** The key a host answer is filed under: the record and its context (one person can be a lead and a prospect). */
export const refKey = (r: HostRef) => `${r.id}|${r.contextType ?? ""}|${r.contextId ?? ""}`;

/** The firm itself: every staff member of the firm sees it (a task with no record, AG-13-1). */
const FIRM_HOST: TaskHost = async (_reader, refs) => new Map(refs.map((r) => [refKey(r), { label: "Firm", url: "/tasks", typeLabel: null, zone: null }]));

@Injectable()
export class TaskHosts {
  private readonly hosts = new Map<HostType, TaskHost>([["firm", FIRM_HOST]]);
  private readonly log = new Logger("tasks");
  /** One host per type: a second registration for a type is refused (one module owns each). */
  register(type: HostType, host: TaskHost): void {
    if (!(HOST_TYPES as readonly string[]).includes(type)) throw new Error(`TaskHosts: ${type} is no host type`);
    if (this.hosts.has(type)) throw new Error(`TaskHosts: ${type} already has its host`);
    this.hosts.set(type, host);
  }
  has(type: string): type is HostType { return this.hosts.has(type as HostType); }
  /** PF-29c part 2c (P-806 (1)): the case side's after-filing items (CaseTask) for their case officer: never tasks, shown
   *  read-only in My Tasks under "No due date"; one module owns them. */
  private caseItems: CaseItems | null = null;
  registerCaseItems(items: CaseItems): void {
    if (this.caseItems) throw new Error("TaskHosts: the case items are already registered");
    this.caseItems = items;
  }
  /** This reader's open after-filing items ([] when no module lists them; a failure is logged, []). */
  async caseItemsOf(reader: StaffContext, db: HostDb): Promise<CaseItem[]> {
    if (!this.caseItems) return [];
    try { return await this.caseItems.list(reader, db); } catch { this.log.warn("tasks: the case items failed"); return []; }
  }
  /** Whether `id` is an after-filing item this reader may see (the task routes then answer "Complete on the filing page"). */
  async isCaseItem(reader: StaffContext, id: string, db: HostDb): Promise<boolean> {
    return this.caseItems ? this.caseItems.owns(reader, id, db).catch(() => false) : false;
  }
  /** PF-29c (P-806 (2)): the case side's count of unassigned cases this reader may see, for the badge; one module owns it. */
  private caseQueue: ((reader: StaffContext, db: HostDb) => Promise<number>) | null = null;
  registerCaseQueue(count: (reader: StaffContext, db: HostDb) => Promise<number>): void {
    if (this.caseQueue) throw new Error("TaskHosts: the case queue count is already registered");
    this.caseQueue = count;
  }
  /** The unassigned cases this reader may see, or null when no module counts them (a failure is logged, null). */
  async unassignedCases(reader: StaffContext, db: HostDb): Promise<number | null> {
    if (!this.caseQueue) return null;
    try { return await this.caseQueue(reader, db); } catch { this.log.warn("tasks: the case queue count failed"); return null; }
  }
  /** What this reader may see of these records, keyed `<type>|refKey`. A type with no host sees nothing. */
  async see(reader: StaffContext, items: ({ type: string } & HostRef)[], db: HostDb): Promise<Map<string, HostView>> {
    const out = new Map<string, HostView>();
    const byType = new Map<string, HostRef[]>();
    for (const i of items) if (this.has(i.type)) (byType.get(i.type) ?? byType.set(i.type, []).get(i.type)!).push({ id: i.id, contextType: i.contextType, contextId: i.contextId });
    // #4421 carried item: inside a transaction a host's failed query would abort the caller's whole transaction (500), so
    // each host runs in its own savepoint there, one after another (a transaction is one connection, and savepoints nest
    // in order); outside a transaction the hosts run at once. Prisma's transaction client has no $connect (it does carry
    // $transaction), which is how the two are told apart.
    const inTx = !("$connect" in db);
    const ask = async ([type, refs]: [string, HostRef[]]) => {
      const asked = new Set(refs.map(refKey));
      if (inTx) await db.$executeRawUnsafe("savepoint task_host");
      try {
        const got = await this.hosts.get(type as HostType)!(reader, refs, db);
        if (inTx) await db.$executeRawUnsafe("release savepoint task_host");
        // Only asked records with a well-formed answer (a host can never add another record or an outside link).
        for (const [k, v] of got) {
          if (asked.has(k) && typeof v.label === "string" && v.label.length > 0 && [...v.label].length <= 200 && PAGE.test(v.url)) {
            out.set(`${type}|${k}`, { label: v.label, url: v.url, typeLabel: typeof v.typeLabel === "string" ? v.typeLabel.slice(0, 40) : null, zone: typeof v.zone === "string" ? v.zone : null, ...(v.retired === true ? { retired: true } : {}) });
          }
        }
      } catch {
        if (inTx) await db.$executeRawUnsafe("rollback to savepoint task_host");
        this.log.warn(`tasks: the ${type} host failed; its tasks show as Restricted`);
      }
    };
    if (inTx) { for (const e of byType) await ask(e); } else await Promise.all([...byType].map(ask));
    return out;
  }
}
