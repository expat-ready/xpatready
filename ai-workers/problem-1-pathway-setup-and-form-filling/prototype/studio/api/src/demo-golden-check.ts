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
//       (samples/demo-residue-names.json); QA-1081: read through the product's own routes as the case officer, no form
//       copy Forms shows for the family case is "Out of date", and its readiness names only the one filing not submitted,
//       with no "Must fix" but the representative's review and the validated-copy line (the Paper IMM 5257 waits for
//       Validate in Adobe, a person's step, never simulated: P-46, P-171);
//   (3) appends one line to var/golden-log.jsonl, which `GET /api/demo/golden` gives the Demo menu ("Last reset").
// It refuses (403) unless PLATFORM_ENVIRONMENT is local and the workspace is the demo workspace: never a test or
// production database. Every value it writes is Sample (AGENTS rule 4). No model call, US$0.
import type { PrismaClient } from "@prisma/client";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDemoWorkspace, STUDIO, VAR_ROOT } from "./core.ts";
import { ownerContext, readDemoFrontOffice, type DemoFrontOfficeFile } from "./demo-front-office.ts";
import { personKey as nameKey, storySample } from "./finished-story.ts";
import { firmIdByKey } from "./firms.ts";
import { readEmployerStory, type EmployerStory } from "./demo-employer-story.ts";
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

export type GoldenCheck = { valuedStages: string[]; submitted: number; filings: number; residueLeft: string[]; twiceAsClient: string[]; thinCase: ThinCase; familyClient: FamilyClient; employer: GoldenEmployer; ok: boolean; outOfDate?: string[]; readiness?: FamilyReadiness };

// ---- CORP-GOLDEN (R1.80; P-1040): the story's Sample employer (samples/employer-cases.json `golden`) in its firm, with the
// worker cases its LMIA files link, each case once, from both records (a CASE_LINKED position's case and a WORKER_PERMIT
// link), as the employer page lists them (case-delivery/corporate/employers.ts pairs). It reads well with exactly one
// employer of that name, one LMIA file and one linked worker case per worker the file names.
export type GoldenEmployer = { name: string; firm: string; clients: number; files: number; workerCases: string[]; expected: number; ok: boolean };
export async function employerOf(db: PrismaClient, workspaceId: string, g: EmployerStory = readEmployerStory()): Promise<GoldenEmployer> {
  const out: GoldenEmployer = { name: g.company, firm: g.firmKey, clients: 0, files: 0, workerCases: [], expected: g.workers.length, ok: false };
  const firmId = await firmIdByKey(db, g.firmKey);
  if (!firmId) return out;
  return withFirm(firmId, async () => {
    const clients = await db.caseClient.findMany({ where: { workspaceId, firmId, displayKind: "COMPANY", displayName: g.company }, select: { id: true } });
    const files = clients.length ? await db.corpJob.findMany({ where: { firmId, case: { workspaceId, firmId, clientId: { in: clients.map((c) => c.id) } } }, select: { caseId: true } }) : [];
    const fileIds = files.map((f) => f.caseId);
    const [positions, links] = await Promise.all([
      db.corpPosition.findMany({ where: { firmId, caseId: { in: fileIds }, status: "CASE_LINKED", linkedCaseId: { not: null } }, select: { linkedCaseId: true } }),
      db.corpCaseLink.findMany({ where: { firmId, kind: "WORKER_PERMIT", fromCaseId: { in: fileIds } }, select: { toCaseId: true } }),
    ]);
    const ids = [...new Set([...positions.map((p) => p.linkedCaseId!), ...links.map((l) => l.toCaseId)])].filter((id) => !fileIds.includes(id));
    const refs = ids.length ? await db.case.findMany({ where: { id: { in: ids }, firmId }, select: { caseNumber: true, reference: true } }) : [];
    const workerCases = refs.map((c) => c.reference ?? c.caseNumber).sort();
    return { ...out, clients: clients.length, files: files.length, workerCases, ok: clients.length === 1 && files.length === 1 && workerCases.join(",") === g.workers.map((w) => w.reference).sort().join(",") };   // review Q2: the story's own workers, not any two
  });
}

// ---- GOLDEN-PRIYA-WON (QA-1362): the family whose case the film opens is a won, signed client. The case page names the
// case's client (client_record), Clients holds that client with its won prospect (prospect_id) and the case, and the
// Prospects board shows that prospect on a WON stage ("Won – client") with its retainer Signed: one status on all three.
export type FamilyClient = { caseNumber: string | null; client: string | null; prospect: string | null; stage: string | null; retainer: string | null; won: boolean };
/** Won and signed: the client came from a prospect, now on a WON stage, whose retainers include a Signed one. */
export function wonAndSigned(f: { prospect: string | null; stageKind: string | null; retainers: string[] }): boolean {
  return !!f.prospect && f.stageKind === "WON" && f.retainers.includes("SIGNED");
}

// ---- QA-1307: one client record per person on the Clients page (FO-8: a won prospect is the person's client; a case
// opened for that person reuses it, CS-K1). A person is the same person when two records share their front-office person,
// or, as the Clients page shows them, their kind and name (spaces and letter case aside).
export type ClientRow = { clientNumber: number; displayName: string; displayKind: string; foPersonId: string | null };
const personKey = (c: ClientRow) => `${c.displayKind}:${nameKey(c.displayName)}`;
/** QA-1307 (review I2): the finished story's thin case (DEMO.md row 16) in the Sample firm, by its reference: opened, and
 *  held by a client named as its principal (so a missing case can never make "each person once" pass). */
export type ThinCase = { reference: string; opened: boolean; client: string | null };
/** Each person with two or more client records, as "Tomas Novak (CL-00001, CL-00003)"; empty when each person is listed once. */
export function twiceAsClient(rows: ClientRow[]): string[] {
  const parent = rows.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const first = new Map<string, number>();
  rows.forEach((c, i) => {
    for (const k of [personKey(c), ...(c.foPersonId ? [`fo:${c.foPersonId.toLowerCase()}`] : [])]) {
      const j = first.get(k);
      if (j === undefined) first.set(k, i); else parent[root(i)] = root(j);
    }
  });
  const groups = new Map<number, ClientRow[]>();
  rows.forEach((c, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), c]));
  return [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort((a, b) => a.clientNumber - b.clientNumber))
    .map((g) => `${g[0].displayName} (${g.map((c) => `CL-${String(c.clientNumber).padStart(5, "0")}`).join(", ")})`);
}

// ---- QA-1081: the family case as Forms and Ready to file show it (the routes' own answers; only the fields read here)
type FormCopyView = { out_of_date: boolean; stale: boolean; locked: unknown };
export type FormsRead = { forms: { form: string; person: string; applies: boolean; copies?: FormCopyView[] }[] };
type Line = { code: string; item?: string; words: string; severity?: string };
export type PrepareRead = { filings: { id: string; label: string }[]; readiness: { filing: string; blocks: Line[]; warns: Line[] }[];
  figures?: { filing: string; submitted?: boolean }[]; case_figure?: { state_filing: string; score_filing: string } | null };
export type FamilyReadiness = { open: string[]; named: string[]; mustFix: string[]; waitsFor: string[] };
/** A Read of a route as a person (finished-story.ts routesAt's call: x-actor), or null when the route refuses. */
export type ReadAs = <T>(actor: string, path: string) => Promise<T | null>;

/** The copies Forms shows "Out of date" (web/src/runtime/forms.tsx): each applying form's newest copy, and its locked one
 *  when stale. A form that no longer applies keeps its copies as "Kept, never filed"; earlier copies are history. */
export function outOfDateCopies(v: FormsRead): string[] {
  const out: string[] = [];
  for (const f of v.forms.filter((x) => x.applies)) {
    const [latest] = f.copies ?? [], locked = (f.copies ?? []).find((c) => c.locked);
    if (latest?.out_of_date || locked?.stale) out.push(`${f.form} for ${f.person}`);
  }
  return out;
}

/** The case's readiness (/prepare): the filings not yet submitted, the filing(s) the case header names, and each "Must fix"
 *  (a block, or a CRITICAL line) other than the two the demo story leaves on purpose: the representative's review, and the
 *  validated-copy line of a barcode form (its block, and its "signed in pen" line, given only on the printed validated
 *  copy: B132's order; any other signature line, such as how it is signed not being set, stays a Must fix: review N2). */
export function familyReadiness(v: PrepareRead): FamilyReadiness {
  const label = (id: string) => v.filings.find((f) => f.id === id)?.label ?? id;
  const submitted = new Set((v.figures ?? []).filter((g) => g.submitted).map((g) => g.filing));
  const open = v.filings.filter((f) => !submitted.has(f.id));
  const named = v.case_figure ? [...new Set([v.case_figure.state_filing, v.case_figure.score_filing])].map(label) : [];
  const mustFix: string[] = [], waitsFor = new Set<string>();
  for (const f of open) {
    const r = v.readiness.find((x) => x.filing === f.id);
    if (!r) continue;
    const unvalidated = new Set(r.blocks.filter((b) => b.code === "barcode_not_validated").map((b) => b.item));
    for (const l of [...r.blocks.map((b) => ({ ...b, severity: "block" })), ...r.warns.filter((w) => w.severity === "critical")]) {
      if (l.code === "representative_review") { waitsFor.add("the representative's review"); continue; }
      if (l.code === "barcode_not_validated" || (l.code === "missing_signature" && l.item && unvalidated.has(l.item) && /signed in pen/i.test(l.words))) { waitsFor.add("the validated copy"); continue; }
      mustFix.push(`${f.label}: ${l.words}`);
    }
  }
  return { open: open.map((f) => f.label), named, mustFix, waitsFor: [...waitsFor] };
}

/** QA-1081's two reads of the family case, as its case officer (the case's first officer, else user-O). */
export async function readFamily(read: ReadAs, caseId: string): Promise<{ outOfDate: string[]; readiness: FamilyReadiness }> {
  const kase = await read<{ team?: { officers?: { id: string }[] } }>("user-O", `/runtime/cases/${caseId}`);
  const officer = kase?.team?.officers?.[0]?.id ?? "user-O";
  const forms = await read<FormsRead>(officer, `/runtime/cases/${caseId}/forms`), prep = await read<PrepareRead>(officer, `/runtime/cases/${caseId}/prepare`);
  return { outOfDate: forms ? outOfDateCopies(forms) : ["Forms could not be read"],
    readiness: prep ? familyReadiness(prep) : { open: [], named: [], mustFix: ["Ready to file could not be read"], waitsFor: [] } };
}
/** The family case reads finished: no copy out of date; exactly one filing open, the one the header names, and no Must fix
 *  but the representative's review and the validated-copy line. */
export const familyReads = (f: { outOfDate: string[]; readiness: FamilyReadiness }) =>
  f.outOfDate.length === 0 && f.readiness.open.length === 1 && f.readiness.named.length === 1 && f.readiness.named[0] === f.readiness.open[0] && f.readiness.mustFix.length === 0;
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
export async function checkGolden(db: PrismaClient, workspaceId: string, familyCaseId: string | null, file: DemoFrontOfficeFile = readDemoFrontOffice(), pats = readResidue(), read?: ReadAs): Promise<GoldenCheck> {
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
  let best = { submitted: 0, filings: 0 }, bestCase: string | null = familyCaseId;
  const twice: string[] = [];
  const thin = storySample().thin_case;
  let thinCase: ThinCase = { reference: thin.reference, opened: false, client: null };
  for (const key of sampleFirmKeys()) {   // IJ-2: the Local seed's Sample firms
    const fid = await firmIdByKey(db, key);
    if (!fid) continue;
    await withFirm(fid, async () => {
      // QA-1307: the firm's Clients page (clients.ts list: the workspace's clients of the firm's key), each person once.
      const clients = await db.caseClient.findMany({ where: { workspaceId, firmKey: key }, select: { clientNumber: true, displayName: true, displayKind: true, foPersonId: true } });
      twice.push(...twiceAsClient(clients).map((t) => (key === file.firmKey ? t : `${t} in ${key}`)));
      if (key === file.firmKey) {
        const kase = await db.case.findFirst({ where: { workspaceId, firmKey: key, reference: thin.reference }, select: { client: { select: { clientNumber: true, displayName: true } } } });
        const c = kase?.client ?? null;
        thinCase = { reference: thin.reference, opened: !!kase && !!c && nameKey(c.displayName) === nameKey(thin.principal), client: c ? `${c.displayName} (CL-${String(c.clientNumber).padStart(5, "0")})` : null };
      }
      const rows = await db.filing.findMany({ where: { workspaceId, firmId: fid, active: true, ...(familyCaseId ? { caseId: familyCaseId } : {}) }, select: { caseId: true, record: { select: { id: true } } } });
      const by = new Map<string, { submitted: number; filings: number }>();
      for (const r of rows) { const c = by.get(r.caseId) ?? { submitted: 0, filings: 0 }; c.filings++; if (r.record) c.submitted++; by.set(r.caseId, c); }
      for (const [id, c] of by) if (c.submitted > best.submitted || (c.submitted === best.submitted && c.filings > best.filings)) { best = c; bestCase = id; }
    });
  }
  const familyClient = await familyClientOf(db, workspaceId, file.firmKey, bestCase);
  const employer = await employerOf(db, workspaceId);
  const base = valuedStages.length >= MIN_VALUED_STAGES && best.submitted >= MIN_SUBMITTED && residueLeft.length === 0 && twice.length === 0 && thinCase.opened && familyClient.won && employer.ok;
  // QA-1081: without the routes (a unit read) the two reads are not made and say so; the server always makes them.
  const fam = read && bestCase ? await readFamily(read, bestCase) : null;
  return { valuedStages, ...best, residueLeft, twiceAsClient: twice, thinCase, familyClient, employer, ...(fam ?? {}), ok: base && (!read || (!!fam && familyReads(fam))) };
}

/** GOLDEN-PRIYA-WON: the family case's client, as the case page, Clients and the Prospects board read it, in the firm. */
export async function familyClientOf(db: PrismaClient, workspaceId: string, firmKey: string, caseId: string | null): Promise<FamilyClient> {
  const none: FamilyClient = { caseNumber: null, client: null, prospect: null, stage: null, retainer: null, won: false };
  const firmId = caseId ? await firmIdByKey(db, firmKey) : null;
  if (!firmId || !caseId) return none;
  return withFirm(firmId, async () => {
    const kase = await db.case.findFirst({ where: { id: caseId, workspaceId, firmKey }, select: { caseNumber: true, client: { select: { clientNumber: true, displayName: true, prospectId: true } } } });
    const c = kase?.client ?? null;
    const p = c?.prospectId ? await db.foProspect.findFirst({ where: firmScope(firmId, { id: c.prospectId }), select: { number: true, stage: { select: { label: true, kind: true } } } }) : null;
    const retainers = p ? (await db.foRetainer.findMany({ where: firmScope(firmId, { prospectId: c!.prospectId!, kind: "RETAINER" as const }), select: { status: true } })).map((r) => r.status as string) : [];
    return { caseNumber: kase?.caseNumber ?? null, client: c ? `${c.displayName} (CL-${String(c.clientNumber).padStart(5, "0")})` : null, prospect: p?.number ?? null,
      stage: p?.stage.label ?? null, retainer: retainers.includes("SIGNED") ? "SIGNED" : retainers[0] ?? null, won: wonAndSigned({ prospect: p?.number ?? null, stageKind: p?.stage.kind ?? null, retainers }) };
  });
}

/** QA-1307: the firm's first person client named `name` (as the Clients page shows it: spaces and letter case aside), or null. */
export async function personClientOf(db: Pick<PrismaClient, "caseClient">, workspaceId: string, firmId: string, firmKey: string, name: string): Promise<string | null> {
  return withFirm(firmId, async () => {
    const rows = await db.caseClient.findMany({ where: { workspaceId, firmKey, displayKind: "PERSON" }, orderBy: { clientNumber: "asc" }, select: { id: true, displayName: true } });
    return rows.find((c) => nameKey(c.displayName) === nameKey(name))?.id ?? null;
  });
}

export const lastLine = (path: string): Record<string, unknown> | null => {
  if (!existsSync(path)) return null;
  const lines = readFileSync(path, "utf8").trim().split("\n").filter(Boolean);
  try { return lines.length ? JSON.parse(lines[lines.length - 1]) as Record<string, unknown> : null; } catch { return null; }
};

