// STAGING-DEMO-FIRM (R1.5; #6625 makes sample-demo the wall job's default firm): staging never ran seedDemoFirm, so the
// wall job's task (tools/first-owner.ts --accept-in-task) adds the Sample firm sample-demo itself, through seedDemoFirm,
// when --firm is sample-demo and it is not there. One pass and one fail per rule:
//   * the route adds sample-demo once (internal plan, its seats free, no staff), and a second run adds nothing;
//   * with the environment production it refuses and writes nothing (demoFirmStep, and the task's own guard);
//   * sample-firm's and sample-solo's seats used and seat limits are unchanged, and no other firm gets a row;
//   * the wall job's dry run on sample-demo then exits 0 (the task's own function, staging's settings shape, as
//     check_staging_wall_owner.ts runs it), and before the firm is there the dry run exits 5 (its own code, so the
//     job's script never says the firm is there) saying a real run adds it, writing nothing;
//   * a real run where sample-demo is missing goes all the way: adds the firm, then its first Owner (one dispatch; run
//     in a child process on the second scratch copy, because Db reads DATABASE_URL once per process).
// Two scratch databases migrated with every migration, the recorded fake Cognito, no network, no AWS, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_demo_firm.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { fakeSignIn } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_demo_firm_scratch_${process.pid}`, DB2 = `${DB}_b`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sqlOn = (db: string, q: string) => execFileSync(join(BIN, "psql"), [urlOf(db), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => sqlOn(DB, q);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

const CHILD = process.env.DEMO_FIRM_CHILD_DB;   // part 5's child process: only the one-dispatch run, on that copy
if (!CHILD) {
  for (const d of [DB, DB2]) execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", d]);
  execFileSync(join(BIN, "createdb"), [...PG, DB]);
  // every migration, as start.sh applies them (prisma migrate deploy)
  execFileSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "deploy"], { cwd: STUDIO, env: { ...process.env, DATABASE_URL: urlOf(DB) }, stdio: ["ignore", "ignore", "pipe"] });
}
process.env.DATABASE_URL = urlOf(CHILD ?? DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
process.env.STUDIO_PUBLIC_URL = "https://studio.example.test";

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms, DEMO_FIRM_KEY } = await import("../api/src/platform/seed-sample-firms.ts");
const { seatsUsed, seatLimitOf } = await import("../api/src/platform/entitlements/limits.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { CognitoIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const T = await import("../tools/first-owner.ts");

const POOL = "ca-central-1_DemoFirmTest", CLIENT = "demofirmtest0123456789", KEYS = { accessKeyId: "AKIDDEMOFIRMTESTONLY", secretAccessKey: "demo-firm-made-up-secret" };
const fake = fakeSignIn(POOL, CLIENT, () => Date.now());
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const admin = new CognitoIdentityAdmin({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, box });
const raw = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
if (CHILD) {
  const db = new Db();
  try {
    const made = await T.acceptInTask({ db, admin, identity: { identity: "cognito", environment: "test", cognito: { userPoolId: POOL, clientId: CLIENT, mfaRequired: true } }, env: process.env }, { firm: DEMO_FIRM_KEY, email: "wall-owner@sample-demo.example.com", name: "Sample Wall Owner", expectPool: POOL, dryRun: false });
    const again = await T.acceptInTask({ db, admin, identity: { identity: "cognito", environment: "test", cognito: { userPoolId: POOL, clientId: CLIENT, mfaRequired: true } }, env: process.env }, { firm: DEMO_FIRM_KEY, email: "wall-owner@sample-demo.example.com", name: "Sample Wall Owner", expectPool: POOL, dryRun: false });
    console.log(`CHILD ${JSON.stringify({ made, again })}`);
  } finally { await db.$disconnect(); await raw.$disconnect(); }
  process.exit(0);
}

const WALL = "wall-owner@sample-demo.example.com";
const staging = { identity: "cognito" as const, environment: "test" as const, cognito: { userPoolId: POOL, clientId: CLIENT, mfaRequired: true } };
const args = (o: Partial<{ dryRun: boolean }> = {}) => ({ firm: DEMO_FIRM_KEY, email: WALL, name: "Sample Wall Owner", expectPool: POOL, dryRun: false, ...o });
const demoFirms = (db = DB) => Number(sqlOn(db, `select count(*) from platform_firm where key = '${DEMO_FIRM_KEY}'`));
const firms = (db = DB) => sqlOn(db, "select string_agg(key, ',' order by key) from platform_firm");
/** Every other firm's rows a seat or plan depends on (staff, invitations, subscriptions, grants), as one text. */
const others = () => sql(`select md5(coalesce(string_agg(x, '|' order by x), '')) from (
  select 's' || s.id || s.status || s.firm_id as x from platform_staff s join platform_firm f on f.id = s.firm_id where f.key <> '${DEMO_FIRM_KEY}'
  union all select 'i' || i.id || coalesce(i.accepted_at::text, '') || coalesce(i.revoked_at::text, '') from platform_invitation i join platform_firm f on f.id = i.firm_id where f.key <> '${DEMO_FIRM_KEY}'
  union all select 'p' || p.id || p.plan_id || p.status from platform_subscription p join platform_firm f on f.id = p.firm_id where f.key <> '${DEMO_FIRM_KEY}'
  union all select 'g' || g.id || g.role || coalesce(g.ended_at::text, '') from platform_role_grant g join platform_firm f on f.id = g.firm_id where f.key <> '${DEMO_FIRM_KEY}') t`);

try {
  await seedSampleFirms(raw);   // staging's Sample firms, by the route staging got them (no seedDemoFirm)
  await raw.$disconnect();      // a template database must have no open session
  execFileSync(join(BIN, "createdb"), [...PG, "-T", DB, DB2]);   // the same state, for the one-dispatch run (part 5)
  const db = new Db();
  const idOf = (key: string) => sql(`select id from platform_firm where key = '${key}'`);
  const seats = async (key: string) => { const id = idOf(key); return withFirm(id, () => db.$transaction(async (tx) => ({ used: await seatsUsed(tx, id), limit: (await seatLimitOf(tx, id)).limit }))); };
  const before = { firm: await seats("sample-firm"), solo: await seats("sample-solo"), rows: others(), firms: firms() };
  ok("STAGING-DEMO-FIRM setup: the scratch copy has the Sample firms but no sample-demo (as staging most likely does)", demoFirms() === 0 && before.firms === "sample-firm,sample-solo", before.firms);

  // 1. Production is refused, nothing written
  const prod = await T.demoFirmStep(db, "production");
  ok("STAGING-DEMO-FIRM fail: with the environment production the route refuses and writes nothing", "refused" in prod && /never added in production/.test(prod.refused) && demoFirms() === 0, prod);
  const prodTask = await T.acceptInTask({ db, admin, identity: { ...staging, environment: "production" as never }, env: process.env }, args());
  ok("STAGING-DEMO-FIRM fail: the wall task with PLATFORM_ENVIRONMENT production refuses (exit 2) and adds no sample-demo", prodTask.code === 2 && demoFirms() === 0, prodTask);

  // 2. The dry run before the firm is there: exit 0, says a real run adds it, writes nothing
  const dryMissing = await T.acceptInTask({ db, admin, identity: staging, env: process.env }, args({ dryRun: true }));
  ok("STAGING-DEMO-FIRM dry run, firm missing: exit 5 (not 0: the firm is not there), says a real run adds it first, writes nothing", dryMissing.code === 5 && /not here yet; a real run first adds it/.test(dryMissing.words) && demoFirms() === 0 && firms() === before.firms, dryMissing);

  // 3. The route adds it once; a second run adds nothing
  const first = await T.demoFirmStep(db, "test"), second = await T.demoFirmStep(db, "test");
  const demoId = idOf(DEMO_FIRM_KEY), demoSeats = demoId ? await seats(DEMO_FIRM_KEY) : null;
  const plan = sql(`select string_agg(pl.code, ',') from platform_subscription s join platform_plan pl on pl.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = '${DEMO_FIRM_KEY}' and s.status = 'ACTIVE'`);
  ok("STAGING-DEMO-FIRM pass: the route adds sample-demo once (one firm, one ACTIVE subscription on internal, no staff, its seats free)",
    "added" in first && first.added && demoFirms() === 1 && plan === "internal" && demoSeats?.used === 0 && (demoSeats?.limit ?? 0) >= 1, { first, plan, demoSeats });
  ok("STAGING-DEMO-FIRM idempotent: a second run adds nothing (still one sample-demo, one subscription)", "added" in second && !second.added && demoFirms() === 1 && plan === "internal", second);
  const after = { firm: await seats("sample-firm"), solo: await seats("sample-solo"), rows: others() };
  ok("STAGING-DEMO-FIRM: sample-firm's and sample-solo's seats used and seat limits are unchanged, and their staff, invitations, subscriptions and grants too",
    JSON.stringify(after.firm) === JSON.stringify(before.firm) && JSON.stringify(after.solo) === JSON.stringify(before.solo) && after.rows === before.rows && firms() === "sample-demo,sample-firm,sample-solo", { before, after });

  // 4. The wall job's dry run on sample-demo now exits 0 (the task's function with staging's settings shape)
  const dry = await T.acceptInTask({ db, admin, identity: staging, env: process.env }, args({ dryRun: true }));
  ok("STAGING-DEMO-FIRM: the wall job's dry run on sample-demo now exits 0 (the firm exists and may take its first Owner) and writes nothing",
    dry.code === 0 && /sample-demo exists here and may take its first Owner/.test(dry.words) && Number(sql(`select count(*) from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = '${DEMO_FIRM_KEY}'`)) === 0 && Number(sql(`select count(*) from platform_invitation i join platform_firm f on f.id = i.firm_id where f.key = '${DEMO_FIRM_KEY}'`)) === 0, dry);
  await db.$disconnect();

  // 5. One real dispatch where sample-demo is missing goes all the way (the second scratch copy, a child process)
  const child = spawnSync(process.execPath, ["--import", "tsx", join(STUDIO, "tests/check_staging_demo_firm.ts")],
    { cwd: STUDIO, encoding: "utf8", env: { ...process.env, DEMO_FIRM_CHILD_DB: DB2, TSX_TSCONFIG_PATH: join(STUDIO, "api", "tsconfig.json") } });
  const line = /^CHILD (.*)$/m.exec(child.stdout)?.[1];
  const r = line ? JSON.parse(line) as { made: { code: number; words: string }; again: { code: number; words: string } } : null;
  const owner = Number(sqlOn(DB2, `select count(*) from platform_staff s join platform_firm f on f.id = s.firm_id join platform_role_grant g on g.staff_id = s.id and g.role = 'OWNER' and g.ended_at is null where f.key = '${DEMO_FIRM_KEY}' and s.email = '${WALL}' and s.status = 'ACTIVE'`));
  ok("STAGING-DEMO-FIRM one dispatch: a real run with sample-demo missing adds the firm (once) and then its first Owner, exit 0",
    r?.made.code === 0 && /was added \(seedDemoFirm\)/.test(r.made.words) && demoFirms(DB2) === 1 && owner === 1 && firms(DB2) === "sample-demo,sample-firm,sample-solo", { r, owner, status: child.status, err: child.stderr.slice(-400) });
  ok("STAGING-DEMO-FIRM one dispatch, run again: exit 4 (made earlier), no second firm", r?.again.code === 4 && demoFirms(DB2) === 1, r?.again);
  await db.$disconnect();
} catch (e) {
  ok("STAGING-DEMO-FIRM: the check ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
} finally {
  await raw.$disconnect().catch(() => {});
  for (const d of [DB, DB2]) execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
