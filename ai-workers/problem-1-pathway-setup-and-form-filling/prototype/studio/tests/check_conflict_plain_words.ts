// CONFLICT-PLAIN-WORDS (QA-1363, R1.80): the conflict check's scope line says what was not searched as a fact true for every
// firm, with no note about our build ("not connected", a port, CS- codes, "not wired"). One scratch database with every
// migration, the Sample firms and FO-1a's front-office seed; a check is run on a Sample prospect of the Sample firm with the
// service as the app builds it today (no case-side party search), and the scope words of the preview and the list are read.
// No browser, no model call (US$0).
//   tsx studio/tests/check_conflict_plain_words.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_conflict_words_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const psql = (args: string[]) => execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => psql(["-Atc", q]);
/** Build talk a firm's user must never read (QA-1363's Done when). */
const BUILD_TALK = /connect|\bports?\b|build|CS-|not wired|\byet\b/i;

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
process.env.DATABASE_URL = URL;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { ConflictChecks } = await import("../api/src/front-office/compliance/conflict/service.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");

let db: InstanceType<typeof Db> | null = null;
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) psql(["-f", join(MIG, d, "migration.sql")]);
  db = new Db();
  await seedSampleFirms(db);
  await seedSampleFirmsFrontOffice(db);

  const A = sql(`select id from platform_firm where key='sample-firm'`), R = sql(`select id from platform_staff where actor_id='user-R'`);
  const person = "00000000-0000-4000-8000-000000000001", lead = "00000000-0000-4000-8000-000000000002", prospect = "00000000-0000-4000-8000-000000000003";
  sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${person}', '${A}', 'Dana', 'Sample', 'dana.sample@example.com', 'test', now());
    insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at, state, engaged_at, engaged_by) values ('${lead}', '${A}', '${person}', 'MANUAL', 'WEBSITE', '${R}', 'test', now(), 'ENGAGED', now(), 'test');
    insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
      values ('${prospect}', '${A}', '${lead}', 'INDIVIDUAL', (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${person}', '${person}', '${R}', 'test', now())`);
  const ctx = { staffId: R, firmId: A, firmKey: "sample-firm", roles: ["OWNER", "CASE_MANAGER"], keys: [], duties: [], authTime: 0, via: "local" as const };

  // The service as the app wires it today: no case-side party search on main.
  const svc = new ConflictChecks(db as never, { now: () => Date.now() });
  const preview = await withFirm(A, () => svc.preview(ctx as never, { prospectId: prospect }));
  const list = await withFirm(A, () => svc.list(ctx as never, prospect));
  for (const [where, scope] of [["preview", preview.scope], ["list", list.scope]] as const) {
    ok(`CONFLICT-PLAIN-WORDS (${where}): the scope line names what was not searched (other parties on cases)`, typeof scope === "string" && /other parties on cases/i.test(scope), scope);
    ok(`CONFLICT-PLAIN-WORDS (${where}): the scope line holds no build talk ("connected", "port", "build", "CS-", "not wired", "yet")`, typeof scope === "string" && !BUILD_TALK.test(scope), scope);
  }
  ok("CONFLICT-PLAIN-WORDS: the scope line is one plain sentence", preview.scope === "Other parties on cases are not searched.", preview.scope);
} catch (e) {
  fail++; console.log(`FAIL  CONFLICT-PLAIN-WORDS: the run stopped — ${String((e as Error)?.stack ?? e).slice(0, 1200)}`);
} finally {
  await (db as unknown as { $disconnect?: () => Promise<void> } | null)?.$disconnect?.();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\nCONFLICT-PLAIN-WORDS: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
