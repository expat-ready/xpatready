// CS-98b part 1 (R1.98; brief design/briefs/CS-98b.md; BACKLOG CS-98b): open and set up an LMIA file, API only.
// Requirements: AG-17-3@ac1819d0 (locations stored once on the client, the same-location offer), AG-17-4@4f74551e (an
// LMIA file is a case on a Corporate combination), AG-17-5@b7a5e093 (bound at creation to the confirmed stream's row),
// AG-17-7@daa79f73 (the job fields), AG-17-8@dc3f480a (the proposal), AG-17-9@c14292cb (staff confirm or choose another
// stream, with a reason), AG-17-10, AG-17-11 (checks.ts), AG-17-18 (step.ts), AG-17-55 (the forward override),
// AG-17-87@f7e7aeb5 (positions before submission only, each change re-checks and is logged), BR-6 (warnings never lock),
// BR-16; AG17-D28: keys agent/case:create, agent/case:edit, agent/case:waive-deficiency (and agent/case:show to read).
//   * The opening is Runtime.createCase with the client given and `by = staff:<id>` and its `inTx` step, so the plan
//     limit, the case number, the client check and the release pin are createCase's own, and the job, its positions, the
//     audit line and the stored step commit or roll back with the case (no new runtime.ts hook was needed: createCase's
//     `inTx`, FO-8's, already runs in the opening's transaction).
//   * The staff doors' own gate (review r1 I1; case-clients/open-for-client.ts, prospect-won.ts): a won prospect's OPEN
//     "Open a case?" offer is used by the LMIA file (the offer door refuses a Corporate program and points here); a
//     WITHDRAWN or CHANGED offer refuses; with no offer, the company's latest conflict check must clear it, unchanged
//     (FO-13c), a potential conflict needs a new prospect's consent (Unconfirmed: no counsel), checked before the opening
//     and again inside it under the party's lock. `case.opened` and its front-office audit line are written in the opening.
//   * Every write locks its file's case row, writes, writes one audit line, calls recomputeStep, then commits.
//   * Another firm's client or file is 404, never 403 (BR-20). A case the viewer may not see (CS-K3) is 404 too.
// Part 2 (Change stream, Copy from a previous LMIA, the file check of AG-17-95) is the next PR.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { actorOf, Audit, Db, Workspace } from "../../core.ts";
import { Runtime } from "../../runtime.ts";
import { groupOfCombination } from "../../case-count.ts";
import { caseScope, caseScopeWhere } from "../../case-access.ts";
import { caseIdOfStaff } from "../../firms.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { corporateRulesOf, type SnapRules } from "../../../../engine/corporate-rules.ts";
import { CorpJobPatch, CorpLocationBody, CorpStepOverrideBody, CorpStreamProposalBody, CorpWaiveBody, CorpWarningPassBody, OpenLmiaFileBody, type CorpStreamProposal } from "../../../../contracts/case-corporate.ts";
import { proposal, thresholdOf, thresholdRead, wageCheckOf, ymdToday } from "./checks.ts";
import { recomputeStep, stepOf } from "./step.ts";
import { refsOf } from "./advertising-clock.ts";
import { factsOf, rulesOfCase, stepIndex, summaryOf } from "./summary.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { CaseOpenedPayload, EVENT } from "../../../../ports/events.ts";
import { clearanceOfParty, lockParty } from "../../front-office/compliance/conflict/gate.ts";
import { partyOfClient } from "../../case-clients/open-for-client.ts";
import { OFFER_REFUSED, offerOf } from "../../case-clients/prospect-won.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = (what = "LMIA file"): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
const conflict = (detail: string, code: string): never => problem(409, "Not possible now", detail, { code });
const invalid = (field: string, detail: string, code = "INVALID"): never => problem(400, "Check the details", detail, { code, fields: { [field]: detail } });

/** A body read through its schema; the first failed check answers with its field (REASON_REQUIRED keeps its code). */
function parsed<S extends z.ZodType>(schema: S, b: unknown): z.infer<S> {
  const r = schema.safeParse(b && typeof b === "object" && !Array.isArray(b) ? b : {});
  if (r.success) return r.data;
  const i = r.error.issues[0], field = i.path.map(String).join(".") || "body";
  if ((i as { params?: { code?: string } }).params?.code === "REASON_REQUIRED") return problem(400, "A reason is needed", i.message, { code: "REASON_REQUIRED", fields: { [field]: i.message } });
  return invalid(field, i.message);
}
/** Addresses compared with case, spacing and punctuation ignored (AG-17-3). */
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");

@Injectable()
export class CorporateSetup {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Workspace) private readonly ws: Workspace, @Inject(Runtime) private readonly runtime: Runtime) {}

  /** Called last inside every write's transaction; a test overrides it to force a rollback (DW13). */
  protected async beforeCommit(tx: Tx): Promise<void> { void tx; }

  private async run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try { return await this.db.$transaction(async (tx) => { const r = await fn(tx); await this.beforeCommit(tx); return r; }, { timeout: 15_000, maxWait: 10_000 }); }
    catch (e) {
      if (e instanceof HttpException) throw e;
      if (/P2034|could not serialize|deadlock/i.test(String((e as Error)?.message ?? e))) conflict("This file changed at the same time. Open it again.", "CHANGED");
      throw e;
    }
  }

  private async auditLine(tx: Tx, ctx: StaffContext, c: { id: string; workspaceId: string; caseNumber: string }, action: string, summary: string, detail: Record<string, unknown>) {
    await new Audit(tx as never).log(c.workspaceId, `staff:${ctx.staffId}`, action, "case", c.id, `${c.caseNumber}: ${summary}`.slice(0, 600), { ...detail, firmId: ctx.firmId } as Prisma.InputJsonValue);
  }

  /** The firm's COMPANY client (404 for another firm's, or no such client). */
  private async company(db: Tx | Db, ctx: StaffContext, id: string) {
    if (typeof id !== "string" || !UUID.test(id)) return notFound("client");
    const c = await db.caseClient.findFirst({ where: { id, firmId: ctx.firmId } });
    if (!c) return notFound("client");
    if (c.displayKind !== "COMPANY") problem(409, "Not an employer", "This client is a person; an LMIA file is opened for an employer's client. Nothing was changed.", { code: "CLIENT_KIND_MISMATCH" });
    return c;
  }

  /** The file's case, visible to the viewer (CS-K3) and of their firm, locked for this transaction; 404 otherwise. */
  private async locked(tx: Tx, ctx: StaffContext, id: string) {
    if (typeof id !== "string" || !UUID.test(id)) return notFound();
    const scope = await caseScope(tx, ctx);
    const c = await tx.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id, firmId: ctx.firmId }] }, select: { id: true, workspaceId: true, caseNumber: true, status: true } });
    if (!c) return notFound();
    await tx.$queryRaw`select id from runtime_case where id = ${id}::uuid for update`;
    const f = await factsOf(tx, id);
    if (!f) return notFound();
    return { c, f };
  }
  private open(f: { submitted: boolean; case: { status: string } }, what: string) {
    if (f.case.status === "CLOSED") conflict(`${what} cannot change on a closed file.`, "CLOSED");
    if (f.submitted) conflict(`${what} cannot change after submission.`, "SUBMITTED");
  }

  // ------------------------------------------------------------------------------------------ locations (AG-17-3)
  async locations(ctx: StaffContext, clientId: string) {
    const c = await this.company(this.db, ctx, clientId);
    return { locations: await this.db.corpEmployerLocation.findMany({ where: { clientId: c.id, firmId: ctx.firmId }, orderBy: { createdAt: "asc" } }) };
  }

  /** Adds a work location; a normalised match offers "Use it?" first (never blocks: addAsNew adds it anyway). */
  async addLocation(ctx: StaffContext, clientId: string, body: unknown) {
    const b = parsed(CorpLocationBody, body);
    // Review r1 M3: the province and region codes are the releases' own REGION codes (the checks match them exactly).
    const today = ymdToday();
    // Fresh review I1: the REGION list holds the provinces and territories; the city-area codes the checks match
    // (refusal-to-process rows, prevailing wages) are the regions the release's own current rows name.
    const current = (x: { effective_from: string; effective_to?: string }) => x.effective_from <= today && (x.effective_to === undefined || today < x.effective_to);
    const files = (await this.corporateReleases(this.db)).flatMap((r) => r.rules ?? []);
    const codes = new Set([...files.flatMap((s) => s.reference_lists).filter((x) => x.list === "REGION" && current(x)).map((x) => x.code),
      ...files.flatMap((s) => [...s.wage_thresholds, ...s.prevailing_wages, ...s.restrictions]).filter(current).map((x) => x.region).filter((x): x is string => !!x)]);
    if (!codes.has(b.province)) invalid("province", "Choose a province or territory from the release's region list.");
    const unknown = b.regionCodes.find((x) => !codes.has(x));
    if (unknown !== undefined) invalid("regionCodes", `"${unknown}" is not on the release's region list.`);
    return this.run(async (tx) => {
      const c = await this.company(tx, ctx, clientId);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`corp-location:${c.id}`}))`;
      const same = (await tx.corpEmployerLocation.findMany({ where: { clientId: c.id, firmId: ctx.firmId } })).find((l) => norm(l.address) === norm(b.address));
      if (same && !b.addAsNew) return { created: false, offer: { locationId: same.id, message: "This employer already has this location. Use it?", choices: ["Use it", "Add as new"] }, location: same };
      const row = await tx.corpEmployerLocation.create({ data: { clientId: c.id, label: b.label, address: b.address, province: b.province, regionCodes: b.regionCodes, createdBy: `staff:${ctx.staffId}` } });
      await new Audit(tx as never).log(c.workspaceId, `staff:${ctx.staffId}`, "lmia_file.location.added", "case client", c.id, `A work location was added (${b.province})${same ? " beside a matching one" : ""}`, { locationId: row.id, firmId: ctx.firmId, matched: same?.id ?? null } as Prisma.InputJsonValue);
      await this.beforeCommit(tx);
      return { created: true, offer: null, location: row };
    });
  }

  // ------------------------------------------------------------------------------------------ the stream proposal
  /** The released Corporate combinations of the workspace, each with its newest release's rule tables. */
  private async corporateReleases(db: Tx | Db) {
    const workspaceId = await this.ws.id();
    const combos = await db.combination.findMany({ where: { workspaceId, retiredAt: null, releases: { some: {} } }, select: { id: true, combinationKey: true, label: true } });
    const out: { id: string; key: string; label: string; rules: SnapRules[] | null }[] = [];
    for (const x of combos) {
      if ((await groupOfCombination(db, x.id)) !== "corporate") continue;
      const r = await db.configRelease.findFirst({ where: { combinationId: x.id }, orderBy: { version: "desc" }, select: { snapshot: true } });
      out.push({ id: x.id, key: x.combinationKey, label: x.label, rules: corporateRulesOf(r?.snapshot as { corporate_rules?: SnapRules[] } | null) });
    }
    return out;
  }
  private async proposeIn(db: Tx | Db, province: string, wage: number, currency: string): Promise<CorpStreamProposal> {
    const rel = await this.corporateReleases(db);
    const t = thresholdOf(rel.flatMap((r) => r.rules ?? []), province, ymdToday());
    return proposal(t.row, wage, currency, rel.map(({ id, key, label }) => ({ id, key, label })), t.ambiguous);
  }

  /** POST clients/:id/corporate/stream-proposal: a read (AG-17-8); nothing is written. */
  async propose(ctx: StaffContext, clientId: string, body: unknown) {
    const b = parsed(CorpStreamProposalBody, body);
    const c = await this.company(this.db, ctx, clientId);
    const loc = await this.db.corpEmployerLocation.findFirst({ where: { id: b.locationId, clientId: c.id, firmId: ctx.firmId } }) ?? invalid("locationId", "Choose one of this employer's work locations.");
    return this.proposeIn(this.db, loc.province, b.hourlyWageMinor, b.wageCurrency);
  }

  /** CS-98s1a: GET clients/:id/corporate/choices, the "Open an LMIA file" panel's lists, read from the released Corporate
   *  combinations: their streams (id, key, label), the region list of their current rows (the codes addLocation takes) and how many
   *  prevailing-wage rows they hold (none: the panel asks the wage and its source up front, AG-17-10).
   *  A read; nothing is written. A person client is 409 CLIENT_KIND_MISMATCH, another firm's 404 (as locations). */
  async choices(ctx: StaffContext, clientId: string) {
    await this.company(this.db, ctx, clientId);
    const rel = await this.corporateReleases(this.db), today = ymdToday();
    const regions = new Map<string, { code: string; label: string; sample: boolean }>();
    for (const r of rel) for (const x of refsOf(r.rules, "REGION", today).values()) if (!regions.has(x.code)) regions.set(x.code, { code: x.code, label: x.label, sample: x.source_ref === "Sample" });
    const prevailingWageRows = rel.reduce((n, r) => n + (r.rules ?? []).reduce((m, x) => m + x.prevailing_wages.length, 0), 0);
    return { combinations: rel.map(({ id, key, label }) => ({ id, key, label })), regions: [...regions.values()].sort((a, b) => a.label.localeCompare(b.label)), prevailingWageRows };
  }

  // ------------------------------------------------------------------------------------------ open an LMIA file
  /** The opening's gate (review r1 I1): the offer the file uses, else the conflict check it relies on. Inside the
   *  opening (`opened` given) the offer is read without the new case, and the check is read under the party's lock. */
  private async gate(q: Tx, ctx: StaffContext, c: Prisma.CaseClientGetPayload<object>, opened?: string): Promise<{ prospectId: string | null; checkId: string | null }> {
    const offer = await offerOf(q, c, opened);
    if (offer && (offer.state === "WITHDRAWN" || offer.state === "CHANGED")) conflict(OFFER_REFUSED[offer.state], `OFFER_${offer.state}`);
    if (offer?.state === "OPEN") return { prospectId: offer.prospectId, checkId: null };
    const party = partyOfClient(c);
    if (opened && party) await lockParty(q, ctx.firmId, party);
    const check = await clearanceOfParty(q as never, ctx.firmId, party);
    if (check.result === "POTENTIAL_CONFLICT") conflict("The company's latest conflict check found a potential conflict, which needs the client's written consent for each engagement (Code SOR/2022-128 s. 15(1); Unconfirmed: no counsel). Open this file from a new prospect for the company, whose signed retainer carries the disclosure. Nothing was opened.", "CONFLICT_CONSENT_NEEDED");
    return { prospectId: null, checkId: check.id };
  }

  async openFile(ctx: StaffContext, clientId: string, body: unknown) {
    const b = parsed(OpenLmiaFileBody, body);
    const c = await this.company(this.db, ctx, clientId);
    if (!c.foCompanyId) conflict("This client has no company record yet, so no LMIA file can be opened. Nothing was opened.", "NO_COMPANY_RECORD");
    const loc = await this.db.corpEmployerLocation.findFirst({ where: { id: b.locationId, clientId: c.id, firmId: ctx.firmId } }) ?? invalid("locationId", "Choose one of this employer's work locations.");
    const combo = await this.db.combination.findFirst({ where: { id: b.combinationId, workspaceId: await this.ws.id() }, select: { id: true, combinationKey: true } }) ?? notFound("combination");
    if ((await groupOfCombination(this.db, combo.id)) !== "corporate") invalid("combinationId", "This is not a corporate combination.", "NOT_CORPORATE");
    // AG-17-9: a stream other than the proposal needs a reason.
    const p = await this.proposeIn(this.db, loc.province, b.hourlyWageMinor, b.wageCurrency);
    const differs = p.stream !== null && !p.combinations.some((x) => x.id === combo.id);
    if (differs && !b.streamReason) problem(400, "A reason is needed", `The proposal is ${p.stream === "high_wage" ? "high-wage" : "low-wage"}: say why you chose this stream.`, { code: "REASON_REQUIRED", fields: { streamReason: "Say why you chose a stream other than the proposal." } });
    // AG-17-10: the release's prevailing wage, or the one staff record with its source (a required field, not a warning).
    const rel = await this.db.configRelease.findFirst({ where: { combinationId: combo.id }, orderBy: { version: "desc" }, select: { snapshot: true } });
    const rules = corporateRulesOf(rel?.snapshot as { corporate_rules?: SnapRules[] } | null);
    const facts = { province: loc.province, regionCodes: loc.regionCodes, occupationRef: b.occupationRef, hourlyWageMinor: b.hourlyWageMinor, wageCurrency: b.wageCurrency, prevailingWageMinor: b.prevailingWageMinor ?? null, positionsRequested: b.positionsRequested, workforceTotal: b.workforce?.total ?? null, workforceLowWage: b.workforce?.lowWage ?? null };
    const wc = wageCheckOf(rules, { ...facts, prevailingWageMinor: null }, ymdToday());
    if (wc.from !== "table") {
      if (b.prevailingWageMinor === undefined) invalid("prevailingWageMinor", "The release holds no prevailing wage for this occupation and region: record it, with its source.", "REQUIRED_FIELD");
      if (!b.prevailingWageSource) invalid("prevailingWageSource", "Say where the prevailing wage comes from.", "REQUIRED_FIELD");
    }
    const staff = await this.db.platformStaff.findFirst({ where: { firmId: ctx.firmId, id: ctx.staffId }, select: { actorId: true } });
    const actor = (() => { try { return staff?.actorId ? actorOf(staff.actorId) : null; } catch { return null; } })();
    if (!actor) conflict("Your account is not linked to the case team yet, so an LMIA file cannot be opened from here.", "NO_CASE_USER");
    // A retry whose key already opened this client's file answers that file (createCase's replay); the gate is for a new opening.
    const replay = b.idempotencyKey ? await this.db.case.findFirst({ where: { firmId: ctx.firmId, clientId: c.id, idempotencyKey: b.idempotencyKey }, select: { id: true } }) : null;
    if (!replay) await this.gate(this.db as unknown as Tx, ctx, c);
    const request = { combinationId: combo.id, clientId: c.id, clientActor: b.clientActor, principal: { displayName: c.displayName.trim().slice(0, 120) }, ...(b.idempotencyKey ? { idempotencyKey: b.idempotencyKey } : {}) };
    const opened = await this.runtime.createCase(actor!, request, async (tx, o) => {
      const now = await this.company(tx, ctx, c.id);
      const g = await this.gate(tx, ctx, now, o.id);
      // N1: the wage check from the release this case is pinned to, read in the opening's transaction.
      const pinned = (await rulesOfCase(tx, o.id)).rules ?? rules;
      const job = await tx.corpJob.create({ data: { caseId: o.id, locationId: loc.id, occupationRef: b.occupationRef, hourlyWageMinor: b.hourlyWageMinor, wageCurrency: b.wageCurrency, hoursPerWeek: b.hoursPerWeek, overtimeRule: b.overtimeRule, duties: b.duties,
        positionsRequested: b.positionsRequested, expectedStart: new Date(`${b.expectedStart}T00:00:00Z`), durationMonths: b.durationMonths, streamProposed: p.stream, stream: combo.combinationKey, streamReason: differs ? b.streamReason! : null,
        thresholdRead: (thresholdRead(p) ?? undefined) as Prisma.InputJsonValue | undefined, prevailingWageMinor: wc.from === "table" ? wc.prevailing : b.prevailingWageMinor!, prevailingWageSource: wc.from === "table" ? null : b.prevailingWageSource!,
        wageCheck: wageCheckOf(pinned, facts, ymdToday()).check, workforceTotal: facts.workforceTotal, workforceLowWage: facts.workforceLowWage, createdBy: `staff:${ctx.staffId}` } });
      await tx.corpPosition.createMany({ data: Array.from({ length: b.positionsRequested }, (_, i) => ({ caseId: o.id, sequence: i + 1 })) });
      await this.auditLine(tx, ctx, { id: o.id, workspaceId: c.workspaceId, caseNumber: o.caseNumber }, "lmia_file.file.opened", `LMIA file opened on ${combo.combinationKey} with ${b.positionsRequested} position(s)${differs ? "; stream chosen against the proposal, with a reason" : ""}`,
        { jobId: job.id, stream: combo.combinationKey, streamProposed: p.stream, reason: differs ? b.streamReason! : null, positions: b.positionsRequested });
      // case.opened and its front-office line, as the other staff doors write them (on the prospect when the offer is used).
      const after = { caseId: o.id, caseNumber: o.caseNumber, clientId: c.id, combinationId: o.combinationId };
      const detail = { clientId: c.id, caseId: o.id, caseNumber: o.caseNumber, ...(g.prospectId ? { prospectId: g.prospectId } : { conflictCheckId: g.checkId }) };
      if (g.prospectId) await auditEvent.record(tx, { firmId: ctx.firmId, actor: `staff:${ctx.staffId}`, action: EVENT.CASE_OPENED, entity: "fo_prospect", entityKey: g.prospectId, caseId: o.id, summary: `An LMIA file was opened from the "Open a case?" offer.`, detail, before: null, after });
      else await auditEvent.record(tx, { firmId: ctx.firmId, actor: `staff:${ctx.staffId}`, action: EVENT.CASE_OPENED, entity: "fo_company", entityKey: now.foCompanyId!, caseId: o.id, summary: "An LMIA file was opened for an existing client.", detail, before: null, after });
      await tx.moduleEvent.create({ data: { firmId: ctx.firmId, type: EVENT.CASE_OPENED, subjectId: o.id,
        payload: CaseOpenedPayload.parse({ firm_id: ctx.firmId, prospect_id: g.prospectId, client_id: c.id, case_id: o.id, case_number: o.caseNumber, client_type: "CORPORATE" }) } });
      await recomputeStep(tx, o.id);
      await this.beforeCommit(tx);
    }, `staff:${ctx.staffId}`) as { id: string; created: boolean };
    return { ...(await this.file(ctx, opened.id)), created: opened.created };
  }

  // ------------------------------------------------------------------------------------------ the file
  async file(ctx: StaffContext, caseId: string) {
    if (typeof caseId !== "string" || !UUID.test(caseId)) return notFound();
    const scope = await caseScope(this.db, ctx);
    const c = await this.db.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id: caseId, firmId: ctx.firmId }] }, select: { id: true } });
    const f = c ? await factsOf(this.db, caseId) : null;
    if (!f) return notFound();
    const { job } = f;
    return {
      case: { id: f.case.id, caseNumber: f.case.caseNumber, status: f.case.status },
      job: { ...job, hoursPerWeek: Number(job.hoursPerWeek), expectedStart: job.expectedStart.toISOString().slice(0, 10) },   // utc-day: expected_start is a @db.Date column, which arrives as UTC midnight; its ISO date is the stored day
      positions: f.positions, warnings: f.warnings, currentStep: job.currentStep,
      placed: job.placedStep ? { step: job.placedStep, by: job.placedBy, at: job.placedAt } : null, submitted: f.submitted,
    };
  }

  async summary(ctx: StaffContext, caseId: string) {
    if (typeof caseId !== "string" || !UUID.test(caseId)) return notFound();
    const scope = await caseScope(this.db, ctx);
    const c = await this.db.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id: caseId, firmId: ctx.firmId }] }, select: { id: true } });
    const f = c ? await factsOf(this.db, caseId) : null;
    if (!f) return notFound();
    const s = await this.db.platformStaff.findFirst({ where: { firmId: ctx.firmId, id: ctx.staffId }, select: { id: true, actorId: true } });
    return summaryOf(f, s ? caseIdOfStaff(s) : ctx.staffId.toLowerCase());
  }

  /** PATCH cases/:id/corporate/job: job details before submission; the checks run again on the new facts. */
  async patchJob(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CorpJobPatch, body) as Partial<z.infer<typeof OpenLmiaFileBody>>;
    await this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      this.open(f, "Job details");
      const loc = b.locationId ? (await tx.corpEmployerLocation.findFirst({ where: { id: b.locationId, firmId: ctx.firmId, clientId: f.job.location.clientId } }) ?? invalid("locationId", "Choose one of this employer's work locations.")) : f.job.location;
      const next = { province: loc.province, regionCodes: loc.regionCodes, occupationRef: b.occupationRef ?? f.job.occupationRef, hourlyWageMinor: b.hourlyWageMinor ?? f.job.hourlyWageMinor, wageCurrency: b.wageCurrency ?? f.job.wageCurrency,
        prevailingWageMinor: b.prevailingWageMinor ?? f.job.prevailingWageMinor, positionsRequested: f.job.positionsRequested, workforceTotal: b.workforce?.total ?? f.job.workforceTotal, workforceLowWage: b.workforce?.lowWage ?? f.job.workforceLowWage };
      const table = wageCheckOf(f.rules, { ...next, prevailingWageMinor: null }, ymdToday());
      if (table.from !== "table" && (b.locationId || b.occupationRef) && b.prevailingWageMinor === undefined && f.job.prevailingWageSource === null)
        invalid("prevailingWageMinor", "The release holds no prevailing wage for this occupation and region: record it, with its source.", "REQUIRED_FIELD");
      if (b.prevailingWageMinor !== undefined && table.from !== "table" && !b.prevailingWageSource) invalid("prevailingWageSource", "Say where the prevailing wage comes from.", "REQUIRED_FIELD");
      const { expectedStart, ...plain } = b;
      delete plain.workforce;
      const data = { ...plain, ...(expectedStart ? { expectedStart: new Date(`${expectedStart}T00:00:00Z`) } : {}), ...(b.workforce ? { workforceTotal: b.workforce.total, workforceLowWage: b.workforce.lowWage } : {}),
        ...(table.from === "table" ? { prevailingWageMinor: table.prevailing, prevailingWageSource: null } : {}), wageCheck: wageCheckOf(f.rules, next, ymdToday()).check };
      await tx.corpJob.update({ where: { caseId }, data });
      await this.auditLine(tx, ctx, c, "lmia_file.job.changed", `Job details changed (${Object.keys(b).join(", ")})`, { fields: Object.keys(b) });
      await recomputeStep(tx, caseId);
    });
    return this.file(ctx, caseId);
  }

  // ------------------------------------------------------------------------------------------ positions (AG-17-87)
  async addPosition(ctx: StaffContext, caseId: string) {
    await this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      this.open(f, "Positions");
      if (f.job.positionsRequested >= 500) conflict("An LMIA file holds at most 500 positions.", "POSITIONS_LIMIT");   // break r1 minor: the opening's own limit
      const seq = Math.max(0, ...f.positions.map((p) => p.sequence)) + 1;
      await tx.corpPosition.create({ data: { caseId, sequence: seq } });
      await tx.corpJob.update({ where: { caseId }, data: { positionsRequested: f.job.positionsRequested + 1 } });
      await this.auditLine(tx, ctx, c, "lmia_file.position.added", `Position ${seq} added (${f.job.positionsRequested + 1} requested); the low-wage cap was checked again`, { sequence: seq, positionsRequested: f.job.positionsRequested + 1 });
      await recomputeStep(tx, caseId);
    });
    return this.file(ctx, caseId);
  }

  async removePosition(ctx: StaffContext, caseId: string, positionId: string) {
    await this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      this.open(f, "Positions");
      const p = f.positions.find((x) => x.id === String(positionId).toLowerCase()) ?? notFound("position on this file");
      if (f.positions.length <= 1) conflict("A file keeps at least one position.", "LAST_POSITION");
      await tx.corpPosition.delete({ where: { id: p.id } });
      await tx.corpJob.update({ where: { caseId }, data: { positionsRequested: f.job.positionsRequested - 1 } });
      await this.auditLine(tx, ctx, c, "lmia_file.position.removed", `Position ${p.sequence} removed (${f.job.positionsRequested - 1} requested); the low-wage cap was checked again`, { positionId: p.id, sequence: p.sequence, positionsRequested: f.job.positionsRequested - 1 });
      await recomputeStep(tx, caseId);
    });
    return this.file(ctx, caseId);
  }

  // ------------------------------------------------------------------------------------------ warnings (BR-6)
  async warnings(ctx: StaffContext, caseId: string) { return { warnings: (await this.file(ctx, caseId)).warnings }; }

  /** CRITICAL: waived with a reason (agent/case:waive-deficiency, the route's key); others: acknowledged (agent/case:edit). */
  async pass(ctx: StaffContext, caseId: string, code: string, body: unknown, critical: boolean) {
    const b = critical ? parsed(CorpWaiveBody, body) : parsed(CorpWarningPassBody, body);
    await this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      if (f.case.status === "CLOSED") conflict("A warning cannot be passed on a closed file.", "CLOSED");   // review r1 M2
      // CS-98c (fresh3 I1): a code may be open more than once (AD_DIFFERS per channel and field, the clock's per
      // requirement); the body's fingerprint names which, and without one a code open twice is refused, never guessed.
      const open = f.warnings.filter((x) => x.code === code && !x.passed && (b.fingerprint === undefined || x.fingerprint === b.fingerprint));
      if (open.length > 1) conflict(`${open.length} ${code} warnings are open: say which one by its fingerprint.`, "WHICH_WARNING");
      const w = open[0] ?? notFound("open warning");
      if (w.level === "CRITICAL" && !critical) conflict("A CRITICAL warning is waived with a reason (POST …/waive), by someone who may waive deficiencies.", "WAIVE_NEEDED");
      if (w.level !== "CRITICAL" && critical) conflict("This warning is acknowledged, not waived (POST …/acknowledge).", "ACKNOWLEDGE_NEEDED");
      await tx.corpWarningPass.create({ data: { caseId, code: w.code, level: w.level, fingerprint: w.fingerprint, reason: b.reason ?? null, passedBy: `staff:${ctx.staffId}` } });
      await this.auditLine(tx, ctx, c, critical ? "lmia_file.warning.waived" : "lmia_file.warning.acknowledged", `${w.level} ${w.code} ${critical ? "waived with a reason" : "acknowledged"}`, { code: w.code, level: w.level, fingerprint: w.fingerprint, reason: b.reason ?? null });
      await recomputeStep(tx, caseId);
    });
    return this.warnings(ctx, caseId);
  }

  // ------------------------------------------------------------------------------------------ the forward override
  async placeStep(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CorpStepOverrideBody, body);
    await this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      this.open(f, "The step");
      const shown = stepOf(f).step;
      if (stepIndex(b.step) <= stepIndex(shown)) conflict("A file is placed on a later step only; it moves back by itself when you go back to automatic.", "NOT_FORWARD");
      await tx.corpJob.update({ where: { caseId }, data: { placedStep: b.step, placedBy: `staff:${ctx.staffId}`, placedAt: new Date() } });
      await this.auditLine(tx, ctx, c, "lmia_file.step.placed", `Placed manually on ${b.step}`, { step: b.step, from: shown });
      await recomputeStep(tx, caseId);
    });
    return this.file(ctx, caseId);
  }

  /** DELETE cases/:id/corporate/step-override: Back to automatic, before submission only (after → 409). */
  async clearStep(ctx: StaffContext, caseId: string) {
    await this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      this.open(f, "The step");
      if (!f.job.placedStep) conflict("This file is not placed manually.", "NOT_PLACED");
      await tx.corpJob.update({ where: { caseId }, data: { placedStep: null, placedBy: null, placedAt: null } });
      await this.auditLine(tx, ctx, c, "lmia_file.step.automatic", "Back to automatic", { step: f.job.placedStep, placedBy: f.job.placedBy });
      await recomputeStep(tx, caseId);
    });
    return this.file(ctx, caseId);
  }
}
