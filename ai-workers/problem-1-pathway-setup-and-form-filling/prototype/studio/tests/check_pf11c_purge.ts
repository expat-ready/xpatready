// PF-11c part 2 (R1.105; SA-2-21, SA-11-18, SA-11 BR-1, BR-8; contracts §7 "Firm exit"): after the close, a closed firm's
// live data leaves module by module, with a deletion record. A pass and a fail per line. A scratch database (removed), the
// Sample firms, a fake clock, the fake archive and alerts; firm A is closed by part 1's own FirmClosure first (PF-5's hold
// and notices, a faked PF-11 export). No server, no browser, no model call (US$0).
//   tsx studio/tests/check_pf11c_purge.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@prisma/client";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeAlerts } from "../ports/alert.ts";
import { fakeAuditArchive } from "../api/src/platform/audit/write-once/fake.ts";
import { FakeClock } from "../ports/clock.ts";
import { firmPurgePortContract, purgerCases } from "../ports/contracts/firm-purge-port.contract.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { EVENT } from "../ports/events.ts";
import { fakeFirmPurge, type FirmPurger } from "../ports/firm-purge.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { fakeMail } from "../ports/mail.ts";

type Tx = Prisma.TransactionClient;
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BREW = "/opt/homebrew/opt/postgresql@18/bin", bin = (n: string) => (existsSync(join(BREW, n)) ? join(BREW, n) : n);
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf11cp_${process.pid}`, urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => { try { return execFileSync(bin("psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); } catch (e) { throw new Error(`psql: ${String((e as { stderr?: unknown }).stderr ?? e).trim()}`, { cause: e }); } };
const sqlFails = (q: string, like?: RegExp) => { try { sql(q); return false; } catch (e) { return like ? like.test(String(e)) : true; } };
/** As a firm's own app session (xr_app, PF-12's wall): the query in one transaction in that firm's scope. */
const asFirmFails = (firm: string, q: string, like: RegExp) => { try { execFileSync(bin("psql"), [`postgresql://xr_app@127.0.0.1:54329/${DB}`, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", `begin; select set_config('app.firm_id', '${firm}', true); ${q}; commit;`], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

execFileSync(bin("dropdb"), [...PG, "--if-exists", DB]); execFileSync(bin("createdb"), [...PG, DB]);
// Rev 16.7 (amendment 6): the deletion record's migration is measured right after it runs, never assumed the newest.
const MINE = "20261207060000_shared__pf11c_firm_deletion";
let measuredAfterMine: string | null = null;
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) {
  execFileSync(bin("psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  if (d === MINE) measuredAfterMine = sql(`select string_agg(c.conname, ',' order by c.conname) from pg_constraint c where c.conrelid = 'plat_firm_deletion'::regclass`) + "|" + sql(`select relforcerowsecurity from pg_class where relname = 'plat_firm_deletion'`);
}
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { verifyChain } = await import("../api/src/platform/audit/chain/verify.ts");
const { ExitNotices } = await import("../api/src/platform/billing/exit-notices.ts");
const { CLOSED_ACTION, FirmClosure } = await import("../api/src/platform/firm-closure/closure.ts");
const { BACKUP_DAYS, FirmPurge, PURGE_ACTOR, PURGE_KEPT_TABLES, PURGE_CRON, PURGE_HELD_ACTION, PURGE_QUEUE, PURGE_ZONE, PURGED_ACTION, backupExpiresAt, purgeKeyOf } = await import("../api/src/platform/firm-closure/purge.ts");
const { FirmPurgeRegistry } = await import("../api/src/platform/firm-closure/purge-registry.ts");
const { PLATFORM_PURGE_TABLES, platformPurger } = await import("../api/src/platform/firm-closure/platform-purger.ts");
const { bypassUses, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { PgLegalHolds } = await import("../api/src/platform/register/holds/adapter.ts");
const closureFeature = (await import("../api/src/features/platform-firm-closure.ts")).default;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const DAY = 86_400_000, T0 = new Date("2026-12-01T15:00:00Z"), at = (d: number, h = 1) => new Date(T0.getTime() + d * DAY + h * 3_600_000);
const fake = new FakeClock(T0.toISOString());
const mail = fakeMail(), alerts = fakeAlerts(), archive = fakeAuditArchive(() => fake.now());
const holds = new PgLegalHolds();
const firmOf = (key: string) => sql(`select id from platform_firm where key = '${key}'`);
const statusOf = (firm: string) => sql(`select status from platform_firm where id = '${firm}'`);
const count = (table: string, firm: string) => Number(sql(`select count(*) from "${table}" where firm_id = '${firm}'`));
const lines = (firm: string, action: string) => Number(sql(`select count(*) from audit_event where firm_id = '${firm}' and action = '${action}'`));
const allLines = (firm: string) => Number(sql(`select count(*) from audit_event where firm_id = '${firm}'`));
const records = (firm: string) => Number(sql(`select count(*) from plat_firm_deletion where firm_id = '${firm}'`));
const alertsFor = (firm: string, rule: string) => alerts.raised.filter((a) => a.kind === "firm_closure_blocked" && a.detail.firmId === firm && a.detail.rule === rule).length;
const firmTables = () => sql(`select c.table_name from information_schema.columns c join information_schema.tables t on t.table_name = c.table_name and t.table_schema = c.table_schema where c.table_schema = 'public' and c.column_name = 'firm_id' and t.table_type = 'BASE TABLE' order by 1`).split("\n").filter(Boolean);
const countsOf = (firm: string) => Object.fromEntries(firmTables().map((t) => [t, count(t, firm)]));

// The test module: a scratch ledger with PF-12's wall; its money rows are a floored class (client_financial, rule 3).
const TEST_TABLE = "pf11c_test_ledger";
const testPurger: FirmPurger<Tx> = {
  module: "testing.ledger",
  tables: [TEST_TABLE],
  async kept(tx, o) {
    const rows = await tx.$queryRawUnsafe<{ r: Record<string, unknown> }[]>(`select to_jsonb(x) as r from ${TEST_TABLE} x where x.firm_id = $1::uuid and x.kind = 'money' order by x.id`, o.firmId);
    return rows.length ? [{ cls: "client_financial", table: TEST_TABLE, rows: rows.map((x) => x.r) }] : [];
  },
  async purge(tx, o) {
    const n = await tx.$executeRawUnsafe(`delete from ${TEST_TABLE} where firm_id = $1::uuid`, o.firmId);
    return n ? { outcome: "PURGED", rows: n, note: `${TEST_TABLE} ${n}` } : { outcome: "NOTHING", rows: 0, note: "no rows" };
  },
};
const registryWith = (...ps: FirmPurger<Tx>[]) => { const r = new FirmPurgeRegistry(); for (const p of ps) r.register(p); return r; };
const deps = { db, audit: auditEvent, archive, holds, registry: registryWith(testPurger, platformPurger), keptTables: [] as string[], alerts: () => alerts, now: () => fake.now() };
const purge = new FirmPurge(deps);

try {
  // ------------------------------------------------------------------------------------------- the migration (rev 16.7)
  ok("migration pass: measured right after its own migration, plat_firm_deletion has its facts check, its unique firm and a forced wall",
    measuredAfterMine !== null && /plat_firm_deletion_facts/.test(measuredAfterMine) && /plat_firm_deletion_pkey/.test(measuredAfterMine) && measuredAfterMine.endsWith("|t"), measuredAfterMine);

  // ------------------------------------------------------------------------------------------- FirmPurgePort's contract
  {
    const rFake = await runContract(firmPurgePortContract, "fakeFirmPurge", () => fakeFirmPurge(), ok);
    const rReal = await runContract(firmPurgePortContract, "FirmPurgeRegistry", () => new FirmPurgeRegistry(), ok);
    ok("port pass/fail: FirmPurgePort's contract on fakeFirmPurge and FirmPurgeRegistry (order kept, a module once, a bad name or a missing function refused)",
      [rFake, rReal].every((r) => r.failed.length === 0 && r.passed.length === 3), [rFake, rReal]);
  }

  sql(`create table ${TEST_TABLE} (id serial primary key, firm_id uuid not null, kind text not null, amount int not null)`);
  sql(`alter table ${TEST_TABLE} enable row level security, force row level security`);
  sql(`create policy pf12_firm on ${TEST_TABLE} using (firm_id = platform_session_firm()) with check (firm_id = platform_session_firm())`);
  sql(`grant select, insert, update, delete on ${TEST_TABLE} to xr_app; grant usage on sequence ${TEST_TABLE}_id_seq to xr_app`);
  // The passes below stand in for part 2b: every firm table the two purgers here do not name counts as covered. The
  // production list (PURGE_KEPT_TABLES) is proven to block today in "fail (review r2 M3)".
  const FIRM_TABLES = `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition and a.attname in ('firm_id', 'firm_key') and not a.attisdropped group by 1 order by 1`;
  deps.keptTables.push(...sql(FIRM_TABLES).split("\n").filter((t) => t !== TEST_TABLE && !PLATFORM_PURGE_TABLES.some((p) => p.table === t)));
  sql(`insert into platform_setting_definition (key, owner_module, description, value_schema, default_value, change_permission, updated_at) values ('pf11cp.one', 'platform', 'Purge check (Sample)', '{}', '0', 'agent/settings:edit', now()), ('pf11cp.two', 'platform', 'Purge check (Sample)', '{}', '0', 'agent/settings:edit', now())`);
  const ledger = (firm: string) => sql(`insert into ${TEST_TABLE} (firm_id, kind, amount) values ('${firm}', 'money', 1200), ('${firm}', 'money', 300), ('${firm}', 'note', 0)`);

  // ------------------------------------------------------------------------------------------- each purger's own rules (4, 5)
  {
    const newFirm = () => { const id = randomUUID(); sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${id}', 'pf11cp-${id.slice(0, 8)}', 'Purge check firm (Sample)', 'CA', 'ACTIVE', 'pf11cp-${id.slice(0, 8)}@example.test', now())`); return id; };
    const run = <T,>(firm: string, fn: (tx: Tx) => Promise<T>) => withFirm(firm, () => db.$transaction((tx) => fn(tx)));
    for (const c of purgerCases<Tx>(async () => ({
      purger: platformPurger, run,
      seed: async () => { const f1 = newFirm(), f2 = newFirm(); for (const f of [f1, f2]) sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${f}', 'pf11cp.one', '1', 'seed:pf11cp'), ('${f}', 'pf11cp.two', '2', 'seed:pf11cp')`); return { order: { firmId: f1, deletionId: randomUUID() }, otherFirmId: f2 }; },
      rowsOf: async (f) => PLATFORM_PURGE_TABLES.reduce((n, t) => n + count(t.table, f), 0),
    }))) ok(`platform purger pass/fail (rules 4-5): ${c.name}`, await c.run().then(() => true, (e) => { console.log(String(e?.message ?? e), e?.detail ?? ""); return false; }));
    for (const c of purgerCases<Tx>(async () => ({
      purger: testPurger, run,
      seed: async () => { const f1 = newFirm(), f2 = newFirm(); ledger(f1); ledger(f2); return { order: { firmId: f1, deletionId: randomUUID() }, otherFirmId: f2 }; },
      rowsOf: async (f) => count(TEST_TABLE, f),
    }))) ok(`test module pass/fail (rules 4-5): ${c.name}`, await c.run().then(() => true, (e) => { console.log(String(e?.message ?? e), e?.detail ?? ""); return false; }));
    const leaking: FirmPurger<Tx> = { ...testPurger, module: "testing.leaks", async kept(tx, o) { const rows = await tx.$queryRawUnsafe<{ r: Record<string, unknown> }[]>(`select to_jsonb(x) as r from ${TEST_TABLE} x where x.firm_id <> $1::uuid limit 1`, o.firmId); return [{ cls: "client_financial", table: TEST_TABLE, rows: rows.map((x) => x.r) }]; } };
    const leakCase = purgerCases<Tx>(async () => ({ purger: leaking, run: (firm, fn) => db.$transaction((tx) => fn(tx)),
      seed: async () => { const f1 = newFirm(), f2 = newFirm(); ledger(f1); ledger(f2); return { order: { firmId: f1, deletionId: randomUUID() }, otherFirmId: f2 }; }, rowsOf: async (f) => count(TEST_TABLE, f) }))[2]!;
    ok("contract fail (review I3): a purger whose kept() answers another firm's row (to_jsonb's firm_id) fails the contract's own case", await leakCase.run().then(() => false, () => true));
    ok("platform purger fail: platform_firm, platform_staff, platform_session_revocation and audit_event are never on its list",
      !PLATFORM_PURGE_TABLES.some((t) => ["platform_firm", "platform_staff", "platform_session_revocation", "audit_event", "plat_firm_deletion"].includes(t.table)));
  }

  // ------------------------------------------------------------------------------------------- the job and the feature
  {
    const jc = new FakeClock("2026-12-01T05:00:00Z"), jobs = fakeJobs(jc);
    await new FirmPurge({ ...deps, now: () => jc.now() }).register(jobs);
    await jc.set("2026-12-01T12:40:00Z"); const early = jobs.jobs.filter((j) => j.name === PURGE_QUEUE).length;
    await jc.set("2026-12-01T12:50:00Z"); const first = jobs.jobs.filter((j) => j.name === PURGE_QUEUE).length;
    ok("job pass: the purge runs daily on PF-14's runner at 07:45 Toronto, after the close's 07:30", PURGE_CRON === "45 7 * * *" && PURGE_ZONE === "America/Toronto" && early === 0 && first === 1, { early, first });
    const use = bypassUses()[`job:${PURGE_QUEUE}`];
    ok("job fail: its bypass use is declared beside it (P-785 (2)), outside a request only, audited per firm", use?.outside === true && use.audit === "per-firm" && use.routes.length === 0, use);
    const p = (closureFeature.providers ?? []) as { provide?: unknown; inject?: unknown[] }[];
    ok("feature pass: platform-firm-closure.ts provides the registry, the close and the purge, and no route",
      p.length === 3 && p[0] === FirmPurgeRegistry as unknown && p[1].provide === FirmClosure && p[2].provide === FirmPurge && (p[2].inject?.length ?? 0) === 6 && !("controllers" in closureFeature));
  }

  // ------------------------------------------------------------------------------------------- close firm A with part 1
  await seedSampleFirms(db);
  const A = firmOf("sample-firm"), B = firmOf("sample-solo");
  ledger(A); ledger(B);
  sql(`insert into fo_sales_setup (firm_id) values ('${A}') on conflict do nothing`);
  const person = sql(`insert into fo_person (firm_id, created_by, updated_at) values ('${A}', 'seed:pf11cp', now()) returning id`).split("\n")[0];
  sql(`insert into platform_client_account (id, firm_id, person_id, email, status) values (gen_random_uuid(), '${A}', '${person}', 'client.a@example.test', 'ACTIVE')`);
  {
    const notStarted = await withFirm(B, () => purge.runFirm(B));
    ok("not closed fail: a firm that is not closed (B, live) is never purged", notStarted.state === "not_closed" && count(TEST_TABLE, B) === 3 && records(B) === 0, notStarted);
  }
  sql(`insert into platform_firm_tax (firm_id, gst_hst_number, updated_at) values ('${A}', '123456789 RT 0001', now()) on conflict do nothing`);   // SA4-TAXNUM: the firm's tax numbers leave with it
  sql(`update platform_firm set status = 'PAYMENT_HOLD' where id = '${A}'`);
  sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${A}', '${EVENT.FIRM_PAYMENT_HOLD}', '${A}', '{"firmId":"${A}","reason":"stripe unpaid"}', '${T0.toISOString()}')`);
  const notices = new ExitNotices({ db, mail, audit: auditEvent, now: () => fake.now(), appUrl: "https://app.example.test" });
  for (const d of [0, 16, 46, 83]) { await fake.set(at(d)); await withFirm(A, () => notices.runFirm(A)); }
  await fake.set(at(90, 2));
  const exportKey = `firms/${A}/export-2027-03-01.zip`; await archive.put(exportKey, Buffer.from("PK firm A full export (Sample)"), new Date(fake.now().getTime() + 7 * 365 * DAY));
  const closure = new FirmClosure({ db, audit: auditEvent, archive, holds, fullExport: { archivedExport: async (f: string) => (f.toLowerCase() === A.toLowerCase() ? { key: exportKey } : null) }, alerts: () => alerts, now: () => fake.now() });
  const closed = await withFirm(A, () => closure.runFirm(A));
  const closureKey = closed.state === "closed" ? closed.archiveKey : "";
  ok("setup: firm A is closed by part 1 (DELETED, its archive copy written, one firm.closed line)", closed.state === "closed" && statusOf(A) === "DELETED" && lines(A, CLOSED_ACTION) === 1, closed);
  const before = countsOf(A), beforeB = countsOf(B), auditBefore = allLines(A);
  const platformBefore = PLATFORM_PURGE_TABLES.reduce((n, t) => n + count(t.table, A), 0);
  ok("setup: firm A holds platform rows the platform purger removes (its sales tax numbers among them), and its test ledger (2 money rows, 1 note)", platformBefore > 0 && count("platform_firm_tax", A) === 1 && count(TEST_TABLE, A) === 3, { platformBefore });

  // ------------------------------------------------------------------------------------------- what stops the purge
  {
    const none = await withFirm(A, () => new FirmPurge({ ...deps, archive: null }).runFirm(A));
    ok("fail: with no write-once archive wired nothing is removed: blocked, alert raised", none.state === "blocked" && none.rule === "PF-11c.no_archive" && alertsFor(A, "PF-11c.no_archive") === 1 && count(TEST_TABLE, A) === 3 && records(A) === 0, none);
    const noHolds = await withFirm(A, () => new FirmPurge({ ...deps, holds: null }).runFirm(A));
    ok("fail: with no legal-hold check wired nothing is removed (BR-7: the hold is asked first)", noHolds.state === "blocked" && noHolds.rule === "PF-11c.no_hold_check" && count(TEST_TABLE, A) === 3, noHolds);
    const nobody = await withFirm(A, () => new FirmPurge({ ...deps, registry: new FirmPurgeRegistry() }).runFirm(A));
    ok("fail: with no purger registered nothing is recorded as deleted: blocked", nobody.state === "blocked" && nobody.rule === "PF-11c.no_purgers" && records(A) === 0, nobody);
    const prod = new FirmPurge({ ...deps, keptTables: PURGE_KEPT_TABLES });
    const gaps = await prod.uncovered(deps.registry.purgers());
    const today = await withFirm(A, () => prod.runFirm(A));
    ok("fail (review I1, r2 I1, r2 M3): with production's kept list and today's purgers, the firm tables no purger names (the platform's staff, offices and client accounts, client money, the plat_ modules, the case side, its firm_key counters: review r3 nit 3) block the purge: nothing removed, no record (it is final)",
      today.state === "blocked" && today.rule === "PF-11c.tables_uncovered" && ["platform_staff", "platform_office", "platform_client_account", "plat_task", "case_client_counter"].every((t) => gaps.includes(t)) && gaps.some((t) => t.startsWith("money_")) && gaps.some((t) => t.startsWith("case_")) && count(TEST_TABLE, A) === 3 && records(A) === 0, { today, gaps: gaps.length });
    ok("kept pass: only the activity log, the deletion record and the record that sessions ended are kept on purpose", PURGE_KEPT_TABLES.join() === "audit_event,plat_firm_deletion,platform_session_revocation" && !gaps.some((t) => PURGE_KEPT_TABLES.includes(t)));
    sql(`create table pf11c_new_firm_table (id serial primary key, firm_id uuid not null)`);
    const fresh = await withFirm(A, () => purge.runFirm(A));
    sql(`drop table pf11c_new_firm_table`);
    ok("fail (review r2 M3): a module's new firm table that no purger names blocks the purge (read from the catalogue each run): nothing removed, no record", fresh.state === "blocked" && fresh.rule === "PF-11c.tables_uncovered" && count(TEST_TABLE, A) === 3 && records(A) === 0, fresh);
    const blind = await new FirmPurge({ ...deps, db: { $queryRaw: async () => [] } as never }).uncovered(deps.registry.purgers());
    ok("fail (review r3 nit 4): a catalogue read that finds no firm table blocks, never passes", blind.length === 1 && /no firm table/.test(blind[0]), blind);
    const leaky: FirmPurger<Tx> = { ...testPurger, async kept() { return [{ cls: "client_financial", table: TEST_TABLE, rows: [{ id: 1, firm_id: B, kind: "money" }] }]; } };
    const leaked = await withFirm(A, () => new FirmPurge({ ...deps, registry: registryWith(leaky, platformPurger) }).runFirm(A));
    ok("fail (review I3): a purger that keeps a row of another firm stops the purge: nothing archived, nothing removed, blocked", leaked.state === "blocked" && leaked.rule === "PF-11c.kept_failed" && count(TEST_TABLE, A) === 3 && records(A) === 0 && (await archive.list(`firms/${A}/purge-`)).length === 0, leaked);
    const nameless: FirmPurger<Tx> = { ...testPurger, async kept() { return [{ cls: "client_financial", table: TEST_TABLE, rows: [{ id: 1, kind: "money" }] }]; } };
    const noFirm = await withFirm(A, () => new FirmPurge({ ...deps, registry: registryWith(nameless, platformPurger) }).runFirm(A));
    ok("fail: a kept row that names no firm stops the purge too (blocked, nothing removed)", noFirm.state === "blocked" && noFirm.rule === "PF-11c.kept_failed" && count(TEST_TABLE, A) === 3 && records(A) === 0, noFirm);
    const lostCopy = { ...archive, get: async (k: string) => (k === closureKey ? null : archive.get(k)) };
    const noCopy = await withFirm(A, () => new FirmPurge({ ...deps, archive: lostCopy }).runFirm(A));
    ok("fail: the close's archive copy is not in the archive: nothing removed, blocked", noCopy.state === "blocked" && noCopy.rule === "PF-11c.no_closure_copy" && count(TEST_TABLE, A) === 3, noCopy);
  }
  const holdId = sql(`insert into plat_legal_hold (id, firm_id, scope_kind, reason, placed_by) values (gen_random_uuid(), '${A}', 'FIRM', 'A court order (Sample)', 'staff:platform-owner') returning id`).split("\n")[0];
  {
    const h1 = await withFirm(A, () => purge.runFirm(A)), h2 = await withFirm(A, () => purge.runFirm(A));
    await fake.set(at(91, 2)); const h3 = await withFirm(A, () => purge.runFirm(A));
    ok("hold fail: a legal hold stops the purge: nothing removed, nothing archived, one firm.purge_held line a day (three runs, two days)",
      [h1, h2, h3].every((h) => h.state === "held") && count(TEST_TABLE, A) === 3 && lines(A, PURGE_HELD_ACTION) === 2 && records(A) === 0 && (await archive.list(`firms/${A}/purge-`)).length === 0, { h1, h3, held: lines(A, PURGE_HELD_ACTION) });
    sql(`update plat_legal_hold set released_at = now(), released_by = 'staff:platform-owner', release_reason = 'Order lifted (Sample)' where id = '${holdId}'`);
  }
  {
    archive.failPut = true;
    const broken = await withFirm(A, () => purge.runFirm(A));
    archive.failPut = false;
    ok("archive first fail: a write of the floored rows that fails removes nothing: blocked, alert raised", broken.state === "blocked" && broken.rule === "PF-11c.archive_write_failed" && count(TEST_TABLE, A) === 3 && records(A) === 0, broken);
    const lying = { ...archive, get: async (k: string) => { const o = await archive.get(k); return o && k.includes("/purge-") ? { ...o, bytes: o.bytes.subarray(0, 40) } : o; } };
    const partial = await withFirm(A, () => new FirmPurge({ ...deps, archive: lying }).runFirm(A));
    ok("archive first fail: a copy that does not read back byte for byte removes nothing: blocked", partial.state === "blocked" && partial.rule === "PF-11c.archive_unreadable" && count(TEST_TABLE, A) === 3 && records(A) === 0, partial);
    const late = { ...archive, put: async (k: string, b: Buffer, u: Date) => { const r = await archive.put(k, b, u); sql(`insert into ${TEST_TABLE} (firm_id, kind, amount) values ('${A}', 'money', 50)`); return r; } };
    const stale = await withFirm(A, () => new FirmPurge({ ...deps, archive: late }).runFirm(A));
    ok("archive first fail: a floored row written after the copy (the copy is stale) removes nothing; the next run copies again", stale.state === "changed" && count(TEST_TABLE, A) === 4 && records(A) === 0, stale);
    const refusing: FirmPurger<Tx> = { module: "testing.refuses", tables: ["platform_staff"], kept: async () => [], purge: async (tx) => { await tx.$executeRawUnsafe(`delete from platform_staff where firm_id = $1::uuid`, A); return { outcome: "NOTHING", rows: 0, note: "x" }; } };
    const fk = await withFirm(A, () => new FirmPurge({ ...deps, registry: registryWith(testPurger, platformPurger, refusing) }).runFirm(A));
    ok("one transaction fail: a purger the database refuses (a foreign key) rolls every purger back: no row gone, no record, no session ended; blocked",
      fk.state === "blocked" && fk.rule === "PF-11c.purge_failed" && count(TEST_TABLE, A) === 4 && PLATFORM_PURGE_TABLES.reduce((n, t) => n + count(t.table, A), 0) === platformBefore && records(A) === 0 && lines(A, PURGED_ACTION) === 0
      && Number(sql(`select count(*) from platform_client_account where firm_id = '${A}' and sessions_ended_at is not null`)) === 0, fk);
  }

  // ------------------------------------------------------------------------------------------- the purge
  const purgedAt = at(91, 3); await fake.set(purgedAt);
  {
    const partial: FirmPurger<Tx> = { ...testPurger, module: "testing.partial", async purge(tx, o) { const n = await tx.$executeRawUnsafe(`delete from ${TEST_TABLE} where firm_id = $1::uuid and kind = 'note'`, o.firmId); return n ? { outcome: "PURGED", rows: n, note: `${TEST_TABLE} ${n}` } : { outcome: "NOTHING", rows: 0, note: "no rows" }; } };
    const before = count(TEST_TABLE, A), half = await withFirm(A, () => new FirmPurge({ ...deps, registry: registryWith(partial, platformPurger) }).runFirm(A));
    ok("fail (review r3 I1, rule 7 proven): a purger that names its table but leaves rows of the firm in it stops the purge before the record: rolled back, nothing recorded", half.state === "blocked" && half.rule === "PF-11c.rows_remain" && before > 0 && count(TEST_TABLE, A) === before && records(A) === 0, { half, before });
  }
  const r = await withFirm(A, () => purge.runFirm(A));
  ok("purge pass: the closed firm's live data leaves: every registered module's rows gone", r.state === "purged" && count(TEST_TABLE, A) === 0 && PLATFORM_PURGE_TABLES.every((t) => count(t.table, A) === 0), r);
  {
    const rec = sql(`select id || '|' || deleted_at::text || '|' || array_to_string(archive_keys, ',') || '|' || array_to_string(modules_purged, ',') || '|' || backup_expires_at::text || '|' || purged::text from plat_firm_deletion where firm_id = '${A}'`).split("|");
    const keys = rec[2]?.split(",") ?? [];
    const purgeKey = r.state === "purged" ? purgeKeyOf(A, r.deletionId) : "";
    ok("record pass: one deletion record: the firm, deleted at, the archive keys (the close's copy, then the floored rows'), the modules in order with counts, backup copies expire 35 days on",
      records(A) === 1 && r.state === "purged" && rec[0] === r.deletionId && new Date(rec[1]).getTime() === purgedAt.getTime() && keys.join() === `${closureKey},${purgeKey}` && rec[3] === "testing.ledger,platform"
      && new Date(rec[4]).getTime() === purgedAt.getTime() + BACKUP_DAYS * DAY && backupExpiresAt(purgedAt).getTime() === new Date(rec[4]).getTime() && JSON.parse(rec[5]!)["testing.ledger"].rows === 4, rec);
    const copy = await archive.get(purgeKey);
    const rows = copy ? copy.bytes.toString("utf8").trim().split("\n").map((l) => JSON.parse(l) as { kind: string; cls?: string; table?: string; row?: { kind: string; firm_id: string } }) : [];
    ok("floor pass: the floored class's rows (the 3 money rows) are in the write-once archive, kept 7 years, and not in the live database",
      rows[0]?.kind === "firm-purge-kept" && rows.slice(1).length === 3 && rows.slice(1).every((l) => l.cls === "client_financial" && l.row?.kind === "money" && l.row.firm_id === A) && copy!.retainUntil.getTime() > purgedAt.getTime() + 6 * 365 * DAY && count(TEST_TABLE, A) === 0, rows.length);
    ok("floor fail: the archive copy holds no row of firm B and no row outside a floored class", copy !== null && !copy.bytes.toString("utf8").includes(B) && !rows.some((l) => l.row?.kind === "note"));
    const d = JSON.parse(sql(`select detail::text from audit_event where firm_id = '${A}' and action = '${PURGED_ACTION}'`)) as { deletionId: string; rows: number; clientSessionsEnded: number };
    ok("audit pass: one firm.purged line with the deletion id, counts and keys only (no name, no email)", lines(A, PURGED_ACTION) === 1 && r.state === "purged" && d.deletionId === r.deletionId && d.clientSessionsEnded === 1 && !JSON.stringify(d).includes("@"), d);
  }
  {
    ok("sessions pass: every client portal session of the firm is ended (sessions_ended_at set to the purge time)",
      sql(`select sessions_ended_at from platform_client_account where firm_id = '${A}'`).split("\n").every((t) => new Date(t).getTime() === purgedAt.getTime()));
    const after = countsOf(A);
    ok("kept pass: platform_firm stays (DELETED) and its session revocations stay", statusOf(A) === "DELETED" && after.platform_session_revocation === before.platform_session_revocation && before.platform_session_revocation > 0);
    ok("audit pass: every activity-log line of the firm remains (BR-1, BR-8), plus the purge's own", allLines(A) >= auditBefore + 1 && sqlFails(`delete from audit_event where firm_id = '${A}'`));
    const keys = sql(`select distinct chain_key from audit_event where firm_id = '${A}' and chain_key is not null`).split("\n").filter(Boolean);
    const verdicts = await Promise.all(keys.map((k) => verifyChain(db, k)));
    ok("audit pass: the firm's activity-log chain still verifies after the purge", keys.length > 0 && verdicts.every((v) => v.intact), verdicts);
    const grown = Object.keys(after).filter((t) => !["audit_event", "plat_firm_deletion", "plat_legal_hold"].includes(t) && (after[t] ?? 0) > (before[t] ?? 0));
    ok("purge fail: no table gains a row of the firm (beyond its audit lines, the record and the hold this test placed)", grown.length === 0, grown);
    const afterB = countsOf(B);
    ok("firm B pass: firm B is untouched (live, no row fewer, its ledger whole, no record)", statusOf(B) !== "DELETED" && Object.keys(beforeB).every((t) => (afterB[t] ?? 0) >= beforeB[t]) && count(TEST_TABLE, B) === 3 && records(B) === 0);
    ok("record fail: the deletion record cannot be changed, deleted or truncated (written once)",
      sqlFails(`update plat_firm_deletion set backup_expires_at = backup_expires_at + interval '1 day', deleted_at = deleted_at + interval '1 day' where firm_id = '${A}'`, /written once/) && sqlFails(`delete from plat_firm_deletion where firm_id = '${A}'`, /written once/) && sqlFails(`truncate plat_firm_deletion`, /written once/) && records(A) === 1);
    ok("record fail: a record whose backup expiry is not deleted at + 35 days, or whose key is another firm's, is refused by the database",
      sqlFails(`begin; update platform_firm set status = 'DELETED' where id = '${B}'; insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${B}', now(), '{firms/${B}/closure-x.jsonl}', '{}', '{}', now() + interval '30 days'); rollback`, /plat_firm_deletion_facts/)
      && sqlFails(`begin; update platform_firm set status = 'DELETED' where id = '${B}'; insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${B}', now(), '{firms/${A}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours'); rollback`, /plat_firm_deletion_facts/) && records(B) === 0);
  }

  {
    const live = B;
    ok("record fail (break M2): a firm's own session cannot write a deletion record while the firm is live (only for a DELETED firm)",
      asFirmFails(live, `insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${live}', now(), '{firms/${live}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours')`, /only for a closed/) && records(live) === 0);
    ok("record fail (break r2 M2r): a firm's own session cannot mark itself DELETED, write its record and set itself ACTIVE again (a recorded firm stays DELETED)",
      asFirmFails(live, `update platform_firm set status = 'DELETED' where id = '${live}'; insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${live}', now(), '{firms/${live}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours'); update platform_firm set status = 'ACTIVE' where id = '${live}'`, /stays DELETED/) && records(live) === 0);
    {
      // Break r3 M2a: two sessions race. One switches a DELETED firm back to ACTIVE and holds its transaction open; the
      // other writes a record meanwhile: the record's check waits for the switch, then refuses (the firm is live).
      const R = randomUUID();
      sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${R}', 'pf11cp-${R.slice(0, 8)}', 'Purge check firm (Sample)', 'CA', 'DELETED', 'pf11cp-${R.slice(0, 8)}@example.test', now())`);
      const slow = spawn(bin("psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", `begin; update platform_firm set status = 'ACTIVE' where id = '${R}'; select pg_sleep(2); commit;`], { stdio: "ignore" });
      const slowDone = new Promise<number>((res) => slow.on("exit", (c) => res(c ?? 1)));
      await new Promise((res) => setTimeout(res, 500));
      const raced = await new Promise<string>((res) => { const p = spawn(bin("psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", `insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${R}', now(), '{firms/${R}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours')`], { stdio: ["ignore", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", (d) => { err += String(d); }); p.on("exit", () => res(err)); });
      const slowCode = await slowDone;
      ok("record fail (break r3 M2a): a record written while another session switches the firm back to ACTIVE waits for it and is refused; the firm ends live with no record",
        slowCode === 0 && /only for a closed/.test(raced) && records(R) === 0 && sql(`select status from platform_firm where id = '${R}'`) === "ACTIVE", { slowCode, raced: raced.slice(0, 200) });
    }
    const dst = (stamp: string, until: string) => `begin; set local timezone = 'America/Toronto'; update platform_firm set status = 'DELETED' where id = '${B}'; insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${B}', '${stamp}', '{firms/${B}/closure-x.jsonl}', '{}', '{}', '${until}'); rollback`;
    ok("record pass (review I2, break M1): a record whose 35 days cross a clock change loads in a Toronto session (35 x 24 hours, as the code writes it)", !sqlFails(dst("2027-03-02T12:00:00Z", "2027-04-06T12:00:00Z")) && records(B) === 0);
    ok("record fail: a backup expiry an hour short of 35 x 24 hours is refused in that session too", sqlFails(dst("2027-03-02T12:00:00Z", "2027-04-06T11:00:00Z"), /plat_firm_deletion_facts/));
    ok("record fail (break m2): an archive key that climbs out of the firm's folder ('..') is refused",
      sqlFails(`begin; update platform_firm set status = 'DELETED' where id = '${B}'; insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${B}', now(), '{firms/${B}/../${A}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours'); rollback`, /plat_firm_deletion_facts/));
  }

  // ------------------------------------------------------------------------------------------- run twice
  {
    await fake.set(at(91, 6));
    const keys = (await archive.list("")).length, purgedLines = lines(A, PURGED_ACTION);
    const again = await withFirm(A, () => purge.runFirm(A));
    const swept = await purge.sweep();
    ok("twice pass: run again the same day the purge does nothing (no second record, copy or line; the sweep finds no firm to purge)",
      again.state === "done" && records(A) === 1 && (await archive.list("")).length === keys && lines(A, PURGED_ACTION) === purgedLines && swept.purged === 0 && swept.blocked === 0 && swept.failed === 0, { again, swept });
  }

  // ------------------------------------------------------------------------------------------- a record without its purge (r2 M2r)
  {
    const C = randomUUID();
    sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${C}', 'pf11cp-${C.slice(0, 8)}', 'Purge check firm (Sample)', 'CA', 'DELETED', 'pf11cp-${C.slice(0, 8)}@example.test', now())`);
    sql(`insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${C}', now(), '{firms/${C}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours')`);
    const unproven = await withFirm(C, () => purge.runFirm(C));
    const swept = await purge.sweep();
    ok("fail (break r2 M2r): a deletion record written before the purge, with no firm.purged line of its own, is never 'done': blocked and alerted, on its own run and in the sweep",
      unproven.state === "blocked" && unproven.rule === "PF-11c.record_without_purge" && alertsFor(C, "PF-11c.record_without_purge") >= 2 && swept.blocked === 1 && swept.purged === 0, { unproven, swept });
    // Review r3 I1: the same firm-scoped writer also writes the record's own firm.purged line; the firm's rows are still there.
    const D = randomUUID();
    sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${D}', 'pf11cp-${D.slice(0, 8)}', 'Purge check firm (Sample)', 'CA', 'DELETED', 'pf11cp-${D.slice(0, 8)}@example.test', now())`);
    ledger(D);
    const forged = randomUUID();
    sql(`insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values ('${forged}', '${D}', now(), '{firms/${D}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours')`);
    await withFirm(D, () => db.$transaction((tx) => auditEvent.record(tx, { firmId: D, actor: PURGE_ACTOR, action: PURGED_ACTION, entity: "plat_firm_deletion", entityKey: forged, summary: "forged", detail: {}, before: null, after: null })));
    const forgedRun = await withFirm(D, () => purge.runFirm(D));
    const swept2 = await purge.sweep();
    ok("fail (review r3 I1): a record and its firm.purged line both written by the firm's own session, its rows still there, are never 'done': blocked from the data, on its run and in the sweep",
      lines(D, PURGED_ACTION) === 1 && forgedRun.state === "blocked" && forgedRun.rule === "PF-11c.record_without_purge" && alertsFor(D, "PF-11c.record_without_purge") >= 2 && swept2.blocked === 2 && count(TEST_TABLE, D) === 3, { forgedRun, swept2 });
    const E = randomUUID();
    sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${E}', 'pf11cp-${E.slice(0, 8)}', 'Purge check firm (Sample)', 'CA', 'DELETED', 'pf11cp-${E.slice(0, 8)}@example.test', now())`);
    sql(`insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${E}', now(), '{firms/${E}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours')`);
    ok("record fail (review r3 nit 2): a recorded firm's own platform_firm row cannot be deleted, nor re-inserted live", asFirmFails(E, `delete from platform_firm where id = '${E}'`, /stays DELETED/)
      && sqlFails(`begin; alter table platform_firm disable trigger pf11c_firm_stays_deleted; delete from platform_firm where id = '${E}'; alter table platform_firm enable trigger pf11c_firm_stays_deleted; insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${E}', 'pf11cp-${E.slice(0, 8)}', 'x (Sample)', 'CA', 'ACTIVE', 'x@example.test', now()); rollback`, /stays DELETED/) && sql(`select status from platform_firm where id = '${E}'`) === "DELETED");
    for (const [how, wrap] of [["in the same transaction", (q: string) => q], ["inside a savepoint", (q: string) => `savepoint s1; ${q}`]] as const) {
      // Round 5 break m1 (Lead 49), as the break did it: the firm's own app session (xr_app, in its scope) sets its live firm
      // DELETED in its open transaction and asks: refused, nothing answered; rolled back, the firm stays live.
      ok(`fail (round 5 break m1): a live firm set DELETED by its own app session ${how} and asked about before commit is refused (nothing answered); the firm stays live`,
        asFirmFails(B, wrap(`update platform_firm set status = 'DELETED' where id = '${B}'; select plat_firm_rows_left('${B}'::uuid, '{}'::text[]);`), /closed state is not committed yet/)
          && sql(`select status from platform_firm where id = '${B}'`) !== "DELETED");
    }
    {
      // Round 6 review I1: the writer's full id across an epoch edge, with made-up ids. A savepoint past the edge maps into
      // the next epoch; the caller's own id maps to itself; a writer 2^32-1000 ids back maps ahead (never into the past).
      const E = 4294967296n, at = (cur: bigint, x: bigint) => sql(`select plat_writer_xid('${cur}'::xid8, '${x}'::xid)::text`);
      const edge = 5n * E - 3n, back = 7n * E + 500n;
      ok("fail (round 6 review I1): the writer's full id is rebuilt forward from the caller's: a savepoint past the epoch edge, the caller itself, and a writer 2^32-1000 back",
        at(edge, 4n) === String(5n * E + 4n) && at(edge, E - 3n) === String(edge) && at(back, (back - (E - 1000n)) % E) === String(back + 1000n),
        { savepoint: at(edge, 4n), self: at(edge, E - 3n), old: at(back, (back - (E - 1000n)) % E) });
    }
    {
      // Round 6 review I1, the second half: a committed DELETED firm whose row was last written long ago still answers to a
      // caller that holds an id (the purge's own final transaction does, through its row lock): no "in the future" error.
      ok("fail (round 6 review I1): a caller holding an id gets an answer for a committed DELETED firm (no 'in the future' error)",
        !sqlFails(`begin; select pg_current_xact_id(); select plat_firm_rows_left('${D}'::uuid, '{}'::text[]); rollback`));
    }
    ok("record fail (review r4 nit 2): a recorded firm's row cannot take another id (which would free it from its record)",
      sqlFails(`update platform_firm set id = gen_random_uuid(), status = 'ACTIVE' where id = '${E}'`, /its id is kept/) && sql(`select status from platform_firm where id = '${E}'`) === "DELETED");
    {
      // Review r4 I1 / break r4 B1: the "no rows left" read with the production kept list, as the app's own role (xr_app,
      // no superuser): it reads every firm table (plat_data_request and plat_support_session included) and never throws.
      const appDb = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_app@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
      try {
        const prodApp = new FirmPurge({ ...deps, db: appDb, keptTables: PURGE_KEPT_TABLES });
        const Z = randomUUID();
        sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${Z}', 'pf11cp-${Z.slice(0, 8)}', 'Purge check firm (Sample)', 'CA', 'DELETED', 'pf11cp-${Z.slice(0, 8)}@example.test', now())`);
        // Round 5 (Lead 48 on #5609): a firm table whose name needs quoting is read and named (the function quotes names
        // with %I; the mutation that drops it makes this line fail).
        sql(`create table "Pf11c quoted ledger" (id uuid primary key, firm_id uuid not null); insert into "Pf11c quoted ledger" values (gen_random_uuid(), '${D}')`);
        let thrown = "";
        const left = await prodApp.leftRows(appDb, [D, Z, B]).catch((e) => { thrown = String(e); return new Map<string, string[]>(); });
        sql(`drop table "Pf11c quoted ledger"`);
        ok("fail (round 5, Lead 48 on #5609): a closed firm's row in a table whose name needs quoting is found and the table named", (left.get(D.toLowerCase()) ?? []).includes("Pf11c quoted ledger"),
          Object.fromEntries([...left].map(([k, v]) => [k.slice(0, 8), v.slice(0, 8)])));
        ok("fail (review r4 I1, break r4 B1): with the production kept list and the app's own role, the 'no rows left' read never throws; a closed firm with rows names its tables, an empty closed firm has none, a live firm counts as unread (blocked alone)",
          !thrown && (left.get(D.toLowerCase()) ?? []).includes(TEST_TABLE) && !left.has(Z.toLowerCase()) && (left.get(B.toLowerCase()) ?? []).join() === "(the firm's rows could not be read)" && ![...left.values()].flat().includes("audit_event"),
          { thrown: thrown.slice(0, 200), left: Object.fromEntries([...left].map(([k, v]) => [k.slice(0, 8), v.slice(0, 6)])) });
        const direct = await appDb.$queryRawUnsafe(`select 1 from plat_data_request limit 1`).then(() => "read", (e) => String(e));
        ok("fail (review r4 I1): the app's own role still cannot read plat_data_request itself (the read above goes through plat_firm_rows_left, not the role's rights)", /permission denied/.test(direct), direct.slice(0, 120));
      } finally { await appDb.$disconnect().catch(() => undefined); }
    }
    for (const [label, write] of [["switch it to ACTIVE", (R: string) => `update platform_firm set status = 'ACTIVE' where id = '${R}'`], ["delete its row", (R: string) => `delete from platform_firm where id = '${R}'`]] as const) {
      // Break r4 M1: the other order and isolation level: a REPEATABLE READ session takes its snapshot, a record is written and
      // committed meanwhile, then that session acts on the firm's row from its old snapshot: refused (the record's write gave
      // the row a new version, so the session cannot serialize), never a live or missing firm with a record.
      const R = randomUUID();
      sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${R}', 'pf11cp-${R.slice(0, 8)}', 'Purge check firm (Sample)', 'CA', 'DELETED', 'pf11cp-${R.slice(0, 8)}@example.test', now())`);
      const stale = new Promise<{ code: number; err: string }>((res) => { const p = spawn(bin("psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", `begin isolation level repeatable read; select status from platform_firm where id = '${R}'; select pg_sleep(2); ${write(R)}; commit;`], { stdio: ["ignore", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", (d) => { err += String(d); }); p.on("exit", (c) => res({ code: c ?? 1, err })); });
      await new Promise((res) => setTimeout(res, 700));
      sql(`insert into plat_firm_deletion (id, firm_id, deleted_at, archive_keys, modules_purged, purged, backup_expires_at) values (gen_random_uuid(), '${R}', now(), '{firms/${R}/closure-x.jsonl}', '{}', '{}', now() + interval '840 hours')`);
      const r = await stale;
      ok(`record fail (break r4 M1): a REPEATABLE READ session whose snapshot predates a committed record cannot ${label}: the firm stays DELETED with its record`,
        r.code !== 0 && /could not serialize|stays DELETED/.test(r.err) && records(R) === 1 && sql(`select status from platform_firm where id = '${R}'`) === "DELETED", { code: r.code, err: r.err.slice(0, 200) });
    }
  }
} catch (e) {
  fail++; console.log(`FAIL  the check stopped: ${e instanceof Error ? e.stack : String(e)}`);
} finally {
  await db.$disconnect().catch(() => undefined);
  try { execFileSync(bin("dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
