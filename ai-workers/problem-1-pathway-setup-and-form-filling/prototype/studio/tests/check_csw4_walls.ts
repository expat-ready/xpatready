// CS-W4 part 1 (Release 1 row R1.3 Walls between firms; BACKLOG row CS-W4; contract v0.1 §8 step 7; MVP checklist C2;
// Lead 32, 6 Dec, on #5094's challenge): the case side's walls, proven. Every named test has a pass and a fail.
//   1. the list: the tables 20261206094900_shared__csw4_case_walls forces are case tables with firm_id that no file on
//      CS-W3's ALLOW list (tests/check_csw3_firm_scope.ts) queries by model or raw SQL; a relation read (include, select)
//      from an ALLOW file is allowed only on the named list RELATION_READERS, each in a run that sets its firm; every other case-side firm table is
//      still on the gate's allow file (FIRM_ID_ELSEWHERE, tests/lib/walls-classes.ts), each with its reason. A forced table
//      that an ALLOW file starts to read fails here (planted probe).
//   2. the walls, twice, each time on a fresh scratch database built from every migration: one row of firm A and one of
//      firm B on every forced table (written as the owner); then as xr_app (the API's role): with no firm, nothing is read
//      and nothing can be written; as firm A, only A's row is read, B's row is never read by id or by firm, never updated,
//      moved or deleted, and a row naming B is refused (42501, the wall and its first gate); the same for firm B against A;
//      the owner then finds B's and A's rows untouched. A table with its wall taken off fails the probe (planted). The
//      tables' older trigger functions (run as the wall reader) cannot be attached by the app to a table of its own, and
//      CS-W2's firm functions still run as the caller (breaker M1).
// No server, no browser, no model call (US$0). Every value is Sample. The scratch databases are dropped at the end.
//   tsx studio/tests/check_csw4_walls.ts
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
/** CS-W4's walls migrations: part 1's 23 tables, part 2's 21 (CS-W4-pl, Lead 43 on #5094), part 3a's 4, part 3c's form_instance,
 *  part 3b's 4 (runtime_case, case_client, case_party_index, pack_work_pin; Lead 56), part party's 1 (QA-933, after CS-W3-r1). */
const WALLS = ["20261206094900_shared__csw4_case_walls", "20261207100000_shared__csw4_case_walls_2", "20261207181100_shared__csw4_case_walls_3", "20261207120000_shared__csw4_form_instance_wall", "20261207223000_shared__csw4_case_walls_4", "20261209150000_shared__csw4_party_wall"];
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sqlIn = (db: string, q: string, user?: string) => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const errIn = (db: string, q: string, user?: string) => { try { sqlIn(db, q, user); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 800)}` : ""}`); };
const read = (f: string) => readFileSync(join(STUDIO, f), "utf8");
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [FA, FB] = [u(4401), u(4402)];

// ------------------------------------------------------------------------------------------------------- 1. the list
/** The tables a migration's walls loop forces (inside `DO $walls$`), or its no-firm guard counts (inside `DO $nullfirm$`). */
const listIn = (w: string, block: string) => [...((read(`prisma/migrations/${w}/migration.sql`).split(`DO $${block}$`)[1] ?? "").split("FOREACH t IN ARRAY ARRAY[")[1] ?? "").split("]")[0].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const WALLED = WALLS.map((w) => listIn(w, "walls"));
/** The tables the migrations force. */
const FORCED = WALLED.flat();
/** The gate's allow file: FIRM_ID_ELSEWHERE (tests/lib/walls-classes.ts since IR-8), its keys. */
const pf12 = read("tests/check_pf12_walls.ts");
/** PF-12's allow-list of firm-fill functions that stay SECURITY INVOKER (tests/check_pf12_walls.ts FIRM_FILL_INVOKER), its keys. */
const FILL_INVOKER = [...pf12.slice(pf12.indexOf("const FIRM_FILL_INVOKER"), pf12.indexOf("const OWN_DEFINER")).matchAll(/(?:^|[{,])\s*(\w+): "/gm)].map((m) => m[1]);
const classes = read("tests/lib/walls-classes.ts");   // IR-8 moved the list there (BR-3)
const ELSEWHERE = [...classes.slice(classes.indexOf("const FIRM_ID_ELSEWHERE"), classes.indexOf("const elsewhere")).matchAll(/(?:^|[{,])\s*(\w+): "/gm)].map((m) => m[1]);
/** CS-W3's ALLOW list: the case-side files not yet proven to run with the firm set. */
const csw3 = read("tests/check_csw3_firm_scope.ts");
const ALLOW = csw3.split("const ALLOW = `")[1].split("`")[0].split(/\s+/).filter(Boolean).map((f) => `api/src/${f}.ts`);
/** Prisma's model for each table (@@map, else the model's own name). */
function models(): Map<string, string> {
  const m = new Map<string, string>(), dir = join(STUDIO, "prisma", "schema");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".prisma")))
    for (const b of readFileSync(join(dir, f), "utf8").matchAll(/model (\w+) \{([\s\S]*?)\n\}/g)) m.set(/@@map\("(\w+)"\)/.exec(b[2])?.[1] ?? b[1], b[1]);
  return m;
}
/** Does this file's text query the table: its Prisma model (`.caseMilestone.`) or raw SQL naming it? */
const queries = (text: string, table: string, model?: string) => (model !== undefined && new RegExp(`\\.${model[0].toLowerCase()}${model.slice(1)}\\.`).test(text))
  // CS-W4 part 2: raw SQL counts where the table stands in a SQL position (from, join, into, update, table, references), so a
  // file that only says the word ("must verify before filing", `./filing.ts`) beside an advisory lock is not a reader.
  // A SQL position: after FROM, JOIN, INTO, UPDATE, TABLE, REFERENCES or USING (DELETE … USING), optionally ONLY and the
  // public. schema (review Nit 1). A comma join is not matched (", name" is common in prose
  // and lists); round 1's reviewer compared every raw-SQL file and found no table read only that way today.
  || (new RegExp(`\\b(from|join|into|update|table|references|using)\\s+(only\\s+)?("?public"?\\.)?"?${table}\\b"?`, "i").test(text) && /\$(queryRaw|executeRaw)/.test(text));
/** Prisma relation fields whose type is a forced table's model (`milestones CaseMilestone[]`): an `include` or `select`
 *  of one reads the forced table without naming its model (review r1 Important 2). */
function relationFields(map: Map<string, string>, tables: string[] = FORCED): Set<string> {
  const forcedModels = new Set(tables.map((t) => map.get(t)).filter(Boolean) as string[]), out = new Set<string>(), dir = join(STUDIO, "prisma", "schema");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".prisma")))
    for (const b of readFileSync(join(dir, f), "utf8").matchAll(/model \w+ \{([\s\S]*?)\n\}/g))
      for (const l of b[1].matchAll(/^\s+(\w+)\s+(\w+)(\[\])?\??\s/gm)) if (forcedModels.has(l[2])) out.add(l[1]);
  return out;
}
/** ALLOW files that name a forced table's relation field as `field: true` or `field: {`, each named with why it is safe.
 *  Any other such hit fails the list check: a new relation read from an ALLOW file must be proven or its table unwalled. */
const RELATION_READERS: Record<string, { fields: string[]; why: string }> = {};   // CS-W4 part 3b: ALLOW is empty (form-library's "records" entry left with it)
function relationHits(files: (readonly [string, string])[], fields: Set<string>) {
  const hits: Record<string, string[]> = {};
  for (const [f, x] of files) { const h = [...fields].filter((n) => new RegExp(`\\b${n}\\s*:\\s*(true|\\{)`).test(x)).sort(); if (h.length) hits[f.slice(8, -3)] = h; }
  return hits;
}
/** CS-W4 part 3b (Lead 56): case-side files on no CS-W3 list that name a forced table's relation field as `field: true` or
 *  `field: {` (a Prisma include, select or _count), each named with why it is safe. structure.ts and lifecycle.ts counted
 *  Combination.cases by _count, which neither census matched; behind the walls it read 0 for a configuration person. */
const RELATION_ELSEWHERE: Record<string, { fields: string[]; why: string }> = {
  "sample-cases": { fields: ["cases"], why: "not a Prisma read: the ternary `d.cases : {}`" },
};
/** CS-W3's PROVEN and SETS_FIRM files (the keys of the two lists). */
const csw3Keys = (name: string) => { const at = csw3.indexOf(`const ${name}`); return [...csw3.slice(at, csw3.indexOf("};", at)).matchAll(/(?:^|[{,])\s*"?([\w/-]+)"?: "/gm)].map((m) => `api/src/${m[1]}.ts`); };
const SCOPED = [...csw3Keys("PROVEN"), ...csw3Keys("SETS_FIRM")];
/** Case-side helpers on no CS-W3 list that query a forced table, each with its only callers (all PROVEN or SETS_FIRM;
 *  fresh review Important 1; each caller must itself be PROVEN or SETS_FIRM). A new reader outside the lists fails the list check until it is proven or named here. */
const HELPERS: Record<string, { callers: string[] }> = {
  "case-deadlines/milestones": { callers: ["case-stages", "case-deadlines/reminders", "features/case-at-risk", "features/case-milestones", "features/case-status-expiry"] },   // SA1B-KEYDATES: isoDay, a scoped caller
};
/** Every case-side file in api/src (not platform/ or front-office/, PF-12's) with its text. */
const caseSide = () => execFileSync("git", ["-C", STUDIO, "ls-files", "api/src"], { encoding: "utf8" }).split("\n")
  .filter((f) => f.endsWith(".ts") && !f.startsWith("api/src/platform/") && !f.startsWith("api/src/front-office/")).map((f) => [f, read(f)] as const);
function theList() {
  const map = models(), allowText = ALLOW.map((f) => [f, read(f)] as const);
  const readers = (t: string, files = allowText) => files.filter(([, x]) => queries(x, t, map.get(t))).map(([f]) => f.slice(8, -3));
  const offending = FORCED.map((t) => [t, readers(t)] as const).filter(([, r]) => r.length);
  ok(`CS-W4 list pass: the migration forces ${FORCED.length} case tables, none read or written by a file on CS-W3's ALLOW list (${ALLOW.length} files)`, FORCED.length === 54 && new Set(FORCED).size === 54 && offending.length === 0, offending);
  const overlap = FORCED.filter((t) => ELSEWHERE.includes(t));
  ok("CS-W4 list pass: no forced table is still on the gate's allow file (FIRM_ID_ELSEWHERE, tests/lib/walls-classes.ts; party left it with part party), and the allow file keeps the other case-side tables", overlap.length === 0 && !ELSEWHERE.includes("party") && ELSEWHERE.includes("case_client_counter"), overlap);
  // Not on ALLOW's account: the trail, the bus, a firm_key-only table, and the two link tables person-link.ts still reads
  // with no firm set (their entries say so). NEXT: tables no ALLOW file reads any more, to wall in a later CS-W4 part
  // (person_link since #5284, row CS-W4-pl; review_finding and case_team_member since CS-W3 part 4 clients and access,
  // asked on #5286; and the 16 below since CS-W3 part 4 export and Studio, merged into #5286 on 6 Dec). A table that
  // newly loses its last ALLOW reader still fails here.
  // CS-W4 part 2 walled the 19 (20261207100000_shared__csw4_case_walls_2). party: its last ALLOW reader was only a word
  // match (search/party-search reads case_party_index and runtime_case); kept for the Lead's next part (asked on part 2's PR).
  // The four CS-W2 part evidence tables (#5488), firm tables since that part, which no ALLOW file reads: Lead 40 on #5429,
  // CS-W4's sweep forces their walls; not in part 2's migration (asked on part 2's PR).
  // CS-W4 part 3a (QA-897) walled the four evidence tables (20261207181100_shared__csw4_case_walls_3, after part 3c). party waits on
  // BACKLOG row CS-W3-r1 (a person on two firms' cases keeps no firm after CS-W2 cases 3b; walled, it would vanish).
  // CS-W4 part 3b (Lead 56) walled runtime_case, case_client, case_party_index and pack_work_pin (20261207223000_shared__csw4_case_walls_4):
  // CS-W3's ALLOW list is empty (party-search PROVEN; form-library and where-used count through config_case_counts()).
  // Part party (QA-933) walled party after CS-W3-r1's repair (20261209150000_shared__csw4_party_wall): NEXT is empty.
  const NEXT: string[] = [];
  const stillAllowed = ELSEWHERE.filter((t) => !["audit_event", "module_event", "case_client_counter", ...NEXT].includes(t)).filter((t) => readers(t).length === 0);
  ok("CS-W4 list pass: each case table left on the allow file is still read or written by an ALLOW file (when the last one moves, it is walled next)", stillAllowed.length === 0, stillAllowed);
  const planted = [["api/src/zz-planted.ts", "export const x = (db: any) => db.signStep.findMany({});"] as const, ...allowText];
  ok("CS-W4 list fail: an ALLOW file that starts to read a forced table (sign_step, planted) is named", readers("sign_step", planted).includes("zz-planted"));
  // Fresh review Important 1: every case-side reader of a forced table is PROVEN, SETS_FIRM or a named helper whose only
  // callers are those (an import of the helper from any other file fails).
  const files = caseSide(), helperPaths = Object.keys(HELPERS).map((h) => `api/src/${h}.ts`);
  const outside = (all: (readonly [string, string])[]) => FORCED.flatMap((t) => readers(t, all).map((f) => `${t}: ${f}`))
    .filter((x) => { const f = `api/src/${x.split(": ")[1]}.ts`; return !SCOPED.includes(f) && !helperPaths.includes(f); });
  const badCallers = Object.entries(HELPERS).flatMap(([h, { callers }]) => files
    .filter(([f, x]) => f !== `api/src/${h}.ts` && x.includes(`/${h.split("/").pop()}`) && new RegExp(`from "[^"]*/${h.split("/").pop()}(\\.ts)?"`).test(x))
    .map(([f]) => f.slice(8, -3)).filter((f) => !callers.includes(f) || !SCOPED.includes(`api/src/${f}.ts`)).map((f) => `${h} imported by ${f}`));
  const unlisted = outside(files);
  ok(`CS-W4 list pass (fresh review Important 1): every case-side file that queries a forced table is on CS-W3's PROVEN or SETS_FIRM list (${SCOPED.length} files) or a named helper called only from them`,
    unlisted.length === 0 && badCallers.length === 0 && SCOPED.length > 40, { unlisted, badCallers, scoped: SCOPED.length });
  const plantedOut = outside([...files, ["api/src/zz-planted-job.ts", "export const x = (db: any) => db.caseMilestone.findMany({});"] as const]);
  ok("CS-W4 list fail (fresh review Important 1): an unlisted case-side file reading case_milestone (planted) is named", plantedOut.includes("case_milestone: zz-planted-job"), plantedOut);
  const fields = relationFields(map), hits = relationHits(allowText, fields);
  const want = Object.fromEntries(Object.entries(RELATION_READERS).map(([f, r]) => [f, [...r.fields].sort()]));
  ok("CS-W4 list pass (review r1 Important 2): the only ALLOW files that read a forced table through a relation (include or select) are the named ones, each in a run that sets its firm (or not a Prisma read at all)",
    JSON.stringify(hits) === JSON.stringify(Object.fromEntries(Object.keys(hits).sort().map((k) => [k, want[k]]))) && Object.keys(hits).sort().join() === Object.keys(want).sort().join(), { hits, want });
  const unscoped = files.filter(([f]) => !SCOPED.includes(f) && !helperPaths.includes(f)), fields3b = relationFields(map, WALLED[4]), elseHits = relationHits(unscoped, fields3b);
  const wantElse = Object.fromEntries(Object.entries(RELATION_ELSEWHERE).map(([f, r]) => [f, [...r.fields].sort()]));
  ok("CS-W4 list pass (part 3b, Lead 56): no case-side file outside CS-W3's PROVEN and SETS_FIRM lists reads part 3b's four tables through a relation (include, select or _count), but the named non-reads",
    JSON.stringify(Object.fromEntries(Object.keys(elseHits).sort().map((k) => [k, elseHits[k]]))) === JSON.stringify(Object.fromEntries(Object.keys(wantElse).sort().map((k) => [k, wantElse[k]]))), { elseHits, wantElse });
  const plantedCount = relationHits([...unscoped, ["api/src/zz-planted-count.ts", "export const x = (db: any) => db.combination.findMany({ select: { _count: { select: { cases: true } } } });"] as const], fields3b);
  ok("CS-W4 list fail (part 3b, Lead 56): a configuration file counting Combination.cases by _count (planted, structure.ts's old read) is named", JSON.stringify(plantedCount["zz-planted-count"]) === JSON.stringify(["cases"]), plantedCount);
  // CS-W4 part 3b (fresh review Important 1): the command-line tools (tools/*.ts) run with no firm too, and neither census
  // scanned them. A tool that queries a forced table must set its firm (withFirm); today the three that read the Sample case,
  // and IR-2b's ir2b-recompute-validated-hashes (reads the Sample case in its firm).
  const toolFiles = execFileSync("git", ["-C", STUDIO, "ls-files", "tools"], { encoding: "utf8" }).split("\n").filter((f) => f.endsWith(".ts")).map((f) => [f, read(f)] as const);
  const toolReaders = (all: (readonly [string, string])[]) => all.filter(([, x]) => FORCED.some((t) => queries(x, t, map.get(t))));
  // Pre-existing, named and asked of the Lead on part 3b's PR: csd1-move-documents (CS-D1 part 1's one-off move of every
  // firm's stored documents into FilesPort) reads case_document, walled by part 2, with no firm: behind that wall it finds
  // no row. Not one of part 3b's four tables; its fix (per firm, or a declared bypass use) is the Lead's call.
  const TOOLS_PRE_EXISTING = ["tools/csd1-move-documents.ts"];
  const unsetTools = toolReaders(toolFiles).filter(([f, x]) => !/\bwithFirm\(/.test(x) && !TOOLS_PRE_EXISTING.includes(f)).map(([f]) => f);
  ok("CS-W4 list pass (part 3b, fresh review Important 1): every command-line tool that queries a forced table sets its firm (withFirm): the three Sample-case tools and IR-2b's hash tool; one pre-existing named (csd1-move-documents, part 2's case_document)",
    unsetTools.length === 0 && toolReaders(toolFiles).map(([f]) => f).sort().join() === "tools/csd1-move-documents.ts,tools/finished-story-paper-copy.ts,tools/ir2b-recompute-validated-hashes.ts,tools/record-validated-samples.ts,tools/xfa-writer-trial.ts", { unsetTools, readers: toolReaders(toolFiles).map(([f]) => f) });
  const plantedTool = toolReaders([["tools/zz-planted.ts", "const c = await db.case.findFirst({});"] as const]).filter(([, x]) => !/\bwithFirm\(/.test(x)).map(([f]) => f);
  ok("CS-W4 list fail (part 3b): a tool reading runtime_case with no withFirm (planted) is named", plantedTool.join() === "tools/zz-planted.ts", plantedTool);
  const plantedRel = relationHits([["api/src/zz-planted.ts", "export const x = (db: any) => db.filing.findMany({ include: { signSteps: true } });"] as const], fields);
  ok("CS-W4 list fail (review r1 Important 2): an ALLOW file that includes a forced table's relation (filing's signSteps, planted) is named", JSON.stringify(plantedRel) === JSON.stringify({ "zz-planted": ["signSteps"] }), plantedRel);
}

// ---------------------------------------------------------------------------------------------- 2. the walls, twice
type Col = { name: string; type: string; udt: string; nullable: boolean; dflt: string | null; generated: boolean };
function columns(db: string, t: string): Col[] {
  return JSON.parse(sqlIn(db, `select coalesce(json_agg(json_build_object('name', column_name, 'type', data_type, 'udt', udt_name, 'nullable', is_nullable = 'YES', 'dflt', column_default,
    'generated', is_generated = 'ALWAYS' or is_identity = 'YES') order by ordinal_position), '[]') from information_schema.columns where table_schema = 'public' and table_name = '${t}'`)) as Col[];
}
/** A Sample value for a required column, by its type (keys and triggers are off while the owner seeds). */
function sample(c: Col, n: number): string {
  if (c.type === "ARRAY") return "'{}'";
  if (c.type === "USER-DEFINED") return `(enum_range(null::"${c.udt}"))[1]`;
  if (c.udt === "uuid") return `'${u(900000 + n)}'`;
  if (/^(int|numeric|float)/.test(c.udt)) return "1";
  if (c.udt === "bool") return "false";
  if (/^(timestamp|date)/.test(c.udt)) return "now()";
  if (c.udt === "time") return "'09:00'";
  if (/^json/.test(c.udt)) return "'{}'";
  if (c.udt === "bytea") return "'\\x00'";
  return `'csw4-${n}'`;
}
function seed(db: string) {
  let n = 0;
  const failed: string[] = [];
  for (const t of FORCED) {
    const cols = columns(db, t).filter((c) => !c.generated);
    for (const firm of [FA, FB]) {
      const pick = cols.filter((c) => c.name === "firm_id" || c.name === "id" || (!c.nullable && c.dflt === null));
      const vals = pick.map((c) => c.name === "firm_id" ? `'${firm}'` : c.name === "firm_key" ? `'${firm === FA ? "csw4-a" : "csw4-b"}'` : sample(c, ++n));
      // Triggers and keys off, the table's checks set aside and put back NOT VALID (the Sample values are not the rules' words).
      const checks = sqlIn(db, `select coalesce(string_agg(format('alter table %I add constraint %I %s not valid;', '${t}', conname, pg_get_constraintdef(oid)), ' '), '') from pg_constraint where conrelid = '${t}'::regclass and contype = 'c'`);
      const drops = sqlIn(db, `select coalesce(string_agg(format('alter table %I drop constraint %I;', '${t}', conname), ' '), '') from pg_constraint where conrelid = '${t}'::regclass and contype = 'c'`);
      const e = errIn(db, `begin; alter table ${t} disable trigger user; set local session_replication_role = replica; ${drops} insert into ${t} (${pick.map((c) => `"${c.name}"`).join(", ")}) values (${vals.join(", ")}); ${checks} alter table ${t} enable trigger user; commit`);
      if (e) failed.push(`${t}: ${e.split("\n")[0]}`);
    }
  }
  return failed;
}
/** As xr_app, in one transaction with the firm set (or none): the last statement's answer, or the error. */
const asApp = (db: string, firm: string | null, q: string) => {
  const body = `begin; ${firm ? `select set_config('app.firm_id', '${firm}', true);` : ""} ${q}; commit;`;
  try { return { out: sqlIn(db, body, "xr_app").split("\n").pop() ?? "", err: "" }; } catch (e) { return { out: "", err: String((e as { stderr?: string }).stderr ?? e) }; }
};
const refusedByWall = (err: string) => /row-level security policy/.test(err);
function walls(db: string, round: number) {
  const failed = seed(db);
  ok(`CS-W4 round ${round} (setup): the owner wrote one row of firm A and one of firm B on each of the ${FORCED.length} forced tables`, failed.length === 0
    && FORCED.every((t) => sqlIn(db, `select count(*) filter (where firm_id = '${FA}') || '/' || count(*) filter (where firm_id = '${FB}') from ${t}`) === "1/1"), failed);
  const bad: Record<string, string[]> = { none: [], readOwn: [], readOther: [], update: [], move: [], delete: [], insert: [], noFirmWrite: [] };
  for (const t of FORCED) {
    // No firm set: nothing read, nothing written.
    if (asApp(db, null, `select count(*) from ${t}`).out !== "0") bad.none.push(t);
    const copy = (firm: string) => sqlIn(db, `select (to_jsonb(r) - 'id' || case when to_jsonb(r) ? 'id' then jsonb_build_object('id', '${u(990000)}') else '{}' end)::text from ${t} r where firm_id = '${firm}'`);
    const noFirm = asApp(db, null, `insert into ${t} select * from jsonb_populate_record(null::${t}, '${copy(FA).replace(/'/g, "''")}'::jsonb)`);
    if (!refusedByWall(noFirm.err)) bad.noFirmWrite.push(`${t}: ${noFirm.err.split("\n")[0] || "written"}`);
    for (const [me, other] of [[FA, FB], [FB, FA]]) {
      // Own row read (the pass: the wall is not just empty), the other firm's never read, by firm or by its id.
      if (asApp(db, me, `select count(*) || '/' || count(*) filter (where firm_id = '${me}') from ${t}`).out !== "1/1") bad.readOwn.push(`${t} as ${me.slice(-4)}`);
      const otherId = sqlIn(db, `select coalesce((select to_jsonb(r) ->> 'id' from ${t} r where firm_id = '${other}'), '')`);
      if (asApp(db, me, `select count(*) from ${t} where firm_id = '${other}'${otherId ? ` or (to_jsonb(${t}) ->> 'id') = '${otherId}'` : ""}`).out !== "0") bad.readOther.push(`${t} as ${me.slice(-4)}`);
      // The other firm's row: never updated or deleted (0 rows), its own row never moved to the other firm, a row naming it refused.
      if (asApp(db, me, `with x as (update ${t} set firm_id = firm_id where firm_id = '${other}' returning 1) select count(*) from x`).out !== "0") bad.update.push(`${t} as ${me.slice(-4)}`);
      if (asApp(db, me, `with x as (delete from ${t} where firm_id = '${other}' returning 1) select count(*) from x`).out !== "0") bad.delete.push(`${t} as ${me.slice(-4)}`);
      const moved = asApp(db, me, `update ${t} set firm_id = '${other}' where firm_id = '${me}'`);
      if (!refusedByWall(moved.err)) bad.move.push(`${t} as ${me.slice(-4)}: ${moved.err.split("\n")[0] || "moved"}`);
      const ins = asApp(db, me, `insert into ${t} select * from jsonb_populate_record(null::${t}, '${copy(other).replace(/'/g, "''")}'::jsonb)`);
      if (!refusedByWall(ins.err)) bad.insert.push(`${t} as ${me.slice(-4)}: ${ins.err.split("\n")[0] || "written"}`);
    }
  }
  ok(`CS-W4 round ${round} fail: as xr_app with no firm set, every forced table reads nothing`, bad.none.length === 0, bad.none);
  ok(`CS-W4 round ${round} fail: with no firm set, a row is refused on every forced table (42501)`, bad.noFirmWrite.length === 0, bad.noFirmWrite);
  ok(`CS-W4 round ${round} pass: as firm A, and as firm B, the app reads its own row on every forced table`, bad.readOwn.length === 0, bad.readOwn);
  ok(`CS-W4 round ${round} fail: neither firm reads the other's row on any forced table, by firm or by its id`, bad.readOther.length === 0, bad.readOther);
  ok(`CS-W4 round ${round} fail: neither firm updates the other's row on any forced table by a direct statement (0 rows; a cascade from an unwalled parent is not covered here, breaker run 4 m5)`, bad.update.length === 0, bad.update);
  ok(`CS-W4 round ${round} fail: neither firm deletes the other's row on any forced table (0 rows)`, bad.delete.length === 0, bad.delete);
  ok(`CS-W4 round ${round} fail: neither firm moves its own row to the other firm on any forced table (42501)`, bad.move.length === 0, bad.move);
  ok(`CS-W4 round ${round} fail: neither firm writes a row naming the other firm on any forced table (42501)`, bad.insert.length === 0, bad.insert);
  ok(`CS-W4 round ${round} pass: the owner finds both firms' rows untouched on every forced table`,
    FORCED.every((t) => sqlIn(db, `select count(*) filter (where firm_id = '${FA}') || '/' || count(*) filter (where firm_id = '${FB}') from ${t}`) === "1/1"));
  // The forced walls themselves, as PF-12's guard reads them.
  const shape = sqlIn(db, `select coalesce(string_agg(c.relname, ',' order by c.relname), '') from pg_class c where c.relname = any('{${FORCED.join(",")}}') and not (c.relrowsecurity and c.relforcerowsecurity
    and exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'pf12_firm' and pg_get_expr(p.polqual, p.polrelid) ~ 'platform_session_firm' and pg_get_expr(p.polwithcheck, p.polrelid) ~ 'platform_session_firm')
    and (select min(t.tgname) from pg_trigger t where t.tgrelid = c.oid and not t.tgisinternal) = '0_pf12_firm_first')`);
  ok(`CS-W4 round ${round} pass: each forced table has row-level security on and forced, the firm policy for reads and writes, and the first gate before any other trigger`, shape === "", shape);
  // Breaker M1: the older trigger functions run as the wall reader, so a firm must not attach one to its own temporary
  // table; CS-W2's firm functions run as the caller (case_firm_fill reads the table its arguments name, inside the walls).
  const bId = sqlIn(db, `select to_jsonb(r) ->> 'id' from filing_item r where firm_id = '${FB}'`);
  const attach = (fn: string) => asApp(db, FA, `create temp table p_csw4 (id uuid, firm_id uuid); create trigger t_csw4 before insert on p_csw4 for each row execute function public.${fn}('filing_item', 'id');
    insert into p_csw4 (id) values ('${bId}'); select coalesce(firm_id::text, 'none') from p_csw4`);
  const open = sqlIn(db, `select coalesce(string_agg(distinct p.proname, ',' order by p.proname), '') from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
    where not t.tgisinternal and c.relname = any('{${FORCED.join(",")}}') and p.proname <> 'platform_firm_first' and p.prosecdef and (has_function_privilege('xr_app', p.oid, 'EXECUTE') or has_function_privilege('xr_staff_bypass', p.oid, 'EXECUTE'))`);
  const tried = attach("case_firm_fill");
  const invoker = sqlIn(db, `select coalesce(string_agg(distinct p.proname, ',' order by p.proname), '') from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
    where not t.tgisinternal and c.relname = any('{${FORCED.join(",")}}') and p.proname = any('{${FILL_INVOKER.join(",")}}') and (p.prosecdef or p.proowner = 'xr_wall_reader'::regrole)`);
  // The list's size is pinned so each addition is a named change: 33 since RQ-04 (#6563) named case_client_kind_match.
  ok(`CS-W4 round ${round} fail (breaker M1): no reader-run trigger function of a forced table is runnable by xr_app or xr_staff_bypass; CS-W2's firm functions still run as the caller; and as firm A, case_firm_fill attached to a temporary table never reads firm B's row`,
    open === "" && FILL_INVOKER.length === 34 && invoker === "" && !tried.out.includes(FB) && !tried.err.includes(FB), { open, invoker, fills: FILL_INVOKER.length, tried });
  // CS-W4 part 2: CS-W2's match checks read the other row past the walls, so firm A cannot point its row at firm B's
  // through a single-column key (as the caller they read B's row as none, and the check passed).
  const bFiling = sqlIn(db, `select id from filing where firm_id = '${FB}'`), bLink = sqlIn(db, `select id from person_link where firm_id = '${FB}'`);
  const toFiling = asApp(db, FA, `update review_finding set filing_id = '${bFiling}' where firm_id = '${FA}'`);
  const toLink = asApp(db, FA, `update person_link set superseded_by_id = '${bLink}' where firm_id = '${FA}'`);
  const ownFiling = asApp(db, FA, `update review_finding r set filing_id = f.id from filing f where r.firm_id = '${FA}' and f.firm_id = '${FA}' and f.case_id = r.case_id`);
  ok(`CS-W4 round ${round} fail (part 2): as firm A, a finding naming firm B's filing and a link superseded by firm B's link are refused (case_review_firm_match, case_links_firm_match run as the reader); a finding naming its own case's filing is not`,
    /case_review_firm_match/.test(toFiling.err) && /case_links_firm_match/.test(toLink.err) && ownFiling.err === ""
    && sqlIn(db, `select count(*) from pg_proc where proname in ('case_links_firm_match', 'case_review_firm_match') and prosecdef and proowner = 'xr_wall_reader'::regrole and not has_function_privilege('xr_app', oid, 'EXECUTE')`) === "2",
    { toFiling: toFiling.err.split("\n")[0], toLink: toLink.err.split("\n")[0], ownFiling: ownFiling.err.split("\n")[0] });
  // Breaker run 2 M2: no function the wall reader owns that builds SQL at run time (EXECUTE ... format) is runnable by the
  // app's roles (fo_dup_live_party read any walled row's column through a temporary table named like its table).
  const dynamic = sqlIn(db, DYNAMIC_OPEN(`and not ${DYNAMIC_EXCEPTION}`));
  ok(`CS-W4 round ${round} fail (breaker run 2 M2): no reader-owned function that builds SQL at run time is runnable by xr_app or xr_staff_bypass (fo_dup_live_party among them)`, dynamic === "", dynamic);
  if (round === 1) {
    // Lead 44 on #5534: parts 2 and 3a refuse to wall a table holding a row with no firm (each migration's $nullfirm$ block,
    // run here as written): it passes on the seeded copy; then one row with firm_id NULL is written with the replica role
    // (the fill trigger and the keys are skipped, as an old row would have it): the first of the part's tables whose seeded
    // row can be copied that way (some seeded values break a check constraint when copied); when none can (a fresh seed has
    // no evidence row, and each evidence table's CHECK keeps firm_id present), a checklist_line row with that check and its
    // triggers dropped inside the rolled-back transaction. The guard must refuse, naming that table and 1. Round 2 Nit 1:
    // the guard counts exactly the tables its walls loop forces. Part 3c's form_instance: its firm_id_present CHECK is dropped
    // inside the same rolled-back transaction, so the guard is shown to fire (its migration says the CHECK keeps it from firing);
    // the copy takes a new snapshot_id too (form_instance's snapshot_id is unique), and a new revision (part 3b: pack_work_pin's
    // case, combination and revision are unique).
    for (const [i, w] of WALLS.entries()) {
      if (i === 0) continue;   // part 1 has no guard
      const part = ["1", "2", "3a", "3c", "3b", "party"][i], tables = WALLED[i];
      if (part === "party") {
        // Part party (QA-933): its guard counts CS-W3-r1's census (people with no firm that a case links to), not every row
        // with no firm: a party on no case is no firm's behind the wall, as it already was. Pass: clean, and a lone party
        // with no firm is let through. Fail: a person with no firm on firm A's case (a participant row, written with the
        // replica role and the table's triggers off inside a rolled-back transaction) is refused, named by the census.
        const g = /DO \$nofirmlinks\$[\s\S]*?\$nofirmlinks\$;/.exec(readFileSync(join(MIG, w, "migration.sql"), "utf8"))?.[0] ?? "";
        const kA = sqlIn(db, `select id from runtime_case where firm_id = '${FA}' limit 1`), wsA = sqlIn(db, `select workspace_id from runtime_case where id = '${kA}'`);
        const loneParty = `insert into party (id, workspace_id, firm_id) values ('${u(990011)}', '${wsA}', null);`;
        const clean = errIn(db, g), lone = errIn(db, `begin; set local session_replication_role = replica; ${loneParty} ${g} rollback;`);
        const linked = errIn(db, `begin; alter table case_participant disable trigger user; alter table answer_subject disable trigger user; set local session_replication_role = replica; ${loneParty}
          insert into answer_subject (id, workspace_id, party_id, subject_kind, label, firm_id) values ('${u(990012)}', '${wsA}', '${u(990011)}', 'child', 'Sample', null);
          insert into case_participant (id, workspace_id, case_id, subject_id, role, "order", firm_id) values ('${u(990013)}', '${wsA}', '${kA}', '${u(990012)}', 'child', 99, '${FA}');
          ${g} rollback;`);
        // A person on cases of two firms (the census's "left", CS-W3-r1: never guessed) is let through with a NOTICE: the
        // same person on firm A's case and, by a second person record, on another firm's case.
        const kB = sqlIn(db, `select id from runtime_case where firm_id <> '${FA}' and firm_id is not null limit 1`), fB = sqlIn(db, `select firm_id from runtime_case where id = '${kB}'`);
        const two = errIn(db, `begin; alter table case_participant disable trigger user; alter table answer_subject disable trigger user; set local session_replication_role = replica; ${loneParty}
          insert into answer_subject (id, workspace_id, party_id, subject_kind, label, firm_id) values ('${u(990012)}', '${wsA}', '${u(990011)}', 'child', 'Sample', null), ('${u(990014)}', '${wsA}', '${u(990011)}', 'child', 'Sample B', null);
          insert into case_participant (id, workspace_id, case_id, subject_id, role, "order", firm_id) values ('${u(990013)}', '${wsA}', '${kA}', '${u(990012)}', 'child', 99, '${FA}'), ('${u(990015)}', '${wsA}', '${kB}', '${u(990014)}', 'child', 99, '${fB}');
          select 1 / (select count(*) from case_party_firm_census() c where c.party_id = '${u(990011)}' and c.outcome = 'cases of 2 firms: left')::int;
          ${g} rollback;`);
        ok("CS-W4 part party pass and fail (QA-933, after CS-W3-r1): the guard passes a clean copy, a party with no firm on no case and a person the census leaves on cases of two firms (the census reads it as cases of 2 firms, left), and refuses a person with no firm on one firm's case, naming the census",
          g !== "" && clean === "" && lone === "" && kB !== "" && two === "" && /csw4_party_wall: 1 links from cases to people with no firm \(one firm\)/.test(linked)
            && JSON.stringify(tables) === JSON.stringify(["party"]), { clean: clean.slice(0, 200), lone: lone.slice(0, 200), two: two.slice(0, 300), linked: linked.slice(0, 300), tables });
        continue;
      }
      const guard = /DO \$nullfirm\$[\s\S]*?\$nullfirm\$;/.exec(readFileSync(join(MIG, w, "migration.sql"), "utf8"))?.[0] ?? "";
      const clean = errIn(db, guard);
      let used = "", refused = "";
      for (const t of tables) {
        if (sqlIn(db, `select count(*) from ${t}`) === "0") continue;
        refused = errIn(db, `begin; alter table ${t} drop constraint if exists ${t}_firm_id_present; set local session_replication_role = replica;
          insert into ${t} select * from jsonb_populate_record(null::${t}, (select to_jsonb(r) || jsonb_build_object('firm_id', null) || case when to_jsonb(r) ? 'id' then jsonb_build_object('id', '${u(990001)}') else '{}' end || case when to_jsonb(r) ? 'revision' then jsonb_build_object('revision', 99) else '{}' end || case when to_jsonb(r) ? 'snapshot_id' then jsonb_build_object('snapshot_id', '${u(990006)}') else '{}' end from ${t} r limit 1));
          ${guard} rollback;`);
        if (/rows with no firm/.test(refused)) { used = t; break; }
      }
      if (!used && tables.includes("checklist_line")) {
        refused = errIn(db, `begin; alter table checklist_line drop constraint checklist_line_firm_id_present; alter table checklist_line disable trigger user; set local session_replication_role = replica;
          insert into checklist_line (id, workspace_id, case_id, subject_id, document_type, lineage, stage_id, firm_id)
            values ('${u(990001)}', '${u(990002)}', '${u(990003)}', '${u(990004)}', 'passport', 'x', '${u(990005)}', null);
          ${guard} rollback;`);
        if (/rows with no firm/.test(refused)) used = "checklist_line";
      }
      ok(`CS-W4 part ${part} fail (Lead 44): the migration's guard refuses a walled table holding a row with no firm, naming the table and its count; it passes when there is none; it counts exactly the tables it walls`,
        guard !== "" && clean === "" && used !== "" && new RegExp(`rows with no firm[\\s\\S]*\\b${used}: 1\\b`).test(refused)
          && JSON.stringify(listIn(w, "nullfirm")) === JSON.stringify(tables) && tables.every((t) => sqlIn(db, `select count(*) from ${t} where firm_id is null`) === "0"),
        { used, clean: clean.slice(0, 200), refused: refused.slice(0, 300), guardList: listIn(w, "nullfirm").length, walls: tables.length });
    }
    // CS-W4 part 3c (Lead 49 on #5606, option 1): form_instance is walled, and health.ts's fill probe (no firm set) asks
    // fill_queue_probe(), the reader's narrow definer function: every firm's waiting copies as a count and the oldest
    // time, never a row. Firm A's seeded copy is made QUEUED, firm B's RUNNING and older (as the owner, triggers off).
    sqlIn(db, `begin; alter table form_instance disable trigger user;
      select set_config('app.firm_id', '${FA}', true); update form_instance set status = 'QUEUED', created_at = '2026-03-01T00:00:00Z' where firm_id = '${FA}';
      select set_config('app.firm_id', '${FB}', true); update form_instance set status = 'RUNNING', created_at = '2025-06-01T00:00:00Z' where firm_id = '${FB}';
      alter table form_instance enable trigger user; commit;`);
    const probeA = asApp(db, FA, "select waiting || '|' || extract(epoch from oldest)::bigint from fill_queue_probe()");
    const probeNone = asApp(db, null, "select waiting || '|' || extract(epoch from oldest)::bigint from fill_queue_probe()");
    const B_OLDEST = String(Date.parse("2025-06-01T00:00:00Z") / 1000);
    ok("CS-W4 part 3c pass (Lead 49): as xr_app in firm A, and with no firm set (health.ts), fill_queue_probe() counts both firms' waiting copies and gives firm B's older time",
      probeA.out === `2|${B_OLDEST}` && probeNone.out === `2|${B_OLDEST}`, { probeA, probeNone });
    const direct = asApp(db, FA, "select count(*) from form_instance where status in ('QUEUED', 'RUNNING')");
    const shape = sqlIn(db, "select pg_get_function_result('fill_queue_probe()'::regprocedure)");
    ok("CS-W4 part 3c fail (Lead 49): as firm A a direct read of form_instance sees only its own waiting copy, and the probe returns only the count and the oldest time (no column of a row)",
      direct.out === "1" && shape === "TABLE(waiting bigint, oldest timestamp with time zone)", { direct, shape });
    const rights = sqlIn(db, `select p.prosecdef || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' ||
      (select string_agg(a.grantee::regrole::text, ',' order by a.grantee::regrole::text) from aclexplode(p.proacl) a where a.privilege_type = 'EXECUTE')
      || '|' || has_function_privilege('xr_staff_bypass', p.oid, 'EXECUTE') from pg_proc p where p.oid = 'fill_queue_probe()'::regprocedure`);
    ok("CS-W4 part 3c fail (Lead 49): fill_queue_probe runs as the wall reader with its search_path pinned (pg_temp last), and only xr_app (and its owner) may run it: not PUBLIC, not xr_staff_bypass",
      rights === "true|xr_wall_reader|search_path=pg_catalog, public, pg_temp|xr_app,xr_wall_reader|false", rights);
    // CS-W4 part 3c (review I2, breaker M1): the fill queue's start-up recovery and its no-firm mark also run with no firm
    // set (api/src/fill-case.ts), so they go through fill_queue_restart() and fill_copy_no_case_firm(). Each line runs in a
    // transaction that is rolled back, so the copies stay as seeded above (A QUEUED, B RUNNING).
    const [copyA, caseA] = sqlIn(db, `select id || ' ' || case_id from form_instance where firm_id = '${FA}'`).split(" ");
    const copyB = sqlIn(db, `select id from form_instance where firm_id = '${FB}'`);
    const RESTART = "Interrupted by a restart; generate a new copy.";
    const NO_FIRM = /export const NO_CASE_FIRM = "([^"]+)"/.exec(read("api/src/fill-case.ts"))?.[1] ?? "?";
    const statusOf = `select string_agg(id || ':' || status || ':' || coalesce(error, ''), ',' order by firm_id) from form_instance where firm_id in ('${FA}', '${FB}')`;
    const restart = sqlIn(db, `begin; set local role xr_app; select string_agg(id || '>' || case_id, ',') from fill_queue_restart(); reset role; ${statusOf}; rollback;`).split("\n");
    ok("CS-W4 part 3c pass (review I2): as xr_app with no firm set (the start-up), fill_queue_restart() marks firm B's RUNNING copy failed in words and returns firm A's QUEUED copy as its id and case only",
      restart[0] === `${copyA}>${caseA}` && restart[1] === `${copyA}:QUEUED:,${copyB}:FAILED:${RESTART}`, { restart, copyA, copyB });
    const before = sqlIn(db, `begin; set local role xr_app; with m as (update form_instance set status = 'FAILED' where status = 'RUNNING' returning 1) select count(*) from m; select count(*) from form_instance where status = 'QUEUED'; rollback;`).split("\n");
    ok("CS-W4 part 3c fail (review I2): the start-up's old direct steps, as xr_app with no firm set, change and find no copy behind the wall (why the recovery needs the function)",
      before.join("|") === "0|0", before);
    // The seed's copies point at no case (keys were off). "Never touched" first gives firm A's copy its case, a runtime_case
    // row with firm A (as the owner, its triggers off and checks set aside; rolled back). The pass line keeps the seed's
    // state, a copy whose case no longer exists: the only case with no firm now (runtime_case.firm_id is NOT NULL; Lead 50).
    const caseCols = columns(db, "runtime_case").filter((c) => !c.generated && (c.name === "id" || c.name === "firm_id" || (!c.nullable && c.dflt === null)));
    const caseDrops = sqlIn(db, "select coalesce(string_agg(format('alter table runtime_case drop constraint %I;', conname), ' '), '') from pg_constraint where conrelid = 'runtime_case'::regclass and contype = 'c'");
    const caseOf = (firm: string) => `alter table runtime_case disable trigger user; set local session_replication_role = replica; ${caseDrops} insert into runtime_case (${caseCols.map((c) => `"${c.name}"`).join(", ")})
      values (${caseCols.map((c, i) => c.name === "id" ? `'${caseA}'` : c.name === "firm_id" ? `'${firm}'` : sample(c, 990 + i)).join(", ")}); set local session_replication_role = origin; alter table runtime_case enable trigger user;`;
    const keep = sqlIn(db, `begin; ${caseOf(FA)} set local role xr_app; select fill_copy_no_case_firm('${copyA}'); reset role; ${statusOf}; rollback;`).split("\n");
    ok("CS-W4 part 3c fail (breaker M1): fill_copy_no_case_firm() never touches a copy whose case has a firm (0 marked, firm A's copy still QUEUED)",
      keep[0] === "0" && keep[1].startsWith(`${copyA}:QUEUED:,`), keep);
    const gone = sqlIn(db, `begin; set local role xr_app; select fill_copy_no_case_firm('${copyA}'); reset role; ${statusOf}; rollback;`).split("\n");
    ok("CS-W4 part 3c pass (breaker M1): a queued copy whose case no longer exists (no firm to run in) is marked failed with NO_CASE_FIRM's words by fill_copy_no_case_firm(), as xr_app with no firm set",
      gone[0] === "1" && gone[1].startsWith(`${copyA}:FAILED:${NO_FIRM},`) && NO_FIRM !== "?", { gone, NO_FIRM });
    const rights2 = sqlIn(db, `select string_agg(p.proname || '|' || p.prosecdef || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' ||
      (select string_agg(a.grantee::regrole::text, ',' order by a.grantee::regrole::text) from aclexplode(p.proacl) a where a.privilege_type = 'EXECUTE')
      || '|' || has_function_privilege('xr_staff_bypass', p.oid, 'EXECUTE') || '|' || pg_get_function_result(p.oid), ' ; ' order by p.proname) from pg_proc p where p.proname in ('fill_queue_restart', 'fill_copy_no_case_firm')`);
    ok("CS-W4 part 3c fail (review I2): fill_queue_restart and fill_copy_no_case_firm run as the wall reader with search_path pinned, only xr_app (and the owner) may run them, and they return only ids and cases, or a count",
      rights2 === "fill_copy_no_case_firm|true|xr_wall_reader|search_path=pg_catalog, public, pg_temp|xr_app,xr_wall_reader|false|integer ; fill_queue_restart|true|xr_wall_reader|search_path=pg_catalog, public, pg_temp|xr_app,xr_wall_reader|false|TABLE(id uuid, case_id uuid)", rights2);
    // CS-W4 part 3b (Lead 56; the part 3c shape, Lead 49 on #5606): runtime_case and pack_work_pin are walled, and the
    // configuration screens' open-case counts (form-library's kept-by, where-used's openCases and openCasesByRelease; no
    // firm: a configuration person has none) ask config_case_counts(), counts per combination and release only.
    // Both firms' seeded cases are made OPEN on one combination, each with a pin on that combination (A's two revisions,
    // its newest on release R2; B's one, on R1). As the owner, triggers off, in a transaction that is rolled back.
    const [C, R1, R2] = [u(991001), u(991002), u(991003)];
    const pinCols = columns(db, "pack_work_pin").filter((x) => !x.generated && (["id", "firm_id", "case_id", "combination_id", "config_release_id", "revision"].includes(x.name) || (!x.nullable && x.dflt === null)));
    const pinOf = (firm: string, rev: number, rel: string, n: number) => `insert into pack_work_pin (${pinCols.map((x) => `"${x.name}"`).join(", ")}) select ${pinCols.map((x, i) =>
      x.name === "id" ? `'${u(991100 + n)}'` : x.name === "firm_id" ? `'${firm}'` : x.name === "case_id" ? `(select id from runtime_case where firm_id = '${firm}')` : x.name === "combination_id" ? `'${C}'`
        : x.name === "config_release_id" ? `'${rel}'` : x.name === "revision" ? String(rev) : sample(x, 991200 + n * 50 + i)).join(", ")};`;
    const setup = `alter table runtime_case disable trigger user; alter table pack_work_pin disable trigger user; set local session_replication_role = replica; ${caseDrops}
      update runtime_case set status = 'OPEN', combination_id = '${C}' where firm_id in ('${FA}', '${FB}'); delete from pack_work_pin where firm_id in ('${FA}', '${FB}');
      ${pinOf(FA, 1, R1, 1)} ${pinOf(FA, 2, R2, 2)} ${pinOf(FB, 1, R1, 3)}`;   // replica kept: the Sample ids name no combination or release (keys off)
    const counts = `select coalesce(string_agg(combination_id || ':' || coalesce(config_release_id::text, '-') || ':' || open || ':' || cases, ',' order by config_release_id, open), '') from config_case_counts('{${C}}')`;
    const byNone = sqlIn(db, `begin; ${setup} set local role xr_app; ${counts}; rollback;`).split("\n").pop();
    const byA = sqlIn(db, `begin; ${setup} set local role xr_app; select set_config('app.firm_id', '${FA}', true); ${counts}; rollback;`).split("\n").pop();
    const WANT = `${C}:${R1}:true:1,${C}:${R2}:true:1`;
    ok("CS-W4 part 3b pass (Lead 56): as xr_app with no firm set (a configuration person), config_case_counts() counts both firms' open cases, each on its newest pin's release (A's on R2, not R1), for the configuration screens (form library, where-used, structure, lifecycle); in firm A it counts only firm A's own (breaker m1: never another firm's numbers)",
      byNone === WANT && byA === `${C}:${R2}:true:1`, { byNone, byA, WANT });
    const closed = sqlIn(db, `begin; ${setup} update runtime_case set status = 'CLOSED' where firm_id = '${FB}'; set local role xr_app; ${counts}; rollback;`).split("\n").pop();
    const directNone = sqlIn(db, `begin; ${setup} set local role xr_app; select count(*) || '/' || (select count(*) from pack_work_pin) from runtime_case where combination_id = '${C}'; rollback;`).split("\n").pop();
    const directA = sqlIn(db, `begin; ${setup} set local role xr_app; select set_config('app.firm_id', '${FA}', true); select count(*) from runtime_case where combination_id = '${C}' and status = 'OPEN'; rollback;`).split("\n").pop();
    ok("CS-W4 part 3b fail (Lead 56): a closed case is counted apart (open false), never as open; and the old direct reads behind the walls count none with no firm and only firm A's own in firm A (why the screens need the function)",
      closed === `${C}:${R1}:false:1,${C}:${R2}:true:1` && directNone === "0/0" && directA === "1", { closed, directNone, directA });
    const rights3 = sqlIn(db, `select p.prosecdef || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' ||
      (select string_agg(a.grantee::regrole::text, ',' order by a.grantee::regrole::text) from aclexplode(p.proacl) a where a.privilege_type = 'EXECUTE')
      || '|' || has_function_privilege('xr_staff_bypass', p.oid, 'EXECUTE') || '|' || pg_get_function_result(p.oid) from pg_proc p where p.oid = 'config_case_counts(uuid[])'::regprocedure`);
    ok("CS-W4 part 3b fail (Lead 56): config_case_counts runs as the wall reader with search_path pinned (pg_temp last), only xr_app (and its owner) may run it, and it returns only the two configuration ids, an open flag and a count (no case id)",
      rights3 === "true|xr_wall_reader|search_path=pg_catalog, public, pg_temp|xr_app,xr_wall_reader|false|TABLE(combination_id uuid, config_release_id uuid, open boolean, cases bigint)", rights3);
    // The six older trigger functions of the four tables (no search_path, or none with pg_temp) run as the wall reader,
    // runnable by no one but the owner and the migration role.
    const moved = sqlIn(db, `select string_agg(p.proname || '|' || p.prosecdef || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' ||
      has_function_privilege('xr_app', p.oid, 'EXECUTE') || has_function_privilege('xr_staff_bypass', p.oid, 'EXECUTE'), ' ; ' order by p.proname) from pg_proc p
      where p.proname in ('runtime_case_number_fixed', 'runtime_pin_chain', 'runtime_pin_frozen', 'runtime_pin_no_delete', 'case_client_lead_assessment_once', 'case_note_follow_case')`);
    const MOVED = ["case_client_lead_assessment_once", "case_note_follow_case", "runtime_case_number_fixed", "runtime_pin_chain", "runtime_pin_frozen", "runtime_pin_no_delete"]
      .map((f) => `${f}|true|xr_wall_reader|search_path=pg_catalog, public, pg_temp|falsefalse`).join(" ; ");
    ok("CS-W4 part 3b fail (Lead 56): the four tables' six older trigger functions run as the wall reader with search_path pinned, and neither app role may run them",
      moved === MOVED, { moved });
    // CS-W4 part 3b: an audit line naming a case finds the case's firm (platform/audit/audit-event.ts caseFirmOf) through
    // case_lookup.case_firm_of_case, never a direct read: behind the wall, with no firm set (a job, a configuration person)
    // or in another firm's scope, a direct read finds no case and the line would be refused as naming no case.
    const kB = sqlIn(db, `select id from runtime_case where firm_id = '${FB}'`);
    const viaLookup = [asApp(db, null, `select case_lookup.case_firm_of_case('${kB}')`).out, asApp(db, FA, `select case_lookup.case_firm_of_case('${kB}')`).out];
    const viaDirect = [asApp(db, null, `select count(*) from runtime_case where id = '${kB}'`).out, asApp(db, FA, `select count(*) from runtime_case where id = '${kB}'`).out];
    const auditSrc = read("api/src/platform/audit/audit-event.ts");
    ok("CS-W4 part 3b pass: as xr_app with no firm set, and in firm A, case_lookup.case_firm_of_case names firm B's case's firm (the audit line's case lookup), and audit-event.ts reads runtime_case only through it",
      viaLookup.every((x) => x === FB) && /case_lookup\.case_firm_of_case\(/.test(auditSrc) && !/from\s+runtime_case/i.test(auditSrc), { viaLookup });
    ok("CS-W4 part 3b fail: the old direct read of firm B's case, with no firm set and in firm A, finds none behind the wall (the audit line would be refused)",
      viaDirect.join("|") === "0|0", viaDirect);
    sqlIn(db, "grant execute on function fo_dup_live_party() to public");
    const again = sqlIn(db, DYNAMIC_OPEN(`and not ${DYNAMIC_EXCEPTION}`));
    ok("CS-W4 fail (planted, breaker run 2 M2): with fo_dup_live_party open to PUBLIC again, the line above names it", again === "fo_dup_live_party", again);
    sqlIn(db, "revoke execute on function fo_dup_live_party() from public");
    // The one exception (Lead 48 on #5609): (a) it covers no other function; (b) the same body under another name, or the
    // same name with another signature, still fails; (c) the function keeps its owner, SECURITY DEFINER, pinned search_path
    // and EXECUTE for xr_data only (planted: open to PUBLIC, the line names it).
    const covered = sqlIn(db, `select coalesce(string_agg(p.oid::regprocedure::text, ',' order by 1), '') from pg_proc p where ${DYNAMIC_EXCEPTION}`);
    const without = sqlIn(db, DYNAMIC_OPEN(""));
    ok("CS-W4 fail (exception, Lead 48 on #5609): the M2 exception covers exactly one function, public.plat_firm_rows_left(uuid, text[]); with it off, the M2 line names that function and no other",
      covered === "plat_firm_rows_left(uuid,text[])" && without === "plat_firm_rows_left", { covered, without });
    const body = sqlIn(db, "select prosrc from pg_proc where oid = 'public.plat_firm_rows_left(uuid, text[])'::regprocedure");
    const tag = `$csw4_${process.pid}$`;
    sqlIn(db, `create function public.plat_firm_rows_copy(p_firm uuid, p_kept text[]) returns text[] language plpgsql stable as ${tag}${body}${tag};
      create function public.plat_firm_rows_left(p_firm uuid) returns text[] language plpgsql stable as ${tag}${body.replaceAll("p_kept", "'{}'::text[]")}${tag};
      alter function public.plat_firm_rows_copy(uuid, text[]) owner to xr_wall_reader; alter function public.plat_firm_rows_left(uuid) owner to xr_wall_reader;
      revoke all on function public.plat_firm_rows_copy(uuid, text[]) from public; revoke all on function public.plat_firm_rows_left(uuid) from public;
      grant execute on function public.plat_firm_rows_copy(uuid, text[]) to xr_data; grant execute on function public.plat_firm_rows_left(uuid) to xr_data`);
    const copies = sqlIn(db, DYNAMIC_OPEN(`and not ${DYNAMIC_EXCEPTION}`));
    sqlIn(db, "drop function public.plat_firm_rows_copy(uuid, text[]); drop function public.plat_firm_rows_left(uuid)");
    ok("CS-W4 fail (planted, exception): the same body under another name, and the same name with another signature, are both still named by the M2 line",
      copies === "plat_firm_rows_copy,plat_firm_rows_left", copies);
    const shapeOf = () => sqlIn(db, `select p.proowner::regrole::text || '|' || p.prosecdef || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' ||
      (select coalesce(string_agg(a.grantee::regrole::text, ',' order by 1), '') from aclexplode(p.proacl) a where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner)
      from pg_proc p where p.oid = 'public.plat_firm_rows_left(uuid, text[])'::regprocedure`);
    const SHAPE = "xr_wall_reader|true|search_path=pg_catalog, public, pg_temp|xr_data";
    const shapeNow = shapeOf();
    sqlIn(db, "grant execute on function public.plat_firm_rows_left(uuid, text[]) to public");
    const shapeOpen = shapeOf();
    sqlIn(db, "revoke execute on function public.plat_firm_rows_left(uuid, text[]) from public");
    ok("CS-W4 fail (exception): the excepted function stays owned by xr_wall_reader, SECURITY DEFINER, search_path pinned, EXECUTE for xr_data only (planted: open to PUBLIC, the shape differs)",
      shapeNow === SHAPE && shapeOpen !== SHAPE && shapeOf() === SHAPE, { shapeNow, shapeOpen });
    const owner = sqlIn(db, "select proowner::regrole::text from pg_proc where oid = 'case_firm_fill()'::regprocedure");
    sqlIn(db, "alter function case_firm_fill() security definer; alter function case_firm_fill() owner to xr_wall_reader");
    const leaked = attach("case_firm_fill");
    ok("CS-W4 fail (planted, breaker M1): with case_firm_fill run as the reader, firm A reads firm B's firm through it (what the line above refuses)", leaked.out === FB, leaked);
    sqlIn(db, `alter function case_firm_fill() security invoker; alter function case_firm_fill() owner to ${owner}`);
  }
  if (round === 1) {
    // Planted: the wall taken off one table; the probe names it.
    sqlIn(db, "alter table sign_step no force row level security, disable row level security");
    const leak = asApp(db, FA, `select count(*) from sign_step where firm_id = '${FB}'`).out;
    ok("CS-W4 fail (planted): with sign_step's wall taken off, firm A reads firm B's row, which the probe above would name", leak === "1", leak);
    sqlIn(db, "alter table sign_step enable row level security, force row level security");
  }
}

// Breaker run 2 M2's one exception (Lead 48 on #5609, option A): public.plat_firm_rows_left(uuid, text[]), PF-11c part 2's
// "no rows left" read, by schema-qualified name and exact argument types. It builds SQL at run time, but:
//   1. its two values (the firm's id and the firm's key read from platform_firm) are passed as typed parameters (USING $1
//      uuid, $2 text), never pasted into the SQL text; p_kept is only compared in PL/pgSQL, never run;
//   2. the table and schema names come only from the catalogue, quoted with %I;
//   3. xr_app has no CREATE on public (20261121230000_pf8b_f4_reader_create), and temporary schemas (pg_temp_*) are left out;
//   4. it answers only for a DELETED firm, in that firm's scope or with no firm scope (the daily sweep); the DELETED state
//      must be committed (a firm row the caller's own transaction wrote is refused, round 5 break m1).
// The lines in round 1 prove it covers no other function, that a copy under another name or signature still fails, and
// that the function keeps its owner, SECURITY DEFINER, pinned search_path and EXECUTE for xr_data only.
const DYNAMIC_EXCEPTION = "p.oid is not distinct from to_regprocedure('public.plat_firm_rows_left(uuid, text[])')";
/** The reader-owned functions that build SQL at run time and that the app's roles can run, `extra` narrowing them. */
const DYNAMIC_OPEN = (extra: string) => `select coalesce(string_agg(p.proname, ',' order by p.proname), '') from pg_proc p where p.proowner = 'xr_wall_reader'::regrole
    and regexp_replace(p.prosrc, 'execute\\s+(function|procedure)', '', 'gi') ~* '\\mexecute\\M'
    and (has_function_privilege('xr_app', p.oid, 'EXECUTE') or has_function_privilege('xr_staff_bypass', p.oid, 'EXECUTE')) ${extra}`;

function round(n: number) {
  const DB = `xr_studio_csw4_${process.pid}_${n}`;
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
  execFileSync(join(BIN, "createdb"), [...PG, DB]);
  try {
    for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
    walls(DB, n);
  } finally { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); }
}

try {
  theList();
  round(1);
  round(2);
} catch (e) { console.error(e); fail++; }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
