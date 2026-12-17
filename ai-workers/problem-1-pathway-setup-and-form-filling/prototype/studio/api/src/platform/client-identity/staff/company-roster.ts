// CP9-2b (GJ7, R1.80; BACKLOG CP9-2b; AG-15-11, -12, -47, AG-17-21; concept screens/CP-9-employer-portal BR-9, BR-12,
// BR-13, §6, §7 Q3, Q4): the staff routes behind the seats panel (the routes are in routes.ts).
// * The panel's read, GET /api/platform/client-identity/companies/:companyId/portal (agent/portal:list): the plan extra,
//   the company's seats (who, which contact, kind, state, scope, last sign-in) and the company's LMIA files (number,
//   occupation, step, on the roster, employer items on). Only this company's: another firm's or a merged-away company, or
//   a malformed id, is the one 404.
// * The roster toggle, PUT …/portal/roster/:caseId { on } (agent/portal:manage, AG-15-11, BR-12): puts one of the company's
//   own LMIA files on its portal roster, or takes it off. Off removes it from every seat at once (the seats read the roster;
//   CP9-3's per-seat listings cascade with the row). A file of another company or firm, a case with no LMIA job, or a
//   malformed id is the one 404. A file nobody put on the roster is off (a new linked file starts off, m7).
// * The file header's read, GET /api/platform/client-identity/files/:caseId/portal (agent/portal:list): the file's company,
//   whether the file is on its roster and whether the employer's items show (BR-13's line and chip).
// * The file's switch, PUT …/files/:caseId/portal/employer-items { on } (agent/portal:manage, AG-15-47, AG-17-21, Q3):
//   platform_client_case_visibility.employer_items_on (CP9-1's row, off by default; the portal switch's own column is
//   CP1-PORTAL-SWITCH's and never written here). Turning it on sends nothing, and it may be on while the file is off the roster.
// Each change writes one audit line in its transaction; setting the value a file already has writes nothing. The platform
// guard answers 403 without the key (a Case Officer holds agent/case:edit but not agent/portal:manage). PF-28's order: a
// malformed id is the one 404 before the body is read (422), then the company or file (404).
// * Only files the caller may see (caseScope, CS-S1's one rule: view.all, or view.own and file owner or team row); any
//   other is left out of the panel and is the one 404 on the header, the toggle and the switch (review I1).
// * A merged-away company (FO-9b): its files keep it as their client, so taking a file off its roster goes through the
//   file's own company id even after the merge (break M1: access is never stuck on); putting one on needs a live company.
// Not here: each seat's listed files for scope "Only these files" (CP9-3's platform_client_seat_file; the panel adds
// `files[]` per seat once it is on main), the screens (CP9-5). Legal reading Unconfirmed: no counsel.
import { Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { caseScope, caseScopeWhere } from "../../../case-access.ts";
import { Db } from "../../../core.ts";
import { STEP_LABELS, type Step } from "../../../case-delivery/corporate/summary.ts";
import { auditEvent } from "../../audit/audit-event.ts";
import { firmScope, notInFirm, withFirm } from "../../firm-scope.ts";
import { parseInput, strict } from "../../http/input.ts";
import { actorWord } from "../../identity/audit.ts";
import type { StaffContext } from "../../identity/keys.ts";
import { readSetting } from "../../settings.ts";
import { CORPORATE_SEATS_EXTRA } from "./company-seats.ts";

type Reader = Prisma.TransactionClient | Db;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const Switch = strict({ on: z.boolean() });
const idOk = (id: unknown, what: string) => { if (typeof id !== "string" || !UUID.test(id)) notInFirm(what); };

export type PanelSeat = { seatId: string; contactId: string; personId: string; name: string; email: string | null; kind: string; status: string; scope: string; accountStatus: string; lastSignIn: string | null };
export type PanelFile = { caseId: string; fileNumber: string; occupation: string | null; step: string; onRoster: boolean; itemsOn: boolean };
export type FilePortal = { caseId: string; company: { id: string; name: string }; onRoster: boolean; employerItemsOn: boolean };

@Injectable()
export class CompanyRoster {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** GET companies/:companyId/portal (agent/portal:list): the panel's read, this company's seats and files only. */
  async panel(ctx: StaffContext, companyId: string) {
    idOk(companyId, "company");
    const firm = ctx.firmId, id = companyId.toLowerCase();
    return withFirm(firm, async () => {
      await this.company(this.db, firm, id);
      const seats = await this.db.platClientSeat.findMany({ where: firmScope(firm, { foCompanyId: id }), orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, foCompanyContactId: true, kind: true, status: true, scope: true, account: { select: { personId: true, status: true, lastSignInAt: true } } } });
      const people = await this.db.foPerson.findMany({ where: firmScope(firm, { id: { in: [...new Set(seats.map((s) => s.account.personId))] } }), select: { id: true, givenNames: true, familyName: true, email: true } });
      const who = new Map(people.map((p) => [p.id, p]));
      return {
        companyId: id, extraOn: await readSetting<boolean>(this.db, firm, CORPORATE_SEATS_EXTRA.key),
        seats: seats.map((s): PanelSeat => {
          const p = who.get(s.account.personId);
          return { seatId: s.id, contactId: s.foCompanyContactId, personId: s.account.personId, name: p ? [p.givenNames, p.familyName].filter(Boolean).join(" ") : "", email: p?.email ?? null,
            kind: s.kind, status: s.status, scope: s.scope, accountStatus: s.account.status, lastSignIn: s.account.lastSignInAt?.toISOString() ?? null };
        }),
        files: await this.files(this.db, ctx, id),
      };
    });
  }

  /** PUT companies/:companyId/portal/roster/:caseId { on } (agent/portal:manage): the file on or off the company's roster. */
  async setRoster(ctx: StaffContext, companyId: string, caseId: string, input: unknown) {
    idOk(companyId, "company"); idOk(caseId, "LMIA file");
    const { on } = parseInput(Switch, input);
    const firm = ctx.firmId, co = companyId.toLowerCase(), id = caseId.toLowerCase(), by = actorWord(ctx.staffId);
    await withFirm(firm, () => this.db.$transaction(async (tx) => {
      // Break M1: off works through a merged-away company too (taking access away never waits); on needs a live one.
      await this.company(tx, firm, co, !on);
      await this.lmiaFile(tx, ctx, id, co);
      // One statement each way (the roster's unique key), so two clicks at once write one change and one line.
      const rows = on
        ? await tx.$queryRaw<{ id: string }[]>`insert into platform_client_roster_file (id, firm_id, fo_company_id, case_id, created_by)
            values (${randomUUID()}::uuid, ${firm}::uuid, ${co}::uuid, ${id}::uuid, ${by}) on conflict (firm_id, fo_company_id, case_id) do nothing returning id::text`
        : await tx.$queryRaw<{ id: string }[]>`delete from platform_client_roster_file where firm_id = ${firm}::uuid and fo_company_id = ${co}::uuid and case_id = ${id}::uuid returning id::text`;
      if (rows.length) await auditEvent.record(tx, { firmId: firm, actor: by, action: on ? "platform.client.roster_file_added" : "platform.client.roster_file_removed",
        entity: "platform_client_roster_file", entityKey: rows[0].id, caseId: id,
        summary: on ? "an LMIA file was put on its company's portal" : "an LMIA file was taken off its company's portal",
        detail: { companyId: co, caseId: id, manual: true }, before: { onRoster: !on }, after: { onRoster: on } });
    }));
    return on || (await this.live(firm, co)) ? this.panel(ctx, co) : withFirm(firm, () => this.fileView(this.db, ctx, id));
  }

  /** GET files/:caseId/portal (agent/portal:list): the file header's line: on the roster? employer items on? */
  async filePortal(ctx: StaffContext, caseId: string): Promise<FilePortal> {
    idOk(caseId, "LMIA file");
    return withFirm(ctx.firmId, () => this.fileView(this.db, ctx, caseId.toLowerCase()));
  }

  /** PUT files/:caseId/portal/employer-items { on } (agent/portal:manage): the file's employer-items switch; sends nothing. */
  async setEmployerItems(ctx: StaffContext, caseId: string, input: unknown) {
    idOk(caseId, "LMIA file");
    const { on } = parseInput(Switch, input);
    const firm = ctx.firmId, id = caseId.toLowerCase(), by = actorWord(ctx.staffId);
    return withFirm(firm, () => this.db.$transaction(async (tx) => {
      await this.lmiaFile(tx, ctx, id);
      // Break m1: off on a file with no row is already off: nothing is made or written.
      if (!on && !(await tx.platClientCaseVisibility.findFirst({ where: firmScope(firm, { caseId: id }), select: { id: true } }))) return this.fileView(tx, ctx, id);
      // CP1-PORTAL-SWITCH's pattern: the case's one row made first if missing (portal_on stays null: the firm's default),
      // then locked, so two requests on the same file run one after the other and each change writes its one line.
      await tx.$executeRaw`insert into platform_client_case_visibility (id, firm_id, case_id, updated_by) values (${randomUUID()}::uuid, ${firm}::uuid, ${id}::uuid, ${by})
        on conflict (firm_id, case_id) do nothing`;
      const [row] = await tx.$queryRaw<{ id: string; on: boolean }[]>`select id::text, employer_items_on as on from platform_client_case_visibility
        where firm_id = ${firm}::uuid and case_id = ${id}::uuid for update`;
      if (row.on !== on) {
        await tx.platClientCaseVisibility.update({ where: { id: row.id }, data: { employerItemsOn: on, updatedBy: by, updatedAt: new Date() } });
        await auditEvent.record(tx, { firmId: firm, actor: by, action: on ? "platform.portal.employer_items_on" : "platform.portal.employer_items_off",
          entity: "platform_client_case_visibility", entityKey: row.id, caseId: id,
          summary: on ? "the employer's items were set to show in the portal for an LMIA file" : "the employer's items were set to firm only for an LMIA file",
          detail: { caseId: id, manual: true }, before: { employerItemsOn: row.on }, after: { employerItemsOn: on } });
      }
      return this.fileView(tx, ctx, id);
    }));
  }

  /** The company's LMIA files (its case client's cases with an LMIA job), open first, then newest first. */
  private async files(db: Reader, ctx: StaffContext, companyId: string): Promise<PanelFile[]> {
    const firm = ctx.firmId;
    const cases = await db.case.findMany({ where: { AND: [caseScopeWhere(await caseScope(db, ctx)), firmScope(firm, { clientOfFirm: { foCompanyId: companyId }, corpJob: { isNot: null } })] },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], select: { id: true, caseNumber: true, closedAt: true, corpJob: { select: { occupationRef: true, currentStep: true } } } });
    const ids = cases.map((c) => c.id);
    const [roster, vis] = ids.length ? await Promise.all([
      db.platClientRosterFile.findMany({ where: firmScope(firm, { foCompanyId: companyId, caseId: { in: ids } }), select: { caseId: true } }),
      db.platClientCaseVisibility.findMany({ where: firmScope(firm, { caseId: { in: ids } }), select: { caseId: true, employerItemsOn: true } }),
    ]) : [[], []];
    const onRoster = new Set(roster.map((r) => r.caseId)), itemsOn = new Set(vis.filter((v) => v.employerItemsOn).map((v) => v.caseId));
    return cases
      .map((c) => ({ caseId: c.id, fileNumber: c.caseNumber, occupation: c.corpJob?.occupationRef ?? null, step: STEP_LABELS[(c.closedAt ? "CLOSED" : c.corpJob?.currentStep ?? "SET_UP") as Step],
        onRoster: onRoster.has(c.id), itemsOn: itemsOn.has(c.id) }))
      .sort((a, b) => Number(a.step === STEP_LABELS.CLOSED) - Number(b.step === STEP_LABELS.CLOSED));
  }

  private async fileView(db: Reader, ctx: StaffContext, caseId: string): Promise<FilePortal> {
    const firm = ctx.firmId, co = await this.lmiaFile(db, ctx, caseId);
    const [c, r, v] = await Promise.all([
      db.foCompany.findFirst({ where: firmScope(firm, { id: co }), select: { operatingName: true } }),
      db.platClientRosterFile.findFirst({ where: firmScope(firm, { foCompanyId: co, caseId }), select: { id: true } }),
      db.platClientCaseVisibility.findFirst({ where: firmScope(firm, { caseId }), select: { employerItemsOn: true } }),
    ]);
    return { caseId, company: { id: co, name: c?.operatingName ?? "" }, onRoster: !!r, employerItemsOn: v?.employerItemsOn ?? false };
  }

  /** The firm's own LMIA file (a case with an LMIA job whose client is a company) that the caller may see (caseScope), of
   *  `companyId` when given; returns its company. Anything else is the one 404. */
  private async lmiaFile(db: Reader, ctx: StaffContext, caseId: string, companyId?: string): Promise<string> {
    const c = await db.case.findFirst({ where: { AND: [caseScopeWhere(await caseScope(db, ctx)), firmScope(ctx.firmId, { id: caseId, corpJob: { isNot: null } })] },
      select: { clientOfFirm: { select: { foCompanyId: true } } } });
    const co = c?.clientOfFirm?.foCompanyId;
    if (!co || (companyId && co !== companyId)) return notInFirm("LMIA file");
    return co;
  }

  /** The firm's own live (not merged-away) company, or also a merged-away one when `merged`; anything else is the one 404. */
  private async company(db: Reader, firm: string, companyId: string, merged = false) {
    const c = await db.foCompany.findFirst({ where: firmScope(firm, { id: companyId, ...(merged ? {} : { mergedIntoId: null }) }), select: { id: true } });
    return c ?? notInFirm("company");
  }

  private async live(firm: string, companyId: string) {
    return withFirm(firm, async () => !!(await this.db.foCompany.findFirst({ where: firmScope(firm, { id: companyId, mergedIntoId: null }), select: { id: true } })));
  }
}
