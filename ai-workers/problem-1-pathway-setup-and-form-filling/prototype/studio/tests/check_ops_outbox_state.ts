// OPS-OUTBOX (R1.1, R1.5): tools/outbox-state.ts, the read-only outbox-state tool. One scratch database with every
// migration and the Sample firms; outbox rows written by hand in the states the tool must name (QUEUED, SUPPRESSED, FAILED);
// pg-boss's own job table filled by the real job runner (PgBossJobs, one retry): one messages.send job whose handler threw
// and one waiting for tomorrow. The tool is read through the app's walled client (withFirm) and run once as a process for
// its exit codes. Every address and body planted in the rows and the thrown error must never appear in anything printed.
// No server, no browser, no model call, nothing leaves the machine (US$0). The scratch database is dropped at the end.
//   tsx --tsconfig api/tsconfig.json tests/check_ops_outbox_state.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ops_outbox_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const until = async (c: () => Promise<boolean>, ms = 20_000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await c()) return true; await new Promise((r) => setTimeout(r, 250)); } return false; };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;   // read by core.ts at import
process.env.PLATFORM_ENVIRONMENT ??= "local";

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PgBossJobs, JOBS_SCHEMA } = await import("../api/src/platform/jobs/pgboss-jobs.ts");
const { argsOf, maskText, outboxState, SEND_QUEUE } = await import("../tools/outbox-state.ts");
type Reads = Parameters<typeof outboxState>[0];

// The planted secrets: addresses, a subject and body words, a link. None may be printed.
const ADDR = { queued: "ops.outbox.queued.7f3a@example.com", suppressed: "ops.outbox.suppressed.7f3a@example.com", failed: "ops.outbox.failed.7f3a@example.com", job: "ops.outbox.job.7f3a@example.com" };
const PLANTED = [...Object.values(ADDR), "Hello Client A, here is your invitation", "https://staging.example.test/invite/tok3n-secret"];

const admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
const db = new Db(), pool = new pg.Pool({ connectionString: URL, max: 2 });
const jobs = new PgBossJobs({ connectionString: URL, retry: { retryLimit: 1, retryDelay: 1, retryDelayMax: 2 }, pollingIntervalSeconds: 0.5 });
const printed: string[] = [];
try {
  await seedSampleFirms(admin);
  const firmA = sql(`select id from platform_firm where key='sample-firm'`), firmB = sql(`select id from platform_firm where key='sample-solo'`);
  await admin.msgFirm.upsert({ where: { firmId: firmA }, create: { firmId: firmA }, update: {} });
  const row = (address: string, state: "QUEUED" | "SUPPRESSED" | "FAILED", stateReason: string | null) => admin.msgOutbox.create({ data: { firmId: firmA, channel: "EMAIL", address, renderedHash: "0".repeat(64), class: "TRANSACTIONAL", state, stateReason } });
  const queued = await row(ADDR.queued, "QUEUED", null);
  const suppressed = await row(ADDR.suppressed, "SUPPRESSED", `NO_CONSENT: MARKETING (${ADDR.suppressed})`);   // review r1 nit 2: an address in a reason
  const failed = await row(ADDR.failed, "FAILED", "send failed");
  await admin.msgEvent.create({ data: { firmId: firmA, outboxId: failed.id, kind: "FAILED", occurredAt: new Date(), detail: { reason: "send failed", tries: 3 } } });

  // The real job runner: a messages.send handler that throws (as a provider refusal would), naming an address and a link.
  await jobs.handle(SEND_QUEUE, async (j) => { if (j.payload.outboxId === failed.id) throw new Error(`provider refused ${ADDR.job} at ${PLANTED[5]}`); });
  await jobs.start();
  await jobs.enqueue(SEND_QUEUE, { firmId: firmA, outboxId: failed.id }, { key: `msg.send:${firmA}:${failed.id}`, firmId: firmA });
  await jobs.schedule(SEND_QUEUE, new Date(Date.now() + 86_400_000), { firmId: firmA, outboxId: queued.id }, { key: `msg.send:${firmA}:${queued.id}`, firmId: firmA });
  const jobTable = `${JOBS_SCHEMA}.job`;
  const settled = await until(async () => (await pool.query(`select state from ${jobTable} where name = $1 and data->'payload'->>'outboxId' = $2`, [SEND_QUEUE, failed.id])).rows[0]?.state === "failed");
  ok("setup: the real runner failed the throwing messages.send job after its one retry", settled);
  // Fresh review I1: a job pg-boss failed for a timeout keeps its cause one level down, as its supervisor writes it
  // (pg-boss 12.38.0 dist/plans.js failJobsByTimeout: '{ "value": { "message": "job timed out" } }'). A waiting job is
  // turned into exactly that row here (the real expiry needs a 15-minute handler; the stored shape is what the tool reads).
  const slow = await row("ops.outbox.slow.7f3a@example.com", "QUEUED", "send failed: try 1 of 3");
  await jobs.schedule(SEND_QUEUE, new Date(Date.now() + 86_400_000), { firmId: firmA, outboxId: slow.id }, { key: `msg.send:${firmA}:${slow.id}`, firmId: firmA });
  await jobs.stop();
  await pool.query(`update ${JOBS_SCHEMA}.job set state = 'failed', completed_on = now(), output = '{ "value": { "message": "job timed out" } }'::jsonb where name = $1 and data->'payload'->>'outboxId' = $2`, [SEND_QUEUE, slow.id]);

  const reads: Reads = { db: db as unknown as Reads["db"], jobs: (q, p) => pool.query(q, p), schema: JOBS_SCHEMA };
  const run = async (outbox: string, firm = firmA) => { const r = await outboxState(reads, { firm, outbox }); printed.push(...r.lines); return { ...r, text: r.lines.join("\n") }; };
  const before = sql(`select string_agg(id::text || state::text || coalesce(state_reason,'') || updated_at::text, ',' order by id) from msg_outbox`)
    + sql(`select count(*) || string_agg(id::text || state::text, ',' order by id) from ${jobTable}`);

  const q = await run(queued.id);
  ok("QUEUED: prints the state, no reason, the times and its waiting messages.send job (state created, retry 0)",
    q.code === 0 && /state: QUEUED/.test(q.text) && /state_reason: -/.test(q.text) && /sent_at: -/.test(q.text) && /class: TRANSACTIONAL {2}channel: EMAIL/.test(q.text)
    && /messages\.send jobs for this outbox: 1/.test(q.text) && /state created, retry 0 of 1/.test(q.text) && !/error:/.test(q.text), q.lines);
  const s = await run(suppressed.id);
  ok("SUPPRESSED: prints the state and its reason, no event and no job", s.code === 0 && /state: SUPPRESSED/.test(s.text) && /state_reason: NO_CONSENT: MARKETING \(<address>\)/.test(s.text)
    && /msg_event: 0/.test(s.text) && /messages\.send jobs for this outbox: 0/.test(s.text), s.lines);
  const f = await run(failed.id);
  ok("FAILED: prints the state, its reason and the FAILED event with its time", f.code === 0 && /state: FAILED/.test(f.text) && /state_reason: send failed/.test(f.text)
    && /msg_event: 1\n {2}FAILED at \d{4}-\d\d-\d\dT/.test(f.text), f.lines);
  ok("a job whose handler threw: state failed, its retry count and the error's name with its masked words",
    /state failed, retry 1 of 1/.test(f.text) && /completed \d{4}-/.test(f.text) && /error: Error: provider refused <address> at <link>/.test(f.text), f.lines);
  ok("the queue line counts messages.send jobs by state (all firms, counts only)", /messages\.send queue \(all firms, counts only\): created 1 \(oldest [^)]+\), failed 2 \(oldest /.test(f.text), f.lines);

  // Review r1 nit 3: pg-boss's table unreadable (a "no worker" staging case): the row's lines still print, then exit 1.
  const broken = await outboxState({ ...reads, jobs: async () => { throw new Error(`relation "platform_jobs.job" does not exist (${ADDR.job})`); } }, { firm: firmA, outbox: failed.id });
  printed.push(...broken.lines);
  ok("the job read fails: the row's state and events still print, then the masked cause, code 1",
    broken.code === 1 && /state: FAILED/.test(broken.lines.join("\n")) && /msg_event: 1/.test(broken.lines.join("\n")) && /could not be read \(Error: relation "platform_jobs\.job" does not exist \(<address>\)\)/.test(broken.lines.join("\n")), broken.lines);
  const to = await run(slow.id);
  ok("a job pg-boss failed for a timeout prints its cause (job timed out), not a blank error",
    to.code === 0 && /state failed, retry 0 of 1/.test(to.text) && /error: Error: job timed out/.test(to.text), to.lines);
  const other = await run(failed.id, firmB);
  ok("another firm's id: not found, code 2, no state and no job printed", other.code === 2 && /not found/.test(other.text) && !/state/.test(other.text), other.lines);
  const none = await run(crypto.randomUUID());
  ok("an unknown outbox id: not found, code 2", none.code === 2 && /not found/.test(none.text), none.lines);

  ok("argsOf: both ids required as UUIDs; an unknown flag or a firm key is the usage words",
    typeof argsOf(["--firm", firmA, "--outbox", failed.id]) === "object" && typeof argsOf(["--firm", "sample-firm", "--outbox", failed.id]) === "string"
    && typeof argsOf(["--firm", firmA]) === "string" && typeof argsOf(["--firm", firmA, "--outbox", failed.id, "--fix"]) === "string");
  ok("maskText masks addresses and links and cuts to 200 characters",
    maskText(`a ${ADDR.job} b https://x.test/y?t=1 c`) === "a <address> b <link> c" && maskText("x".repeat(500)).length === 200
    && maskText("cut at ops.outbox.job.7f3a@exam") === "cut at <address>");   // fresh review nit 1: an address cut short

  // As a process, the way the one-off ECS task runs it: exit 0 found, 2 not found, 2 usage.
  const cli = (...a: string[]) => { const r = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tools", "outbox-state.ts"), ...a], { cwd: STUDIO, encoding: "utf8", env: { ...process.env, DATABASE_URL: URL } }); printed.push(r.stdout, r.stderr); return r; };
  const c0 = cli("--firm", firmA, "--outbox", failed.id), c2 = cli("--firm", firmB, "--outbox", failed.id), cu = cli("--firm", "sample-firm");
  ok("as a process: exit 0 with the report for the firm's row, exit 2 for another firm's, exit 1 with the usage words (fresh review nit 2)",
    c0.status === 0 && /state: FAILED/.test(c0.stdout) && /state failed, retry 1 of 1/.test(c0.stdout) && c2.status === 2 && /not found/.test(c2.stdout) && cu.status === 1 && /usage:/.test(cu.stderr), { c0: c0.stdout + c0.stderr, c2: c2.status, cu: cu.status });

  const after = sql(`select string_agg(id::text || state::text || coalesce(state_reason,'') || updated_at::text, ',' order by id) from msg_outbox`)
    + sql(`select count(*) || string_agg(id::text || state::text, ',' order by id) from ${jobTable}`);
  ok("read-only: the outbox rows and the job table are unchanged by every run", before === after);
  const all = printed.join("\n").toLowerCase(), leaked = PLANTED.filter((p) => all.includes(p.toLowerCase()));
  ok("no address, body, subject or link is ever printed (planted ones: rows, the thrown error)", leaked.length === 0 && !/@example\.com/.test(all), leaked);
} catch (e) {
  ok("the check ran without an error", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
} finally {
  await jobs.stop().catch(() => {});
  await db.$disconnect(); await admin.$disconnect(); await pool.end();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
