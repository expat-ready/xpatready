// PL-2: the golden demo copy's logic, with no decorators (so a check imports it with plain tsx); the routes are in demo-golden.ts.
// PL-2 (G3, design/production-look-research-2026-12-08.md §3): the golden demo copy. `tools/demo-golden.sh` resets the
// demo to the finished story (Demo › Load the finished story: the reset, IR-2c's front office, IR-2d's documents and fee
// receipts), then calls `POST /api/demo/golden/finish` here, which
//   (1) takes walk residue off the Sample firm's board: every open lead and every open prospect the IR-2c seed did not
//       write is closed (lead) or marked lost (prospect) through the front office's own services, as the firm's Owner,
//       with the firm's own reasons and a note, so each writes the audit line and event a person's change writes. Nothing
//       is deleted: front-office rows are never deleted by a reset (IR-2c, Lead 44) and their links are Restrict;
//   (2) checks the story: the pipeline has values in at least 4 working stages, the family case has at least 3 of its
//       4 filings submitted (a recorded submission), and no open lead or prospect name matches the test-residue list
//       (samples/demo-residue-names.json);
//   (3) appends one line to var/golden-log.jsonl, which `GET /api/demo/golden` gives the Demo menu ("Last reset").
// It refuses (403) unless PLATFORM_ENVIRONMENT is local and the workspace is the demo workspace: never a test or
// production database. Every value it writes is Sample (AGENTS rule 4). No model call, US$0.
import type { PrismaClient } from "@prisma/client";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDemoWorkspace, STUDIO, VAR_ROOT } from "./core.ts";
import { ownerContext, readDemoFrontOffice, type DemoFrontOfficeFile } from "./demo-front-office.ts";
import { firmIdByKey } from "./firms.ts";
import { sampleFirmKeys } from "./platform/seed-sample-firms.ts";
import { firmScope, withFirm } from "./platform/firm-scope.ts";
import type { Leads } from "./front-office/sales/leads.ts";
import type { Prospects } from "./front-office/sales/prospects.ts";

export const RESIDUE_NAMES = join(STUDIO, "samples", "demo-residue-names.json");
export const GOLDEN_LOG = () => join(VAR_ROOT, "golden-log.jsonl");
export const RESET_LOG = () => join(VAR_ROOT, "reset-log.jsonl");
export const GOLDEN_NOTE = "Demo golden reset: left by a walk or a check, not part of the demo story (Sample).";
export const MIN_VALUED_STAGES = 4, MIN_SUBMITTED = 3;

/** Why the golden reset may not run here, or null. Only a local copy's demo workspace (P-35: demo controls are
 *  scaffolding; the row: "never against a non-demo database"). Read from the environment at each call. */
export function goldenRefusal(env: NodeJS.ProcessEnv = process.env, demo = isDemoWorkspace()): string | null {
  const e = (env.PLATFORM_ENVIRONMENT ?? "").trim();
  if (e !== "local") return `The golden demo reset runs only on a local demo copy (PLATFORM_ENVIRONMENT=local); this copy is ${e || "unset"}.`;
  if (!demo) return "The golden demo reset runs only in the demo workspace.";
  return null;
}

export const readResidue = (file = RESIDUE_NAMES): RegExp[] =>
  (JSON.parse(readFileSync(file, "utf8")) as { patterns: string[] }).patterns.map((p) => new RegExp(p, "i"));
export const residueHit = (name: string, pats: RegExp[]) => pats.some((p) => p.test(name));
const nameOf = (p: { givenNames: string | null; familyName: string | null } | null) => [p?.givenNames, p?.familyName].filter(Boolean).join(" ");

export type GoldenCheck = { valuedStages: string[]; submitted: number; filings: number; residueLeft: string[]; ok: boolean };
export type SweepResult = { leadsClosed: number; prospectsLost: number; why?: string };

export type Svc = { leads: Leads; prospects: Prospects };

/** (1) Walk residue off the seeded firm's board, through the services as its Owner (see the header). */
export async function sweepResidue(db: PrismaClient, firmId: string, svc: Svc, file: DemoFrontOfficeFile = readDemoFrontOffice()): Promise<SweepResult> {
  return withFirm(firmId, async () => {
    const ctx = await ownerContext(db, firmId, file.ownerActorId);
    if (!ctx) return { leadsClosed: 0, prospectsLost: 0, why: `${file.ownerActorId} of ${file.firmKey} is not an active staff member with a current role` };
    const seeded = new Set((await db.foArrivalReceipt.findMany({ where: firmScope(firmId, { door: "MANUAL" as const, intakeKey: { in: file.leads.map((l) => `manual:${l.requestId}`) } }), select: { leadId: true } }))
      .map((r) => r.leadId).filter((x): x is string => !!x));
    const closeReason = await db.foReason.findFirst({ where: firmScope(firmId, { kind: "LEAD_CLOSE" as const, active: true, isSystem: false }), orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } });
    const lostReason = (await svc.prospects.lostReasons(ctx))[0];
    const out: SweepResult = { leadsClosed: 0, prospectsLost: 0 };
    const prospects = await db.foProspect.findMany({ where: firmScope(firmId, { stage: { kind: { in: ["ACTIVE", "NURTURE"] as ("ACTIVE" | "NURTURE")[] } } }), select: { id: true, leadId: true } });
    for (const p of prospects.filter((x) => !seeded.has(x.leadId))) {
      if (!lostReason) return { ...out, why: "the firm has no active prospect lost reason" };
      await svc.prospects.lost(ctx, p.id, { reasonId: lostReason.id, note: GOLDEN_NOTE }); out.prospectsLost++;
    }
    const leads = await db.foLead.findMany({ where: firmScope(firmId, { state: "OPEN" as const }), select: { id: true } });
    for (const l of leads.filter((x) => !seeded.has(x.id))) {
      if (!closeReason) return { ...out, why: "the firm has no active lead close reason" };
      await svc.leads.close(ctx, l.id, { reasonId: closeReason.id, note: GOLDEN_NOTE }); out.leadsClosed++;
    }
    return out;
  });
}

/** (2) The story as an investor sees it. `familyCaseId`: the finished story's family case, else the Sample firms' case
 *  with the most submitted filings. "Submitted" is a filing with its recorded submission (C8.2's record). */
export async function checkGolden(db: PrismaClient, workspaceId: string, familyCaseId: string | null, file: DemoFrontOfficeFile = readDemoFrontOffice(), pats = readResidue()): Promise<GoldenCheck> {
  const firmId = await firmIdByKey(db, file.firmKey);
  let valuedStages: string[] = [], residueLeft: string[] = [];
  if (firmId) await withFirm(firmId, async () => {
    const open = await db.foProspect.findMany({ where: firmScope(firmId, { stage: { kind: { in: ["ACTIVE", "NURTURE"] as ("ACTIVE" | "NURTURE")[] } } }),
      select: { valueCents: true, stage: { select: { key: true, kind: true } }, subjectPerson: { select: { givenNames: true, familyName: true } }, subjectCompany: { select: { operatingName: true } }, primaryContact: { select: { givenNames: true, familyName: true } } } });
    valuedStages = [...new Set(open.filter((p) => p.stage.kind === "ACTIVE" && (p.valueCents ?? 0) > 0).map((p) => p.stage.key))].sort();
    // The Leads list shows OPEN leads (an ENGAGED lead is shown through its prospect, above; a CLOSED one only in Closed).
    const leads = await db.foLead.findMany({ where: firmScope(firmId, { state: "OPEN" as const }), select: { person: { select: { givenNames: true, familyName: true } } } });
    const names = [...open.flatMap((p) => [nameOf(p.subjectPerson), p.subjectCompany?.operatingName ?? "", nameOf(p.primaryContact)]), ...leads.map((l) => nameOf(l.person))].filter(Boolean);
    residueLeft = [...new Set(names.filter((n) => residueHit(n, pats)))];
  });
  let best = { submitted: 0, filings: 0 };
  for (const key of sampleFirmKeys()) {   // IJ-2: the Local seed's Sample firms
    const fid = await firmIdByKey(db, key);
    if (!fid) continue;
    await withFirm(fid, async () => {
      const rows = await db.filing.findMany({ where: { workspaceId, firmId: fid, active: true, ...(familyCaseId ? { caseId: familyCaseId } : {}) }, select: { caseId: true, record: { select: { id: true } } } });
      const by = new Map<string, { submitted: number; filings: number }>();
      for (const r of rows) { const c = by.get(r.caseId) ?? { submitted: 0, filings: 0 }; c.filings++; if (r.record) c.submitted++; by.set(r.caseId, c); }
      for (const c of by.values()) if (c.submitted > best.submitted || (c.submitted === best.submitted && c.filings > best.filings)) best = c;
    });
  }
  return { valuedStages, ...best, residueLeft, ok: valuedStages.length >= MIN_VALUED_STAGES && best.submitted >= MIN_SUBMITTED && residueLeft.length === 0 };
}

export const lastLine = (path: string): Record<string, unknown> | null => {
  if (!existsSync(path)) return null;
  const lines = readFileSync(path, "utf8").trim().split("\n").filter(Boolean);
  try { return lines.length ? JSON.parse(lines[lines.length - 1]) as Record<string, unknown> : null; } catch { return null; }
};

