// PF-26 part 3a (R1.34; AG-2-93 rules 3, 4, 5; SA-11-40): the front office's sales sections of one person's export
// (module front-office.sales). Each line a pass and a fail, on a scratch database with every migration: the exporter rules
// (exporterCases: the person and the record merged into it, every declared section, never a family member, never another
// firm); a closed lead with its attribution, a lost prospect, a prospect where the person is the primary contact, an
// internal note, a call, a company link and the merge snapshot are in it; another person's lead, call and note are not;
// a lost prospect reads as lost; an undone merge leaks no other person; a lead's possible match stays out; the feature
// registers it on a real registry. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf26_sales_export.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { exporterCases } from "../ports/contracts/person-export-port.contract.ts";
import { checkAnswer } from "../ports/person-export.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf26s_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim().split("\n").filter(Boolean).pop() ?? "";
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
process.env.PLATFORM_ENVIRONMENT = "local";
const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { salesExporter } = await import("../api/src/front-office/person-export/sales.ts");
const foFeature = (await import("../api/src/features/front-office-person-export.ts")).default;
const db = new Db();
try {
  await seedSampleFirms(db as never);
  const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM_B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
  const { seedFirmFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
  for (const f of [FIRM_A, FIRM_B]) await withFirm(f, () => (db as any).$transaction((tx: never) => seedFirmFrontOffice(tx, f)));
  const person = (firm: string, given: string) => sql(`insert into fo_person (firm_id, given_names, family_name, created_by, updated_at) values ('${firm}', '${given}', 'Sample', 'seed:pf26', now()) returning id`);
  const run = <T>(firm: string, fn: (tx: never) => Promise<T>) => withFirm(firm, () => (db as any).$transaction((tx: never) => fn(tx))) as Promise<T>;
  // Data for each person: a lead with its attribution, a call, a note; markers in the source, the note and the call.
  const seedRows = (firm: string, p: string, k: string, state = "OPEN") => {
    const closing = state === "CLOSED" ? sql(`select id from fo_reason where firm_id = '${firm}' and kind = 'LEAD_CLOSE' limit 1`) : null;
    const lead = sql(`insert into fo_lead (firm_id, person_id, door, source, state, owner_staff_id, close_reason_id, close_reason_kind, closed_at, closed_by, created_by, updated_at) values ('${firm}', '${p}', 'MANUAL', 'Src${k}', '${state === "ENGAGED" ? "OPEN" : state}', ${firm === FIRM_A ? `'${R}'` : "null"}, ${closing ? `'${closing}', 'LEAD_CLOSE', now(), 'user-R'` : "null, null, null, null"}, 'seed:pf26', now()) returning id`);
    if (state === "ENGAGED") sql(`update fo_lead set state = 'ENGAGED', engaged_at = now(), engaged_by = 'user-R' where id = '${lead}'`);
    sql(`insert into fo_lead_attribution (firm_id, lead_id, utm_source) values ('${firm}', '${lead}', 'Utm${k}')`);
    sql(`insert into fo_call (firm_id, person_id, lead_id, direction, outcome, notes, started_at, by_actor) values ('${firm}', '${p}', '${lead}', 'OUT', 'CONNECTED', 'Call${k}', now(), 'user-R')`);
    sql(`insert into fo_note (firm_id, person_id, lead_id, text, by_actor) values ('${firm}', '${p}', '${lead}', 'Note${k}', 'user-R')`);
    return lead;
  };

  // ------------------------------------------------------------------- the exporter rules
  for (const c of exporterCases(async () => ({
    exporter: salesExporter as never, run,
    async seed() {
      const k = crypto.randomUUID().slice(0, 8), me = person(FIRM_A, `Own${k}`), old = person(FIRM_A, `Old${k}`), fam = person(FIRM_A, `Fam${k}`), there = person(FIRM_B, `There${k}`);
      seedRows(FIRM_A, me, `Own${k}`); seedRows(FIRM_A, old, `Merged${k}`); seedRows(FIRM_A, fam, `Family${k}`); seedRows(FIRM_B, there, `Elsewhere${k}`);
      sql(`update fo_person set merged_into_id = '${me}', merged_at = now() where id = '${old}'`);
      return { subject: { firmId: FIRM_A, personId: me, records: [me, old] }, marker: `Own${k}`, deletedMarker: null, mergedMarker: `Merged${k}`, familyMarker: `Family${k}`, otherFirmMarker: `Elsewhere${k}` };
    },
  }))) { try { await c.run(); ok(`PF-26 3a exporterCases front-office.sales: ${c.name}`, true); } catch (e) { ok(`PF-26 3a exporterCases front-office.sales: ${c.name}`, false, String((e as Error).message)); } }

  // ------------------------------------------------------------------- what is in it (rule 4)
  const B = person(FIRM_A, "ClientB"), OLD = person(FIRM_A, "ClientBOld"), OTHER = person(FIRM_A, "SomeoneElse");
  seedRows(FIRM_A, B, "Closed", "CLOSED"); seedRows(FIRM_A, OTHER, "Other");
  const won1 = seedRows(FIRM_A, B, "Eng1", "ENGAGED"), won2 = seedRows(FIRM_A, B, "Eng2", "ENGAGED"), won3 = seedRows(FIRM_A, B, "Eng3", "ENGAGED");
  sql(`update fo_lead set possible_match_person_id = '${OTHER}' where id = '${won1}'`);   // break F3: the other side of a duplicate pair
  const stageOf = (pipeline: string) => sql(`select id from fo_stage where firm_id = '${FIRM_A}' and pipeline = '${pipeline}' order by sort_order limit 1`);
  const company = sql(`insert into fo_company (firm_id, operating_name, normalised_name, created_by, updated_at) values ('${FIRM_A}', 'Acme Sample', 'acme sample', 'seed:pf26', now()) returning id`);
  sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${FIRM_A}', '${company}', '${B}', 'OTHER', 'seed:pf26')`);
  sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values ('${FIRM_A}', '${won1}', 'INDIVIDUAL', '${stageOf("INDIVIDUAL")}', '${B}', '${B}', '${R}', 'seed:pf26', now())`);
  sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values ('${FIRM_A}', '${won2}', 'CORPORATE', '${stageOf("CORPORATE")}', '${company}', '${B}', '${R}', 'seed:pf26', now())`);
  // Review I3: a lost prospect, with its stage and reason readable; and a stage move.
  const lostStage = sql(`select id from fo_stage where firm_id = '${FIRM_A}' and pipeline = 'INDIVIDUAL' and kind = 'LOST' order by sort_order limit 1`);
  const lostReason = sql(`select id from fo_reason where firm_id = '${FIRM_A}' and kind = 'PROSPECT_LOST' order by sort_order limit 1`);
  const lostP = sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, lost_reason_id, lost_reason_kind, lost_note, created_by, updated_at) values ('${FIRM_A}', '${won3}', 'INDIVIDUAL', '${lostStage}', '${B}', '${B}', '${R}', '${lostReason}', 'PROSPECT_LOST', 'Went elsewhere (Sample)', 'seed:pf26', now()) returning id`);
  sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) values ('${FIRM_A}', '${lostP}', '${lostStage}', 'PERSON', 'user-R')`);
  // Review I1, break F1/F5: another person C merged into B and the merge undone: C is a separate person again.
  const C = person(FIRM_A, "UndoneC");
  sql(`insert into fo_dup_merge (firm_id, kind, survivor_id, loser_id, loser_snapshot, survivor_before, choices, automatic, by, undone_at, undone_by) values ('${FIRM_A}', 'PERSON', '${B}', '${C}', '${JSON.stringify({ loser: { givenNames: "UndoneC", email: "undone.c@example.com" }, changes: [{ t: "fo_lead", id: crypto.randomUUID(), c: "person_id", from: C, to: B }], copied: { consents: [], withdrawals: [] }, survivorAfter: { givenNames: "ClientBAfter", email: "b.after@example.com" }, present: [B] })}', '{"givenNames":"ClientBBefore"}', '{}', false, 'user-R', now(), 'user-R')`);
  sql(`update fo_person set merged_into_id = '${B}', merged_at = now() where id = '${OLD}'`);
  sql(`insert into fo_dup_merge (firm_id, kind, survivor_id, loser_id, loser_snapshot, survivor_before, choices, automatic, by) values ('${FIRM_A}', 'PERSON', '${B}', '${OLD}', '{"givenNames":"ClientBOld"}', '{}', '{}', false, 'user-R')`);
  const sections = checkAnswer(salesExporter, await run(FIRM_A, (tx) => salesExporter.sections(tx, { firmId: FIRM_A, personId: B, records: [B, OLD] })));
  const by = Object.fromEntries(sections.map((x) => [x.name, x.items])), text = JSON.stringify(sections);
  ok("PF-26 3a pass (AG-2-93 rules 3, 4, 5): a closed lead with its attribution, its call and an internal note, a prospect where the person is the subject and one where they are only the company's primary contact, the company link, and the merge with the earlier record's snapshot are all in it",
    by.leads.length === 4 && by.leads[0].state === "CLOSED" && (by.leads[0].attribution as any)?.utmSource === "UtmClosed" && by.calls.some((c) => c.notes === "CallClosed") && by.notes.some((n) => n.text === "NoteClosed" && n.visibility === "INTERNAL")
      && by.prospects.length === 3 && by.prospects.map((p) => p.role).sort().join() === "primary contact,subject,subject" && by["company-links"][0]?.personId === B && (by["company-links"][0]?.company as any)?.operatingName === "Acme Sample"
      && by.merges.some((m) => (m.loserSnapshot as any)?.givenNames === "ClientBOld"), by);
  const lost = by.prospects.find((p) => (p.stage as any)?.kind === "LOST");
  ok("PF-26 3a pass (review I3; AG-2-93 rule 4): a lost prospect reads as lost: its stage (key, label, kind LOST), its reason's label and note; its stage move names the stage it went to",
    !!lost && typeof (lost.stage as any).label === "string" && typeof (lost.lostReason as any)?.label === "string" && lost.lostNote === "Went elsewhere (Sample)"
      && by["prospect-stage-history"].some((m) => m.prospectId === lostP && (m.to as any)?.kind === "LOST"), { lost, moves: by["prospect-stage-history"] });
  const undone = by.merges.find((m) => m.side === "kept");
  ok("PF-26 3a fail (review I1, break F1; SA-11-40): a merge that was undone holds no trace of the other person (their name, email, id): only this person's own side, as kept",
    !!undone && !text.includes("UndoneC") && !text.includes("undone.c@example.com") && !text.includes(C) && (undone.snapshot as any)?.givenNames === "ClientBBefore", undone);
  const cOwn = checkAnswer(salesExporter, await run(FIRM_A, (tx) => salesExporter.sections(tx, { firmId: FIRM_A, personId: C, records: [C] })));
  const cMerges = cOwn.find((x) => x.name === "merges")!.items, cText = JSON.stringify(cOwn);
  ok("PF-26 3a pass/fail (break F5, G1; review I5): the person merged away and then split again gets their own old record (the snapshot's loser), never the survivor's: not its fields before or after the merge, not its id in the moved rows",
    cMerges.length === 1 && cMerges[0].side === "merged away" && (cMerges[0].snapshot as any)?.givenNames === "UndoneC" && !cText.includes("ClientBBefore") && !cText.includes("ClientBAfter") && !cText.includes("b.after@example.com") && !cText.includes(B), cMerges);
  ok("PF-26 3a fail (break F3, review N1): a lead's possible match (another person's record) is not in it", by.leads.every((l) => !("possibleMatchPersonId" in l)) && !text.includes(OTHER), by.leads.map((l) => Object.keys(l)));
  ok("PF-26 3a fail (SA-11-40): another person of the same firm (their lead, call and note) is not in it", !/SrcOther|CallOther|NoteOther|SomeoneElse/.test(text), text.slice(0, 400));
  const { PersonExportRegistry } = await import("../api/src/platform/person-export/registry.ts");
  const reg = new PersonExportRegistry(); (foFeature.providers![0] as { useFactory: (r: unknown) => unknown }).useFactory(reg);
  ok("PF-26 3a pass/fail (review I4): the front office's feature, run on a real registry, registers front-office.person and front-office.sales", reg.exporters().map((e) => e.module).join() === "front-office.person,front-office.sales", reg.exporters().map((e) => e.module));
} finally {
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
