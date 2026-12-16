// STAGING-SEED part 2 (Lead 6 on #6466, (a)): tools/first-owner.ts --accept-in-task, staging's wall user made with no
// email and no hand step, on the Cognito adapter over the recorded fake Cognito (tests/fixtures/pf4bs-cognito). One
// pass and one fail per rule, as the tech lead asked:
//   * the guard reads this process's own settings, never a flag alone: production, local, PLATFORM_IDENTITY not
//     cognito, and a staff pool other than --expect-pool are each refused (exit 2) with nothing written;
//   * the three first-owner refusals stay: production (above), a firm whose staff has signed in (so never the smoke
//     user's firm), no free seat; no firm with the key is exit 3;
//   * --dry-run writes nothing and says what it would do;
//   * a real run writes one first-Owner invitation, accepts it in the same process (one staff member, Owner, one
//     provider user, the invitation used, no email sent) and exits 0; a second run changes nothing (exit 4);
//   * the invitation's plain token is never printed or logged: the tool's own process is run (stdout and stderr read)
//     and every token-shaped string printed in this process (where the tool function ran), in its words and in the
//     audit lines is hashed and compared with the stored token hash; the hash itself appears nowhere either.
// The real path runs on sample-demo, staging-wall-user.sh's default firm (Lead 11, 12 Dec: sample-solo's one seat is taken,
// which stays a test case). A scratch database, a random sealing key, no network, no AWS account, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_wall_owner.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { join } from "node:path";
import { fakeSignIn } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_wall_owner_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for the token
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
// every migration, as start.sh applies them (prisma migrate deploy; no folder listed here, so the suite selection does not
// read this suite as a scan of every studio folder it names)
execFileSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "deploy"], { cwd: STUDIO, env: { ...process.env, DATABASE_URL: urlOf(DB) }, stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
process.env.STUDIO_PUBLIC_URL = "https://studio.example.test";

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms, seedDemoFirm, DEMO_FIRM_KEY } = await import("../api/src/platform/seed-sample-firms.ts");
const { CognitoIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const T = await import("../tools/first-owner.ts");

const POOL = "ca-central-1_WallOwnerTest", CLIENT = "wallownertest0123456789", KEYS = { accessKeyId: "AKIDWALLOWNERTESTONLY", secretAccessKey: "wall-owner-made-up-secret" };
const cfg = { userPoolId: POOL, clientId: CLIENT, mfaRequired: true };
const fake = fakeSignIn(POOL, CLIENT, () => Date.now());
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const admin = new CognitoIdentityAdmin(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, box });
const raw = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });

const WALL = "wall-owner@sample-demo.example.com";
const staging = { identity: "cognito" as const, environment: "test" as const, cognito: { userPoolId: POOL, clientId: CLIENT, mfaRequired: true } };
const args = (o: Partial<{ firm: string; email: string; expectPool: string; dryRun: boolean }> = {}) => ({ firm: "sample-demo", email: WALL, name: "Sample Wall Owner", expectPool: POOL, dryRun: false, ...o });
const invitations = (firm: string) => Number(sql(`select count(*) from platform_invitation i join platform_firm f on f.id = i.firm_id where f.key = '${firm}' and i.invited_by = 'system:first-owner'`));
const staffWith = (email: string) => Number(sql(`select count(*) from platform_staff where email = '${email}'`));
const providerUsers = () => fake.users.size;

try {
  await seedSampleFirms(raw); await seedDemoFirm(raw);   // Lead 11: the default wall firm is the seed's Demo firm (Sample)
  const db = new Db();
  const deps = (identity: typeof staging | Record<string, unknown> = staging) => ({ db, admin, identity: identity as typeof staging, env: process.env });

  // 0. The arguments
  ok("STAGING-SEED wall: --accept-in-task reads --firm, --email, --expect-pool, --name and --dry-run, and refuses a missing pool, an unknown flag or --resend",
    JSON.stringify(T.inTaskArgsOf(["--accept-in-task", "--firm", "sample-solo", "--email", WALL, "--expect-pool", POOL, "--dry-run"])) === JSON.stringify({ firm: "sample-solo", email: WALL, name: null, expectPool: POOL, dryRun: true })
      && typeof T.inTaskArgsOf(["--accept-in-task", "--firm", "sample-solo", "--email", WALL]) === "string"
      && typeof T.inTaskArgsOf(["--accept-in-task", "--firm", "f", "--email", WALL, "--expect-pool", POOL, "--resend"]) === "string"
      && typeof T.inTaskArgsOf(["--accept-in-task", "--firm", "f", "--email", WALL, "--expect-pool", POOL, "-dry-run"]) === "string"   // break B9
      && typeof T.inTaskArgsOf(["--accept-in-task", "--firm", "-x", "--email", WALL, "--expect-pool", POOL]) === "string"
      && typeof T.inTaskArgsOf(["--firm", "f", "--email", WALL, "--expect-pool", POOL]) === "string");

  // 1. The guard reads the process's own settings
  for (const [name, identity, words] of [
    ["production", { ...staging, environment: "production" }, /only where PLATFORM_ENVIRONMENT is test/],
    ["local", { ...staging, environment: "local" }, /only where PLATFORM_ENVIRONMENT is test/],
    ["PLATFORM_IDENTITY local", { ...staging, identity: "local" }, /needs PLATFORM_IDENTITY=cognito/],
    ["another staff pool", { ...staging, cognito: { ...staging.cognito, userPoolId: "ca-central-1_SomeOtherPool" } }, /is not the staging stack's staff pool/],
    ["no staff pool", { ...staging, cognito: { ...staging.cognito, userPoolId: null } }, /is not the staging stack's staff pool/],
  ] as const) {
    const r = await T.acceptInTask(deps(identity), args());
    ok(`STAGING-SEED wall guard fail (${name}): exit 2 with its words, nothing written`, r.code === 2 && words.test(r.words) && invitations("sample-demo") === 0 && staffWith(WALL) === 0, r);
  }
  const flagOnly = await T.acceptInTask(deps({ ...staging, environment: "production" }), args({ expectPool: POOL }));
  ok("STAGING-SEED wall guard: the right --expect-pool does not open it in production (the flag alone never decides)", flagOnly.code === 2, flagOnly);

  // 2. The firm and the first-owner refusals
  const none = await T.acceptInTask(deps(), args({ firm: "no-such-firm" }));
  ok("STAGING-SEED wall: no firm with the key is exit 3, naming the key, nothing written", none.code === 3 && none.words.includes("no-such-firm") && staffWith(WALL) === 0, none);
  const seat = await T.acceptInTask(deps(), args({ firm: "sample-solo" }));
  ok("STAGING-SEED wall fail: the seat check stays (the Sample Solo plan's one seat is taken): exit 2, nothing written", seat.code === 2 && /no free seat/.test(seat.words) && invitations("sample-solo") === 0, seat);
  const seatDry = await T.acceptInTask(deps(), args({ firm: "sample-solo", dryRun: true }));
  ok("STAGING-SEED wall: the dry run reports the same seat refusal (exit 2), nothing written", seatDry.code === 2 && /no free seat/.test(seatDry.words) && invitations("sample-solo") === 0, seatDry);
  sql(`update platform_staff set last_sign_in_at = now() where firm_id = (select id from platform_firm where key = 'sample-solo')`);
  const smoke = await T.acceptInTask(deps(), args({ firm: "sample-solo" }));
  ok("STAGING-SEED wall fail: a firm whose staff has signed in (the smoke user's firm) is refused, exit 2, nothing written", smoke.code === 2 && /has already signed in/.test(smoke.words) && invitations("sample-solo") === 0, smoke);

  // 2b. Lead 11 (12 Dec): the default wall firm (staging-wall-user.sh WALL_FIRM) is the seed's Demo firm, whose plan has a
  //     free seat by the app's own count (active and suspended staff plus open invitations) and whose staff never sign in
  const seats = sql(`select p.code || ' ' || p.seats_limit || ' ' || ((select count(*) from platform_staff s where s.firm_id = f.id and s.status in ('ACTIVE','SUSPENDED'))
      + (select count(*) from platform_invitation i where i.firm_id = f.id and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()))
    from platform_firm f join platform_subscription sb on sb.firm_id = f.id and sb.status <> 'ENDED' join platform_plan p on p.id = sb.plan_id where f.key = '${DEMO_FIRM_KEY}'`);
  ok("STAGING-SEED wall (Lead 11): the default firm is the seed's Demo firm on the Internal (Sample) plan, 20 seats, none used (no staff, no invitation)",
    DEMO_FIRM_KEY === "sample-demo" && seats === "internal 20 0", seats);

  // 3. The dry run
  const usersBefore = providerUsers();
  const dry = await T.acceptInTask(deps(), args({ dryRun: true }));
  ok("STAGING-SEED wall dry run: exit 0, says the firm exists and what it would do, writes nothing (no invitation, no staff, no provider user)",
    dry.code === 0 && /Dry run: sample-demo exists here/.test(dry.words) && invitations("sample-demo") === 0 && staffWith(WALL) === 0 && providerUsers() === usersBefore, dry);

  // 4. The real run, the app's own invitation and accept, in this process
  const auditBefore = Number(sql("select count(*) from audit_event"));
  const made = await T.acceptInTask(deps(), args());
  const owner = sql(`select r.role from platform_staff s join platform_role_grant r on r.staff_id = s.id and r.ended_at is null where s.email = '${WALL}'`);
  ok("STAGING-SEED wall pass: exit 0; one first-Owner invitation, accepted; one active staff member holding Owner; one provider user",
    made.code === 0 && invitations("sample-demo") === 1 && Number(sql(`select count(*) from platform_invitation where email = '${WALL}' and accepted_at is not null`)) === 1
      && sql(`select status from platform_staff where email = '${WALL}'`) === "ACTIVE" && owner.split("\n").includes("OWNER") && providerUsers() === usersBefore + 1, { made, owner });
  ok("STAGING-SEED wall: the accept writes the app's own lines (invitation accepted), nothing printed by the tool function itself", Number(sql("select count(*) from audit_event")) > auditBefore);
  const again = await T.acceptInTask(deps(), args());
  ok("STAGING-SEED wall idempotent: a second run changes nothing (exit 4, still one invitation, one staff member, one provider user)",
    again.code === 4 && invitations("sample-demo") === 1 && staffWith(WALL) === 1 && providerUsers() === usersBefore + 1, again);

  // 4b. Review N2: an accept that fails after the invitation is written is said in words (exit 2), never a stack trace
  const broken = { ...admin, createUser: async () => { throw new Error("planted Cognito refusal"); } } as unknown as typeof admin;
  const half = await T.acceptInTask({ ...deps(), admin: broken }, args({ email: "half-wall@sample-demo.example.com" }));
  ok("STAGING-SEED wall: an accept that fails after the invitation is written exits 2, says the invitation is open and to tell the tech lead",
    half.code === 2 && /accept failed/.test(half.words) && /tell the tech lead/.test(half.words) && staffWith("half-wall@sample-demo.example.com") === 0, half);
  // Break B3/B4: that open invitation is said the same by the dry run and the real run (never dry 0, real 2)
  const openDry = await T.acceptInTask(deps(), args({ email: "half-wall@sample-demo.example.com", dryRun: true }));
  const openReal = await T.acceptInTask(deps(), args({ email: "half-wall@sample-demo.example.com" }));
  ok("STAGING-SEED wall (break B3): an open invitation for that email is refused alike by the dry run and the real run (exit 2, names it), nothing written",
    openDry.code === 2 && openReal.code === 2 && /open first-Owner invitation for that email/.test(openDry.words) && openDry.words === openReal.words && staffWith("half-wall@sample-demo.example.com") === 0, { openDry, openReal });
  // Copilot on #6561: an ordinary (not first-Owner) open invitation for the email is not this refusal either
  sql(`insert into platform_invitation (id, firm_id, email, roles, token_hash, invited_by, expires_at, display_name)
       select gen_random_uuid(), firm_id, 'teammate-wall@sample-demo.example.com', roles, md5(random()::text) || md5(random()::text), 'a-staff-member', now() + interval '1 day', null
       from platform_invitation where email = 'half-wall@sample-demo.example.com'`);
  const teammate = await T.acceptInTask(deps(), args({ email: "teammate-wall@sample-demo.example.com", dryRun: true }));
  ok("STAGING-SEED wall (Copilot on #6561): an ordinary teammate invitation for the email is not the first-Owner refusal", !/open first-Owner invitation/.test(teammate.words), teammate);
  const otherDry = await T.acceptInTask(deps(), args({ email: "next-wall@sample-demo.example.com", dryRun: true }));
  ok("STAGING-SEED wall (break R2-4): another email's open invitation is not this refusal (the seat check or the first-owner rules decide)", !/open invitation/.test(otherDry.words), otherDry);
  // Break B5: the wall email on the staff but no longer an Owner is the tech lead's, never "made earlier" (exit 4)
  sql(`update platform_role_grant set ended_at = now(), ended_by = staff_id where ended_at is null and role = 'OWNER' and staff_id = (select id from platform_staff where email = '${WALL}')`);
  const notOwner = await T.acceptInTask(deps(), args());
  ok("STAGING-SEED wall (break B5): the wall email on the staff without an active Owner grant is refused (exit 2), not exit 4", notOwner.code === 2 && /not as an active Owner/.test(notOwner.words), notOwner);

  // 5. The token is never printed or logged: the tool's own process, its stdout and stderr, then every audit line
  //    (the stored token is its hash; a line holding the plain token, or the hash, would be a leak)
  const tokenHash = sql(`select token_hash from platform_invitation where email = '${WALL}'`);
  const run = spawnSync(process.execPath, ["--import", "tsx", join(STUDIO, "tools/first-owner.ts"), "--accept-in-task", "--firm", "sample-demo", "--email", "second-wall@sample-demo.example.com", "--expect-pool", POOL],
    { cwd: STUDIO, encoding: "utf8", env: { ...process.env, PLATFORM_ENVIRONMENT: "local", TSX_TSCONFIG_PATH: join(STUDIO, "api", "tsconfig.json") } });
  ok("STAGING-SEED wall (the tool's own process): run where PLATFORM_ENVIRONMENT is local it exits 2 naming the guard, and prints no link or token",
    run.status === 2 && /only where PLATFORM_ENVIRONMENT is test/.test(run.stderr) && !/invitation#t=|[A-Za-z0-9_-]{43}/.test(run.stdout + run.stderr), { status: run.status, err: run.stderr.slice(0, 300) });
  const lines = sql("select row_to_json(a)::text from audit_event a");
  // Review I3: every 43-character window of every token-shaped run (base64url, the token's own alphabet) in what this
  // process printed (the tool function ran in it: a console.log of the token lands here), the tool's words and every
  // audit line is hashed and compared with the stored hash; the hash itself must not appear either
  const seen = printed + JSON.stringify([made, again]) + lines;
  let windows = 0, hit = false;
  for (const m of seen.matchAll(/[A-Za-z0-9_-]{43,}/g)) for (let i = 0; i + 43 <= m[0].length; i++) { windows++; if (createHash("sha256").update(m[0].slice(i, i + 43)).digest("hex") === tokenHash) hit = true; }
  ok("STAGING-SEED wall: no audit line, no tool word and nothing printed in this process holds the invitation's plain token (every token-shaped string hashed and compared) or its hash",
    /^[0-9a-f]{64}$/.test(tokenHash) && !hit && !seen.includes(tokenHash) && !/invitation#t=/.test(seen), { windows });
} catch (e) {
  ok("STAGING-SEED wall: the check ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
} finally {
  await raw.$disconnect().catch(() => {});
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
