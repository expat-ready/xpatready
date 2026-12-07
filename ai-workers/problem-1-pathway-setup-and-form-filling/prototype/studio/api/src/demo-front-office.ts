// IR-2c (Lead 44 on #5580; investor-ready audit #5503 section 5 fix 2): the Sample firm's front office for the demo, so
// Pipeline, Leads and a prospect show a filled board: six leads, five of them prospects spread over four stages, each
// with a value and an "interested in" service, a phone on every person and one identity check recorded. Data, never
// code: samples/demo-front-office.json. Every value is Sample (AGENTS rule 4); the page's ribbon says so (IR-2a).
// Written through the front office's own services (Leads.add, Prospects.engage and move, ProspectEdit.value,
// IdentityChecks.record) as the firm's Owner, inside the firm's own scope (withFirm), never on a bypass use: each change
// writes the audit lines and events a person's change writes. Only the services list, which has no writer but FO-1a's
// seed, is written here directly (as FO-1a does), in the firm's scope.
// Once per firm (Lead 44): a lead whose fixed requestId already has its arrival receipt is skipped whole, so a second
// reset or load changes nothing and a person's later change to a seeded lead or prospect stays. The reset never deletes
// front-office rows (unchanged). A failure is logged and never stops a reset or a load.
import type { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STUDIO } from "./core.ts";
import { firmScope, withFirm } from "./platform/firm-scope.ts";
import { dutiesOf, type StaffContext } from "./platform/identity/keys.ts";
import { logPort } from "./platform/observability/log.ts";
import type { Leads } from "./front-office/sales/leads.ts";
import type { Prospects } from "./front-office/sales/prospects.ts";
import type { ProspectEdit } from "./front-office/sales/prospect-edit.ts";
import type { IdentityChecks } from "./front-office/compliance/identity/service.ts";

export const DEMO_FRONT_OFFICE = join(STUDIO, "samples", "demo-front-office.json");
type IdentityIn = { requestId: string; method: string; methodDetail?: string; documentType?: string; issuingCountry?: string; documentNumberLast4?: string; documentExpiry?: string; details: string[] };
type LeadIn = { requestId: string; givenNames: string; familyName: string; email: string; phone: string; source: string; service: string; note?: string; stage?: string; value?: string; identityCheck?: IdentityIn };
export type DemoFrontOfficeFile = { firmKey: string; ownerActorId: string; services: string[]; leads: LeadIn[] };
export type DemoFrontOfficeServices = { leads: Leads; prospects: Prospects; edit: ProspectEdit; identity: IdentityChecks };
export type DemoFrontOfficeResult = { firm: string; services: number; leads: number; skipped: number; prospects: number; identityChecks: number; why?: string };

export const readDemoFrontOffice = (file = DEMO_FRONT_OFFICE): DemoFrontOfficeFile => JSON.parse(readFileSync(file, "utf8")) as DemoFrontOfficeFile;

/** The Owner's staff context, as the platform's guard gives it (their roles' permission keys). */
async function ownerContext(db: PrismaClient, firmId: string, firmKey: string, actorId: string): Promise<StaffContext | null> {
  const staff = await db.platformStaff.findFirst({ where: firmScope(firmId, { actorId, status: "ACTIVE" as const }), select: { id: true } });
  if (!staff) return null;
  const rows = await db.$queryRaw<{ role: string; key: string | null }[]>`
    select g.role::text as role, rp.permission_key as key from platform_role_grant g left join platform_role_permission rp on rp.role = g.role where g.staff_id = ${staff.id}::uuid`;
  const roles = [...new Set(rows.map((r) => r.role))], keys = [...new Set(rows.map((r) => r.key).filter((k): k is string => !!k))];
  return { staffId: staff.id, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: Date.now(), via: "local" };
}

/** Writes the file's front office into its firm, once per lead (see the header). `firmId` is the firm of `file.firmKey`. */
export async function seedDemoFrontOffice(db: PrismaClient, firmId: string, svc: DemoFrontOfficeServices, file: DemoFrontOfficeFile = readDemoFrontOffice()): Promise<DemoFrontOfficeResult> {
  const out: DemoFrontOfficeResult = { firm: file.firmKey, services: 0, leads: 0, skipped: 0, prospects: 0, identityChecks: 0 };
  return withFirm(firmId, async () => {
    if (!(await db.foSalesSetup.findFirst({ where: firmScope(firmId), select: { firmId: true } }))) return { ...out, why: "the firm has no front office yet (FO-1a's seed runs first)" };
    const ctx = await ownerContext(db, firmId, file.firmKey, file.ownerActorId);
    if (!ctx) return { ...out, why: `no active ${file.ownerActorId} in ${file.firmKey}` };

    // The services, by label, once (a person's own services, or one they switched off, are left as they are).
    const have = new Map((await db.foService.findMany({ where: firmScope(firmId), select: { id: true, label: true, active: true, sortOrder: true } })).map((s) => [s.label, s]));
    let order = Math.max(0, ...[...have.values()].map((s) => s.sortOrder));
    for (const label of file.services) {
      if (have.has(label)) continue;
      const s = await db.foService.create({ data: { firmId, label, sortOrder: ++order, createdBy: "seed:IR-2c" }, select: { id: true, label: true, active: true, sortOrder: true } });
      have.set(label, s); out.services++;
    }
    const stages = new Map((await db.foStage.findMany({ where: firmScope(firmId, { pipeline: "INDIVIDUAL" as const, active: true }), select: { id: true, key: true } })).map((s) => [s.key, s.id]));

    for (const l of file.leads) {
      if (await db.foArrivalReceipt.findFirst({ where: firmScope(firmId, { door: "MANUAL" as const, intakeKey: `manual:${l.requestId}` }), select: { id: true } })) { out.skipped++; continue; }
      const service = have.get(l.service);
      const lead = await svc.leads.add(ctx, { requestId: l.requestId, givenNames: l.givenNames, familyName: l.familyName, email: l.email, phone: l.phone, source: l.source,
        note: l.note ?? null, interestedIn: service?.active ? service.id : null, confirmedNew: true }) as { id: string; person: { id: string } };
      out.leads++;
      if (l.stage) {
        let p = await svc.prospects.engage(ctx, lead.id) as { id: string; version: string; stage: { key: string } };
        out.prospects++;
        const to = stages.get(l.stage);
        if (!to) throw new Error(`demo-front-office: no active stage ${l.stage}`);
        if (p.stage.key !== l.stage) p = await svc.prospects.move(ctx, p.id, { stageId: to, version: p.version, cause: "PERSON" }) as typeof p;
        if (l.value) await svc.edit.value(ctx, p.id, { value: l.value, currency: "CAD" });
      }
      if (l.identityCheck) { await svc.identity.record(ctx, lead.person.id, { ...l.identityCheck }, undefined); out.identityChecks++; }
    }
    return out;
  });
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
