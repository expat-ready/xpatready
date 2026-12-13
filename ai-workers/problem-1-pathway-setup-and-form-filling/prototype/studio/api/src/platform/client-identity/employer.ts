// CP9-3 (GJ7, R1.98; BACKLOG CP9-3; AG-15-11, -12, -51, AG-17-21, -90; concept screens/CP-9-employer-portal BR-1, BR-3,
// BR-6, BR-7, §6): the employer's roster read, for a signed-in portal account that holds a seat at a company.
// * GET /api/portal/employer/files: the files on the roster of each company where the account's seat is ACTIVE (a LISTED
//   seat: only its listed files, platform_client_seat_file). No seat at all → [] (BR-8: one extra read, no /me change);
//   seats but none ACTIVE → the seat rule's 403 (SEAT_REVOKED / SEAT_SUSPENDED, CP9-2's seatAccess) for the newest one.
// * GET /api/portal/employer/files/:caseId: one of those files; any other id (not on a roster of the account's companies,
//   not listed for a scoped seat, another firm's, a worker's case, a malformed id) is the one 404; a paused or ended seat at
//   the file's company → 403 by seatAccess.
// Each answer is built field by field from §6's contract (BR-3): never a position row, worker, milestone, permit status,
// candidate, change request or staff note. Counts come from the file's decision as recorded (corp_job.positions_approved,
// which CS-98d writes; never today's position statuses, BR-6), and only once it is recorded. Read-only (founder question 1).
// Not here, each written on the PR: the decision day (`decidedOn` null until CS-98d records one), WITHDRAWN (no withdrawal
// marker before CS-98d), the employer's items (`itemsOwed` and `items` null until CS-98s3a's employer items exist).
import { Inject, Injectable } from "@nestjs/common";
import { Db } from "../../core.ts";
import { firmScope, notInFirm } from "../firm-scope.ts";
import type { ClientContext } from "./keys.ts";
import { UUID } from "./service.ts";
import { seatAccess } from "./staff/company-seats.ts";

/** AG-17-14's corporate journey steps in the words the requirement uses (AG17-D27), plus the final Closed. */
export const STEP_LABEL: Record<string, string> = {
  SET_UP: "Set-up", EMPLOYER_ONBOARDING: "Employer onboarding", EMPLOYER_DOCUMENTS: "Employer documents", ADVERTISING_RECRUITMENT: "Advertising & recruitment",
  PREPARATION_QUALITY_CHECK: "Preparation & quality check", SUBMITTED: "Submitted", DECISION: "Decision", WORKERS_PERMITS: "Workers & permits", COMPLIANCE: "Compliance", CLOSED: "Closed",
};

type Counts = { requested: number; approved: number; notApproved: number };
export type EmployerFile = {
  caseId: string; fileNumber: string; company: { id: string; name: string }; occupation: string | null; location: string | null; step: string | null;
  status: "OPEN" | "DECIDED" | "CLOSED"; openedOn: string; decidedOn: null; closedOn: string | null; itemsOwed: null; counts: Counts | null;
};
type Listed = { caseId: string; companyId: string };
const day = (d: Date) => d.toISOString().slice(0, 10);

@Injectable()
export class EmployerRoster {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** GET employer/files: every roster file the account's ACTIVE seats may read, open first, then newest first. */
  async files(c: ClientContext): Promise<EmployerFile[]> {
    const seats = await this.seats(c);
    if (!seats.length) return [];
    const active = seats.filter((s) => s.status === "ACTIVE");
    if (!active.length) { await seatAccess(this.db, c.firmId, c.accountId, seats[0].foCompanyId); return []; }
    const listed = (await Promise.all(active.map((s) => this.readable(c.firmId, s)))).flat();
    const views = await this.views(c.firmId, listed);
    return views.sort((a, b) => Number(a.status === "CLOSED") - Number(b.status === "CLOSED") || b.openedOn.localeCompare(a.openedOn) || a.caseId.localeCompare(b.caseId));
  }

  /** GET employer/files/:caseId: one readable file, or the one 404; a paused or ended seat at its company → 403. */
  async file(c: ClientContext, caseId: string) {
    if (typeof caseId !== "string" || !UUID.test(caseId)) return notInFirm("file");
    caseId = caseId.toLowerCase();
    const seats = await this.seats(c);
    const companies = [...new Set(seats.map((s) => s.foCompanyId))];
    if (!companies.length) return notInFirm("file");
    const on = await this.db.platClientRosterFile.findMany({ where: firmScope(c.firmId, { caseId, foCompanyId: { in: companies } }), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { foCompanyId: true } });
    if (!on.length) return notInFirm("file");
    // A file on two of the account's companies' rosters: read through an ACTIVE seat if there is one.
    const company = on.find((r) => seats.some((s) => s.foCompanyId === r.foCompanyId && s.status === "ACTIVE"))?.foCompanyId ?? on[0].foCompanyId;
    const seat = await seatAccess(this.db, c.firmId, c.accountId, company);
    const mine = (await this.readable(c.firmId, { id: seat.id, scope: seat.scope, foCompanyId: company })).find((f) => f.caseId === caseId);
    if (!mine) return notInFirm("file");
    const [view] = await this.views(c.firmId, [mine]);
    return view ? { ...view, items: null } : notInFirm("file");
  }

  /** The account's seats, live ones first, newest first (as seatAccess picks one per company). */
  private seats(c: ClientContext) {
    return this.db.platClientSeat.findMany({ where: firmScope(c.firmId, { accountId: c.accountId }), orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "asc" }],
      select: { id: true, status: true, scope: true, foCompanyId: true } });
  }

  /** The roster files one seat may read: the company's roster, or only its listed files when scoped (AG-15-12). */
  private async readable(firmId: string, s: { id: string; scope: string; foCompanyId: string }): Promise<Listed[]> {
    const where = s.scope === "LISTED" ? firmScope(firmId, { foCompanyId: s.foCompanyId, listings: { some: { seatId: s.id } } }) : firmScope(firmId, { foCompanyId: s.foCompanyId });
    const rows = await this.db.platClientRosterFile.findMany({ where, select: { caseId: true, foCompanyId: true } });
    return rows.map((r) => ({ caseId: r.caseId, companyId: r.foCompanyId }));
  }

  /** §6's fields for each listed file, nothing more (BR-3). */
  private async views(firmId: string, listed: Listed[]): Promise<EmployerFile[]> {
    const seen = new Set<string>(), unique = listed.filter((l) => !seen.has(l.caseId) && seen.add(l.caseId));
    if (!unique.length) return [];
    const ids = unique.map((l) => l.caseId), companyIds = [...new Set(unique.map((l) => l.companyId))];
    const [cases, jobs, companies] = await Promise.all([
      this.db.case.findMany({ where: firmScope(firmId, { id: { in: ids } }), select: { id: true, caseNumber: true, createdAt: true, closedAt: true } }),
      this.db.corpJob.findMany({ where: firmScope(firmId, { caseId: { in: ids } }),
        select: { caseId: true, occupationRef: true, positionsRequested: true, positionsApproved: true, currentStep: true, location: { select: { label: true } } } }),
      this.db.foCompany.findMany({ where: firmScope(firmId, { id: { in: companyIds } }), select: { id: true, operatingName: true } }),
    ]);
    const caseOf = new Map(cases.map((r) => [r.id, r])), jobOf = new Map(jobs.map((j) => [j.caseId, j])), nameOf = new Map(companies.map((r) => [r.id, r.operatingName]));
    return unique.flatMap((l): EmployerFile[] => {
      const r = caseOf.get(l.caseId);
      if (!r) return [];
      const j = jobOf.get(l.caseId);
      const decided = j?.positionsApproved != null;
      const counts = decided ? { requested: j.positionsRequested, approved: j.positionsApproved as number, notApproved: j.positionsRequested - (j.positionsApproved as number) } : null;
      return [{
        caseId: r.id, fileNumber: r.caseNumber, company: { id: l.companyId, name: nameOf.get(l.companyId) ?? "" }, occupation: j?.occupationRef ?? null, location: j?.location.label ?? null,
        step: j ? STEP_LABEL[r.closedAt ? "CLOSED" : j.currentStep] ?? null : null, status: r.closedAt ? "CLOSED" : decided ? "DECIDED" : "OPEN",
        openedOn: day(r.createdAt), decidedOn: null, closedOn: r.closedAt ? day(r.closedAt) : null, itemsOwed: null, counts,
      }];
    });
  }
}
