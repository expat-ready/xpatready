// CS-106c (R1.106; BACKLOG row CS-106c; contract v0.1 §3.2, §5; AG-3-20, AG-3-36, AG-3-37; BR-12, BR-14; P-577): the
// case's assessment (C6.9) stores and returns AS-1's scores, and shows the lead's frozen result beside its own. Each
// rule with a pass and a fail, on an isolated copy:
//   M  the migration, measured right after its own migration on a scratch database (rows rev 16.7, Amendment 6): the
//      column, its object check and its set-once trigger; never assumed to be the newest;
//   P  pure: the run's scores lifted from its results; the principal's grid reads the spouse for "with spouse";
//   S  scores on the case: a Sample grid (test words, never an IRCC value: the cited Express Entry grids are AS-1c's) is
//      imported for the Visitor visa, approved by a second person and released beside its Sample gates; a case on that
//      release runs, stores and returns the scores (lines, total, gap to pass), a missing answer reads "—" (null) and adds
//      nothing;
//   L  the lead's result: a lead assessed on the same release through FO-15b's own service (the configurator's door),
//      overridden by the consultant, converted; FO-8's listener keeps the payload's result on the client once; the case
//      opened from that client shows "From the lead" on the principal only, read-only (every write 405); a lead override
//      shows as the lead's and the case run's outcome is the engine's own; a case without a lead shows none.
// Rules only, no model call (US$0). The copy starts with the prospect.won poll at its maximum, so every delivery here is
// the suite's own (as check_fo8_prospect_won.ts), and with the local sign-in for the open-case route.
//   zsh studio/tools/isolated.sh cs106c 4478 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=3600000 && tsx studio/tests/check_cs106c_case_scores.ts 4478 xr_studio_cs106c
import "reflect-metadata";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

const PORT = Number(process.argv[2] ?? 4478), COPY = process.argv[3] ?? "xr_studio_cs106c";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
process.env.DATABASE_URL = `postgresql://xr_studio@127.0.0.1:54329/${COPY}`;   // core.ts reads it once, when first imported
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "/usr/bin";
const NEW = "20261205230000_cases__cs106c_lead_assessment";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const psql = (url: string, q: string) => execFileSync(join(BIN, "psql"), [url, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => psql(process.env.DATABASE_URL!, q);
const refusal = (q: string) => { try { sql(q); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- responses read loosely, as in the other checks
const call = async (method: string, path: string, body?: unknown, o: { actor?: string; token?: string } = { actor: "user-O" }): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.actor) headers["x-actor"] = o.actor;
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`http://127.0.0.1:${PORT}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: unknown = t; try { j = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: j };
};

// ------------------------------------------------------------------------------------------------ M: the migration
{
  const SCR = `xr_studio_cs106c_mig_${process.pid}`, PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"], URL_ = `postgresql://xr_studio@127.0.0.1:54329/${SCR}`;
  const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort(), before = all.filter((d) => d < NEW), after = all.filter((d) => d > NEW);
  const run = (d: string) => execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "pipe", "pipe"] });
  const on = (q: string) => psql(URL_, q);
  const col = `select count(*) from information_schema.columns where table_name = 'case_client' and column_name = 'lead_assessment'`;
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", SCR], { stdio: "ignore" }); execFileSync(join(BIN, "createdb"), [...PG, SCR]);
  try {
    ok(`CS-106c M pass: its own stamp, later than every one before it (newest before: ${before.at(-1)})`, all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
    for (const d of before) run(d);
    ok("CS-106c M fail: before it, case_client has no lead_assessment column", on(col) === "0");
    run(NEW);
    ok("CS-106c M pass: right after it, the column (jsonb, nullable), its object check and its set-once trigger", on(col) === "1"
      && on(`select data_type || is_nullable from information_schema.columns where table_name = 'case_client' and column_name = 'lead_assessment'`) === "jsonbYES"
      && on(`select count(*) from pg_constraint where conname = 'case_client_lead_assessment_object'`) === "1" && on(`select count(*) from pg_trigger where tgname = 'case_client_lead_assessment_once'`) === "1");
    ok("CS-106c M fail: it does not apply twice", (() => { try { run(NEW); return false; } catch (e) { return /already exists/.test(String((e as { stderr?: Buffer }).stderr)); } })());
    for (const d of after) run(d);
    mkdirSync(join(STUDIO, "var"), { recursive: true });
    const cfg = join(STUDIO, "var", `cs106c-${process.pid}.config.ts`);
    writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(join(STUDIO, "prisma", "schema"))}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(URL_)} } });\n`);
    const r = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", join(STUDIO, "prisma", "schema"), "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
    rmSync(cfg, { force: true });
    ok("CS-106c M pass: migrate diff from every migration to the schema is empty", r.status === 0, `${r.stdout}${r.stderr}`.slice(-400));
  } finally { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", SCR], { stdio: "ignore" }); }
}

// ------------------------------------------------------------------------------------------------ P: pure
const { assess, FAIL_BEATS_MISSING } = await import("../engine/eligibility/assess.ts");
const { kkey } = await import("../engine/resolver.ts");
const { gridInputs, leadGrids, scoresOfRun, spouseCounts, staleOf } = await import("../api/src/assessments.ts");
type Known = import("../engine/resolver.ts").Known;
{
  const P = "subject-p", S = "subject-s";
  const grid = { key: "cs106c.pure", label: "CS-106c pure grid (Sample)", selection_model: "FIXED_PASS_MARK", pass_mark: 5, maximum: 20, combinations: ["x.combo"], source_ref: "Sample", sha256: "pure",
    factors: [
      { key: "own", role: "PRINCIPAL", facts: ["person.sample_level"], maximum: 10, source_ref: "Sample", bands: [{ when: { op: "gte", field: "person.sample_level", value: 1 }, points: 4, source_ref: "Sample" }] },
      { key: "partner", role: "SPOUSE", facts: ["person.sample_level"], maximum: 10, source_ref: "Sample", bands: [{ when: { op: "gte", field: "person.sample_level", value: 1 }, points: 3, source_ref: "Sample" }] },
    ], language_conversion: [] };
  const snap = { combination: { key: "x.combo", label: "Sample" }, derived_fields: [], eligibility: { gates: [{ key: "x.level", label: "A level answered (Sample)", condition: { subjectKind: "PERSON", op: "exists", field: "person.sample_level" } }], judgement: [], disclaimer: "Sample" }, score_grids: [grid] } as never;
  const k = (facts: [string, string, unknown][]): Known => new Map(facts.map(([who, f, v]) => [kkey(who, f), { value: v, status: "answered" as const, source: "check" }]));
  const partnered = k([[P, "person.sample_level", 2], [P, "person.marital_status", "married"], [S, "person.sample_level", 2], [S, "person.accompanying", true], [S, "person.canadian_status", "none"]]);
  const withS = assess(snap, partnered, P, FAIL_BEATS_MISSING, S)!, without = assess(snap, partnered, P, FAIL_BEATS_MISSING, null)!;
  ok("CS-106c P pass: the principal's run with the spouse given counts the spouse's line (4 + 3 = 7, Sample)", scoresOfRun([withS])[0]?.total === 7 && scoresOfRun([withS])[0].lines[1].points === 3, scoresOfRun([withS]));
  ok("CS-106c P fail: with no spouse given the spouse's line cannot be read (total 4 so far, never an earned 0)", scoresOfRun([without])[0]?.total === 4 && scoresOfRun([without])[0].lines[1].points === null, scoresOfRun([without])[0]?.lines);
  // Review I-3 (BR-13): the principal's run records the spouse's and "with spouse"'s facts, so a changed spouse answer
  // makes it out of date; read for the spouse, not the principal.
  const ins = gridInputs(snap, partnered, P, S, () => "id", []);
  const spouseLevel = ins.find((i) => i.fact === "person.sample_level" && i.about === S);
  ok("CS-106c P pass (review I-3): the run's inputs name the spouse's grid fact and the spouse's \"with spouse\" facts, each read for the spouse", spouseLevel?.for === S && ins.some((i) => i.fact === "person.accompanying" && i.for === S) && ins.some((i) => i.fact === "person.marital_status" && i.about === P && !i.for), ins);
  ok("CS-106c P pass (review I-3): nothing changed → not out of date", staleOf(ins, partnered, P, true).out_of_date === false);
  const later = new Map(partnered); later.set(kkey(S, "person.sample_level"), { value: 0, status: "answered", source: "check" });
  const st = staleOf(ins, later, P, true);
  ok("CS-106c P fail (review I-3): the spouse's answer changed → the principal's run is out of date, naming the spouse's fact, was and now", st.out_of_date && st.changed.length === 1 && st.changed[0].about === S && st.changed[0].was === 2 && st.changed[0].now === 0, st);
  ok("CS-106c P pass (review I-4): the principal's run on a grid with a spouse's factor records the spouse; the spouse's own run, or a grid with none, does not",
    spouseCounts(snap, { participants: [{ subjectId: P, role: "principal" }] }, P) === true && spouseCounts(snap, { participants: [{ subjectId: S, role: "spouse_or_partner" }] }, S) === false
    && spouseCounts({ ...(snap as object), score_grids: [{ ...grid, factors: [grid.factors[0]] }] } as never, { participants: [{ subjectId: P, role: "principal" }] }, P) === false);
  // Breaker I2: the payload carries {grid, total, lines} only; the case describes each grid from the lead's own release.
  const won = [{ grid: "cs106c.pure", total: 3, lines: [{ factor: "own", points: 3, max: 10, source_ref: "Sample" }] }];
  const described = leadGrids(won, [grid as never])[0], unknown = leadGrids(won, [])[0];
  ok("CS-106c P pass (breaker I2): a lead's pass-mark grid is described from its release: its label, pass mark 5 and gap 2 (5 - 3), never \"ranking\"", described.selectionModel === "FIXED_PASS_MARK" && described.passMark === 5 && described.gapToPass === 2 && described.label === grid.label && described.maximum === 20, described);
  ok("CS-106c P fail (breaker I2): a grid its release does not describe claims no model, no pass mark and no gap", unknown.selectionModel === null && unknown.passMark === null && unknown.gapToPass === null && unknown.label === null, unknown);
  ok("CS-106c P fail (breaker I2): a line still waiting (points null) gives no gap", leadGrids([{ ...won[0], lines: [{ ...won[0].lines[0], points: null }] }], [grid as never])[0].gapToPass === null);
  ok("CS-106c P pass: a run on a release with no grid shows no scores (an empty list, never a made-up 0)", scoresOfRun([{ ...withS, scores: undefined }]).length === 0 && scoresOfRun([]).length === 0);
}

// ------------------------------------------------------------------------------------------------ the copy
const served = (await call("GET", "/session", undefined, { actor: "user-A" })).body?.workspace?.id;
if (!served || !sql(`select id from workspace where id = '${served}'`)) { console.error(`STOP  ${COPY} is not the database the server on port ${PORT} uses`); process.exit(2); }
const m3 = await import("../acceptance/lib/m3.ts");
const vvReleased = () => sql(`select count(*) from config_release r join combination k on k.id = r.combination_id where k.combination_key = 'vv.single'`);
const tsx = (file: string) => spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, file), String(PORT), COPY], { encoding: "utf8", timeout: 600_000, maxBuffer: 1 << 26 });
if (vvReleased() === "0") ok("setup: the Visitor visa release 1 on this copy (setup_visitor_visa.ts)", tsx("tests/runtime/setup_visitor_visa.ts").status === 0 && vvReleased() !== "0", vvReleased());
const gated = () => !!sql(`select 1 from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and jsonb_array_length(coalesce(r.snapshot->'eligibility'->'gates', '[]')) > 0 limit 1`);
if (!gated()) { const out = tsx("acceptance/lib/setup_vv_m3.ts").stdout ?? ""; ok("setup: M3 setup S7 and S8 (the Visitor visa's Sample gates saved and released)", gated(), out.split("\n").filter((l) => l.startsWith("FAIL")).slice(0, 3)); }
const vv = m3.needVisitorVisa();

// ------------------------------------------------------------------------------------------------ S: scores on the case
const KEY = "cs106c.sample_grid";
const sampleGrid = {
  key: KEY, label: "CS-106c sample grid (test)", selection_model: "FIXED_PASS_MARK", pass_mark: 10, maximum: 20, combinations: ["vv.single"], source_ref: "Sample",
  factors: [
    { key: "history", role: "PRINCIPAL", facts: ["person.criminal_history"], maximum: 8, source_ref: "Sample", bands: [{ when: { op: "eq", field: "person.criminal_history", value: false }, points: 7, source_ref: "Sample" }] },
    { key: "document", role: "PRINCIPAL", facts: ["person.passport_number"], maximum: 12, source_ref: "Sample", bands: [{ when: { op: "eq", field: "person.passport_number", value: "SAMPLEP12" }, points: 5, source_ref: "Sample" }] },
  ],
  language_conversion: [],
};
const releasedWithGrid = () => !!sql(`select 1 from config_release where combination_id = '${vv}' and snapshot->'score_grids' @> '[{"key": "${KEY}"}]' and jsonb_array_length(coalesce(snapshot->'eligibility'->'gates', '[]')) > 0 limit 1`);
if (!releasedWithGrid()) {
  const { sourceEveryNumber } = await import("./fixtures/source-every-number.cjs");
  const prop = await call("POST", "/library/score-grids", { grid: sampleGrid, reason: "Test: the CS-106c sample grid." }, { actor: "user-A" });
  const appr = prop.status < 300 ? await call("POST", `/library/changes/${prop.body?.id}/approve`, { note: "Second person (CS-106c check)." }, { actor: "user-B" }) : prop;
  await sourceEveryNumber(PORT, vv);
  await call("POST", `/combinations/${vv}/submit`, {}, { actor: "user-A" });
  const review = (await call("GET", `/combinations/${vv}/review`, undefined, { actor: "user-A" })).body;
  const sme = ((review?.submission?.changeSummary ?? []) as { needs_sme: boolean; kind: string; key: string }[]).filter((x) => x.needs_sme).map((x) => `${x.kind}|${x.key}`);
  if (sme.length) await call("POST", `/combinations/${vv}/signoff`, { items: sme, action: "signed" }, { actor: "user-C" });
  const rel = await call("POST", `/combinations/${vv}/approve`, {}, { actor: "user-B" });
  ok("setup: the Sample grid is imported, approved by a second person and released on the Visitor visa beside its gates", releasedWithGrid(), [prop.status, prop.body?.detail, appr.status, appr.body?.detail, rel.status, rel.body?.detail]);
}
const direct = await m3.openCase(vv, [{ role: "principal", name: "Sample Client D", dob: m3.yearsAgo(40) }, { role: "spouse_or_partner", name: "Sample Spouse D", dob: m3.yearsAgo(38) }]);
const D = direct.subjects["Sample Client D"], DS = direct.subjects["Sample Spouse D"];
ok("setup: a case opened directly (no lead) is pinned to the release with the grid", sql(`select r.snapshot->'score_grids' @> '[{"key": "${KEY}"}]' from pack_work_pin p join config_release r on r.id = p.config_release_id where p.case_id = '${direct.id}' order by p.revision desc limit 1`) === "t");
await m3.answer(direct.id, D, "person.criminal_history", false);
let r = await call("POST", `/runtime/cases/${direct.id}/assessments`, { person: D });
const part = r.body, partGrid = part?.scores?.find((g: { grid: string }) => g.grid === KEY);
ok("CS-106c S fail: the passport number not answered → its line reads missing (points null, shown \"—\") and adds nothing: 7 so far, no gap worked out",
  r.status === 201 && partGrid?.total === 7 && partGrid?.lines?.find((l: { factor: string }) => l.factor === "document")?.points === null && partGrid?.gapToPass === null && part.results[0].outcome === "POSSIBLY_ELIGIBLE", [r.status, partGrid]);
await m3.answer(direct.id, D, "person.passport_number", "SAMPLEP12");
await m3.answer(direct.id, D, "person.passport_expiry_date", m3.inDays(3 * 365));
r = await call("POST", `/runtime/cases/${direct.id}/assessments`, { person: D, reason: "Facts added (Sample)" });
const full = r.body, fullGrid = full?.scores?.find((g: { grid: string }) => g.grid === KEY);
ok("CS-106c S pass: a case run on the release with the grid returns its scores: lines 7 + 5, total 12 of 20, pass mark 10, gap 0 (hand-computed from the Sample grid)",
  r.status === 201 && fullGrid?.total === 12 && fullGrid?.maximum === 20 && fullGrid?.passMark === 10 && fullGrid?.gapToPass === 0 && fullGrid?.lines?.map((l: { factor: string; points: number }) => `${l.factor}:${l.points}`).join() === "history:7,document:5", fullGrid);
ok("CS-106c S pass: the scores are stored with the frozen run (result_json), byte for byte as returned", sql(`select result_json->'results'->0->'scores'->0->>'total' from assessment where id = '${full?.id}'`) === "12");
const listed = (await call("GET", `/runtime/cases/${direct.id}/assessments`)).body, oneRun = (await call("GET", `/runtime/assessments/${full?.id}`)).body;
ok("CS-106c S pass: the list and the single read return the same scores", listed?.assessments?.[0]?.scores?.[0]?.total === 12 && oneRun?.scores?.[0]?.total === 12, [listed?.assessments?.[0]?.scores, oneRun?.scores]);
r = await call("POST", `/runtime/cases/${direct.id}/assessments`, { person: DS });
ok("CS-106c S fail: the spouse's own run has no spouse to read (only the principal's run reads the spouse): it still returns its grid, every line its own", r.status === 201 && Array.isArray(r.body?.scores) && r.body.scores[0]?.lines?.length === 2, r.body?.scores);
// Review I-4 (BR-13): a principal's run records the spouse its grids read; when the spouse on the case is another (one
// joined, left or changed), the run reads out of date, in words. Two runs inserted as the suite's owner role (the table is
// insert-only: no update), copies of the full run with the recorded spouse set, read through the real list route.
{
  const copyRun = (spouse: string) => { const id = randomUUID(); sql(`insert into assessment (id, workspace_id, case_id, subject_id, config_release_id, result_json, run_type, reason, created_by, created_at) select '${id}', workspace_id, case_id, subject_id, config_release_id, result_json || jsonb_build_object('spouse', ${spouse}), 'RERUN', 'Test copy (CS-106c I-4)', created_by, now() + interval '1 second' from assessment where id = '${full?.id}'`); return id; };
  const none = copyRun("null"), same = copyRun(`'${DS}'::text`);
  const runs = (await call("GET", `/runtime/cases/${direct.id}/assessments?person=${D}`)).body?.assessments ?? [];
  const byId = (id: string) => runs.find((a: { id: string }) => a.id === id);
  ok("CS-106c S fail (review I-4): a run that read no spouse, on a case that now has one → out of date, \"the spouse or partner on the case changed\"", byId(none)?.out_of_date === true && byId(none)?.spouse_changed === true, byId(none) && { out: byId(none).out_of_date, sc: byId(none).spouse_changed });
  ok("CS-106c S pass (review I-4): a run that read the spouse now on the case is not out of date for it; a run made before (no spouse recorded) is never compared on it", byId(same)?.spouse_changed !== true && byId(same)?.out_of_date === false && byId(full?.id)?.spouse_changed !== true, [byId(same)?.out_of_date, byId(same)?.changed]);
  sql(`set session_replication_role = replica; delete from assessment where id in ('${none}', '${same}')`);
}
ok("CS-106c S pass: the SI-1 stand-in words name the scores now shown", /points of each score grid/.test(listed?.stand_in_words ?? "") && !/no score/.test(listed?.stand_in_words ?? ""), listed?.stand_in_words);
ok("CS-106c L fail: a case without a lead shows no \"From the lead\" (from_lead null on the list and on its own read)", listed?.from_lead === null && (await call("GET", `/runtime/cases/${direct.id}/lead-assessment`)).body?.from_lead === null, listed?.from_lead);

// ------------------------------------------------------------------------------------------------ L: the lead's result
const { Db, Workspace } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");
const { auditEvent, platformAuditWorkspaceId } = await import("../api/src/platform/audit/audit-event.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { EVERYONE_SEES_ALL, writeSetting } = await import("../api/src/platform/settings.ts");
const { foPersonPort } = await import("../api/src/front-office/people/fo-person-port.ts");
const { Leads } = await import("../api/src/front-office/sales/leads.ts");
const { Prospects } = await import("../api/src/front-office/sales/prospects.ts");
const { clearingConflicts } = await import("./lib/conflict-clear.ts");
const { Assessments: LeadAssessments } = await import("../api/src/front-office/assessment/service.ts");
const { ConfiguratorEligibility, prismaReleases } = await import("../api/src/configurator/eligibility.door.ts");
const { onProspectWon } = await import("../api/src/case-clients/prospect-won.ts");
const { EVENT } = await import("../ports/events.ts");
type StaffContext = import("../api/src/platform/identity/keys.ts").StaffContext;
const db = new Db();
try {
  await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
  const ctxOf = (actorId: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey: "sample-firm", roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R");
  const ports = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" };
  const leads = new Leads(db, ports), pros = new Prospects(db, ports);
  clearingConflicts(db, { prospects: Prospects.prototype });
  const workspaceId = await new Workspace(db).id();
  const door = new ConfiguratorEligibility(prismaReleases(db as never, workspaceId));
  const leadSide = new LeadAssessments(db as never, door);
  const releaseId = sql(`select id from config_release where combination_id = '${vv}' order by version desc limit 1`);

  const l = await leads.add(R, { requestId: randomUUID(), givenNames: "Lena", familyName: "Sample", email: `lena-${process.pid}-${Date.now().toString(36)}@example.com`, source: "Phone call" }) as { id: string; person: { id: string } };
  await leadSide.putFacts(R, l.person.id, { facts: [{ role: "principal", key: "person.criminal_history", value: false }, { role: "principal", key: "person.passport_number", value: "SAMPLEP12" }, { role: "principal", key: "person.passport_expiry_date", value: m3.inDays(3 * 365) }] } as never);
  const ran = await leadSide.run(R, l.person.id, { release_ids: [releaseId] }) as { assessments: { id: string; outcome: string; scores: { total: number }[] }[] };
  const aid = ran.assessments?.[0]?.id;
  await leadSide.override(R, l.person.id, aid, { consultant_label: "NOT_ELIGIBLE", reason: "Sample: the consultant reads the passport as damaged" });
  const p = await pros.engage(R, l.id) as { id: string };
  await pros.convert(R, p.id, {});
  const event = () => { const [firmId, payload] = sql(`select firm_id || '~' || payload::text from module_event where type = '${EVENT.PROSPECT_WON}' and subject_id = '${p.id}' order by seq desc limit 1`).split("~"); return { type: EVENT.PROSPECT_WON as string, firmId, payload: JSON.parse(payload) }; };
  // The lead side's scores come from the configurator's door, which calls withScores once AS-1x merges (#4993, Lead 18's
  // Q4); until then the payload's scores may be empty. The case side shows whatever the payload carried, byte for byte.
  ok("setup: the lead's run on the same release (FO-15b, the configurator's door) is LIKELY, and prospect.won carries it with the override",
    ran.assessments?.[0]?.outcome === "LIKELY_ELIGIBLE" && event().payload?.assessment?.results?.[0]?.assessment_id === aid && event().payload?.assessment?.results?.[0]?.overrides?.[0]?.label === "NOT_ELIGIBLE", [ran.assessments?.[0]?.outcome, event().payload?.assessment]);
  const wonScores = JSON.stringify(event().payload?.assessment?.results?.[0]?.scores);
  // What the payload carried, per grid (grid, total, lines), with keys sorted: the stored payload is jsonb, which
  // reorders keys, and the case side adds the release's description (leadGrids: label, pass mark, gap; breaker I2).
  const sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sorted(x)])) : v;
  const carried = (gs: unknown) => JSON.stringify(sorted(((gs ?? []) as { grid: string; total: number; lines: unknown[] }[]).map((g) => ({ grid: g.grid, total: g.total, lines: g.lines }))));
  const deps = { workspaceId, foPerson: foPersonPort, audit: auditEvent };
  const won = await onProspectWon(db as never, event(), deps);
  const kept = () => sql(`select coalesce(lead_assessment::text, '') from case_client where id = '${won?.clientId}'`);
  const first = kept();
  ok("CS-106c L pass: FO-8's listener keeps the payload's result on the client it makes (case_client.lead_assessment)", won?.made === true && JSON.parse(first || "null")?.results?.[0]?.assessment_id === aid, [won, first.slice(0, 200)]);
  sql(`set session_replication_role = replica; update module_event set payload = jsonb_set(payload, '{assessment,results,0,outcome}', '"POSSIBLY_ELIGIBLE"') where type = '${EVENT.PROSPECT_WON}' and subject_id = '${p.id}'`);
  const again = await onProspectWon(db as never, event(), deps);
  ok("CS-106c L fail: a later delivery with another result changes nothing (kept once, as it was at the win)", again?.made === false && kept() === first);
  ok("CS-106c L fail: the database refuses a change of the kept result, and its removal (the set-once trigger)",
    /set once/.test(refusal(`update case_client set lead_assessment = '{"x": 1}' where id = '${won?.clientId}'`)) && /set once/.test(refusal(`update case_client set lead_assessment = null where id = '${won?.clientId}'`)) && kept() === first);
  ok("CS-106c L fail: a kept value that is not a json object is refused by its check", /case_client_lead_assessment_object/.test(refusal(`update case_client set lead_assessment = '[1]' where id = '${direct.body?.client?.id ?? sql(`select client_id from runtime_case where id = '${direct.id}'`)}'`)));

  const token = (await call("POST", "/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true }, {})).body?.token as string | undefined;
  const opened = await call("POST", `/runtime/clients/${won?.clientId}/open-case`, { combinationId: vv, clientActor: "user-P", representative: "user-R", caseOfficers: ["user-O"] }, { token });
  const caseId = opened.body?.id ?? opened.body?.case?.id;
  ok("setup: a case is opened from the won client (Open a case?)", opened.status === 201 && !!caseId, [opened.status, opened.body?.detail]);
  const principal = sql(`select subject_id from case_participant where case_id = '${caseId}' and role = 'principal'`);
  const list = (await call("GET", `/runtime/cases/${caseId}/assessments`)).body;
  const fl = list?.from_lead;
  ok("CS-106c L pass: the lead's result appears beside the case's runs after prospect.won: release, date, the lead's own outcome (as at the win) and the scores it carried",
    fl?.person === principal && fl?.results?.[0]?.version >= 1 && /^\d{4}-\d{2}-\d{2}T/.test(fl?.results?.[0]?.assessed_at ?? "") && fl?.results?.[0]?.outcome === "LIKELY_ELIGIBLE" && carried(fl?.results?.[0]?.scores) === carried(JSON.parse(wonScores ?? "[]")), fl);
  // QA140-RELEASE-NUMBER (P-1024, review round 1 finding 1): the lead's release is named by its pack's number, never the
  // internal counter (on this copy the two differ: the check fails loudly if they ever match, so it never passes empty).
  const leadRel = fl?.results?.[0]?.release_id as string | undefined;
  const leadPack = Number(sql(`select coalesce(p.version, 0) from config_release r left join pack_version p on p.id = r.pack_version_id where r.id = '${leadRel}'`));
  const leadInternal = Number(sql(`select version from config_release where id = '${leadRel}'`));
  ok("R1.80 QA-140 pass (API): \"From the lead\" names its release by the pack's number (\"Release <pack>\"), not the internal counter",
    leadPack > 0 && leadPack !== leadInternal && fl?.results?.every((r: { release_label?: string }) => r.release_label === `Release ${leadPack}`), { leadPack, leadInternal, labels: fl?.results?.map((r: { release_label?: string }) => r.release_label) });
  // AS-1x (#4993) on main: the door now scores the sample grid, so the comparison above is no longer of two empty lists.
  ok("CS-106c L pass (with AS-1x): the scores the lead's run carried are not empty, so the line above compares real grids", (JSON.parse(wonScores ?? "[]") as unknown[]).length > 0, wonScores);
  ok("CS-106c L pass: shown on the principal's own page (?person=principal), and not on another person's", (await call("GET", `/runtime/cases/${caseId}/assessments?person=${principal}`)).body?.from_lead?.person === principal);
  const writes = await Promise.all(["PUT", "PATCH", "POST", "DELETE"].map((m) => call(m, `/runtime/cases/${caseId}/lead-assessment`, { outcome: "LIKELY_ELIGIBLE" })));
  ok("CS-106c L fail: the lead's result is read-only: a PUT (and a PATCH, POST or DELETE) → 405, and the kept value is unchanged", writes.every((w) => w.status === 405) && kept() === first && (await fetch(`http://127.0.0.1:${PORT}/api/runtime/cases/${caseId}/lead-assessment`, { method: "PUT", headers: { "x-actor": "user-O" } })).headers.get("allow") === "GET, HEAD" && writes.every((w) => w.body?.type?.includes("method-not-allowed") && typeof w.body?.message === "string"), writes.map((w) => w.status));
  // Breaker I1: another case of the same client (another principal, opened directly with the client given) shows nothing.
  const other = await call("POST", "/runtime/cases", { combinationId: vv, reference: `CS106C-${Date.now().toString(36)}`, clientId: won?.clientId, clientActor: "user-P", principal: { displayName: "Someone Else Sample" } });
  ok("CS-106c L fail (breaker I1): another case opened on the same client (another person) shows no \"From the lead\" (only the case opened from the won prospect does)",
    other.status === 201 && (await call("GET", `/runtime/cases/${other.body?.id}/assessments`)).body?.from_lead === null && (await call("GET", `/runtime/cases/${other.body?.id}/lead-assessment`)).body?.from_lead === null, [other.status, other.body?.detail]);
  const spouseOnLead = await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Sample Spouse L" });
  ok("CS-106c L fail (review N-2): not shown on another person's page (?person=<the spouse>: null)", spouseOnLead.status < 300 && (await call("GET", `/runtime/cases/${caseId}/assessments?person=${spouseOnLead.body?.subject_id}`)).body?.from_lead === null, [spouseOnLead.status, spouseOnLead.body?.detail]);
  ok("CS-106c L fail: a client (not staff) cannot read it (403), another firm's staff get 404", (await call("GET", `/runtime/cases/${caseId}/lead-assessment`, undefined, { actor: "user-P" })).status === 403 && (await call("GET", `/runtime/cases/${caseId}/lead-assessment`, undefined, { actor: "user-S" })).status === 404);
  for (const [f, v] of [["person.criminal_history", false], ["person.passport_number", "SAMPLEP12"], ["person.passport_expiry_date", m3.inDays(3 * 365)]] as const) await m3.answer(caseId, principal, f, v, "user-O");
  const caseRun = await call("POST", `/runtime/cases/${caseId}/assessments`, { person: principal });
  ok("CS-106c L pass: a lead override shows as the lead's (label and reason, from the front office)", fl?.results?.[0]?.overrides?.[0]?.label === "NOT_ELIGIBLE" && /damaged/.test(fl?.results?.[0]?.overrides?.[0]?.reason ?? ""), fl?.results?.[0]?.overrides);
  ok("CS-106c L fail: the lead override is never copied onto a case run: the run's outcome is the engine's own (Qualifies), with no override on it",
    caseRun.status === 201 && caseRun.body?.results?.[0]?.outcome === "LIKELY_ELIGIBLE" && caseRun.body?.overrides?.length === 0 && sql(`select count(*) from assessment_override o join assessment a on a.id = o.assessment_id where a.case_id = '${caseId}'`) === "0", [caseRun.status, caseRun.body?.results?.[0]?.outcome, caseRun.body?.overrides]);

  // The page (staff, 1440 px). ELIG-OFF-CASE (P-1095 (3), AG07-D49 "No eligibility or score on a case"): the case's points
  // table and "From the lead" were on /cases/:id/eligibility, switched off on the case. The scores stay in the API above
  // (the engine is kept for the lead's assessment, which shows its own score table: FO-15s J6); on the case, none shows.
  const { chromium } = await import("playwright");
  const launchLib = (await import("../acceptance/lib/launch-options.cjs")).default;
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors: string[] = []; page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`http://localhost:${PORT}/`); await page.evaluate(() => localStorage.setItem("xr-actor", "user-O"));
    for (const [which, id] of [["the case opened from the won lead", caseId], ["a case without a lead", direct.id]] as const) {
      await page.goto(`http://localhost:${PORT}/cases/${id}/eligibility`);
      const landed = await page.waitForURL((u) => u.pathname === `/cases/${id}`, { timeout: 20_000 }).then(() => true, () => false);
      await page.locator("[data-case-title]").waitFor({ timeout: 30_000 });
      await page.locator('[data-case-section="overview"]').waitFor({ timeout: 30_000 }); // UI-9: the case's own address is its Overview tab
      await page.waitForLoadState("networkidle");
      // UI-9: every tab in turn (each opened tab stays mounted, so the count below reads all seven), its words read while shown.
      let text = await page.locator("main").innerText();
      for (const key of ["people", "documents", "forms", "review", "submission", "notes"]) {
        await page.locator(`[data-case-tabs] [data-case-tab="${key}"]`).first().click();
        await page.locator(`[data-case-tabs] [aria-current=page][data-case-tab="${key}"]`).waitFor({ timeout: 30_000 });
        await page.waitForLoadState("networkidle"); await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 30_000 });
        text += `\n${await page.locator("main").innerText()}`;
      }
      ok(`CS-106c page (ELIG-OFF-CASE): ${which}: the old address lands on the case, which shows no points table, no "From the lead" and no score`,
        landed && (await page.locator("[data-scores], [data-grid], [data-from-lead]").count()) === 0 && !/From the lead|\bscores?\b|pass mark/i.test(text) && !errors.length, { url: page.url(), errors });
    }
  } finally { await browser.close(); }
} finally { await db.$disconnect(); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
