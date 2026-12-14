// AG18-CLOSEDa (R1.35; CR-560 part a; AG-18-10; concept addendum screens/PF-10s/concept-addendum-ag18-closeda.md §3 BR-1..BR-7):
// the import's program map, through the engine's routes on a scratch database. Each "Done when" line passes and fails:
//   DW1 "Fed Skilled Worker", "FSW", "fsw " and "Notary" are 4 names in 2 groups (BR-1, BR-2's initials rule over the
//       file's own names); a short name that spells no other name, or two, stays apart; suggestions Exact, Near, none;
//   DW2 an unconfirmed group (a suggestion left as it is) maps to nothing: its rows carry BUILD-13's line, the preview
//       counts them, check() gets no program, nothing is written on a suggestion (Lead's answer 1 on #6425: no 422);
//   DW3 a confirmed group passes the pack program's combination key to check(); a program not in the firm's startable
//       releases is refused 404;
//   DW4 a group mapped to a service passes the service id;
//   DW5 adding a service without agent/prospect:edit → 403; with it: made once, last in the order, one audit line; a
//       second with the same name (other case) and a 1-character name → 422;
//   DW6 the check-only target ("Sample matters (check)", scaffolding until AG18-CASE): a row whose group maps to nothing
//       is noted "No program or service: not imported as a case" and its client (a person) is still imported; a row whose
//       group is mapped writes one check-only audit line naming the program; the switch is refused in production;
//   DW7 another firm's service id → 404, in the same words as a program not in the pack (BR-4);
//   DW8 the saved mapping reloads the groups (confirmed, with their target); a new name comes as a new unconfirmed group;
//       a saved program no longer startable comes back unconfirmed;
//   DW9 a change to the program map alone changes the dry run's code, and Import with the old code is refused.
// The programs come from the real ImportPrograms adapter (features/import-programs.ts) over a Sample `newestReleases`
// (three Sample combinations, one not startable); the services are the firm's fo_service rows. US$0, no network.
//   tsx studio/tests/check_ag18_closeda_program_map.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeFiles } from "../ports/files.ts";
import { ImportTargets, type CheckOptions, type ImportTarget } from "../ports/import-target.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { fakeNotifications } from "../ports/notifications.ts";
import { groupNames, programNames, suggestFor } from "../api/src/platform/import/programs.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ag18ca_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

// ------------------------------------------------------------------------------- DW1 in pure code (programs.ts)
const four = programNames(["Fed Skilled Worker", "FSW", "fsw ", "Notary", "FSW"]);
const g4 = groupNames(four);
ok("AG18-CLOSEDa DW1 pass: \"Fed Skilled Worker\", \"FSW\", \"fsw \" and \"Notary\" → 4 names (trimmed, case kept) in 2 groups; FSW joins by its initials",
  four.length === 4 && g4.length === 2 && g4[0].names.map((n) => n.name).join("|") === "Fed Skilled Worker|FSW|fsw" && g4[0].joinedByInitials && g4[1].names[0].name === "Notary" && four.find((n) => n.name === "FSW")?.rows === 2, g4);
const apart = groupNames(programNames(["Fed Skilled Worker", "FSX", "fed skilled worker.", "Permanent Residence", "Provincial Request", "PR"]));
ok("AG18-CLOSEDa DW1 fail: \"FSX\" spells no name and \"PR\" spells two, so both stay apart; \"fed skilled worker.\" joins by BR-1 (case and punctuation)",
  apart.length === 5 && apart.some((g) => g.names.length === 1 && g.names[0].name === "FSX") && apart.some((g) => g.names.length === 1 && g.names[0].name === "PR") && apart[0].names.length === 2 && !apart[0].joinedByInitials, apart.map((g) => g.names.map((n) => n.name)));
const P1 = { key: "sample.program_a", label: "Sample Program A", version: 2 }, SV = { id: "00000000-0000-4000-8000-0000000000aa", label: "Notary", programKey: null };
ok("AG18-CLOSEDa DW1 pass: suggestions: Exact on an equal name, Near for a group joined by initials or a label spelt by a short name, none otherwise",
  suggestFor({ names: [{ name: "sample program a", rows: 1 }], joinedByInitials: false }, [P1], [SV])?.kind === "EXACT" && suggestFor({ names: [{ name: "notary", rows: 1 }], joinedByInitials: false }, [P1], [SV])?.to?.kind === "SERVICE"
  && suggestFor({ names: [{ name: "SPA", rows: 1 }], joinedByInitials: false }, [P1], [SV])?.kind === "NEAR" && suggestFor({ names: [{ name: "Sample Program A", rows: 1 }, { name: "SPA", rows: 1 }], joinedByInitials: true }, [P1], [SV])?.kind === "NEAR"
  && suggestFor({ names: [{ name: "Fed Skilled Worker", rows: 1 }], joinedByInitials: false }, [P1], [SV]) === null);

// ------------------------------------------------------------------------------- the scratch database and the app
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
// Review r3 I3: the port holds each program's combination row, so the check's three releases name real (Sample) rows.
sql(`insert into workspace (id, key, label) values ('00000000-0000-4000-8000-0000000000f0', 'ag18-check', 'Sample workspace');
  insert into program_def (id, workspace_id, program_node_key, node_kind, label, created_by) select ('00000000-0000-4000-8000-00000000010' || n)::uuid, '00000000-0000-4000-8000-0000000000f0', 'sample.node_' || n, 'CATEGORY', 'Sample ' || n, 'check' from generate_series(1, 3) n;
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) select ('00000000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-4000-8000-0000000000f0', ('00000000-0000-4000-8000-00000000010' || n)::uuid, 'sample.program_' || chr(96 + n), 'Sample Program ' || chr(64 + n), '[]', 'check' from generate_series(1, 3) n;`);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "IMPORT_CHECK_TARGET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db, Workspace } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { ImportService, NO_PROGRAM_LINE, NO_SUCH_PROGRAM } = await import("../api/src/platform/import/engine.ts");
const { ImportController } = await import("../api/src/platform/import/routes.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { CONSENT_PORT, consentStore } = await import("../api/src/platform/messages/consent/index.ts");
const { IMPORT_TARGETS, registerImportJobs } = await import("../api/src/features/platform-import.ts");
const { FrontOfficeImportTargets } = await import("../api/src/features/front-office-import-targets.ts");
const { importProgramsOver } = await import("../api/src/platform/import/import-programs.ts");
const { checkTargetWanted } = await import("../api/src/features/import-check-target.ts");
const { SampleMatterCheckTarget } = await import("../api/src/front-office/import-targets/sample-matter-check.ts");
const { ServicesController } = await import("../api/src/front-office/sales/services.ts");
const { SALES_PORTS } = await import("../api/src/front-office/sales/public.ts");
const { seedFirmFrontOffice } = await import("../api/src/front-office/firm-seed.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const local = new LocalIdentity("ag18ca-check-signing-key-0123456789abcdef", () => clock.now());
const targets = new ImportTargets<unknown>();
const files = fakeFiles(), jobs = fakeJobs(new FakeClock());

// A Sample pack: three combinations' newest releases, the third not startable (something is missing). Sample labels.
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
let releases = [
  { release: { version: 3, combinationId: id(1), combination: { label: "Sample Program A", combinationKey: "sample.program_a" } }, missing: [] as unknown[] },
  { release: { version: 1, combinationId: id(2), combination: { label: "Sample Program B", combinationKey: "sample.program_b" } }, missing: [] as unknown[] },
  { release: { version: 1, combinationId: id(3), combination: { label: "Sample Program C (not ready)", combinationKey: "sample.program_c" } }, missing: ["a form without its map"] as unknown[] },
];
let releaseReads = 0;
const programs = importProgramsOver(db, async () => { releaseReads++; return releases; });

// The spy target: what check() was given, by the row's name cell (nothing written anywhere).
const seen = new Map<string, CheckOptions | undefined>(), made: string[] = [];
const spy: ImportTarget<unknown> = {
  key: "spy_matter", label: "Spy matters", recordKind: "spy_matter", personalData: false, version: 1, keyField: "ref",
  fields: [{ key: "ref", label: "Reference", required: true, kind: "TEXT", aliases: [] }, { key: "program", label: "Program", required: false, kind: "PROGRAM", aliases: ["program"] }],
  check(c, opts) { seen.set(c.ref, opts); return "program" in c ? { reasons: [{ field: "program", rule: "raw_cell_seen" }] } : { values: { ref: c.ref, ...(opts?.program ? { program: opts.program } : {}) }, naturalKey: c.ref }; },
  async find() { return null; }, fills() { return []; },
  async create(_tx, _ctx, v) { made.push(`${v.ref}=${v.program ?? "-"}`); return { id: crypto.randomUUID() }; },
  async merge() { return { before: {} }; }, async workedOnSince() { return null; }, async remove() { /* none */ }, async restore() { /* none */ },
};
targets.register(spy);

type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely in checks, as in the other API checks
let base = "";
const call = async (method: string, path: string, o: { token?: string; body?: unknown; csv?: string } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": o.csv !== undefined ? "text/csv" : "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.csv ?? (o.body === undefined ? undefined : JSON.stringify(o.body)) });
  const text = await r.text(); let body: any = text; try { body = JSON.parse(text); } catch { /* text */ } // eslint-disable-line @typescript-eslint/no-explicit-any -- as above
  return { status: r.status, body };
};

let app: { close(): Promise<void> } | null = null;
let svc: InstanceType<typeof ImportService> | null = null;
try {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: IMPORT_TARGETS, useValue: targets }, { provide: CONSENT_PORT, useValue: consentStore }, Workspace, FrontOfficeImportTargets, { provide: SALES_PORTS, useValue: { audit: auditEvent, consent: consentStore } },
    { provide: ImportService, useFactory: (d: InstanceType<typeof Db>) => (svc = new ImportService({ db: d, audit: auditEvent, files, targets: targets as never, jobs, notifications: fakeNotifications(), programs })), inject: [Db] }];
  @Module({ controllers: [PlatformIdentityController, ImportController, ServicesController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  await registerImportJobs(jobs, svc!);
  targets.register(new SampleMatterCheckTarget(auditEvent, consentStore) as never);

  await seedSampleFirms(db);
  const FIRM_A = (await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-firm" } })).id, FIRM_B = (await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-solo" } })).id;
  for (const f of [FIRM_A, FIRM_B]) await db.$transaction(async (tx) => { if (!(await tx.foSalesSetup.findFirst({ where: { firmId: f } }))) await seedFirmFrontOffice(tx, f); });
  const signIn = async (actorId: string, firmKey = "sample-firm") => { const r = await call("POST", "/api/platform/session/local", { body: { firmKey, actorId, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const tR = await signIn("user-R");
  await call("POST", "/api/platform/imports/attestation", { token: tR, body: { version: "2026-11-25.1", confirm: true } });

  // ----------------------------------------------------------------------------- DW5: the service writer
  sql("delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key = 'agent/prospect:edit'");
  const tO = await signIn("user-O");
  const services0 = sql(`select count(*) from fo_service where firm_id = '${FIRM_A}'`);
  const no = await call("POST", "/api/front-office/services", { token: tO, body: { label: "Notary" } });
  ok("AG18-CLOSEDa DW5 fail: adding a service without agent/prospect:edit → 403, nothing made", no.status === 403 && sql(`select count(*) from fo_service where firm_id = '${FIRM_A}'`) === services0, no);
  const maxOrder = Number(sql(`select coalesce(max(sort_order), 0) from fo_service where firm_id = '${FIRM_A}'`));
  const add = await call("POST", "/api/front-office/services", { token: tR, body: { label: "  Notary " } });
  ok("AG18-CLOSEDa DW5 pass: with the key: \"Notary\" made in the session's firm, last in the order, one audit line",
    add.status === 201 && add.body.label === "Notary" && add.body.sortOrder === maxOrder + 1 && sql(`select firm_id from fo_service where id = '${add.body.id}'`) === FIRM_A && sql(`select count(*) from audit_event where action = 'fo.service.created' and entity_key = '${add.body.id}'`) === "1", add.body);
  const twice = await call("POST", "/api/front-office/services", { token: tR, body: { label: "NOTARY" } }), short = await call("POST", "/api/front-office/services", { token: tR, body: { label: "N" } }), extra = await call("POST", "/api/front-office/services", { token: tR, body: { label: "Ok name", firmId: FIRM_B } });
  ok("AG18-CLOSEDa DW5 fail: the same name in other letters, a 1-character name and an unknown field (a firm) → 422", twice.status === 422 && short.status === 422 && extra.status === 422 && twice.body.fields?.label, [twice.body, short.body, extra.status]);
  // Breaker M3 and its wildcard minor (#6425, 7e90c4be): case is folded in every alphabet, and % or _ are letters, not wildcards.
  const cyr = await call("POST", "/api/front-office/services", { token: tR, body: { label: "Рабочая виза" } }), cyrUp = await call("POST", "/api/front-office/services", { token: tR, body: { label: "РАБОЧАЯ ВИЗА" } });
  const acc = await call("POST", "/api/front-office/services", { token: tR, body: { label: "étude" } }), accUp = await call("POST", "/api/front-office/services", { token: tR, body: { label: "ÉTUDE" } });
  ok("AG18-CLOSEDa M3 fail: the same name in non-English capitals is refused 422 (Cyrillic, accented)", cyr.status === 201 && cyrUp.status === 422 && acc.status === 201 && accUp.status === 422, [cyr.status, cyrUp.status, acc.status, accUp.status]);
  const wild = await call("POST", "/api/front-office/services", { token: tR, body: { label: "Notar_" } });
  ok("AG18-CLOSEDa M3 pass: \"Notar_\" is its own name (an underscore is no wildcard for \"Notary\")", wild.status === 201, wild.body);
  const NOTARY = add.body.id as string;
  const OTHER = (await db.foService.create({ data: { firmId: FIRM_B, label: "Other firm's service", sortOrder: 99, createdBy: "seed:test" } })).id;

  // ----------------------------------------------------------------------------- DW1 through the route
  const FILE = ["Ref,Program", "r1,Fed Skilled Worker", "r2,FSW", "r3,fsw ", "r4,Notary", "r5,Sample Program A", "r6,Fed Skilled Worker", "r7,"].join("\r\n") + "\r\n";
  const up = await call("POST", "/api/platform/imports?target=spy_matter&source=Old%20CRM", { token: tR, csv: FILE });
  const pg = await call("GET", `/api/platform/imports/${up.body.id}/programs?column=Program`, { token: tR });
  type G = { names: { name: string; rows: number }[]; rows: number; suggestion: { kind: string; to: { kind: string; key?: string; id?: string } } | null; choice: { to: unknown; confirmed: boolean }; fromSaved: boolean; gone: boolean };
  const groups = (pg.body.groups ?? []) as G[], gOf = (n: string) => groups.find((g) => g.names.some((x) => x.name === n))!;
  ok("AG18-CLOSEDa DW1 pass (route): the column's 5 names in 3 groups; \"Fed Skilled Worker\", \"FSW\", \"fsw\" one group of 4 rows (Near: joined by initials, no pack match: no suggestion); the empty cell is no name",
    pg.status === 200 && groups.length === 3 && gOf("FSW") === gOf("fsw") && gOf("FSW") === gOf("Fed Skilled Worker") && gOf("FSW").rows === 4 && gOf("FSW").suggestion === null, pg.body);
  ok("AG18-CLOSEDa DW1 pass (route): \"Notary\" Exact to the firm's service, \"Sample Program A\" Exact to the program; nothing confirmed; the not-startable program is not offered",
    gOf("Notary").suggestion?.kind === "EXACT" && gOf("Notary").suggestion?.to.id === NOTARY && gOf("Sample Program A").suggestion?.to.key === "sample.program_a" && groups.every((g) => !g.choice.confirmed)
    && pg.body.programs.map((p: { key: string }) => p.key).join() === "sample.program_a,sample.program_b" && pg.body.services.some((s: { id: string }) => s.id === NOTARY) && !pg.body.services.some((s: { id: string }) => s.id === OTHER), pg.body);
  const badCol = await call("GET", `/api/platform/imports/${up.body.id}/programs?column=Nope`, { token: tR });
  ok("AG18-CLOSEDa DW1 fail (route): a column that is not the file's → 422", badCol.status === 422, badCol.body);

  const cols = { Ref: "ref", Program: "program" };
  const FSW = ["Fed Skilled Worker", "FSW", "fsw"], PA = { kind: "PROGRAM", key: "sample.program_a" };
  // ----------------------------------------------------------------------------- DW2: unconfirmed → nothing
  seen.clear();
  const d1 = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: FSW, to: { kind: "PROGRAM", key: "sample.program_b" }, confirmed: false }, { names: ["Notary"], to: { kind: "SERVICE", id: NOTARY }, confirmed: false }, { names: ["Sample Program A"], to: PA, confirmed: false }] } } });
  const rows1 = (await call("GET", `/api/platform/imports/${up.body.id}/rows`, { token: tR })).body.rows as { row: number; outcome: string; reasons: { rule: string; words: string }[] }[];
  ok("AG18-CLOSEDa DW2 pass: every group left unconfirmed → the preview runs (no 422), each of the 7 rows carries \"No program or service: not imported as a case\" and the preview counts 7",
    d1.status === 201 && d1.body.noProgram === 7 && rows1.length === 7 && rows1.every((r) => r.outcome === "CREATE" && r.reasons.some((x) => x.rule === "no_program" && x.words === NO_PROGRAM_LINE)), { d1: d1.body, rows1 });
  ok("AG18-CLOSEDa DW2 fail: nothing on a suggestion: check() got program null for every row (the raw cell never reached it)", seen.size === 7 && [...seen.values()].every((o) => o !== undefined && o.program === null), [...seen]);

  // ----------------------------------------------------------------------------- DW3, DW4: confirmed groups
  seen.clear();
  const d2 = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: FSW, to: { kind: "PROGRAM", key: "sample.program_b" }, confirmed: true }, { names: ["Notary"], to: { kind: "SERVICE", id: NOTARY }, confirmed: true }, { names: ["Sample Program A"], to: PA, confirmed: false }] } } });
  ok("AG18-CLOSEDa DW3 pass: a confirmed group passes the pack program's combination key to check() (r1, r2, r3, r6 → PROGRAM:sample.program_b)", d2.status === 201 && ["r1", "r2", "r3", "r6"].every((r) => seen.get(r)?.program === "PROGRAM:sample.program_b"), [...seen]);
  ok("AG18-CLOSEDa DW4 pass: a group mapped to a service passes the service id (r4 → SERVICE:<Notary's id>)", seen.get("r4")?.program === `SERVICE:${NOTARY}`, seen.get("r4"));
  ok("AG18-CLOSEDa DW3 fail: the group still unconfirmed (r5) and the empty cell (r7) get no program; the preview counts 2", seen.get("r5")?.program === null && seen.get("r7")?.program === null && d2.body.noProgram === 2, d2.body);
  const stored = (await db.platImportBatch.findUniqueOrThrow({ where: { id: up.body.id } })).mapping as { programs?: { groups: { names: string[]; to: { kind: string; key?: string; version?: number } | null }[] } };
  ok("AG18-CLOSEDa DW3 pass: the batch keeps the map with the release version it was made against (sample.program_b v1)", stored.programs?.groups.find((g) => g.names.includes("FSW"))?.to?.version === 1, stored);
  const notReady = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: FSW, to: { kind: "PROGRAM", key: "sample.program_c" }, confirmed: true }] } } });
  const unknownKey = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: FSW, to: { kind: "PROGRAM", key: "made.up" }, confirmed: false }] } } });
  ok("AG18-CLOSEDa DW3 fail: a program whose newest release is not startable, and a key not in the pack (even unconfirmed) → 404", notReady.status === 404 && notReady.body.detail === NO_SUCH_PROGRAM && unknownKey.status === 404, [notReady.body, unknownKey.body]);

  // ----------------------------------------------------------------------------- DW7: another firm's service
  const other = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: ["Notary"], to: { kind: "SERVICE", id: OTHER }, confirmed: true }] } } });
  ok("AG18-CLOSEDa DW7 fail: another firm's service id → 404, in the same words as a program not in the pack", other.status === 404 && other.body.detail === notReady.body.detail && other.body.code === notReady.body.code, other.body);
  // Review I1 (#6425, 7e90c4be): a program name is one cell, so any cell the file reader accepts can be previewed.
  const { MAX_CELL } = await import("../api/src/platform/import/csv.ts");
  const { MAX_PROGRAM_NAME } = await import("../ports/import-target.ts");
  const longName = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: ["P".repeat(290)], to: null, confirmed: false }] } } });
  ok("AG18-CLOSEDa I1 pass: a 290-character program name previews (the name limit is the CSV cell limit)", longName.status < 300 && MAX_PROGRAM_NAME === MAX_CELL, { status: longName.status, detail: longName.body?.detail, MAX_PROGRAM_NAME, MAX_CELL });
  const tooLong = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: ["P".repeat(MAX_CELL + 1)], to: null, confirmed: false }] } } });
  ok("AG18-CLOSEDa I1 fail: a name longer than any cell the reader accepts is refused (400 or 422)", tooLong.status === 400 || tooLong.status === 422, tooLong.status);
  const twoGroups = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [{ names: ["FSW"], to: null, confirmed: true }, { names: ["FSW", "Notary"], to: null, confirmed: true }] } } });
  ok("AG18-CLOSEDa DW7 fail: a name in two groups → 422 naming it", twoGroups.status === 422 && /"FSW"/.test(twoGroups.body.detail), twoGroups.body);

  // ----------------------------------------------------------------------------- DW9: the map is in the code
  const mapA = { groups: [{ names: FSW, to: { kind: "PROGRAM", key: "sample.program_b" }, confirmed: true }, { names: ["Notary"], to: { kind: "SERVICE", id: NOTARY }, confirmed: true }, { names: ["Sample Program A"], to: PA, confirmed: true }] };
  const hA = (await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: mapA } })).body.dryRunHash;
  const rA2 = await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [...mapA.groups].reverse() } } }), hA2 = rA2.body.dryRunHash;
  const hB = (await call("POST", `/api/platform/imports/${up.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [mapA.groups[0], mapA.groups[1], { ...mapA.groups[2], confirmed: false }] } } })).body.dryRunHash;
  ok("AG18-CLOSEDa DW9 pass: the same map in another order keeps the code", typeof hA === "string" && hA === hA2, [hA, rA2.body]);
  const stale = await call("POST", `/api/platform/imports/${up.body.id}/run`, { token: tR, body: { dryRunHash: hA } });
  ok("AG18-CLOSEDa DW9 fail: unconfirming one group (columns unchanged) gives a new code, and Import with the old code is refused DRY_RUN_CHANGED", hB !== hA && stale.status === 409 && stale.body.code === "DRY_RUN_CHANGED", [hA, hB, stale.body]);
  // Breaker M1 (#6425, 7e90c4be): a service switched off after the preview stops Import before anything is written.
  made.length = 0;
  sql(`update fo_service set active = false where id = '${NOTARY}'`);
  const offNow = await call("POST", `/api/platform/imports/${up.body.id}/run`, { token: tR, body: { dryRunHash: hB } }); await jobs.runDue();
  const offState = sql(`select state from plat_import_batch where id = '${up.body.id}'`);
  sql(`update fo_service set active = true where id = '${NOTARY}'`);
  ok("AG18-CLOSEDa M1 fail: a mapped service switched off after the preview → Import 409 PROGRAMS_CHANGED, nothing written, the preview still ready",
    offNow.status === 409 && offNow.body.code === "PROGRAMS_CHANGED" && made.length === 0 && offState === "DRY_RUN_READY", [offNow.body, made, offState]);
  made.length = 0;
  const go = await call("POST", `/api/platform/imports/${up.body.id}/run`, { token: tR, body: { dryRunHash: hB } }); await jobs.runDue();
  ok("AG18-CLOSEDa DW3/DW4 pass: the run writes what the preview showed: the program's key, the service's id, nothing for the unconfirmed group",
    go.status === 201 && made.sort().join(" ") === `r1=PROGRAM:sample.program_b r2=PROGRAM:sample.program_b r3=PROGRAM:sample.program_b r4=SERVICE:${NOTARY} r5=- r6=PROGRAM:sample.program_b r7=-`, made);

  // Breaker r2 (#6425, 0d4ae8c6): a change after Import was accepted (before the job writes) is caught in each row's write.
  made.length = 0;
  const upL = await call("POST", "/api/platform/imports?target=spy_matter&source=Late%20CRM", { token: tR, csv: FILE });
  const hL = (await call("POST", `/api/platform/imports/${upL.body.id}/dry-run`, { token: tR, body: { columns: cols, programs: { groups: [mapA.groups[0], mapA.groups[1], { ...mapA.groups[2], confirmed: false }] } } })).body.dryRunHash;
  const goL = await call("POST", `/api/platform/imports/${upL.body.id}/run`, { token: tR, body: { dryRunHash: hL } });
  sql(`update fo_service set active = false where id = '${NOTARY}'`);
  releases = [releases[0], { ...releases[1], missing: ["retired form"] }, releases[2]];
  const reads0 = releaseReads;
  await jobs.runDue();
  const readsInJob = releaseReads - reads0;
  sql(`update fo_service set active = true where id = '${NOTARY}'`);
  releases = [releases[0], { ...releases[1], missing: [] }, releases[2]];
  ok("AG18-CLOSEDa review r3 I3: a run reads the configuration once, not once a row (7 rows, 5 with a program or service)", readsInJob === 1, readsInJob);
  // Review r3 I4: the row's check holds its service and its program's combination until the write commits.
  const SVC_PICK = `SERVICE:${NOTARY}`, PROG_PICK = "PROGRAM:sample.program_a";
  const check = await programs.offeredCheck(FIRM_A);
  const blocked = (q: string) => { try { sql(`set lock_timeout = '500ms'; ${q}`); return "not blocked"; } catch (e) { return /lock timeout/i.test(String((e as { stderr?: string }).stderr ?? e)) ? "blocked" : String((e as { stderr?: string }).stderr ?? e).slice(0, 200); } };
  const held = await db.$transaction(async (tx) => {
    const offeredNow = [await check(tx, SVC_PICK), await check(tx, PROG_PICK)];
    return { offeredNow, service: blocked(`update fo_service set active = false where id = '${NOTARY}'`), program: blocked(`update combination set retired_at = now() where combination_key = 'sample.program_a'`) };
  });
  const after = blocked(`update fo_service set active = true where id = '${NOTARY}'`);
  ok("AG18-CLOSEDa review r3 I4 fail: while a row's write is open, switching its service off and retiring its program each wait for it (lock timeout); after its commit they go through",
    held.offeredNow.every(Boolean) && held.service === "blocked" && held.program === "blocked" && after === "not blocked", { held, after });
  sql(`update combination set retired_at = now() where combination_key = 'sample.program_a'`);
  const retiredRow = await db.$transaction(async (tx) => [await check(tx, PROG_PICK), await check(tx, "PROGRAM:sample.program_c")]);
  sql(`update combination set retired_at = null where combination_key = 'sample.program_a'`);
  ok("AG18-CLOSEDa review r3 I3 fail: a program retired after the run read what is offered, and one never startable, are not offered in the row's write", retiredRow.join() === "false,false", retiredRow);
  const goneRows = sql(`select string_agg(row_number::text, ',' order by row_number) from plat_import_row where batch_id = '${upL.body.id}' and phase = 'RUN' and outcome = 'ERROR' and reasons @> '[{"rule":"program_gone"}]'`);
  ok("AG18-CLOSEDa breaker r2 fail: Import accepted (201), then the service switched off and the program retired before the job writes → those rows are errors (program_gone), nothing written for them; the unmapped rows still run",
    goL.status === 201 && made.sort().join(" ") === "r5=- r7=-" && goneRows === "1,2,3,4,6", [goL.status, made, goneRows]);
  const endL = sql(`select state || '|' || coalesce((select count(*) from plat_import_row where batch_id = '${upL.body.id}' and phase = 'RUN' and outcome = 'ERROR'), 0) from plat_import_batch where id = '${upL.body.id}'`);
  ok("AG18-CLOSEDa review r3 N4: that batch ends PARTIAL with its 5 gone rows as errors", endL === "PARTIAL|5", endL);
  const viewL = await call("GET", `/api/platform/imports/${upL.body.id}/rows`, { token: tR });
  ok("AG18-CLOSEDa breaker r2: the row's reason reads in words", JSON.stringify(viewL.body).includes("was retired or switched off after the import started"), JSON.stringify(viewL.body).slice(0, 400));

  // ----------------------------------------------------------------------------- DW8: the saved mapping comes back
  const saved = Number(sql(`select count(*) from plat_import_mapping where source_name = 'Old CRM' and target_key = 'spy_matter' and mapping->'programs' is not null`));
  const FILE2 = ["Ref,Program", "s1,FSW", "s2,Notary", "s3,Sample Program B", "s4,Fed Skilled Worker"].join("\r\n") + "\r\n";
  const up2 = await call("POST", "/api/platform/imports?target=spy_matter&source=Old%20CRM", { token: tR, csv: FILE2 });
  const pg2 = await call("GET", `/api/platform/imports/${up2.body.id}/programs?column=Program`, { token: tR });
  const g2 = (pg2.body.groups ?? []) as G[], g2Of = (n: string) => g2.find((g) => g.names.some((x) => x.name === n))!;
  ok("AG18-CLOSEDa DW8 pass: the saved map reloads: \"FSW\" and \"Fed Skilled Worker\" one group, confirmed to sample.program_b; \"Notary\" confirmed to the service; the banner flag set",
    saved === 1 && pg2.body.fromSaved === true && g2Of("FSW") === g2Of("Fed Skilled Worker") && g2Of("FSW").choice.confirmed && (g2Of("FSW").choice.to as { key: string }).key === "sample.program_b" && g2Of("Notary").choice.confirmed && (g2Of("Notary").choice.to as { id: string }).id === NOTARY, pg2.body);
  ok("AG18-CLOSEDa DW8 fail: a name the saved map does not have (\"Sample Program B\") comes as a new group, unconfirmed (its Exact suggestion pre-selected only)",
    !g2Of("Sample Program B").fromSaved && !g2Of("Sample Program B").choice.confirmed && g2Of("Sample Program B").suggestion?.kind === "EXACT", g2Of("Sample Program B"));
  releases = [releases[0], { ...releases[1], missing: ["retired form"] }, releases[2]];
  const pg3 = await call("GET", `/api/platform/imports/${up2.body.id}/programs?column=Program`, { token: tR });
  const g3 = (pg3.body.groups ?? []) as G[];
  ok("AG18-CLOSEDa DW8 fail: a saved program whose newest release is no longer startable comes back unconfirmed, marked gone", g3.find((g) => g.names.some((x) => x.name === "FSW"))?.gone === true && !g3.find((g) => g.names.some((x) => x.name === "FSW"))?.choice.confirmed, g3);
  releases = [releases[0], { ...releases[1], missing: [] }, releases[2]];

  // ----------------------------------------------------------------------------- DW6: the check-only target
  const people0 = Number(sql(`select count(*) from fo_person where firm_id = '${FIRM_A}'`));
  const FILE3 = ["First name,Last name,Email,Program", "Client,M1,m1@client.test,Sample Program A", "Client,M2,m2@client.test,Old matter type", "Client,M3,m3@client.test,"].join("\r\n") + "\r\n";
  const up3 = await call("POST", "/api/platform/imports?target=sample_matter_check&source=Old%20CRM", { token: tR, csv: FILE3 });
  ok("AG18-CLOSEDa DW6 pass: the check-only target offers the program column from its header", up3.status === 201 && up3.body.mapping.columns.Program === "program" && up3.body.programField === "program", up3.body);
  const d3 = await call("POST", `/api/platform/imports/${up3.body.id}/dry-run`, { token: tR, body: { columns: up3.body.mapping.columns, programs: { groups: [{ names: ["Sample Program A"], to: PA, confirmed: true }, { names: ["Old matter type"], to: null, confirmed: true }] } } });
  const rows3 = (await call("GET", `/api/platform/imports/${up3.body.id}/rows`, { token: tR })).body.rows as { row: number; outcome: string; reasons: { words: string }[] }[];
  ok("AG18-CLOSEDa DW6 pass: the preview: 3 people to create; rows 2 (\"Not a case\") and 3 (no program) read BUILD-13's line, counted 2; row 1 has none",
    d3.status === 201 && d3.body.totals.CREATE === 3 && d3.body.noProgram === 2 && rows3[0].reasons.length === 0 && [rows3[1], rows3[2]].every((r) => r.reasons.map((x) => x.words).join() === NO_PROGRAM_LINE), rows3);
  await call("POST", `/api/platform/imports/${up3.body.id}/run`, { token: tR, body: { dryRunHash: d3.body.dryRunHash } }); await jobs.runDue();
  const m2 = sql(`select count(*) from fo_person where firm_id = '${FIRM_A}' and email = 'm2@client.test'`);
  ok("AG18-CLOSEDa DW6 pass: the unmapped group's case row is skipped as a case and its client still imports (Client M2 made; 3 people in all)", m2 === "1" && Number(sql(`select count(*) from fo_person where firm_id = '${FIRM_A}'`)) === people0 + 3, m2);
  ok("AG18-CLOSEDa DW6 fail: only the mapped row's matter is recorded (one check-only line, naming PROGRAM:sample.program_a); none for the skipped rows",
    sql("select count(*) from audit_event where action = 'platform.import.check_matter'") === "1" && sql("select detail->>'program' from audit_event where action = 'platform.import.check_matter'") === "PROGRAM:sample.program_a");
  let prodRefused = false; try { checkTargetWanted({ IMPORT_CHECK_TARGET: "1" }, "production"); } catch { prodRefused = true; }
  ok("AG18-CLOSEDa DW6 pass/fail (scaffolding): IMPORT_CHECK_TARGET=1 registers it locally, unset never; in production the start-up is refused",
    checkTargetWanted({ IMPORT_CHECK_TARGET: "1" }, "local") && !checkTargetWanted({}, "local") && !checkTargetWanted({ IMPORT_CHECK_TARGET: "0" }, "test") && prodRefused);
  const person = await call("POST", "/api/platform/imports?target=person&source=People%20file", { token: tR, csv: "Email,First name\r\np1@client.test,P\r\n" });
  const pgPerson = await call("GET", `/api/platform/imports/${person.body.id}/programs?column=Email`, { token: tR });
  ok("AG18-CLOSEDa pass: People has no program field, so its import is as before (no program step, no note)", person.body.programField === null && pgPerson.body.field === null && pgPerson.body.groups.length === 0 && !("programs" in person.body.mapping), [person.body.mapping, pgPerson.body]);
  ok("AG18-CLOSEDa fail (Copilot on #6425): the programs read of a target without a program field lists none of the firm's programs or services, and reads no configuration",
    pgPerson.status === 200 && pgPerson.body.programs?.length === 0 && pgPerson.body.services?.length === 0, pgPerson.body);
  // Copilot on #6425: a saved map none of whose names are in this file still marks this file's groups "New in this file".
  const { uiGroups } = await import("../web/src/modules/platform/import/contract.ts");
  const g0 = { id: "g1", names: [{ name: "Brand new", rows: 1 }], joinedByInitials: false, suggestion: null, choice: { to: null, confirmed: false }, fromSaved: false, gone: false, rows: 1 };
  const ui = uiGroups({ field: "program", column: "Program", fromSaved: true, groups: [g0], programs: [], services: [] } as never);
  const uiNoSaved = uiGroups({ field: "program", column: "Program", fromSaved: false, groups: [g0], programs: [], services: [] } as never);
  ok("AG18-CLOSEDa fail (Copilot on #6425): with a saved map whose names are all absent, the file's group is marked new; with no saved map it is not", ui[0].isNew === true && uiNoSaved[0].isNew === false, [ui[0], uiNoSaved[0]]);
} catch (e) {
  ok("AG18-CLOSEDa: the check ran to its end", false, String((e as Error).stack ?? e).slice(0, 800));
} finally {
  await app?.close(); await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
