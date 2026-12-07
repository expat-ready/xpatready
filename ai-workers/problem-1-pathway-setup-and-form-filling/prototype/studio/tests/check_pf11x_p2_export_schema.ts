// PF-11x-p2 (A601: R1.22's full data = every firm table or a stated reason, plus form, scan and receipt files; map row 22,
// SA-2-33, AG-16-20): the export check that lists every firm table. Each line a pass and a fail:
// * every model with a firmId in every prisma/schema file is a section of one registered module (platform, front-office,
//   client-money, case-side) or left out with its reason; the full list is printed, one line per firm table;
// * no table is both exported and left out, or exported twice; a left-out name is a real firm table; the check itself
//   fails when one table is taken out of the exported list (its own mutation);
// * on a scratch database, read as the app through PgFirmExport with all four exporters: every exported table has its CSV in
//   firm A's zip, a firm B marker in two of the new tables never reaches firm A's zip;
// * firm A's signed scan, fee receipt, filled form and validated copy are in the zip with their bytes; one whose bytes no
//   longer match its sha256 is named missing, a scan or copy whose path leaves its case's folder or the working files is
//   not read, and firm B's scan is never in firm A's zip;
// * a link email's stand-in copy (its live token and code) is never in the zip (review I1).
// Rows are written with the database's triggers off (replica role), as the exporters only read them. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf11x_p2_export_schema.ts
import "reflect-metadata";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import PizZip from "pizzip";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf11xp2_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const seed = (what: string, q: string) => {
  try { return sql(`set session_replication_role = replica; ${q}`); }
  catch (e) { throw new Error(`seed ${what}: ${String((e as { stderr?: unknown }).stderr ?? e)}`, { cause: e }); }
};

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 900)}` : ""}`); };

// The working files of this run (STUDIO_VAR, read by core.ts at import): the disk files live here.
const VAR_DIR = mkdtempSync(join(tmpdir(), "pf11xp2-"));
process.env.STUDIO_VAR = VAR_DIR;
delete process.env.STUDIO_WORKSPACE_KEY;
// Before any import that loads core.ts (it reads these once).
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { PLATFORM_TABLES, PLATFORM_LEFT_OUT, platformSections } = await import("../api/src/platform/firm-export/platform-sections.ts");
const { FO_TABLES, FO_LEFT_OUT, FRONT_OFFICE_MODULE, frontOfficeSections } = await import("../api/src/front-office/export/sections.ts");
const { MONEY_TABLES, MONEY_LEFT_OUT, CLIENT_MONEY_MODULE, clientMoneySections } = await import("../api/src/client-money/export/sections.ts");
const { CASE_TABLES, CASE_LEFT_OUT, CASE_FIRM_MODULE, caseFirmSections } = await import("../api/src/case-export/firm-sections.ts");
type Spec = readonly [string, string, string, ...unknown[]];

// ---- The all-schema list (no database) ----
const firmTables = readdirSync(SCHEMA).filter((f) => f.endsWith(".prisma")).sort().flatMap((f) =>
  [...readFileSync(join(SCHEMA, f), "utf8").matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].filter((m) => /^\s+firmId\s/m.test(m[2])).map((m) => ({ model: m[1], file: f })));
const MODULES: [string, readonly Spec[]][] = [["platform", PLATFORM_TABLES], [FRONT_OFFICE_MODULE, FO_TABLES], [CLIENT_MONEY_MODULE, MONEY_TABLES],
  [CASE_FIRM_MODULE, [...CASE_TABLES.cases, ...CASE_TABLES.forms, ...CASE_TABLES.documents]]];
const LEFT_OUT: Record<string, string> = { ...PLATFORM_LEFT_OUT, ...FO_LEFT_OUT, ...MONEY_LEFT_OUT, ...CASE_LEFT_OUT };

/** Each firm table's place: `<module>/<section>.csv` or `left out: <reason>`; and what does not fit. */
function placeAll(modules: [string, readonly Spec[]][], leftOut: Record<string, string>) {
  const where = new Map<string, string[]>();
  for (const [mod, specs] of modules) for (const t of specs) where.set(t[2], [...(where.get(t[2]) ?? []), `${mod}/${t[0]}.csv`]);
  const lines = firmTables.map(({ model, file }) => `${model} (${file}): ${where.get(model)?.join(", ") ?? (leftOut[model]?.trim() ? `left out: ${leftOut[model]}` : "NOT PLACED")}`);
  return {
    lines,
    unplaced: firmTables.filter(({ model }) => !where.has(model) && !leftOut[model]?.trim()).map((t) => t.model),
    both: Object.keys(leftOut).filter((m) => where.has(m)),
    twice: [...where].filter(([, at]) => at.length > 1).map(([m]) => m),
    notFirm: Object.keys(leftOut).filter((m) => !firmTables.some((t) => t.model === m)),
  };
}
const all = placeAll(MODULES, LEFT_OUT);
console.log(`The firm tables (${firmTables.length}) and where each is in the firm's full data download:`);
for (const l of all.lines) console.log(`  ${l}`);
ok(`PF-11x-p2 pass: every firm table (${firmTables.length}, every schema file) is exported or left out with its reason`, all.unplaced.length === 0 && firmTables.length > 150, all.unplaced);
ok("PF-11x-p2 fail: no table is both exported and left out, or exported by two sections", all.both.length === 0 && all.twice.length === 0, { both: all.both, twice: all.twice });
ok("PF-11x-p2 fail: every left-out name is a real firm table", all.notFirm.length === 0, all.notFirm);
const cut = placeAll(MODULES.map(([m, s]) => [m, m === "platform" ? s.filter((t) => t[2] !== "PlatTask") : s]), LEFT_OUT);
ok("PF-11x-p2 fail (the check's own mutation): with PlatTask taken out of the platform's tables, the check names it unplaced", cut.unplaced.join() === "PlatTask", cut.unplaced);
const blank = placeAll(MODULES, { ...LEFT_OUT, ModuleEvent: " " });
ok("PF-11x-p2 fail: a left-out table with an empty reason is unplaced", blank.unplaced.includes("ModuleEvent"), blank.unplaced);

// ---- The scratch database ----
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });

const { Db, ROOT, VAR, WORKSPACE_KEY } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PgFirmExport } = await import("../api/src/platform/firm-export/registry.ts");
const { buildPackage } = await import("../api/src/platform/firm-export/package.ts");
const { readDiskFile, DISK_KEY } = await import("../api/src/platform/firm-export/disk-file.ts");

const db = new Db();
try {
  await seedSampleFirms(new (await import("@prisma/client")).PrismaClient({ adapter: new (await import("@prisma/adapter-pg")).PrismaPg({ connectionString: urlOf(DB) }) }));
  const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM_B = sql(`select id from platform_firm where key = 'sample-solo'`);
  for (const f of [FIRM_A, FIRM_B]) sql(`insert into fo_sales_setup (firm_id) values ('${f}') on conflict do nothing`);
  const uuid = () => crypto.randomUUID(), W = uuid();
  const sha = (b: string) => createHash("sha256").update(b).digest("hex");
  // A marker in two of the platform's new tables for each firm.
  for (const [f, m] of [[FIRM_A, "MarkA"], [FIRM_B, "PlantedB"]]) {
    seed("demo mark", `insert into platform_firm_demo (firm_id, reason, set_by, set_at) values ('${f}', '${m} demo', 'ourstaff:${uuid()}', now()) on conflict (firm_id) do update set reason = excluded.reason`);
    seed("address link", `insert into msg_address_link (id, firm_id, address, record_kind, record_id, created_by) values (gen_random_uuid(), '${f}', '${m.toLowerCase()}@example.test', 'person', gen_random_uuid(), 'seed:pf11xp2')`);
  }
  /** A disk file of `firm`'s case: its bytes under the workspace (`cases/<case>/<dir>/<id>.pdf`); returns its row's facts. */
  const file = (caseId: string, dir: string, id: string, body: string) => { const rel = join("cases", caseId, dir, `${id}.pdf`); mkdirSync(join(VAR(WORKSPACE_KEY), "cases", caseId, dir), { recursive: true }); writeFileSync(join(VAR(WORKSPACE_KEY), rel), body); return { rel, sha: sha(body) }; };
  const scan = (firm: string, caseId: string, id: string, rel: string, s: string) => seed("scan", `insert into signed_scan (id, workspace_id, case_id, item_id, file_name, media_type, size_bytes, sha256, path, uploaded_by, firm_id) values ('${id}', '${W}', '${caseId}', gen_random_uuid(), 'scan.pdf', 'application/pdf', 10, '${s}', '${rel}', 'seed', '${firm}')`);
  const CA = uuid(), CB = uuid(), COMB = uuid();
  // The two cases (the form and copy triggers hold a row to its case's firm, replica role or not).
  seed("combination", `insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${COMB}', '${W}', gen_random_uuid(), 'pf11xp2.sample', 'Study permit (Sample)', '[]', 'seed:pf11xp2')`);
  for (const [firm, fk, c, n] of [[FIRM_A, "sample-firm", CA, 1], [FIRM_B, "sample-solo", CB, 2]] as const) {
    const client = uuid(), person = sql(`insert into fo_person (firm_id, given_names, family_name, created_by, updated_at) values ('${firm}', 'P${n}', 'Sample', 'seed:pf11xp2', now()) returning id`).split("\n")[0];
    seed("client", `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${client}', '${W}', '${fk}', '${firm}', ${n}, 'Client ${n}', 'PERSON', '${person}', 'seed:pf11xp2')`);
    seed("case", `insert into runtime_case (id, workspace_id, combination_id, case_number, reference, client_actor_id, created_by, firm_key, firm_id, client_id) values ('${c}', '${W}', '${COMB}', 'C-2026-0000${n}', 'ref ${n}', 'user-P', 'seed:pf11xp2', '${fk}', '${firm}', '${client}')`);
  }
  const good = uuid(), stale = uuid(), away = uuid(), outside = uuid(), bScan = uuid(), rcpt = uuid(), form = uuid(), vcopy = uuid(), vstray = uuid();
  { const f = file(CA, "signed-scans", good, "%PDF scan A"); scan(FIRM_A, CA, good, f.rel, f.sha); }
  { const f = file(CA, "signed-scans", stale, "%PDF scan A, changed later"); scan(FIRM_A, CA, stale, f.rel, sha("%PDF the bytes first stored")); }
  { const f = file(CB, "signed-scans", away, "%PDF another case's scan"); scan(FIRM_A, CA, away, f.rel, f.sha); }     // a path in another case's folder
  { writeFileSync(join(tmpdir(), `pf11xp2-${outside}.pdf`), "%PDF outside"); scan(FIRM_A, CA, outside, join("cases", CA, "..", "..", "..", "..", "..", relative("/", tmpdir()), `pf11xp2-${outside}.pdf`), sha("%PDF outside")); }
  { const f = file(CB, "signed-scans", bScan, "%PDF PlantedB scan"); scan(FIRM_B, CB, bScan, f.rel, f.sha); }
  { const f = file(CA, "fee-receipts", rcpt, "%PDF receipt A"); seed("receipt", `insert into fee_receipt_file (id, workspace_id, case_id, filing_id, file_name, media_type, size_bytes, sha256, path, uploaded_by, firm_id) values ('${rcpt}', '${W}', '${CA}', gen_random_uuid(), 'r.pdf', 'application/pdf', 10, '${f.sha}', '${f.rel}', 'seed', '${FIRM_A}')`); }
  { const out = join(VAR("demo"), "outputs"); mkdirSync(out, { recursive: true }); writeFileSync(join(out, `${form}.pdf`), "%PDF form A"); const vdir = join(VAR("demo"), "cases", CA, "validated"), vdirB = join(VAR("demo"), "cases", CB, "validated"); mkdirSync(vdir, { recursive: true }); mkdirSync(vdirB, { recursive: true });
    writeFileSync(join(vdir, `${vcopy}.pdf`), "%PDF validated A"); writeFileSync(join(vdirB, `${vstray}.pdf`), "%PDF another case's copy");
    seed("form", `insert into form_instance (id, workspace_id, case_id, subject_id, form_number, config_release_id, snapshot_id, status, path, sha256, created_by, firm_id) values ('${form}', '${W}', '${CA}', gen_random_uuid(), 'IMM-A', gen_random_uuid(), gen_random_uuid(), 'GENERATED', '${relative(ROOT, join(out, `${form}.pdf`))}', '${sha("%PDF form A")}', 'seed', '${FIRM_A}')`);
    seed("validated copy", `insert into validated_copy (id, workspace_id, form_instance_id, path, sha256, facts_hash, read_back, read_by, firm_id) values ('${vcopy}', '${W}', '${form}', '${relative(ROOT, join(vdir, `${vcopy}.pdf`))}', '${sha("%PDF validated A")}', repeat('e', 64), '{}', 'seed', '${FIRM_A}')`);
    seed("stray copy", `insert into validated_copy (id, workspace_id, form_instance_id, path, sha256, facts_hash, read_back, read_by, firm_id) values ('${vstray}', '${W}', '${form}', '${relative(ROOT, join(vdirB, `${vstray}.pdf`))}', '${sha("%PDF another case's copy")}', repeat('e', 64), '{}', 'seed', '${FIRM_A}')`); }
  // Review I1: a link email's stand-in copy holds the live link token and the one-time code: never in the zip.
  const TOKEN = "Tk".repeat(21) + "x", CODE = "493817";
  seed("link message", `insert into demo_message (id, firm_id, workspace_id, link_id, address, kind, subject, body, created_at, expires_at) values (gen_random_uuid(), '${FIRM_A}', '${W}', gen_random_uuid(), 'a@example.test', 'link', 'Your link', 'Open your link: /link#t=${TOKEN} Your code is ${CODE}', now(), now() + interval '7 days')`);

  const port = new PgFirmExport(db);
  port.register("platform", platformSections); port.register(FRONT_OFFICE_MODULE, frontOfficeSections); port.register(CLIENT_MONEY_MODULE, clientMoneySections); port.register(CASE_FIRM_MODULE, caseFirmSections);
  const files = new Map<string, Uint8Array>();
  const zipOf = async (firm: string) => {
    const pkg = await buildPackage({ title: "t", madeAt: new Date(), modules: await port.collect(firm), cap: 50_000_000,
      file: async (k, s) => { if (k.startsWith(DISK_KEY)) { const b = await readDiskFile(k, s); if (b) files.set(k, b); return b; } return new TextEncoder().encode("%PDF stored"); } });
    const zip = new PizZip(pkg.bytes);
    return { pkg, names: Object.keys(zip.files), text: (n: string) => zip.file(n)?.asText() ?? "", all: Object.values(zip.files).filter((f) => !f.dir).map((f) => `${f.name}\n${f.asText()}`).join("\n") };
  };
  const A = await zipOf(FIRM_A);
  const want = MODULES.flatMap(([m, specs]) => specs.map((t) => `${m}/${t[0]}.csv`));
  ok(`PF-11x-p2 pass: firm A's zip has the CSV of every exported table (${want.length}), read through the app's PgFirmExport`, want.every((n) => A.names.includes(n)), want.filter((n) => !A.names.includes(n)));
  ok("PF-11x-p2 pass: firm A's own rows of the new tables are in its zip", A.text("platform/demo-firm.csv").includes("MarkA demo") && A.text("platform/address-links.csv").includes("marka@example.test"));
  ok("PF-11x-p2 fail: firm B's rows of the new tables, and its scan, never reach firm A's zip", !A.all.includes("PlantedB") && !A.all.toLowerCase().includes("plantedb@") && !A.names.some((n) => n.includes(bScan)), A.names.filter((n) => A.text(n).includes("PlantedB")));
  ok("PF-11x-p2 pass: firm A's signed scan, fee receipt, filled form and validated copy are in the zip with their bytes",
    A.text(`case-side/files/signed-scan-${good}.pdf`) === "%PDF scan A" && A.text(`case-side/files/fee-receipt-${rcpt}.pdf`) === "%PDF receipt A" && A.text(`case-side/files/form-${form}.pdf`) === "%PDF form A" && A.text(`case-side/files/validated-form-${vcopy}.pdf`) === "%PDF validated A",
    A.names.filter((n) => n.includes("/files/")));
  ok("PF-11x-p2 fail: a scan whose bytes no longer match its sha256 is not in the zip and is named missing in the README", !A.names.includes(`case-side/files/signed-scan-${stale}.pdf`) && A.pkg.missing.some((m) => m.name === `signed-scan-${stale}.pdf`) && A.text("README.txt").includes(`signed-scan-${stale}.pdf: listed, but missing`));
  ok("PF-11x-p2 fail: a scan whose path is in another case's folder, or leaves the working files, is never read", !A.names.some((n) => n.includes(away) || n.includes(outside)) && ![...files.keys()].some((k) => k.includes(outside) || k.includes(CB)));
  ok("PF-11x-p2 fail: the disk reader refuses a file outside the working files even with its right sha256", await readDiskFile(`${DISK_KEY}${join(tmpdir(), `pf11xp2-${outside}.pdf`)}`, sha("%PDF outside")) === null && (await readDiskFile(`${DISK_KEY}${join(VAR(WORKSPACE_KEY), "cases", CA, "signed-scans", `${good}.pdf`)}`, sha("%PDF scan A")))?.byteLength === 11);
  ok("PF-11x-p2 fail (review I1): a link email's live token and one-time code are never in the zip", !A.all.includes(TOKEN) && !A.all.includes(CODE) && !A.names.some((n) => n.includes("link-messages")));
  ok("PF-11x-p2 fail (review N1): a validated copy whose path is in another case's folder is never read", !A.names.some((n) => n.includes(vstray)) && ![...files.keys()].some((k) => k.includes(vstray)));
  ok("PF-11x-p2 fail: a server path is never written into the zip", !A.all.includes(VAR_DIR) && !A.all.includes(DISK_KEY));
  const B = await zipOf(FIRM_B);
  ok("PF-11x-p2 pass: firm B's zip holds its own scan and marker, never firm A's", B.text(`case-side/files/signed-scan-${bScan}.pdf`) === "%PDF PlantedB scan" && B.text("platform/demo-firm.csv").includes("PlantedB demo") && !B.all.includes("MarkA") && !B.names.some((n) => n.includes(good)));
} finally {
  await db.$disconnect().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
  rmSync(VAR_DIR, { recursive: true, force: true });
  for (const f of readdirSync(tmpdir()).filter((x) => /^pf11xp2-.*\.pdf$/.test(x))) rmSync(join(tmpdir(), f), { force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
