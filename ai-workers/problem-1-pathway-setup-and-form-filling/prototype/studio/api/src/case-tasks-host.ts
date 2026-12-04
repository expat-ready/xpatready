// CS-T1's hosts (R1.75 part 2; PF-29d's case half, batch 5; shape screens/tk-tasks/shape-r175.md p2; AG-7-88, AG-13-67):
// the case side's task hosts `case` and `case_client`, registered on the platform's TaskHosts at start-up. The row names
// Runtime.reach; that door answers a simulated case actor, so a staff reader is judged by `caseScope` (case-access.ts), the
// one staff rule reach's own staff routes and the case search use (view.all: the firm's cases; view.own: the client's file
// owner or an open team row), with agent/case:show, which every case read route asks. A client is seen when its file owner
// is the reader or one of its cases is in the scope. Anything else (another firm, a case outside the scope, no key) is
// absent, so the task is Restricted to its assignee or maker (AG-13-67). A context must be one of the record's own cases (a
// case task: that case; a client task: one of the client's cases in the scope), else nothing (#4421 break m1). Labels: "<case number> · <client name>" and
// "<client name> (CL-00012)", typed Individual or Corporate by the client's kind.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { caseScope, caseScopeWhere } from "./case-access.ts";
import { firmScope } from "./platform/firm-scope.ts";
import type { StaffContext } from "./platform/identity/keys.ts";
import { cutText as cut, refKey, TaskHosts, type HostDb, type HostRef, type HostView } from "./platform/tasks/hosts.ts";

const SHOW = "agent/case:show";
const kindWords = (k: string) => (k === "COMPANY" ? "Corporate" : "Individual");
const clientCode = (n: number) => `CL-${String(n).padStart(5, "0")}`;   // clients.ts clientCode

@Injectable()
export class CaseTaskHosts implements OnModuleInit {
  constructor(@Inject(TaskHosts) private readonly hosts: TaskHosts) {}
  onModuleInit() {
    this.hosts.register("case", (reader, refs, db) => this.cases(reader, refs, db));
    this.hosts.register("case_client", (reader, refs, db) => this.clients(reader, refs, db));
    this.hosts.registerCaseQueue((reader, db) => this.unassignedCases(reader, db));
    this.hosts.registerCaseItems({ list: (reader, db) => this.afterFiling(reader, db), owns: async (reader, id, db) => (await this.afterFiling(reader, db, id)).length > 0 });
  }

  /** PF-29c part 2c (P-806 (1), CS-T1): the open after-filing items (C8.2 `CaseTask`, kind after_filing_change, current
   *  stage) of the open cases where this reader is the current case officer, in the reader's case scope; at most 201 (the queue shows 200), oldest
   *  first. Read-only here: they are done on the case page, never tasks (AG-13-65). */
  async afterFiling(reader: StaffContext, db: HostDb, onlyId?: string) {
    if (!reader.keys.includes(SHOW)) return [];
    const s = await this.scope(reader, db);
    if (!s.member) return [];
    // The officer by their own ids (team rows name the staff id or the actor id), whatever their case keys: a view.all
    // holder's scope carries no team ids (case-access.ts), and every starter Case Officer holds view.all.
    const me = await db.platformStaff.findFirst({ where: firmScope(s.firmId, { id: s.staffId }), select: { actorId: true } });
    const mine = [s.staffId, ...(me?.actorId ? [me.actorId] : [])];
    const rows = await db.caseTask.findMany({
      where: { ...(onlyId ? { id: onlyId } : {}), kind: "after_filing_change", state: "open", stage: { state: "CURRENT" },
        // Break p2c r1 m4: a closed case's items are not the officer's work now.
        case: { AND: [caseScopeWhere(s), { status: "OPEN" }, { team: { some: { endedAt: null, role: "OFFICER", userId: { in: mine } } } }] } },
      select: { id: true, words: true, createdAt: true, case: { select: { id: true, caseNumber: true, client: { select: { displayName: true } } } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 201 });
    return rows.map((t) => ({ id: t.id, title: cut(t.words, 200), caseLabel: cut(`${t.case.caseNumber} · ${t.case.client.displayName}`, 200), url: `/cases/${t.case.id}`, createdAt: t.createdAt }));
  }

  /** PF-29c (P-806 (2), shape p2/p3): open cases in the reader's scope with no current OFFICER, for the Tasks badge. CS-T1's
   *  Unassigned-cases queue (part p3) lists the same set. */
  async unassignedCases(reader: StaffContext, db: HostDb): Promise<number> {
    if (!reader.keys.includes(SHOW)) return 0;
    const s = await this.scope(reader, db);
    return db.case.count({ where: { AND: [caseScopeWhere(s), { status: "OPEN" }, { team: { none: { endedAt: null, role: "OFFICER" } } }] } });
  }

  private scope(reader: StaffContext, db: HostDb) { return caseScope(db, { firmId: reader.firmId, staffId: reader.staffId, keys: reader.keys }); }

  /** The cases among `refs` this reader may see now, read on `db` (the caller's transaction). */
  async cases(reader: StaffContext, refs: HostRef[], db: HostDb): Promise<Map<string, HostView>> {
    const out = new Map<string, HostView>();
    if (!refs.length || !reader.keys.includes(SHOW)) return out;
    const s = await this.scope(reader, db);
    const rows = await db.case.findMany({ where: { AND: [caseScopeWhere(s), { id: { in: refs.map((r) => r.id) } }] }, select: { id: true, caseNumber: true, client: { select: { displayName: true, displayKind: true } } } });
    const byId = new Map(rows.map((c) => [c.id, c]));
    for (const r of refs) {
      const c = byId.get(r.id);
      if (c && (r.contextType === null || (r.contextType === "CASE" && r.contextId === c.id))) out.set(refKey(r), { label: cut(`${c.caseNumber} · ${c.client.displayName}`, 200), url: `/cases/${c.id}`, typeLabel: kindWords(c.client.displayKind), zone: null });
    }
    return out;
  }

  /** The case clients among `refs` this reader may see now. */
  async clients(reader: StaffContext, refs: HostRef[], db: HostDb): Promise<Map<string, HostView>> {
    const out = new Map<string, HostView>();
    if (!refs.length || !reader.keys.includes(SHOW)) return out;
    const s = await this.scope(reader, db);
    if (!s.member || !s.own) return out;
    const ids = refs.map((r) => r.id);
    const rows = await db.caseClient.findMany({ where: firmScope(s.firmId, { id: { in: ids } }) as Prisma.CaseClientWhereInput, select: { id: true, clientNumber: true, displayName: true, displayKind: true, fileOwner: true } });
    const ctxIds = refs.filter((r) => r.contextType === "CASE" && r.contextId).map((r) => r.contextId!);
    const ctxClient = new Map(ctxIds.length ? (await db.case.findMany({ where: { AND: [caseScopeWhere(s), { id: { in: ctxIds } }] }, select: { id: true, clientId: true } })).map((k) => [k.id, k.clientId]) : []);
    const viaCase = s.all ? null : new Set((await db.case.findMany({ where: { AND: [caseScopeWhere(s), { clientId: { in: ids } }] }, select: { clientId: true } })).map((c) => c.clientId));
    const byId = new Map(rows.map((c) => [c.id, c]));
    for (const r of refs) {
      const c = byId.get(r.id);
      if (!c || !(s.all || c.fileOwner === s.staffId || viaCase!.has(c.id))) continue;
      if (r.contextType !== null && !(r.contextType === "CASE" && ctxClient.get(r.contextId ?? "") === c.id)) continue;
      out.set(refKey(r), { label: `${cut(c.displayName, 180)} (${clientCode(c.clientNumber)})`, url: `/clients/${c.id}`, typeLabel: kindWords(c.displayKind), zone: null });
    }
    return out;
  }
}
