// CORP-GOLDEN (R1.80; P-1040 corporate slice, P-1019 fictional names; Film 2, P-1108): the finished story's Sample employer.
// After the family story and SE-3's cases, the demo firm gets one Company client with one LMIA file whose two positions are
// CASE_LINKED to two worker permit cases, each also linked WORKER_PERMIT from the file. Data, never code:
// samples/employer-cases.json `golden` (every value Sample, AGENTS rule 4). Made the product's way, as the people who act:
//   1. lm.high_wage released through the configurator's own routes (the committed LMIA rule tables imported by the author
//      and approved by a second person; the employer's online-only form, its Sample document line and section; Sample
//      sources as the checkpoint's release 1 seeds them (110); submit, the expert's sign-off, a different person's
//      approval), as CS-98r-2's check and the GJ7 journey's set-up do it. Nothing is released past the rules (P-322).
//   2. The company as the firm's Owner, in the firm's own scope (withFirm, IR-2c's way): a lead (Leads.add), engaged as
//      Corporate (FO-2b), converted (FO-8: the won prospect makes the COMPANY client with its "Open a case?" offer, by the
//      won-prospect catch-up, run once here); its work location and the LMIA file (CS-98b's own service, which uses that offer).
//   3. Two worker permit cases on wp.lmia_inside, opened by the case officer through the app's own route.
//   4. The data hook (no route links a position to a worker's case yet; CORP-NAV's check seeds it in SQL): each position
//      CASE_LINKED to its worker's case, with the worker's person, and one WORKER_PERMIT link per worker, in the firm's own
//      scope, with one audit line per link and the file's step recomputed (CS-98b's rule: every corporate write does).
// Each step resumes on its own record (the lead by its request id, the prospect by its lead, the client by its company,
// the cases by their idempotency keys, the links by their unique keys), so a second load changes nothing and the front
// office's rows, which the reset keeps, are reused. A refusal is said in the result, never thrown: the story goes on.
// No model call (US$0).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Audit, STUDIO, type Db } from "./core.ts";
import { firmIdByKey } from "./firms.ts";
import { firmScope, withFirm } from "./platform/firm-scope.ts";
import { ownerContext } from "./demo-front-office.ts";
import { seedSampleSources } from "./source-register.ts";
import { recomputeStep } from "./case-delivery/corporate/step.ts";
import type { Routes } from "./finished-story.ts";
import type { Leads } from "./front-office/sales/leads.ts";
import type { Corporate } from "./front-office/sales/corporate/service.ts";
import type { Prospects } from "./front-office/sales/prospects.ts";
import type { CorporateSetup } from "./case-delivery/corporate/setup.ts";
import type { ConflictChecks } from "./front-office/compliance/conflict/service.ts";

export const EMPLOYER_STORY_FILE = join(STUDIO, "samples", "employer-cases.json");
type Job = { occupationRef: string; hourlyWageMinor: number; wageCurrency: string; hoursPerWeek: number; overtimeRule: string; duties: string; expectedStart: string; durationMonths: number; positionsRequested: number; prevailingWageMinor: number; prevailingWageSource: string; workforce: { total: number; lowWage: number } };
export type EmployerStory = {
  firmKey: string; ownerActorId: string; officerActorId: string;
  lead: { requestId: string; givenNames: string; familyName: string; email: string; phone: string; source: string; note: string };
  company: string;
  location: { label: string; address: string; province: string; regionCodes: string[] };
  lmiaFile: { combinationKey: string; clientActor: string; idempotencyKey: string; job: Job };
  workers: { reference: string; principal: string; clientActor: string; idempotencyKey: string }[];
  workerCombinationKey: string;
};
export type EmployerStoryServices = { leads: Leads; corporate: Corporate; prospects: Prospects; conflicts: ConflictChecks; setup: CorporateSetup; wonCatchUp: () => Promise<void> };
export type EmployerStoryResult = { firm: string; released: boolean; clientId: string | null; fileCaseId: string | null; workerCaseIds: string[]; linked: number; why: string | null };

export const readEmployerStory = (file = EMPLOYER_STORY_FILE): EmployerStory => (JSON.parse(readFileSync(file, "utf8")) as { golden: EmployerStory }).golden;

type Reply = { status: number; body: unknown };
const words = (r: Reply) => { const b = r.body as { detail?: string; message?: string | string[] } | null; return String(b?.detail ?? (b?.message ? [b.message].flat().join("; ") : `HTTP ${r.status}`)).slice(0, 300); };
class Stop extends Error {}
/** A fixed uuid (version 4 shape) made from a name, so a step that needs a request id finds its own record again. */
const uuidOf = (name: string) => { const h = createHash("sha256").update(name).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${"89ab"[parseInt(h[16]!, 16) % 4]}${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const must = <T = unknown>(r: Reply, what: string): T => { if (r.status >= 300) throw new Stop(`${what}: ${words(r)}`); return r.body as T; };
const said = (e: unknown) => {
  const b = (e as { getResponse?: () => unknown })?.getResponse?.() as { detail?: string; message?: string | string[] } | undefined;
  return String(b?.detail ?? (b?.message ? [b.message].flat().join("; ") : (e as Error)?.message ?? e)).slice(0, 300);
};

/** Step 1: lm.high_wage's release 1, through the configurator's own routes, unless it already has one. */
async function releaseLmia(db: Db, r: Routes, workspaceId: string, key: string): Promise<string> {
  const c = await db.combination.findFirst({ where: { workspaceId, combinationKey: key, retiredAt: null }, select: { id: true } });
  if (!c) throw new Stop(`${key} is not in the demo workspace (the six load it)`);
  if (await db.configRelease.count({ where: { combinationId: c.id } })) return c.id;
  const samples = join(STUDIO, "samples");
  const rules = JSON.parse(readFileSync(join(samples, "lmia-rules.json"), "utf8")) as { key: string };
  type Lib = { online_only: { forms: { combination: string; formKey: string; title: string; account: string; source: unknown }[]; document_lines: { combination: string; documentTypeKey: string; appliesToRoles: string[]; attachMode: string; providedBy: string; sourceQuote: string }[]; sections: { combination: string; section: string }[] } };
  const lib = (JSON.parse(readFileSync(join(samples, "form-library-sample.json"), "utf8")) as Lib).online_only;
  const form = lib.forms.find((f) => f.combination === key), doc = lib.document_lines.find((d) => d.combination === key), sec = lib.sections.find((x) => x.combination === key);
  if (!form || !doc || !sec) throw new Stop(`samples/form-library-sample.json has no online-only form, document line or section for ${key}`);
  const code = form.formKey.replace(/^([A-Z]+)\s*(\d)/, "$1 $2");
  const [set] = await db.$queryRaw<{ n: bigint }[]>`select count(*) as n from corp_rule_set where key = ${rules.key}`;
  if (Number(set?.n ?? 0) === 0) {
    const imp = must<{ id: string }>(await r.call("user-A", "POST", "/library/corporate-rules", { rules, reason: "The finished story's employer (CORP-GOLDEN): the committed LMIA rule tables." }), "Import the LMIA rule tables");
    must(await r.call("user-B", "POST", `/library/changes/${imp.id}/approve`, { note: "Second person (the finished story's employer, CORP-GOLDEN)." }), "A second person approves the LMIA rule tables");
  }
  const [gov] = await db.$queryRaw<{ n: bigint }[]>`select count(*) as n from gov_form_def where form_key = ${code}`;
  if (Number(gov?.n ?? 0) === 0) must(await r.call("user-A", "POST", "/library/forms/online-only", { formKey: form.formKey, title: form.title, account: form.account, source: form.source }), `Add ${code} online-only`);
  // The library's own key for the line's document type and its contact section, read (never written), as the GJ7 set-up reads them.
  const [type] = await db.$queryRaw<{ k: string }[]>`select document_type_key as k from document_type where ${doc.documentTypeKey} like document_type_key || '%' order by length(document_type_key) desc limit 1`;
  must(await r.call("user-A", "POST", `/combinations/${c.id}/requirements`, { documentTypeKey: type?.k ?? doc.documentTypeKey, appliesToRoles: doc.appliesToRoles, attachMode: doc.attachMode, providedBy: doc.providedBy, sourceQuote: doc.sourceQuote }), "The Sample document line");
  const [section] = await db.$queryRaw<{ k: string }[]>`select section_key as k from logical_section where status = 'PUBLISHED' and section_key in (${sec.section}, ${`${sec.section}_information`}) order by section_key limit 1`;
  must(await r.call("user-A", "POST", `/combinations/${c.id}/sections/${section?.k ?? sec.section}`, {}), "The Contact details section");
  must(await r.call("user-A", "POST", `/combinations/${c.id}/forms`, { formKey: form.formKey }), `Attach ${code}`);
  must(await r.call("user-A", "PATCH", `/combinations/${c.id}/forms/${encodeURIComponent(code)}/channel`, { channel: "ONLINE" }), `File ${code} online`);
  await seedSampleSources(db, c.id);   // G1: Sample entries for its numbers, as the checkpoint's release 1 seeds them (a Demo release)
  must(await r.call("user-A", "POST", `/combinations/${c.id}/submit`, { note: "Submitted by the sample loader (the finished story's employer, CORP-GOLDEN)." }), "Submit");
  const review = must<{ submission?: { changeSummary?: { needs_sme?: boolean; kind: string; key: string }[] } }>(await r.call("user-A", "GET", `/combinations/${c.id}/review`), "Read the review");
  const items = (review.submission?.changeSummary ?? []).filter((x) => x.needs_sme).map((x) => `${x.kind}|${x.key}`);
  if (items.length) must(await r.call("user-C", "POST", `/combinations/${c.id}/signoff`, { items, action: "signed", note: "Signed by the sample loader as the SME (CORP-GOLDEN)." }), "The expert signs off");
  must(await r.call("user-B", "POST", `/combinations/${c.id}/approve`, {}), "Approve the release");
  if (!(await db.configRelease.count({ where: { combinationId: c.id } }))) throw new Stop(`${key}: no release after the approval`);
  return c.id;
}

/** Loads the employer story (see the header). Never throws: a refusal is in `why`, with what was made so far. */
export async function loadEmployerStory(db: Db, workspaceId: string, svc: EmployerStoryServices, r: Routes, g: EmployerStory = readEmployerStory()): Promise<EmployerStoryResult> {
  const out: EmployerStoryResult = { firm: g.firmKey, released: false, clientId: null, fileCaseId: null, workerCaseIds: [], linked: 0, why: null };
  try {
    const firmId = await firmIdByKey(db, g.firmKey);
    if (!firmId) throw new Stop(`no platform firm ${g.firmKey}`);
    const lmiaCombo = await releaseLmia(db, r, workspaceId, g.lmiaFile.combinationKey);
    out.released = true;
    const workerCombo = await db.combination.findFirst({ where: { workspaceId, combinationKey: g.workerCombinationKey, retiredAt: null }, select: { id: true } });
    if (!workerCombo || !(await db.configRelease.count({ where: { combinationId: workerCombo.id } }))) throw new Stop(`${g.workerCombinationKey} has no release in the demo workspace`);

    const ctx = await withFirm(firmId, () => ownerContext(db as never, firmId, g.ownerActorId));   // staff rows are walled: read in the firm's scope, as IR-2c reads them
    if (!ctx) throw new Stop(`${g.ownerActorId} of ${g.firmKey} is not an active staff member with a current role, or the firm is closed or locked`);
    // 2. The company client, as the Owner in the firm's own scope; each part resumes on its own record.
    const companyId = await withFirm(firmId, async () => {
      const receipt = await db.foArrivalReceipt.findFirst({ where: firmScope(firmId, { door: "MANUAL" as const, intakeKey: `manual:${g.lead.requestId}` }), select: { leadId: true } });
      const leadId = receipt?.leadId ?? (await svc.leads.add(ctx, { ...g.lead, interestedIn: null, confirmedNew: true }) as { id: string }).id;
      // A prospect the golden sweep marked lost (a load stopped before Convert: an open prospect not in IR-2c's file is walk
      // residue to it, demo-golden-check.ts sweepResidue) is history: the lead is engaged again.
      const had = await db.foProspect.findFirst({ where: firmScope(firmId, { leadId, type: "CORPORATE" as const, stage: { kind: { not: "LOST" as const } } }), orderBy: { createdAt: "asc" }, select: { id: true } });
      const prospectId = had?.id ?? (await svc.corporate.engage(ctx, leadId, { companyName: g.company, newCompany: true }) as { id: string }).id;
      const seen = await svc.prospects.read(ctx, prospectId) as { version: string; stage?: { kind?: string } | null };
      // FO-13c: no client is made without a conflict-of-interest check (Sample result, as IR-2c's won prospect records it).
      // One per prospect: its request id is made from the prospect's id, so a second load finds it and never reuses it.
      if (!(await db.foConflictCheck.findFirst({ where: firmScope(firmId, { prospectId }), select: { id: true } })))
        await svc.conflicts.record(ctx, { requestId: uuidOf(`corp-golden-conflict:${prospectId}`), prospectId, result: "NO_CONFLICT" });
      if (seen.stage?.kind !== "WON") await svc.prospects.convert(ctx, prospectId, { version: seen.version });
      const p = await db.foProspect.findFirst({ where: firmScope(firmId, { id: prospectId }), select: { subjectCompanyId: true } });
      if (!p?.subjectCompanyId) throw new Stop("the corporate prospect has no company");
      return p.subjectCompanyId;
    });
    // FO-8: the won prospect's client, made by the catch-up (run here once; the app's poll would make it within seconds).
    const clientOf = () => withFirm(firmId, () => db.caseClient.findFirst({ where: { workspaceId, firmId, foCompanyId: companyId, displayKind: "COMPANY" }, select: { id: true } }));
    for (let i = 0; i < 20 && !(await clientOf()); i++) { await svc.wonCatchUp(); if (!(await clientOf())) await new Promise((res) => setTimeout(res, 500)); }
    const client = await clientOf();
    if (!client) throw new Stop("the won company became no client (FO-8's catch-up made none)");
    out.clientId = client.id;

    // The work location (CS-98b, stored once on the client) and the LMIA file (its idempotency key answers a second load).
    const file = await withFirm(firmId, async () => {
      const list = (await svc.setup.locations(ctx, client.id)).locations;
      const locationId = list.find((l) => l.label === g.location.label)?.id ?? ((await svc.setup.addLocation(ctx, client.id, g.location)) as { location: { id: string } }).location.id;
      const { job } = g.lmiaFile;
      return await svc.setup.openFile(ctx, client.id, { ...job, locationId, combinationId: lmiaCombo, clientActor: g.lmiaFile.clientActor, idempotencyKey: g.lmiaFile.idempotencyKey }) as { case: { id: string; caseNumber: string }; positions: { id: string; sequence: number }[] };
    }).catch((e) => { throw new Stop(`Open the LMIA file: ${said(e)}`); });
    out.fileCaseId = file.case.id;

    // 3. The two workers' permit cases, by the case officer through the app's own route.
    for (const w of g.workers) {
      const made = must<{ id: string }>(await r.call(g.officerActorId, "POST", "/runtime/cases", { combinationId: workerCombo.id, reference: w.reference, clientActor: w.clientActor, principal: { displayName: w.principal }, idempotencyKey: w.idempotencyKey }), `Open ${w.reference} for ${w.principal}`);
      out.workerCaseIds.push(made.id);
    }
    const positions = [...file.positions].sort((a, b) => a.sequence - b.sequence);
    if (positions.length < out.workerCaseIds.length) throw new Stop(`the LMIA file has ${positions.length} position(s) for ${out.workerCaseIds.length} workers`);

    // 4. The data hook: each position CASE_LINKED to its worker's case (with the worker's person), one WORKER_PERMIT link each.
    out.linked = await withFirm(firmId, () => db.$transaction(async (tx) => {
      let n = 0;
      const kase = await tx.case.findFirst({ where: { id: file.case.id, firmId }, select: { id: true, workspaceId: true, caseNumber: true } });
      if (!kase) throw new Stop("the LMIA file's case is not in the firm");
      for (const [i, caseId] of out.workerCaseIds.entries()) {
        const pos = positions[i]!;
        const principal = await tx.caseParticipant.findFirst({ where: { caseId, role: "principal" }, select: { subjectId: true } });
        // The worker's person: the principal's answer subject names its party.
        const worker = principal ? (await tx.answerSubject.findFirst({ where: { id: principal.subjectId, firmId }, select: { partyId: true } }))?.partyId ?? null : null;
        const now = await tx.corpPosition.findFirst({ where: { id: pos.id, firmId }, select: { status: true, linkedCaseId: true, workerPartyId: true } });
        const link = await tx.corpCaseLink.findFirst({ where: { fromCaseId: kase.id, toCaseId: caseId, kind: "WORKER_PERMIT" }, select: { id: true } });
        const moved = now?.status !== "CASE_LINKED" || now.linkedCaseId !== caseId || now.workerPartyId !== worker;
        if (moved) await tx.corpPosition.update({ where: { id: pos.id }, data: { status: "CASE_LINKED", linkedCaseId: caseId, workerPartyId: worker } });
        if (!link) await tx.corpCaseLink.create({ data: { firmId, fromCaseId: kase.id, toCaseId: caseId, kind: "WORKER_PERMIT", createdBy: "demo:corp-golden" } });
        if (moved || !link)
          await new Audit(tx as never).log(kase.workspaceId, `staff:${ctx.staffId}`, "lmia_file.position.linked", "case", kase.id,
            `${kase.caseNumber}: Position ${pos.sequence} linked to the worker's permit case (Sample, the finished story's employer)`.slice(0, 600),
            { positionId: pos.id, sequence: pos.sequence, workerCaseId: caseId, workerPartyId: worker, kind: "WORKER_PERMIT", firmId, by: "demo:corp-golden" });
        n++;
      }
      await recomputeStep(tx, kase.id);
      return n;
    }, { timeout: 15_000, maxWait: 10_000 }));
  } catch (e) { out.why = e instanceof Stop ? e.message : said(e); }
  return out;
}
