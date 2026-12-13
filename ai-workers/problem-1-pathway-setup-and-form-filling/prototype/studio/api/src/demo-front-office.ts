// IR-2c (Lead 44 on #5580; investor-ready audit #5503 section 5 fix 2): the Sample firm's front office for the demo, so
// Pipeline, Leads and a prospect show a filled board: six leads, five of them prospects spread over four stages, each
// with a value and an "interested in" service, a phone on every person and one identity check recorded. Data, never
// code: samples/demo-front-office.json. Every value is Sample (AGENTS rule 4); the page's ribbon says so (IR-2a).
// Written through the front office's own services (Leads.add, Prospects.engage and move, ProspectEdit.value,
// IdentityChecks.record; QA1082-WON-PROSPECT: ConflictChecks.record, Retainers.uploadTemplate, draft and send) as the firm's Owner, inside the firm's own scope (withFirm), never on a bypass use: each change
// writes the audit lines and events a person's change writes. Only the services list, which has no writer but FO-1a's
// seed, is written here directly (as FO-1a does), in the firm's scope.
// Once per firm (Lead 44): fixed ids, and each step resumes on its own record (see the loop), so a second reset or load
// changes nothing, a lead stopped half way is finished, and a person's later change to a seeded lead or prospect stays. The reset never deletes
// front-office rows (unchanged). A failure is logged and never stops a reset or a load.
import { HttpException } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STUDIO } from "./core.ts";
import { firmScope, withFirm } from "./platform/firm-scope.ts";
import { dutiesOf, FIRM_KEY, type StaffContext } from "./platform/identity/keys.ts";
import { logPort } from "./platform/observability/log.ts";
import type { Leads } from "./front-office/sales/leads.ts";
import type { Prospects } from "./front-office/sales/prospects.ts";
import type { ProspectEdit } from "./front-office/sales/prospect-edit.ts";
import type { IdentityChecks } from "./front-office/compliance/identity/service.ts";
import type { ConflictChecks } from "./front-office/compliance/conflict/service.ts";
import type { Retainers } from "./front-office/retainers/service.ts";

export const DEMO_FRONT_OFFICE = join(STUDIO, "samples", "demo-front-office.json");
type IdentityIn = { requestId: string; method: string; methodDetail?: string; documentType?: string; issuingCountry?: string; documentNumberLast4?: string; documentExpiry?: string; details: string[] };
type FeeIn = { label: string; amountMinor: number; when: string };
/** QA1082-WON-PROSPECT: a lead whose prospect gets a retainer: its conflict check's fixed id and the fee rows. */
type RetainerIn = { conflictCheckRequestId: string; fees: FeeIn[] };
type LeadIn = { requestId: string; givenNames: string; familyName: string; email: string; phone: string; source: string; service: string; note?: string; stage?: string; value?: string; identityCheck?: IdentityIn; retainer?: RetainerIn };
export type DemoFrontOfficeFile = { firmKey: string; ownerActorId: string; retainerTemplate?: { name: string }; services: string[]; leads: LeadIn[] };
/** `conflicts` and `retainers` are optional: without them (their feature not loaded) a lead with a retainer gets no retainer and no stage move, said in `why`. */
export type DemoFrontOfficeServices = { leads: Leads; prospects: Prospects; edit: ProspectEdit; identity: IdentityChecks; conflicts?: ConflictChecks | null; retainers?: Retainers | null };
export type DemoFrontOfficeResult = { firm: string; services: number; leads: number; skipped: number; prospects: number; identityChecks: number; templates: number; conflictChecks: number; retainersSent: number; why?: string };

export const readDemoFrontOffice = (file = DEMO_FRONT_OFFICE): DemoFrontOfficeFile => JSON.parse(readFileSync(file, "utf8")) as DemoFrontOfficeFile;

/** The Owner's staff context, built as the platform guard builds it (platform/identity/service.ts authenticateIn): the
 *  firm's own staff row, refused for a closed or locked firm or a person not ACTIVE; only grants not ended; only firm keys
 *  (FIRM_KEY). Null when any of these fails, so nothing is written in their name (review I2 on IR-2c). */
export async function ownerContext(db: PrismaClient, firmId: string, actorId: string): Promise<StaffContext | null> {
  const staff = await db.platformStaff.findFirst({ where: firmScope(firmId, { actorId }), include: { firm: { select: { key: true, status: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
  if (!staff || staff.status !== "ACTIVE" || staff.firm.status === "DELETED" || staff.firm.status === "SECURITY_LOCK" || !staff.grants.length) return null;
  const roles = staff.grants.map((g) => g.role);
  const keys = new Set((await db.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)));
  return { staffId: staff.id, firmId: staff.firmId, firmKey: staff.firm.key, roles, keys: [...keys].sort(), duties: dutiesOf(keys), authTime: Math.floor(Date.now() / 1000), via: "local" };
}

/** Writes the file's front office into its firm, once per lead (see the header). `firmId` is the firm of `file.firmKey`. */
export async function seedDemoFrontOffice(db: PrismaClient, firmId: string, svc: DemoFrontOfficeServices, file: DemoFrontOfficeFile = readDemoFrontOffice()): Promise<DemoFrontOfficeResult> {
  const out: DemoFrontOfficeResult = { firm: file.firmKey, services: 0, leads: 0, skipped: 0, prospects: 0, identityChecks: 0, templates: 0, conflictChecks: 0, retainersSent: 0 };
  return withFirm(firmId, async () => {
    if (!(await db.foSalesSetup.findFirst({ where: firmScope(firmId), select: { firmId: true } }))) return { ...out, why: "the firm has no front office yet (FO-1a's seed runs first)" };
    const ctx = await ownerContext(db, firmId, file.ownerActorId);
    if (!ctx) return { ...out, why: `${file.ownerActorId} of ${file.firmKey} is not an active staff member with a current role, or the firm is closed or locked` };

    // Every stage and service the file names is checked before the first write (review I1): a stage switched off or not a
    // person's move would otherwise leave a lead half seeded.
    const stages = new Map((await db.foStage.findMany({ where: firmScope(firmId, { pipeline: "INDIVIDUAL" as const, active: true, kind: "ACTIVE" as const }), orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, key: true } })).map((s) => [s.key, s.id]));
    const unknown = [...file.leads.filter((l) => l.stage && !stages.has(l.stage)).map((l) => `stage ${l.stage}`), ...file.leads.filter((l) => !file.services.includes(l.service)).map((l) => `service ${l.service}`)];
    if (unknown.length) return { ...out, why: `the file names what the firm cannot use (${[...new Set(unknown)].join(", ")}): an active working stage of the Individual pipeline, a service of the file` };

    // The services, by label, once (a person's own services, or one they switched off, are left as they are).
    const have = new Map((await db.foService.findMany({ where: firmScope(firmId), select: { id: true, label: true, active: true, sortOrder: true } })).map((s) => [s.label, s]));
    let order = Math.max(0, ...[...have.values()].map((s) => s.sortOrder));
    for (const label of file.services) {
      if (have.has(label)) continue;
      const s = await db.foService.create({ data: { firmId, label, sortOrder: ++order, createdBy: "seed:IR-2c" }, select: { id: true, label: true, active: true, sortOrder: true } });
      have.set(label, s); out.services++;
    }

    // Each step resumes on its own record (review I1), so a lead stopped half way is finished by the next reset, and a
    // step a person already took past is never redone: the lead by its fixed requestId; its first prospect, else Engage;
    // the move only while the prospect has just Engage's move; the value only if none was ever set on it; the identity
    // check only if its fixed id is not on file.
    for (const l of file.leads) {
      const receipt = await db.foArrivalReceipt.findFirst({ where: firmScope(firmId, { door: "MANUAL" as const, intakeKey: `manual:${l.requestId}` }), select: { leadId: true } });
      let leadId = receipt?.leadId ?? null;
      if (!receipt) {
        const service = have.get(l.service);
        leadId = (await svc.leads.add(ctx, { requestId: l.requestId, givenNames: l.givenNames, familyName: l.familyName, email: l.email, phone: l.phone, source: l.source,
          note: l.note ?? null, interestedIn: service?.active ? service.id : null, confirmedNew: true }) as { id: string }).id;
        out.leads++;
      } else out.skipped++;
      if (!leadId) continue;   // a receipt with no lead (never for a hand-added lead): nothing to resume
      const lead = await db.foLead.findFirst({ where: firmScope(firmId, { id: leadId }), select: { personId: true } });
      if (!lead) continue;
      if (l.stage) {
        let p = await db.foProspect.findFirst({ where: firmScope(firmId, { leadId }), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, stageId: true, valueCents: true } });
        if (!p) { const e = await svc.prospects.engage(ctx, leadId) as { id: string; stage: { id: string } }; p = { id: e.id, stageId: e.stage.id, valueCents: null }; out.prospects++; }
        const valued = await db.auditEvent.count({ where: { firmId, entity: "fo_prospect", entityKey: p.id, action: "prospect.value_set" } });
        if (l.value && p.valueCents === null && valued === 0) await svc.edit.value(ctx, p.id, { value: l.value, currency: "CAD" });
        // QA1082-WON-PROSPECT: a lead with a retainer moves only once its retainer is sent (never "Retainer sent" with none).
        const sent = l.retainer ? await sendRetainerOrSay(db, ctx, svc, file, p.id, l.retainer, out) : true;
        const to = stages.get(l.stage)!;
        const moves = await db.foStageMove.count({ where: firmScope(firmId, { prospectId: p.id }) });
        if (sent && moves === 1 && p.stageId !== to) await svc.prospects.move(ctx, p.id, { stageId: to, version: "1", cause: "PERSON" });
      }
      if (l.identityCheck && !(await db.foIdentityCheck.findFirst({ where: firmScope(firmId, { id: l.identityCheck.requestId }), select: { id: true } }))) {
        await svc.identity.record(ctx, lead.personId, { ...l.identityCheck }, undefined); out.identityChecks++;
      }
    }
    return out;
  });
}

/** QA1082-WON-PROSPECT step 1: the prospect's retainer, sent, as a person sends it (FO-13c's conflict check first, then
 *  Draft and Send from the firm's retainer template). Each step resumes on its own record: the check by its fixed id; the
 *  template by its name (uploaded once from the product's starter; one a person switched off is left off, and no retainer
 *  is drafted); a draft only while the prospect has no retainer; Send only while that retainer is a draft. True when the
 *  prospect's retainer is past Draft (sent now or before, or a person took it further). A reason not to goes in `why`. */
async function sendRetainer(db: PrismaClient, ctx: StaffContext, svc: DemoFrontOfficeServices, file: DemoFrontOfficeFile, prospectId: string, r: RetainerIn, out: DemoFrontOfficeResult): Promise<boolean> {
  const firmId = ctx.firmId;
  if (!svc.conflicts || !svc.retainers || !file.retainerTemplate) { out.why = "the retainer was not written: the conflict check or retainer services are not loaded, or the file names no retainer template"; return false; }
  let ret = await db.foRetainer.findFirst({ where: firmScope(firmId, { prospectId, kind: "RETAINER" as const }), orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, status: true, currentVersion: true } });
  if (ret && ret.status !== "DRAFT") return true;   // sent before, or a person took it further: never redone
  if (!(await db.foConflictCheck.findFirst({ where: firmScope(firmId, { id: r.conflictCheckRequestId }), select: { id: true } }))) {
    await svc.conflicts.record(ctx, { requestId: r.conflictCheckRequestId, prospectId, result: "NO_CONFLICT" }); out.conflictChecks++;
  }
  if (!ret) {
    let t = await db.foRetainerTemplate.findFirst({ where: firmScope(firmId, { name: file.retainerTemplate.name }), select: { id: true, active: true, kind: true } });
    if (!t) {
      const starter = await svc.retainers.starter();
      t = { ...(await svc.retainers.uploadTemplate(ctx, { name: file.retainerTemplate.name, kind: "RETAINER" }, { bytes: starter.bytes, size: starter.bytes.byteLength, contentType: starter.contentType })), kind: "RETAINER" as const };
      out.templates++;
    }
    if (!t.active || t.kind !== "RETAINER") { out.why = `the retainer template "${file.retainerTemplate.name}" is switched off or not a retainer template: no retainer drafted`; return false; }
    const d = await svc.retainers.draft(ctx, prospectId, { kind: "RETAINER", templateId: t.id, fees: r.fees });
    ret = { id: d.id, status: "DRAFT", currentVersion: 1 };
  }
  await svc.retainers.send(ctx, ret.id, { expectedVersion: ret.currentVersion }); out.retainersSent++;
  return true;
}
/** sendRetainer, with a refusal (an HTTP answer: a conflict check that needs a confirmation, a send blocker, no licensed
 *  representative) said in `why` and the next lead seeded; any other fault goes up to seedDemoFrontOfficeSafely. */
async function sendRetainerOrSay(...a: Parameters<typeof sendRetainer>): Promise<boolean> {
  try { return await sendRetainer(...a); } catch (e) {
    if (!(e instanceof HttpException)) throw e;
    const r = e.getResponse() as { code?: unknown; detail?: unknown };
    a[6].why = `the retainer was not sent: ${String(r?.code ?? e.getStatus())}: ${String(r?.detail ?? "refused").slice(0, 200)}`;
    return false;
  }
}

/** The same, never throwing: a failure is logged (the error object, never its text) and the reset or load goes on. */
export async function seedDemoFrontOfficeSafely(db: PrismaClient, firmId: string | null, svc: DemoFrontOfficeServices | null, where: string): Promise<DemoFrontOfficeResult | null> {
  if (!firmId || !svc) { console.info(`${where}: demo front office not written (IR-2c): ${!firmId ? "no Sample firm" : "the front-office services are not loaded"}`); return null; }
  try {
    const r = await seedDemoFrontOffice(db, firmId, svc);
    if (r.why) console.info(`${where}: demo front office not written (IR-2c): ${r.why}`);
    return r;
  } catch (e) {
    logPort.error("demo_front_office_failed", e, { at: where });
    return null;
  }
}
