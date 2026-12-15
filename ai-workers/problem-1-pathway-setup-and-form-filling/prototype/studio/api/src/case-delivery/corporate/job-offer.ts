// AG17-OFFER (BACKLOG row AG17-OFFER, golden journey GJ7; AG-17-81; decisions P-954, P-967; Lead 5's answers on #6760):
// the LMIA file's job offer. "Generate job offer" fills a firm template of kind JOB_OFFER (front office's
// fo_retainer_template: the same upload, placeholder check and versioning) from the file's job (corp_job, its location,
// the occupation's label from the release's reference list, the employer and its signatory), renders it through the
// retainer module's docx worker (renderDocx), converts it with DocumentPdfPort (withPdf: a PDF never blocks the
// generate; with none, Send is refused) and stores one corp_job_offer row with both files (FilesPort, under the firm's
// corp-job-offers/<id>/). "Send for signature" sends the PDF to the company's SIGNATORY contact through the any-document
// path (AnyDocuments.sendForCompany), then records the request on the offer, once.
//   * Keys: agent/case:show to list, agent/case:edit to generate and send (send also agent/portal:request-work, the
//     any-document send's own key). Another firm's file, or a malformed id, is the one 404 (CaseRead's firm door first).
//   * A file with no job (no corp_job) is 422 NO_JOB_DETAILS naming every missing field; nothing is stored.
//   * The check that the offer matches the job (wage, hours, location) is CS-98c's (AG-17-32), not repeated here.
//   * Audit lines carry ids and codes only, never the printed values (DW7). The two buttons ride AG17-12's action bar.
// Every value printed by the seeded starter is Sample; legal points of an offer letter: Unconfirmed: no counsel.
import { localDate, readFirmCalendar } from "../../platform/calendar/working-days.ts";
import { Body, Controller, Get, HttpCode, Inject, Injectable, Param, Post, Req } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import type { FilesPort } from "../../../../ports/files.ts";
import { withPdf, type DocumentPdfPort } from "../../../../ports/render.ts";
import { Audit, CaseRead, Db } from "../../core.ts";
import { DOCX, buildDocx, renderDocx } from "../../front-office/retainers/docx.ts";
import { AnyDocuments } from "../../front-office/signing/any-document/service.ts";
import { firmInTransaction, firmOfKey } from "../../platform/firm-scope.ts";
import { idParam, parseInput, strict } from "../../platform/http/input.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../../platform/identity/keys.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The DocumentPdfPort this feature uses (bound in features/case-job-offer.ts). */
export const JOB_OFFER_PDF = Symbol("JOB_OFFER_PDF");
/** The FilesPort this feature uses (the front office's LocalFiles provider). */
export const JOB_OFFER_FILES = Symbol("JOB_OFFER_FILES");

/** The words the retainer's signer step already says for a company with no signatory (retainers/service.ts). */
export const NO_SIGNATORY = "This company has no signatory contact. Pick who signs from its contacts.";
/** The job fields an offer prints, with the words a 422 names them by. */
export const JOB_FIELDS: Readonly<Record<string, string>> = {
  "job.title": "Job title", "job.occupation": "Occupation", "job.wage_hourly": "Hourly wage", "job.hours_weekly": "Hours a week",
  "job.location": "Work location", "job.duties": "Duties", "job.start": "Expected start date", "job.duration_months": "Duration (months)",
};

const notFound = (what = "case"): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
const conflict = (detail: string, code: string): never => problem(409, "Not possible now", detail, { code });
const refuse = (detail: string, code: string, fields?: Record<string, string>): never => problem(422, "Check the details", detail, { code, ...(fields ? { fields } : {}) });

export const GenerateBody = strict({ templateId: z.uuid({ error: "This is not a valid id." }).optional() });

/** Money in minor units with its own currency (never converted, AG-16-22): "CAD 31.25". */
export const wageWords = (minor: number, currency: string) =>
  `${currency} ${Math.trunc(minor / 100).toLocaleString("en-CA")}.${String(Math.abs(minor) % 100).padStart(2, "0")}`;
/** A Decimal's plain digits, without trailing zeros: 40.00 → "40", 37.50 → "37.5". */
const plainNumber = (d: { toString(): string }) => { const t = d.toString(); return t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, "") : t; };
const day = (d: Date) => d.toISOString().slice(0, 10);   // utc-day: prints a @db.Date column (corp_job.expected_start), which arrives as UTC midnight; its ISO date is the stored day
const attempt = () => randomBytes(6).toString("hex");

type CaseHead = { id: string; workspaceId: string; caseNumber: string; firmId: string; clientId: string };
export type OfferView = { id: string; caseId: string; templateId: string; templateVersion: number; sha256: string; pdf: boolean; pdfSha256: string | null;
  values: Record<string, string | null>; missing: string[]; createdAt: string; createdBy: string; signatureRequestId: string | null; sentAt: string | null };

@Injectable()
export class JobOffers {
  private readonly sending = new Set<string>();   // one send per offer at a time, in this process (P-562: one process)
  constructor(@Inject(Db) private readonly db: Db, @Inject(JOB_OFFER_FILES) private readonly files: FilesPort,
    @Inject(JOB_OFFER_PDF) private readonly pdf: DocumentPdfPort, @Inject(AnyDocuments) private readonly docs: AnyDocuments) {}

  /** The file, if it is the session's firm's case (as case-milestones.ts); 404 otherwise. */
  private async caseOf(ctx: StaffContext, id: string): Promise<CaseHead> {
    if (typeof id !== "string" || !UUID.test(id)) return notFound();
    const hit = await this.db.$queryRaw<{ id: string }[]>`select id::text from runtime_case where id = ${id}::uuid and firm_key = ${ctx.firmKey}`;
    if (!hit.length) return notFound();
    const c = await this.db.case.findUniqueOrThrow({ where: { id }, select: { id: true, workspaceId: true, caseNumber: true, firmKey: true, clientId: true } });
    const firm = await this.db.platformFirm.findUnique({ where: { key: c.firmKey }, select: { id: true } });
    if (!firm || firm.id !== ctx.firmId) return notFound();
    return { id: c.id, workspaceId: c.workspaceId, caseNumber: c.caseNumber, firmId: firm.id, clientId: c.clientId };
  }

  /** The employer: the case client's company (fo_company), its name and its live SIGNATORY contact: the oldest one with
   *  an email, else the oldest (break m5 on #6780: a signatory with no email is never picked over one who has one). */
  private async employer(c: CaseHead) {
    const client = await this.db.caseClient.findFirst({ where: { id: c.clientId, firmId: c.firmId }, select: { displayName: true, foCompanyId: true } });
    const company = client?.foCompanyId ? await this.db.foCompany.findFirst({ where: { firmId: c.firmId, id: client.foCompanyId }, select: { id: true, operatingName: true } }) : null;
    const now = new Date();
    const sigs = company ? await this.db.foCompanyContact.findMany({ where: { firmId: c.firmId, companyId: company.id, role: "SIGNATORY", validFrom: { lte: now }, OR: [{ validTo: null }, { validTo: { gt: now } }] },
      orderBy: [{ validFrom: "asc" }, { id: "asc" }], take: 50, select: { person: { select: { id: true, givenNames: true, familyName: true, email: true } } } }) : [];
    const sig = sigs.find((x) => x.person.email?.trim()) ?? sigs[0] ?? null;
    const name = sig ? [sig.person.givenNames, sig.person.familyName].filter((x) => x && x.trim()).join(" ").trim() || null : null;
    return { companyId: company?.id ?? null, name: company?.operatingName ?? client?.displayName ?? null, signatory: sig ? { personId: sig.person.id, name } : null };
  }

  /** The printed values from the file's job (null where the file holds none). */
  private async values(c: CaseHead): Promise<{ values: Record<string, string | null>; hasJob: boolean; signerPersonId: string | null }> {
    const job = await this.db.corpJob.findFirst({ where: { caseId: c.id, firmId: c.firmId }, include: { location: true } });
    const emp = await this.employer(c), firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: c.firmId }, select: { operatingName: true } });
    let occupation: string | null = null;
    if (job) {
      // Ruling 1 on #6760: the occupation's label from the release's reference list (the newest row in force); its code
      // when the list has no label for it (the stored value, never a guess).
      const today = new Date(`${localDate((await readFirmCalendar(this.db, c.firmId)).zone, new Date())}T00:00:00Z`);   // the firm's own day (as client-money/invoices/money.ts)
      const row = await this.db.corpRuleReferenceList.findFirst({ where: { list: "OCCUPATION", code: job.occupationRef, effectiveFrom: { lte: today }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: today } }] },
        orderBy: [{ effectiveFrom: "desc" }, { id: "asc" }], select: { label: true } });
      occupation = row?.label ?? job.occupationRef;
    }
    const loc = job?.location;
    return { hasJob: !!job, signerPersonId: emp.signatory?.personId ?? null, values: {
      "job.title": occupation, "job.occupation": occupation,
      "job.wage_hourly": job ? wageWords(job.hourlyWageMinor, job.wageCurrency) : null,
      "job.hours_weekly": job ? plainNumber(job.hoursPerWeek) : null,
      "job.location": loc ? [loc.label, loc.address, loc.province].filter((x) => x && x.trim()).join(", ") : null,
      "job.duties": job?.duties ?? null, "job.start": job ? day(job.expectedStart) : null, "job.duration_months": job ? String(job.durationMonths) : null,
      "employer.name": emp.name, "employer.signatory": emp.signatory?.name ?? null, "firm.name": firm.operatingName,
    } };
  }

  /** The firm's JOB_OFFER template: the one named, else its only active one. */
  private async template(firmId: string, templateId: string | undefined) {
    if (templateId) {
      const t = await this.db.foRetainerTemplate.findFirst({ where: { firmId, id: templateId } }) ?? notFound("template");
      if (t.kind !== "JOB_OFFER") refuse("This is not a job offer template.", "NOT_A_JOB_OFFER_TEMPLATE", { templateId: "Choose a job offer template." });
      if (!t.active) refuse("This template is switched off.", "TEMPLATE_INACTIVE", { templateId: "Choose an active template." });
      return t;
    }
    const all = await this.db.foRetainerTemplate.findMany({ where: { firmId, kind: "JOB_OFFER", active: true }, orderBy: { name: "asc" } });
    if (all.length === 1) return all[0];
    return all.length ? refuse("Choose the job offer template.", "TEMPLATE_REQUIRED", { templateId: "Choose the template." }) : conflict("No active job offer template. Upload one first.", "NO_TEMPLATE");
  }

  private view(o: { id: string; caseId: string; templateId: string; templateVersion: number; sha256: string; pdfKey: string | null; pdfSha256: string | null; values: unknown; createdAt: Date; createdBy: string; signatureRequestId: string | null; sentAt: Date | null }): OfferView {
    const values = (o.values ?? {}) as Record<string, string | null>;
    return { id: o.id, caseId: o.caseId, templateId: o.templateId, templateVersion: o.templateVersion, sha256: o.sha256, pdf: !!o.pdfKey, pdfSha256: o.pdfSha256, values,
      missing: Object.entries(values).filter(([, v]) => v === null || v === "").map(([k]) => k), createdAt: o.createdAt.toISOString(), createdBy: o.createdBy,
      signatureRequestId: o.signatureRequestId, sentAt: o.sentAt?.toISOString() ?? null };
  }

  /** GET …/job-offers: the file's offers, newest first. */
  async list(ctx: StaffContext, caseId: string) {
    const c = await this.caseOf(ctx, caseId);
    const rows = await this.db.corpJobOffer.findMany({ where: { firmId: c.firmId, caseId: c.id }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 100 });
    return { caseId: c.id, offers: rows.map((o) => this.view(o)) };
  }

  /** POST …/job-offers: Generate job offer. 201 with the new offer. */
  async generate(ctx: StaffContext, caseId: string, body: unknown): Promise<OfferView> {
    const c = await this.caseOf(ctx, caseId), b = parseInput(GenerateBody, body ?? {});   // an array or a scalar is a 422, as every route (break n8)
    const { values, hasJob, signerPersonId } = await this.values(c);
    if (!hasJob) {
      const fields = Object.fromEntries(Object.entries(JOB_FIELDS).map(([k, w]) => [k, `${w} is missing.`]));
      refuse(`This file has no job details yet: ${Object.values(JOB_FIELDS).join(", ")}. Set up the job first.`, "NO_JOB_DETAILS", fields);
    }
    const t = await this.template(c.firmId, b.templateId);
    const tpl = await this.files.get(c.firmId, t.fileKey);
    if (!tpl) return conflict("The template's file is missing. Upload the template again.", "TEMPLATE_FILE_MISSING");
    const printed = Object.fromEntries(t.placeholders.filter((k) => k in values).map((k) => [k, values[k]]));
    const docx = await renderDocx(tpl.bytes, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v ?? ""])));
    const made = await withPdf({ bytes: docx, contentType: DOCX }, this.pdf);
    const id = randomUUID(), base = `corp-job-offers/${id}/offer-${attempt()}`;
    const word = await this.files.put(c.firmId, `${base}.docx`, docx, DOCX);
    const pdf = made.pdf ? await this.files.put(c.firmId, `${base}.pdf`, made.pdf.bytes, "application/pdf") : null;
    const row = await this.db.$transaction(async (tx: Tx) => {
      const o = await tx.corpJobOffer.create({ data: { id, firmId: c.firmId, caseId: c.id, templateId: t.id, templateVersion: t.version, fileKey: word.key, sha256: word.sha256,
        pdfKey: pdf?.key ?? null, pdfSha256: pdf?.sha256 ?? null, values: printed as Prisma.InputJsonValue, signerPersonId, createdBy: `staff:${ctx.staffId}` } });
      // Ids and codes only: never a printed value (DW7).
      await new Audit(tx as never).log(c.workspaceId, `staff:${ctx.staffId}`, "case.job_offer_generated", "case", c.id, `${c.caseNumber}: job offer generated (template version ${t.version}${pdf ? ", PDF made" : ", no PDF"})`,
        { offerId: id, templateId: t.id, templateVersion: t.version, sha256: word.sha256, pdfSha256: pdf?.sha256 ?? null, pdfFailure: made.failure, firmId: c.firmId } as Prisma.InputJsonValue);
      return o;
    });
    return this.view(row);
  }

  /** POST …/job-offers/:offerId/send: Send for signature, to the company's signatory. 201 with the request's state. */
  async send(ctx: StaffContext, caseId: string, offerId: string) {
    const c = await this.caseOf(ctx, caseId);
    const o = await this.db.corpJobOffer.findFirst({ where: { firmId: c.firmId, caseId: c.id, id: offerId } }) ?? notFound("job offer");
    if (o.signatureRequestId || this.sending.has(o.id)) conflict("This job offer is already sent for signature.", "ALREADY_SENT");
    // Claimed before any await (break M1, review I1 on #6780): a second click in this process is ALREADY_SENT at once.
    this.sending.add(o.id);
    try {
      if (!o.pdfKey) conflict("This job offer has no PDF, so it cannot be sent for signature here. Fix the job details' text or the template, then generate it again.", "NO_PDF");
      const emp = await this.employer(c);
      if (!emp.companyId) refuse("This file's client is not a company.", "NOT_A_COMPANY");
      if (!o.signerPersonId) refuse(NO_SIGNATORY, "NO_SIGNATORY", { signerPersonId: NO_SIGNATORY });
      // The person printed as signatory at generate signs, never one picked again now (review I5, break M2, round 2): if
      // they are no longer a live signatory of the company, the offer is out of date.
      const now = new Date(), still = await this.db.foCompanyContact.findFirst({ where: { firmId: c.firmId, companyId: emp.companyId!, personId: o.signerPersonId!, role: "SIGNATORY",
        validFrom: { lte: now }, OR: [{ validTo: null }, { validTo: { gt: now } }] }, select: { personId: true } });
      if (!still) conflict("The signatory printed on this job offer is no longer a signatory of the company. Generate the offer again.", "SIGNATORY_CHANGED");
      const file = await this.files.get(c.firmId, o.pdfKey!);
      if (!file) return conflict("The job offer's file is missing. Generate it again.", "OFFER_FILE_MISSING");
      // The offer is marked sent inside the send's own transaction (review I2): if another process sent it first, the
      // guarded update finds no row, the whole send rolls back, its envelope is cancelled and no email goes.
      const state = await this.docs.sendForCompany(ctx, { title: `Job offer, ${c.caseNumber}`, companyId: emp.companyId!, signerPersonIds: [o.signerPersonId!], bytes: file.bytes,
        inTx: async (tx, requestId) => {
          const n = await tx.corpJobOffer.updateMany({ where: { firmId: c.firmId, id: o.id, signatureRequestId: null }, data: { signatureRequestId: requestId, sentBy: `staff:${ctx.staffId}`, sentAt: new Date() } });
          if (n.count !== 1) conflict("This job offer is already sent for signature.", "ALREADY_SENT");
          await new Audit(tx as never).log(c.workspaceId, `staff:${ctx.staffId}`, "case.job_offer_sent", "case", c.id, `${c.caseNumber}: job offer sent for signature`,
            { offerId: o.id, requestId, firmId: c.firmId } as Prisma.InputJsonValue);
        } });
      return { offerId: o.id, request: state };
    } finally { this.sending.delete(o.id); }
  }
}

type R = { platform?: StaffContext };

@CaseRead()
@Controller("api/runtime/cases/:id/job-offers")
export class JobOffersController {
  constructor(@Inject(JobOffers) private readonly svc: JobOffers) {}

  @Get() @PermissionKeys("agent/case:show")
  list(@Req() r: R, @Param("id") id: string) { return this.svc.list(staffOf(r), idParam(id, "case")); }

  @Post() @PermissionKeys("agent/case:edit")
  generate(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.generate(staffOf(r), idParam(id, "case"), b); }

  @Post(":offerId/send") @HttpCode(201) @PermissionKeys("agent/case:show", "agent/case:edit", "agent/portal:request-work")   // show: the answer is the request's state, read by that key (break nit, round 2)
  send(@Req() r: R, @Param("id") id: string, @Param("offerId") offerId: string) { return this.svc.send(staffOf(r), idParam(id, "case"), idParam(offerId, "job offer")); }
}

// ------------------------------------------------------------------------------------------------- the Sample starter
/** The starter's name, and its Sample wording (one paragraph per line; Unconfirmed: no counsel). */
export const STARTER_NAME = "LMIA job offer, Sample";
export const STARTER_LINES: readonly string[] = [
  "# Offer of employment (Sample)",
  "{employer.name} offers you the position of {job.title} ({job.occupation}).",
  "Wage: {job.wage_hourly} an hour, for {job.hours_weekly} hours a week.",
  "Work location: {job.location}.",
  "Duties: {job.duties}",
  "Start date: {job.start}, for {job.duration_months} months.",
  "Signed for {employer.name}: {employer.signatory}",
  "Prepared by {firm.name}. Sample wording, not legal advice.",
];

/** One Sample JOB_OFFER template for the demo firm (`sample-firm`), once: a firm that already has a template of that name
 *  keeps it. Written as that firm (PF-12), file first, then the row. Answers whether it added one. */
export async function seedJobOfferStarter(db: PrismaClient, files: FilesPort, firmKey = "sample-firm"): Promise<boolean> {
  const bytes = buildDocx([...STARTER_LINES]);
  const firmId = await db.$transaction((tx) => firmOfKey(tx, firmKey, async () => (await tx.platformFirm.findUnique({ where: { key: firmKey }, select: { id: true } }))?.id ?? null));
  if (!firmId) return false;
  return db.$transaction(async (tx) => {
    await firmInTransaction(tx, firmId);
    if (await tx.foRetainerTemplate.findFirst({ where: { firmId, name: STARTER_NAME }, select: { id: true } })) { await firmInTransaction(tx, null); return false; }
    const id = randomUUID(), stored = await files.put(firmId, `retainer-templates/${id}/v1-${attempt()}.docx`, bytes, DOCX);
    const placeholders = [...new Set(STARTER_LINES.flatMap((l) => [...l.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1])))];
    await tx.foRetainerTemplate.create({ data: { id, firmId, name: STARTER_NAME, kind: "JOB_OFFER", fileKey: stored.key, fileSha256: stored.sha256, placeholders, createdBy: "seed:AG17-OFFER", updatedBy: "seed:AG17-OFFER" } });
    await firmInTransaction(tx, null);
    return true;
  });
}
