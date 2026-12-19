// SE-5b (R1.80; brief night/briefs/2026-12-19-1.md): the staging reset's step e loads the Visitor visa program (vv.single)
// with releases 1 and 2, made by the configured checkpoint's own program steps, as staging's three Sample content staff.
// A copy that behaves like staging: PLATFORM_ENVIRONMENT=test, every setting made by this run, our staff's and the firms'
// sign-in on Cognito (a test key set, cacheJwks: never the network), a scratch database migrated with every migration,
// the Sample firms seeded as staging has them (seedSampleFirms) and the three content staff linked to their pool users
// as staging's job links them (tools/staging-content-staff.ts linkContentStaff). The whole service runs in this process
// (main.ts appContext, as the task runs it) and answers on 127.0.0.1 for the firm's calls. One pass and one fail per rule:
//   1. before step e, a Sample firm staff member's GET /api/runtime/openable lists no startable Visitor visa (the line
//      that fails without the step); the dry run's read says "not here";
//   2. step e (tools/staging-reset.ts loadProgram) with the three sessions: Visitor visa with 2 releases (1 superseded,
//      2 released), made by the three content staff (their ourstaff ids on the releases, never user-A/B/C), and
//      openable then lists "Visitor visa" with startable: true;
//   3. a second run changes nothing (says "already here", the release, combination, form and audit counts unchanged);
//      the dry run's read says "here with 2 releases";
//   4. the sessions are checked as the Studio door checks them: the approver's session given as the author's is refused,
//      a token of another pool is refused, a missing session never falls back to a simulated person; nothing is written;
//   5. program content only: no case, client or firm person is added by the step; the five provincial streams' own check
//      and the refusal test are their own suites (tests/qa/check_qa908_demo_streams.ts, tests/check_staging_reset_refusals.ts).
// Mutation (named in the PR): stagingReset without step e (or loadProgram returning early) → line 2's openable line fails.
// No AWS, no network beyond 127.0.0.1, no model call (saved AI answers replay), US$0.
//   tsx --tsconfig api/tsconfig.json tests/check_se5b_staging_visitor_visa.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { createSign, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_se5b_scratch_${process.pid}`;
const URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
execFileSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "deploy"], { cwd: STUDIO, env: { ...process.env, DATABASE_URL: URL }, stdio: ["ignore", "ignore", "pipe"] });
// working files under the studio's own var/ (a saved answer in parts is assembled under the workspace's files there)
mkdirSync(join(STUDIO, "var"), { recursive: true });
const VAR = mkdtempSync(join(STUDIO, "var", "se5b-scratch-"));

// staging's settings shape (the test environment), every value made by this run, before any app module loads
const rand = (k: number) => randomBytes(k).toString("hex").slice(0, k);
const FIRM_POOL = `ca-central-1_${rand(9)}`, FIRM_CLIENT = rand(26), STAFF_POOL = `ca-central-1_${rand(9)}`, STAFF_CLIENT = rand(26);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k) || k === "STUDIO_WORKSPACE_KEY") delete process.env[k];
Object.assign(process.env, {
  PLATFORM_ENVIRONMENT: "test", PLATFORM_IDENTITY: "cognito", PLATFORM_COGNITO_USER_POOL_ID: FIRM_POOL, PLATFORM_COGNITO_CLIENT_ID: FIRM_CLIENT,
  PLATFORM_SYSTEM_IDENTITY: "cognito", PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: STAFF_POOL, PLATFORM_SYSTEM_COGNITO_CLIENT_ID: STAFF_CLIENT,
  PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
  PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: "no-reply@sample.example", PLATFORM_BOLDSIGN_API_KEY: rand(40),
  PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
  PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1", PLATFORM_FILES: "local",
  DATABASE_URL: URL, STUDIO_VAR: VAR, AI_LIVE: "off", STUDIO_PUBLIC_URL: "https://studio.example.test",
});

// test key sets for both pools (never the network)
const KID = "se5b-kid", firmKeys = generateKeyPairSync("rsa", { modulusLength: 2048 }), staffKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwks = (k: typeof firmKeys) => ({ keys: [{ ...(k.publicKey.export({ format: "jwk" }) as Record<string, string>), kid: KID, alg: "RS256", use: "sig" }] });
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (k: typeof firmKeys, pool: string, client: string, sub: string) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "RS256", kid: KID, typ: "JWT" })}.${b64({ sub, iss: `https://cognito-idp.ca-central-1.amazonaws.com/${pool}`, client_id: client, token_use: "access", scope: "aws.cognito.signin.user.admin", auth_time: now - 30, iat: now - 30, exp: now + 3600, jti: randomUUID(), origin_jti: randomUUID(), username: sub })}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(k.privateKey).toString("base64url")}`;
};

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { platformConfig } = await import("../api/src/platform/config/settings.ts");
const { linkContentStaff, CONTENT_STAFF } = await import("../tools/staging-content-staff.ts");
const reset = await import("../tools/staging-reset.ts");
process.env.STUDIO_APP_CONTEXT = "1";
const { appContext } = await import("../api/src/main.ts");
const { SYSTEM_IDENTITY_PORT } = await import("../api/src/platform/system-identity/service.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");

const db = new Db();
let app: Awaited<ReturnType<typeof appContext>> | null = null;
try {
  // staging's Sample firms and its three content staff, linked to their pool users (as staging's jobs make them)
  await seedSampleFirms(db);
  const subs = Object.fromEntries(CONTENT_STAFF.map((p) => [p.email, randomUUID()]));
  const linked = await linkContentStaff(db as never, platformConfig(), { expectPool: STAFF_POOL, staff: CONTENT_STAFF.map((p) => ({ email: p.email, sub: subs[p.email] })), dryRun: false });
  ok("setup: the three Sample content staff linked to their pool users (as staging's job does)", linked.code === 0, linked.lines);
  const sessions = { author: token(staffKeys, STAFF_POOL, STAFF_CLIENT, subs[reset.CONTENT_EMAIL_OF.author]), reviewer: token(staffKeys, STAFF_POOL, STAFF_CLIENT, subs[reset.CONTENT_EMAIL_OF.reviewer]), approver: token(staffKeys, STAFF_POOL, STAFF_CLIENT, subs[reset.CONTENT_EMAIL_OF.approver]) };
  // a Sample firm staff member who opens cases (sample-firm's Owner), signed in on the firms' pool
  const owner = sql(`select s.id from platform_staff s join platform_firm f on f.id = s.firm_id join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where f.key = 'sample-firm' and g.role = 'OWNER' order by s.created_at limit 1`);
  const ownerSub = randomUUID();
  sql(`update platform_staff set identity_subject = '${ownerSub}' where id = '${owner}'`);   // test setup: their pool user (the step itself writes no SQL)

  app = await appContext();
  (app.get(SYSTEM_IDENTITY_PORT, { strict: false }) as { cacheJwks: (j: unknown) => void }).cacheJwks(jwks(staffKeys));
  (app.get(IDENTITY_PORT, { strict: false }) as { cacheJwks: (j: unknown) => void }).cacheJwks(jwks(firmKeys));
  await app.listen(0, "127.0.0.1");
  const port = (app.getHttpServer().address() as { port: number }).port;
  const firmToken = token(firmKeys, FIRM_POOL, FIRM_CLIENT, ownerSub);
  await app.get(PlatformIdentity, { strict: false }).signedInAtDoor(firmToken);   // R1.5 PF-4bp-lim: the sign-in door recorded it
  const openable = async () => { const r = await fetch(`http://127.0.0.1:${port}/api/runtime/openable`, { headers: { "x-staff-session": firmToken, connection: "close" } }); return { status: r.status, body: await r.json().catch(() => null) as { combination: string; startable: boolean; version: number }[] | null }; };
  const vvStartable = (o: Awaited<ReturnType<typeof openable>>) => o.status === 200 && (o.body ?? []).some((x) => x.combination === "Visitor visa" && x.startable === true);
  const steps = reset.realSteps(db, URL, sessions);
  const counts = () => sql(`select (select count(*) from config_release) || '/' || (select count(*) from combination) || '/' || (select count(*) from combination_form) || '/' || (select count(*) from program_def) || '/' || (select count(*) from audit_event)`);
  const people = () => sql(`select (select count(*) from runtime_case) || '/' || (select count(*) from case_client) || '/' || (select count(*) from party) || '/' || (select count(*) from platform_staff) || '/' || (select count(*) from platform_firm)`);

  // 1. before the step
  const before = await openable();
  ok("1. fail without the step: the firm's openable lists no startable Visitor visa (staging today: assessment only or nothing)", before.status === 200 && !vvStartable(before), before);
  const dry0 = await steps.survey();
  ok("1. the dry run's read says the Visitor visa is not here", dry0.some((l) => /^Visitor visa program: not here/.test(l)), dry0);

  // 4. sessions checked as the Studio door checks them (before the real run, so nothing is written by a refusal)
  const c0 = counts();
  const swapped = await reset.loadProgram(app, { ...sessions, author: sessions.approver }).then(() => "ran", (e: Error) => e.message);
  ok("4. the approver's session given as the author's is refused (another person's), nothing written", /session is another person's/.test(swapped) && counts() === c0, swapped);
  const otherPool = await reset.loadProgram(app, { ...sessions, reviewer: token(firmKeys, FIRM_POOL, FIRM_CLIENT, ownerSub) }).then(() => "ran", (e: Error) => e.message);
  ok("4. a firm pool's token as the reviewer's is refused by the sign-in check, nothing written", /reviewer's session was refused by the sign-in check/.test(otherPool) && counts() === c0, otherPool);
  const none = await reset.realSteps(db, URL, reset.contentSessionsOf(undefined)).program().then(() => "ran", (e: Error) => e.message);
  ok("4. no sessions: step e fails in words, never a simulated person, nothing written", /no content staff sessions were given/.test(none) && counts() === c0, none);

  // 2. step e
  const p0 = people(), t0 = Date.now();
  const lines = await reset.loadProgram(app, sessions);
  ok(`2. step e loads the Visitor visa with releases 1 and 2 (${Math.round((Date.now() - t0) / 1000)} s)`, /^Visitor visa program: Visitor visa released \(releases 1 and 2/.test(lines[0] ?? ""), lines);
  const rel = sql(`select string_agg(r.version || '#' || r.status || '#' || r.author_id || '#' || coalesce(r.submitter_id, '') || '#' || r.approver_id, ';' order by r.version) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`);
  ok("2. two releases: 1 superseded, 2 released", /^1#SUPERSEDED#[^;]+;2#RELEASED#/.test(rel), rel);
  ok("2. made by the content staff themselves (ourstaff ids), never a simulated person", !!rel && rel.split(";").every((r) => r.split("#").slice(2).join(",").split(",").filter(Boolean).every((w) => /^ourstaff:[0-9a-f-]{36}$/.test(w))) && !/user-[A-Z]/.test(rel), rel);
  const after = await openable();
  ok("2. pass with the step: the firm's openable lists \"Visitor visa\" with startable: true", vvStartable(after), after);
  ok("5. program content only: no case, client, party, firm staff or firm added", people() === p0, { before: p0, after: people() });

  // 3. a second run changes nothing
  const c1 = counts();
  const again = await reset.loadProgram(app, sessions);
  ok("3. a second run says it is already here and changes nothing (releases, combinations, forms, names, audit lines)", /already here with 2 releases; nothing changed/.test(again[0] ?? "") && counts() === c1, { again, c1, now: counts() });
  const dry1 = await steps.survey();
  ok("3. the dry run's read says it is here with 2 releases", dry1.some((l) => /^Visitor visa program: Visitor visa here with 2 releases/.test(l)), dry1);
} catch (e) {
  ok("the check ran to the end", false, e instanceof Error ? `${e.message}\n${e.stack?.split("\n").slice(1, 4).join(" | ")}` : String(e));
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
  if (!process.env.SE5B_KEEP) try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
  rmSync(VAR, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
