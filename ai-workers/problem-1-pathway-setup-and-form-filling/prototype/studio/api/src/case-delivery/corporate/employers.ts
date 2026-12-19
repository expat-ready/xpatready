// CORP-NAV (R1.80; founder P-1040): the corporate module's reads for the staff menu and the employer page. Read only,
// no new table: everything comes from CS-98a's records (prisma/schema/case-corporate.prisma).
//   * The module is on when the firm's plan allows corporate cases: the plan's ACTIVE_CORPORATE_CASES limit is not 0
//     (Unlimited counts as on; no live plan is 0), read through PF-15's one reader (PgEntitlements.limitOf).
//   * An employer is a COMPANY client of the firm. Its filings are its cases that hold an LMIA job (corp_job). Its
//     workers' cases are the cases those files name: a position's permit case (corp_position.linked_case_id, set when
//     the position is CASE_LINKED) and a WORKER_PERMIT link from the file (corp_case_link). One case is listed once.
//   * A worker's case names its employer by the same two records, read the other way.
//   * With the module off every employer read is 404 in the words of any unknown address (the page shows Page not
//     found), and a worker's case names no employer.
//   * Visibility is the case side's one rule (case-access.ts caseScope, AG-7-88): a case the reader may not open is
//     listed by its number only, never its id or its client's name (as AG-7-53 rule 6 does for case links).
// Behind PF-4's guard with a declared key (agent/case:show), as routes.ts: the firm is the session's, never x-actor.
import { Controller, Get, Inject, Injectable, Param, Req } from "@nestjs/common";
import { CaseRead, Db } from "../../core.ts";
import { caseScope, caseScopeWhere } from "../../case-access.ts";
import { clientCode } from "../../clients.ts";
import { z } from "zod";
import { PgEntitlements, type LimitsClient } from "../../platform/entitlements/limits.ts";
import { readSetting, registerSetting } from "../../platform/settings.ts";
import { PlatformClock } from "../../platform/identity/port.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../../platform/identity/keys.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The most employers one page lists (Sample limit; the page says so when it is reached). */
export const EMPLOYERS_MAX = 200;
const notFound = (what: string): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });

export type EmployerLine = { id: string; number: string; name: string };
export type CaseRef = { id: string | null; case_number: string; can_open: boolean; status: string };
export type WorkerCase = CaseRef & { /** The worker case's client, by name; null when the reader may not open the case. */ worker: string | null; /** The employer filing that names this case. */ filing: CaseRef };
export type EmployersView = { employers: (EmployerLine & { filings: number; worker_cases: number })[]; more: boolean };
export type EmployerView = { employer: EmployerLine; filings: CaseRef[]; workers: WorkerCase[] };
/** `employers`: every employer whose filing names the case, oldest filing first (break m6); `employer` is the first. */
export type CaseEmployerView = { employer: EmployerLine | null; employers: EmployerLine[] };

type Pair = { fileCaseId: string; workerCaseId: string };

/** CORP-HIDE-RETAIL (R1.80, P-1121): "We also work for employers". On for every firm by default, so no firm changes by
 *  itself; an Owner or Admin turns it off (agent/firm-capability:manage, PF-3's grants) for a firm that serves only people
 *  and families (features/corporate-work.ts). It hides menus and choices only: no permission, no record read changes. */
export const CORPORATE_WORK = registerSetting({
  key: "case_delivery.corporate_work", ownerModule: "case-delivery", changePermission: "agent/firm-capability:manage",
  description: "We also work for employers (CORP-HIDE-RETAIL, P-1121): off hides the corporate menus and choices for a firm that serves only people and families, while no corporate record is on file. Hides menus and choices only; no permission.",
  schema: z.boolean(), default: true,
});

type Reader = LimitsClient;

/** CORP-HIDE-RETAIL: does the firm show its corporate menus and choices? Its switch is on, or (break M1, M2: a record made
 *  after the switch went off, or in a race with it) any corporate record is on file, so nothing that exists is hidden. */
export async function corporateShown(db: Reader, firmId: string): Promise<boolean> {
  if (await readSetting<boolean>(db, firmId, CORPORATE_WORK.key)) return true;
  const f = await corporateOnFile(db, firmId);
  return f.companies + f.prospects + f.lostProspects + f.cases > 0;
}

/** CORP-HIDE-RETAIL (P-1121; Lead 21's rule): the firm's corporate records, any one of which keeps its corporate menus
 *  shown: its company clients, its corporate prospects (`prospects` not lost, `lostProspects` lost) and its corporate cases
 *  in any state (a company client's, or one an LMIA file holds or names: CORP-FILTERS' rule, read without a case_client
 *  relation). Every query names the firm; called from staff requests behind PF-4's guard (the firm's session) and the case
 *  lists' requests behind the case door. */
export async function corporateOnFile(db: Reader, firmId: string): Promise<{ companies: number; prospects: number; lostProspects: number; cases: number }> {
  const companies = await db.caseClient.findMany({ where: { firmId, displayKind: "COMPANY" }, select: { id: true } });
  const [jobs, positions, links] = await Promise.all([
    db.corpJob.findMany({ where: { firmId }, select: { caseId: true } }),
    db.corpPosition.findMany({ where: { firmId, linkedCaseId: { not: null } }, select: { linkedCaseId: true } }),
    db.corpCaseLink.findMany({ where: { firmId, kind: "WORKER_PERMIT" }, select: { toCaseId: true } }),
  ]);
  const linked = [...new Set([...jobs.map((j) => j.caseId), ...positions.map((p) => p.linkedCaseId!), ...links.map((l) => l.toCaseId)])];
  const cases = await db.case.count({ where: { firmId, OR: [{ clientId: { in: companies.map((c) => c.id) } }, { id: { in: linked } }] } });
  const [prospects, lostProspects] = await Promise.all([db.foProspect.count({ where: { firmId, type: "CORPORATE", lostReasonId: null } }), db.foProspect.count({ where: { firmId, type: "CORPORATE", lostReasonId: { not: null } } })]);
  return { companies: companies.length, prospects, lostProspects, cases };
}

@Injectable()
export class CorporateEmployers {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  /** P-1040: does the firm's plan allow corporate cases? (the limit is not 0; null is Unlimited). The record reads below
   *  gate on this only: the switch "We also work for employers" hides menus, never a record (CORP-HIDE-RETAIL, break M3). */
  async on(ctx: StaffContext): Promise<boolean> {
    const { limit } = await new PgEntitlements(this.db, () => this.clock.now()).limitOf(ctx.firmId, "active_corporate_cases");
    return limit !== 0;
  }

  /** Each file's worker cases, from both records, one pair per (file, worker case). */
  private async pairs(firmId: string, where: { fileCaseIds: string[] } | { workerCaseId: string }): Promise<Pair[]> {
    const byFile = "fileCaseIds" in where;
    if (byFile && !where.fileCaseIds.length) return [];
    const [positions, links] = await Promise.all([
      this.db.corpPosition.findMany({ where: { firmId, ...(byFile ? { caseId: { in: where.fileCaseIds }, linkedCaseId: { not: null } } : { linkedCaseId: where.workerCaseId }) }, orderBy: [{ caseId: "asc" }, { sequence: "asc" }], select: { caseId: true, linkedCaseId: true } }),
      this.db.corpCaseLink.findMany({ where: { firmId, kind: "WORKER_PERMIT", ...(byFile ? { fromCaseId: { in: where.fileCaseIds } } : { toCaseId: where.workerCaseId }) }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { fromCaseId: true, toCaseId: true } }),
    ]);
    const seen = new Set<string>(), out: Pair[] = [];
    for (const p of [...positions.map((x) => ({ fileCaseId: x.caseId, workerCaseId: x.linkedCaseId! })), ...links.map((x) => ({ fileCaseId: x.fromCaseId, workerCaseId: x.toCaseId }))]) {
      if (p.fileCaseId === p.workerCaseId || seen.has(`${p.fileCaseId}|${p.workerCaseId}`)) continue;
      seen.add(`${p.fileCaseId}|${p.workerCaseId}`); out.push(p);
    }
    return out;
  }

  /** The firm's files (cases with an LMIA job) of these employers. */
  private filesOf(firmId: string, clientIds: string[]) {
    return this.db.corpJob.findMany({ where: { firmId, case: { firmId, clientId: { in: clientIds } } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { caseId: true, case: { select: { clientId: true } } } });
  }

  /** GET /api/runtime/corporate: the menu's one question: the plan allows it AND the firm shows corporate work
   *  (CORP-HIDE-RETAIL: its switch is on, or a corporate record is on file). */
  async module(ctx: StaffContext) { return { on: (await this.on(ctx)) && (await corporateShown(this.db, ctx.firmId)) }; }

  /** GET /api/runtime/corporate/employers: the firm's employers, newest client number first, with their counts. */
  async list(ctx: StaffContext): Promise<EmployersView> {
    if (!(await this.on(ctx))) return notFound("page");
    const rows = await this.db.caseClient.findMany({ where: { firmId: ctx.firmId, displayKind: "COMPANY" }, orderBy: [{ clientNumber: "desc" }], take: EMPLOYERS_MAX + 1, select: { id: true, clientNumber: true, displayName: true } });
    const shown = rows.slice(0, EMPLOYERS_MAX);
    const files = await this.filesOf(ctx.firmId, shown.map((c) => c.id));
    const pairs = await this.pairs(ctx.firmId, { fileCaseIds: files.map((f) => f.caseId) });
    const clientOfFile = new Map(files.map((f) => [f.caseId, f.case.clientId]));
    return { more: rows.length > EMPLOYERS_MAX, employers: shown.map((c) => ({ id: c.id, number: clientCode(c.clientNumber), name: c.displayName,
      filings: files.filter((f) => f.case.clientId === c.id).length,
      worker_cases: new Set(pairs.filter((p) => clientOfFile.get(p.fileCaseId) === c.id).map((p) => p.workerCaseId)).size })) };
  }

  /** GET /api/runtime/corporate/employers/:id: one employer with its filings and its workers' cases. */
  async one(ctx: StaffContext, id: string): Promise<EmployerView> {
    if (typeof id !== "string" || !UUID.test(id) || !(await this.on(ctx))) return notFound("employer");
    const c = await this.db.caseClient.findFirst({ where: { id, firmId: ctx.firmId, displayKind: "COMPANY" }, select: { id: true, clientNumber: true, displayName: true } });
    if (!c) return notFound("employer");
    const files = await this.filesOf(ctx.firmId, [c.id]);
    const pairs = await this.pairs(ctx.firmId, { fileCaseIds: files.map((f) => f.caseId) });
    const ids = [...new Set([...files.map((f) => f.caseId), ...pairs.map((p) => p.workerCaseId)])];
    const scope = await caseScope(this.db, ctx);
    const [cases, open] = ids.length ? await Promise.all([
      this.db.case.findMany({ where: { firmId: ctx.firmId, id: { in: ids } }, select: { id: true, caseNumber: true, status: true, client: { select: { displayName: true } } } }),
      this.db.case.findMany({ where: { AND: [caseScopeWhere(scope), { id: { in: ids } }] }, select: { id: true } }),
    ]) : [[], []];
    const byId = new Map(cases.map((k) => [k.id, k])), canOpen = new Set(open.map((k) => k.id));
    const ref = (caseId: string): CaseRef | null => { const k = byId.get(caseId); return k ? { id: canOpen.has(k.id) ? k.id : null, case_number: k.caseNumber, can_open: canOpen.has(k.id), status: k.status } : null; };
    const seen = new Set<string>(), workers: WorkerCase[] = [];
    for (const p of pairs) {
      const w = ref(p.workerCaseId), f = ref(p.fileCaseId);
      if (!w || !f || seen.has(p.workerCaseId)) continue;   // one case once: its first file names it
      seen.add(p.workerCaseId);
      workers.push({ ...w, worker: w.can_open ? byId.get(p.workerCaseId)!.client.displayName : null, filing: f });
    }
    return { employer: { id: c.id, number: clientCode(c.clientNumber), name: c.displayName }, filings: files.map((f) => ref(f.caseId)).filter((x): x is CaseRef => !!x), workers };
  }

  /** GET /api/runtime/cases/:id/corporate-employer: the employer a worker's case belongs to (null: none, or the module is off). */
  async ofCase(ctx: StaffContext, caseId: string): Promise<CaseEmployerView> {
    if (typeof caseId !== "string" || !UUID.test(caseId)) return notFound("case");
    const scope = await caseScope(this.db, ctx);
    const k = await this.db.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id: caseId, firmId: ctx.firmId }] }, select: { id: true } });
    if (!k) return notFound("case");
    if (!(await this.on(ctx))) return { employer: null, employers: [] };
    const pairs = await this.pairs(ctx.firmId, { workerCaseId: caseId });
    if (!pairs.length) return { employer: null, employers: [] };
    const files = await this.db.case.findMany({ where: { firmId: ctx.firmId, id: { in: pairs.map((p) => p.fileCaseId) }, client: { displayKind: "COMPANY" } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { client: { select: { id: true, clientNumber: true, displayName: true } } } });
    const employers: EmployerLine[] = [];
    for (const f of files) if (!employers.some((e) => e.id === f.client.id)) employers.push({ id: f.client.id, number: clientCode(f.client.clientNumber), name: f.client.displayName });
    return { employer: employers[0] ?? null, employers };
  }
}

type R = { platform?: StaffContext };

// QA-53: a runtime read is a case read (core.ts ConfigReadGuard leaves a keys-declared runtime route to PF-4's guard).
@CaseRead()
@Controller("api/runtime/corporate")
export class CorporateModuleController {
  constructor(@Inject(CorporateEmployers) private readonly svc: CorporateEmployers) {}

  @Get() @PermissionKeys("agent/case:show")
  module(@Req() r: R) { return this.svc.module(staffOf(r)); }

  @Get("employers") @PermissionKeys("agent/case:show")
  list(@Req() r: R) { return this.svc.list(staffOf(r)); }

  @Get("employers/:id") @PermissionKeys("agent/case:show")
  one(@Req() r: R, @Param("id") id: string) { return this.svc.one(staffOf(r), id); }
}

@CaseRead()
@Controller("api/runtime/cases/:id/corporate-employer")
export class CaseEmployerController {
  constructor(@Inject(CorporateEmployers) private readonly svc: CorporateEmployers) {}

  @Get() @PermissionKeys("agent/case:show")
  ofCase(@Req() r: R, @Param("id") id: string) { return this.svc.ofCase(staffOf(r), id); }
}
