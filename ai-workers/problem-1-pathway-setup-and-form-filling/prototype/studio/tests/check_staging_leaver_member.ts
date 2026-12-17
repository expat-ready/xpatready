// R15-C4 (QA-1090; Lead 4 on #6509): tools/staging-member.ts --accept-in-task, staging's leaver (a Case officer of the
// smoke user's own firm, which the staging walk deactivates and reactivates) made with no email and no hand step, on the
// Cognito adapter over the recorded fake Cognito (tests/fixtures/pf4bs-cognito). One pass and one fail per rule:
//   * the guard reads this process's own settings (first-owner.ts's inTaskSettingsRefusal): production, local,
//     PLATFORM_IDENTITY not cognito and another staff pool are each refused (exit 2), nothing written;
//   * no firm with the key is exit 3; an inviter who is not an active staff member of that firm is exit 2;
//   * the invite route's key stays: an inviter without agent/staff:manage is refused (exit 2), dry or real;
//   * --dry-run writes nothing; a real run invites one Case officer as the inviter and accepts it in the same process
//     (one active staff member holding CASE_OFFICER only, one provider user, the invitation used); a second run changes
//     nothing (exit 4); the same email deactivated (a walk that stopped) is exit 2 naming it, never exit 4;
//   * break M1: a Case officer who also holds another role is never "made earlier"; break M2: a locked firm gets nothing;
//   * the invitation's plain token, or its hash, is never printed, returned or in an audit line.
// A scratch database, a random sealing key, no network, no AWS account, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_leaver_member.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { join } from "node:path";
import { fakeSignIn } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_leaver_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
let printed = "";
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
execFileSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "deploy"], { cwd: STUDIO, env: { ...process.env, DATABASE_URL: urlOf(DB) }, stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
process.env.STUDIO_PUBLIC_URL = "https://studio.example.test";

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { CognitoIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const T = await import("../tools/staging-member.ts");

const POOL = "ca-central-1_LeaverTest", CLIENT = "leavertest0123456789ab", KEYS = { accessKeyId: "AKIDLEAVERTESTONLY", secretAccessKey: "leaver-made-up-secret" };
const fake = fakeSignIn(POOL, CLIENT, () => Date.now());
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const admin = new CognitoIdentityAdmin({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, box });
const raw = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });

const FIRM = "sample-firm", LEAVER = "leaver-r15c4@staging-walk.example.com";
const staging = { identity: "cognito" as const, environment: "test" as const, cognito: { userPoolId: POOL, clientId: CLIENT, mfaRequired: true } };
const staffOf = (email: string) => sql(`select id from platform_staff s where s.email = '${email}' and s.firm_id = (select id from platform_firm where key = '${FIRM}')`);
const count = (q: string) => Number(sql(q));
const leaverRows = () => count(`select count(*) from platform_staff where email = '${LEAVER}'`);
const invites = () => count(`select count(*) from platform_invitation where email = '${LEAVER}'`);

try {
  await seedSampleFirms(raw);
  // PRICING-APPLY (P-1044): the Team plan is the "Up to 4 users" band now; the Sample firm seeds 4 people on it, and this
  // suite's leaver (one more Case officer of the Sample firm) was written for its old 5 seats, so on this suite's own database the plan is lent its fifth seat back
  // (as PF-17 and the seat helper do; the database owner may, the app's roles may not). Idempotent.
  sql(`update platform_plan set seats_limit = 5 where code = 'team' and seats_limit < 5`);
  const db = new Db();
  const INVITER = staffOf("representative@sample-firm.example.com");   // the Sample seed's Owner and Case manager (the smoke user's stand-in)
  const READER = staffOf("user-o@sample-firm.example.com");             // a Case officer: holds no agent/staff:manage
  const deps = (identity: Record<string, unknown> = staging) => ({ db, admin, identity: identity as typeof staging });
  const args = (o: Partial<{ firm: string; email: string; inviter: string; expectPool: string; dryRun: boolean }> = {}) => ({ firm: FIRM, email: LEAVER, inviter: INVITER, expectPool: POOL, dryRun: false, ...o });

  // 0. The arguments
  ok("R15-C4 leaver: --accept-in-task reads --firm, --email, --inviter (a staff id), --expect-pool and --dry-run; refuses a missing inviter, a non-uuid inviter, an unknown flag",
    JSON.stringify(T.memberArgsOf(["--accept-in-task", "--firm", FIRM, "--email", LEAVER, "--inviter", INVITER.toUpperCase(), "--expect-pool", POOL, "--dry-run"])) === JSON.stringify({ firm: FIRM, email: LEAVER, inviter: INVITER, expectPool: POOL, dryRun: true })
      && typeof T.memberArgsOf(["--accept-in-task", "--firm", FIRM, "--email", LEAVER, "--expect-pool", POOL]) === "string"
      && typeof T.memberArgsOf(["--accept-in-task", "--firm", FIRM, "--email", LEAVER, "--inviter", "not-a-uuid", "--expect-pool", POOL]) === "string"
      && typeof T.memberArgsOf(["--accept-in-task", "--firm", FIRM, "--email", LEAVER, "--inviter", INVITER, "--expect-pool", POOL, "--role", "OWNER"]) === "string"
      && typeof T.memberArgsOf(["--accept-in-task", "--firm", FIRM, "--email", LEAVER, "--inviter", INVITER, "--expect-pool", POOL, "-dry-run"]) === "string"
      && typeof T.memberArgsOf(["--firm", FIRM, "--email", LEAVER, "--inviter", INVITER, "--expect-pool", POOL]) === "string");

  // 1. The guard reads the process's own settings
  for (const [name, identity] of [
    ["production", { ...staging, environment: "production" }], ["local", { ...staging, environment: "local" }],
    ["PLATFORM_IDENTITY local", { ...staging, identity: "local" }], ["another staff pool", { ...staging, cognito: { ...staging.cognito, userPoolId: "ca-central-1_Other" } }],
  ] as const) {
    const r = await T.memberInTask(deps(identity), args());
    ok(`R15-C4 leaver guard fail (${name}): exit 2, nothing written`, r.code === 2 && /^Refused: /.test(r.words) && leaverRows() === 0 && invites() === 0, r);
  }

  // 2. Firm, inviter, role rules
  const none = await T.memberInTask(deps(), args({ firm: "no-such-firm" }));
  ok("R15-C4 leaver: no firm with the key is exit 3, nothing written", none.code === 3 && none.words.includes("no-such-firm") && invites() === 0, none);
  const stranger = await T.memberInTask(deps(), args({ inviter: staffOf("owner@sample-solo.example.com") || "00000000-0000-4000-8000-000000000000" }));
  ok("R15-C4 leaver fail: an inviter who is not this firm's staff member is exit 2, nothing written", stranger.code === 2 && /not an active staff member/.test(stranger.words) && invites() === 0, stranger);
  const weak = await T.memberInTask(deps(), args({ inviter: READER }));
  ok("R15-C4 leaver fail: an inviter without agent/staff:manage (the invite route's key; a Case officer) is refused, exit 2, nothing written, dry or real",
    weak.code === 2 && /does not hold agent\/staff:manage/.test(weak.words) && invites() === 0 && leaverRows() === 0
      && (await T.memberInTask(deps(), args({ inviter: READER, dryRun: true }))).code === 2, weak);

  // 3. Dry, real, again
  const users = fake.users.size;
  const dry = await T.memberInTask(deps(), args({ dryRun: true }));
  ok("R15-C4 leaver dry run: exit 0, says what it would do, writes nothing", dry.code === 0 && /^Dry run: /.test(dry.words) && invites() === 0 && leaverRows() === 0 && fake.users.size === users, dry);
  const made = await T.memberInTask(deps(), args());
  const roles = sql(`select string_agg(r.role::text, ',') from platform_staff s join platform_role_grant r on r.staff_id = s.id and r.ended_at is null where s.email = '${LEAVER}'`);
  ok("R15-C4 leaver pass: exit 0; one invitation accepted; one active staff member of the firm holding CASE_OFFICER only; one more provider user",
    made.code === 0 && invites() === 1 && count(`select count(*) from platform_invitation where email = '${LEAVER}' and accepted_at is not null`) === 1
      && sql(`select status from platform_staff where email = '${LEAVER}'`) === "ACTIVE" && roles === "CASE_OFFICER" && staffOf(LEAVER) !== "" && fake.users.size === users + 1, { made, roles });
  const again = await T.memberInTask(deps(), args());
  ok("R15-C4 leaver idempotent: a second run changes nothing (exit 4, one invitation, one staff member, no new provider user)",
    again.code === 4 && invites() === 1 && leaverRows() === 1 && fake.users.size === users + 1, again);
  // break M1: the leaver's email holding Case officer AND another role (Admin) is never "made earlier" (exit 4)
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), firm_id, id, 'ADMIN', 'test' from platform_staff where email = '${LEAVER}'`);
  const wider = await T.memberInTask(deps(), args());
  ok("R15-C4 leaver (break M1) fail: a Case officer who also holds Admin is refused (exit 2, naming the roles), never exit 4", wider.code === 2 && /no other role/.test(wider.words) && /ADMIN/.test(wider.words), wider);
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'test' where role = 'ADMIN' and staff_id = (select id from platform_staff where email = '${LEAVER}')`);
  const back = await T.memberInTask(deps(), args());
  ok("R15-C4 leaver (break M1) pass: with only Case officer again it is exit 4", back.code === 4, back);
  // break M2: a locked firm (its staff cannot sign in) gets no invitation, dry or real
  const firmWas = sql(`select status from platform_firm where key = '${FIRM}'`);
  sql(`update platform_firm set status = 'SECURITY_LOCK' where key = '${FIRM}'`);
  const lockedReal = await T.memberInTask(deps(), args({ email: "locked-leaver@staging-walk.example.com" }));
  const lockedDry = await T.memberInTask(deps(), args({ email: "locked-leaver@staging-walk.example.com", dryRun: true }));
  sql(`update platform_firm set status = '${firmWas}' where key = '${FIRM}'`);
  ok("R15-C4 leaver (break M2) fail: a firm under a security lock is refused (exit 2), dry or real, and no invitation is written",
    lockedReal.code === 2 && lockedDry.code === 2 && /security_lock/.test(lockedReal.words) && count("select count(*) from platform_invitation where email = 'locked-leaver@staging-walk.example.com'") === 0, { lockedReal, lockedDry });
  const self = await T.memberInTask(deps(), args({ email: "representative@sample-firm.example.com" }));
  ok("R15-C4 leaver fail: the inviter's own email (the smoke user) is never the leaver: exit 2", self.code === 2 && /inviter itself/.test(self.words), self);
  sql(`update platform_staff set status = 'DEACTIVATED', deactivation_reason = 'a stopped walk' where email = '${LEAVER}'`);
  const stopped = await T.memberInTask(deps(), args());
  ok("R15-C4 leaver: the leaver left deactivated (a walk that stopped) is exit 2 naming it, never exit 4", stopped.code === 2 && /deactivated/.test(stopped.words) && /reactivate them in Team/.test(stopped.words), stopped);

  // 4. The token is never printed, returned or in an audit line; the tool's own process refuses off test
  const tokenHash = sql(`select token_hash from platform_invitation where email = '${LEAVER}'`);
  const run = spawnSync(process.execPath, ["--import", "tsx", join(STUDIO, "tools/staging-member.ts"), "--accept-in-task", "--firm", FIRM, "--email", "second-leaver@staging-walk.example.com", "--inviter", INVITER, "--expect-pool", POOL],
    { cwd: STUDIO, encoding: "utf8", env: { ...process.env, PLATFORM_ENVIRONMENT: "local", TSX_TSCONFIG_PATH: join(STUDIO, "api", "tsconfig.json") } });
  ok("R15-C4 leaver (the tool's own process): where PLATFORM_ENVIRONMENT is local it exits 2 naming the guard and prints no link or token",
    run.status === 2 && /only where PLATFORM_ENVIRONMENT is test/.test(run.stderr) && !/invitation#t=|[A-Za-z0-9_-]{43}/.test(run.stdout + run.stderr), { status: run.status, err: run.stderr.slice(0, 300) });
  const seen = printed + JSON.stringify([made, again, stopped]) + sql("select coalesce(string_agg(row_to_json(a)::text, ''), '') from audit_event a");
  let hit = false;
  for (const m of seen.matchAll(/[A-Za-z0-9_-]{43,}/g)) for (let i = 0; i + 43 <= m[0].length; i++) if (createHash("sha256").update(m[0].slice(i, i + 43)).digest("hex") === tokenHash) hit = true;
  ok("R15-C4 leaver: nothing printed, returned or in an audit line holds the invitation's plain token or its hash", /^[0-9a-f]{64}$/.test(tokenHash) && !hit && !seen.includes(tokenHash) && !/invitation#t=/.test(seen));
} catch (e) {
  ok("R15-C4 leaver: the check ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
} finally {
  await raw.$disconnect().catch(() => {});
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
