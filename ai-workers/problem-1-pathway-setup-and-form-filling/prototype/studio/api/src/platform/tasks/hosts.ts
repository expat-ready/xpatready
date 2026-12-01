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
 *  Corporate for a client or case, null for a lead), and the record's office zone (IANA) for due times, when it has one. */
export type HostView = { label: string; url: string; typeLabel: string | null; zone: string | null };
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
    await Promise.all([...byType].map(async ([type, refs]) => {
      const asked = new Set(refs.map(refKey));
      try {
        const got = await this.hosts.get(type as HostType)!(reader, refs, db);
        // Only asked records with a well-formed answer (a host can never add another record or an outside link).
        for (const [k, v] of got) {
          if (asked.has(k) && typeof v.label === "string" && v.label.length > 0 && [...v.label].length <= 200 && PAGE.test(v.url)) {
            out.set(`${type}|${k}`, { label: v.label, url: v.url, typeLabel: typeof v.typeLabel === "string" ? v.typeLabel.slice(0, 40) : null, zone: typeof v.zone === "string" ? v.zone : null });
          }
        }
      } catch {
        this.log.warn(`tasks: the ${type} host failed; its tasks show as Restricted`);
      }
    }));
    return out;
  }
}
