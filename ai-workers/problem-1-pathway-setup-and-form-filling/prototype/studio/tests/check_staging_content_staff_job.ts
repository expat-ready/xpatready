// STAGING-SYSTEM-POOL (Lead 2's ruling on #6529, option A): staging signs our own staff in on its own-staff pool, and a
// job makes IJ-4's three content staff (STAGING-PRODUCTION-READY: plus-aliases of the staging Owner's address, named by role word). Proven here without AWS, a model or a real pool (US$0):
//   1. the start-up check (PF-24's loader) accepts staging's new settings in the test environment (PLATFORM_SYSTEM_IDENTITY
//      =cognito, the own-staff pool and client) and refuses the stand-in there, a pool shared with firm staff, and
//      cognito without its pool and client;
//   2. tools/staging-content-staff.ts (in the task) on a scratch database (every migration): its refusals write nothing;
//      a dry run writes nothing; a real run makes the three rows linked by `sub` with their content roles; a rerun
//      changes nothing; STAGING-SAMPLE-DOMAIN (Lead 4, 15 Dec): before the people, it appends ONE new version of
//      staff.approved_email_domains (the old list plus the aliases' domain, signed system:staging-content-staff, its
//      reason, no staff trail line) when the domain is missing: (a) test env, missing -> one new version; (b) rerun -> no
//      new version; (c) production (or anything but test) -> refused, exit 2, nothing written; (d) dry run -> only the
//      "Would add ... (version N+1)" line, nothing written; a refusal or a newest version that fails its schema writes
//      neither the version nor the people;
//   3. the token check against a Cognito double: a token of the own-staff pool, signed with a test key, verified by the
//      app's own CognitoIdentity and resolved by the app's own SystemIdentity.authenticate to the person the job linked,
//      with their content keys; a token of the firm staff's pool, another client, an unknown sub, or before the domain is
//      approved, refused;
//   4. tools/staging-content-staff.sh against a fake `aws` (the Cognito double: users, MFA_SETUP, TOTP, RS256 tokens;
//      Secrets Manager with versions; the stack; run-task runs the in-task tool for real on the scratch database) and a
//      stand-in staging server whose GET /api/system/me is the app's own SystemIdentity: dry run, real run, rerun, and
//      its refusals; nothing printed holds a password, key, session, token, sub or address. REVIEW-7522 I1: the job's own
//      Owner-address guards: an example.com Owner is refused before any cognito-idp, put-secret-value or run-task call,
//      and a real run from nothing with the Owner's someone+owner@ address makes someone+author@… (its +tag dropped).
//      Mutation: drop the job's `local_part=${local_part%%+*}` or its example.com case → one of those two fails.
// No local stand-in in any part (PLATFORM_SYSTEM_IDENTITY is never local here), no minted session, no x-actor.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_staging_content_staff_job.ts
import { execFileSync, spawn } from "node:child_process";
import { createSign, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_sysPool_${process.pid}`.toLowerCase();
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const work = mkdtempSync(join(tmpdir(), "content-staff-job-"));
const rand = (n: number) => randomBytes(n).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, n).padEnd(n, "x");
const key32 = () => randomBytes(32).toString("base64");

// The staging stack's own-staff pool and client (the Cognito double's), and the firm staff's (another pool)
const POOL = "ca-central-1_OwnStaff1", CLIENT = "ownstaffclient123", FIRM_POOL = "ca-central-1_FirmStaff1", FIRM_CLIENT = "firmclient456";
const ISS = (pool: string) => `https://cognito-idp.ca-central-1.amazonaws.com/${pool}`;
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const KID = "content-staff-test-key";
writeFileSync(join(work, "jwt.pem"), privateKey.export({ type: "pkcs8", format: "pem" }));
const jwt = (o: { pool?: string; client?: string; sub: string; use?: string }) => {
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url"), t = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "RS256", kid: KID, typ: "JWT" })}.${b64({ iss: ISS(o.pool ?? POOL), token_use: o.use ?? "access", client_id: o.client ?? CLIENT, sub: o.sub, auth_time: t - 5, iat: t - 5, exp: t + 600 })}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(privateKey).toString("base64url")}`;
};

// staging's service settings, as the stack sets them (every loader-required value Sample, never real)
const stagingEnv = (db: string): Record<string, string> => ({
  DATABASE_URL: urlOf(db), PLATFORM_ENVIRONMENT: "test", PLATFORM_IDENTITY: "cognito",
  PLATFORM_COGNITO_USER_POOL_ID: FIRM_POOL, PLATFORM_COGNITO_CLIENT_ID: FIRM_CLIENT,
  PLATFORM_SYSTEM_IDENTITY: "cognito", PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: POOL, PLATFORM_SYSTEM_COGNITO_CLIENT_ID: CLIENT,
  PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
  PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: "no-reply@sample.example", PLATFORM_BOLDSIGN_API_KEY: rand(40),
  PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
  PLATFORM_SECRET_BOX_KEYS: `2:${key32()},1:${key32()}`, PLATFORM_SECRET_BOX_KEY_VERSION: "2",
});

// ------------------------------------------------------------------------------------------- the scratch database
// built again from every migration before part 4 (staff rows are never deleted: the job starts on a database without them)
const fresh = () => {
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
};
fresh();
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
Object.assign(process.env, stagingEnv(DB));

const { Db } = await import("../api/src/core.ts");
const { loadPlatformConfig, ConfigRefused } = await import("../api/src/platform/config/settings.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { PlatformSettingService } = await import("../api/src/platform/platform-settings/service.ts");
const { base32, totp } = await import("../api/src/platform/identity/session/sign-in.ts");
const { CONTENT_STAFF, aliasOf, argsOf, linkContentStaff } = await import("../tools/staging-content-staff.ts");
// STAGING-PRODUCTION-READY (Lead 8 on #7522): the content staff are plus-aliases of the staging Owner's address
const OWNER = "someone@firm.test", DOMAIN = "firm.test";   // .test is reserved: never a real address
const CS = CONTENT_STAFF.map((p) => ({ ...p, email: aliasOf(OWNER, p.suffix) }));
const db = new Db();
const apps: { close(): void }[] = [];

const refusedBy = (env: Record<string, string>, re: RegExp) => { try { loadPlatformConfig(env); return false; } catch (e) { return e instanceof ConfigRefused && re.test(e.message); } };
const staffRows = () => sql(`select s.email || ':' || coalesce(s.identity_subject::text, '-') || ':' || s.status || ':' || coalesce(string_agg(g.role_code, '+' order by g.role_code) filter (where g.ended_at is null), '') from plat_system_staff s left join plat_system_role_grant g on g.staff_id = s.id group by s.id order by s.email`);
// STAGING-SAMPLE-DOMAIN: the approved domains' versions, and a Platform Owner's change as the service writes it (staff:)
const domainVersions = () => sql("select string_agg(version || '|' || value::text || '|' || changed_by || '|' || changed_by_name || '|' || reason, E'\\n' order by version) from plat_setting_version where key = 'staff.approved_email_domains'");
const domainCount = () => Number(sql("select count(*) from plat_setting_version where key = 'staff.approved_email_domains'"));
const auditCount = () => Number(sql("select count(*) from plat_system_audit"));
const ownerSets = (list: string[]) => sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), 'staff.approved_email_domains', (select max(version) + 1 from plat_setting_version where key = 'staff.approved_email_domains'), '${JSON.stringify(list)}', 'staff:' || gen_random_uuid(), 'Sample Owner', 'Sample: the check''s Owner change')`);
const ADDED = `["expatready.com", "${DOMAIN}"]`;
const approveDomain = (d: string) => sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), 'staff.approved_email_domains', (select max(version) + 1 from plat_setting_version where key = 'staff.approved_email_domains'), '["expatready.com", "${d}"]', 'staff:' || gen_random_uuid(), 'Sample Owner', 'Sample: the check''s domain joins')`);   // as a Platform Owner's change writes it (only version 1 is a seed's)

try {
  // ------------------------------------------------------------------------------------------- 1. the start-up check
  {
    const env = stagingEnv(DB);
    const c = loadPlatformConfig(env);
    ok("1 pass: the loader accepts staging's settings with PLATFORM_SYSTEM_IDENTITY=cognito, the own-staff pool and client (PLATFORM_ENVIRONMENT=test)",
      c.environment === "test" && c.systemIdentity.via === "cognito" && c.systemIdentity.userPoolId === POOL && c.systemIdentity.clientId === CLIENT, c.systemIdentity);
    ok("1 fail: PLATFORM_SYSTEM_IDENTITY=local is refused in the test environment (no stand-in on staging)", refusedBy({ ...env, PLATFORM_SYSTEM_IDENTITY: "local" }, /PLATFORM_SYSTEM_IDENTITY/));
    ok("1 fail: our staff's pool equal to the firm staff's pool is refused (SA-7-1)", refusedBy({ ...env, PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: FIRM_POOL }, /PLATFORM_SYSTEM_COGNITO_USER_POOL_ID/));
    const noClient: Record<string, string> = { ...env }; delete noClient.PLATFORM_SYSTEM_COGNITO_CLIENT_ID;
    ok("1 fail: cognito without its client is refused, naming it", refusedBy(noClient, /PLATFORM_SYSTEM_COGNITO_CLIENT_ID/));
    ok("1 fail: a pool id outside the id's form is refused", refusedBy({ ...env, PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: "not a pool" }, /PLATFORM_SYSTEM_COGNITO_USER_POOL_ID/));
  }

  // ------------------------------------------------------------------------------------------- 2. the in-task rows
  const subs = CS.map(() => randomUUID());
  const staffArg = CS.map((p, i) => `${p.email}=${subs[i]}`).join(",");
  const settings = { environment: "test", systemIdentity: { via: "cognito", userPoolId: POOL } };
  const A = (extra: string[] = []) => argsOf(["--in-task", "--expect-pool", POOL, "--staff", staffArg, ...extra]) as Exclude<ReturnType<typeof argsOf>, string>;
  ok("2 the three are IJ-4's content staff, one per content role, named by their role words (web/src/lib/simulated-people.ts)", CONTENT_STAFF.map((p) => p.role).join() === "platform-content-author,platform-content-reviewer,platform-content-approver" && CONTENT_STAFF.map((p) => p.displayName).join() === "Configuration author,Content reviewer,Approver" && CS.map((p) => p.email).join() === "someone+author@firm.test,someone+reviewer@firm.test,someone+approver@firm.test");
  ok("2 fail: arguments: a single-dash flag, another person, a missing sub on a real run, one sub twice, no --in-task: each refused",
    typeof argsOf(["--in-task", "--expect-pool", POOL, "--staff", staffArg, "-dry-run"]) === "string"
    && /not a \+author, \+reviewer or \+approver alias/.test(String(argsOf(["--in-task", "--expect-pool", POOL, "--staff", `someone+ops@firm.test=${subs[0]}`])))
    && /another address than the others/.test(String(argsOf(["--in-task", "--expect-pool", POOL, "--staff", `${CS[0].email}=${subs[0]},other+reviewer@firm.test=${subs[1]}`])))
    && /Sample example\.com address/.test(String(argsOf(["--in-task", "--expect-pool", POOL, "--staff", `content+author@expatready.example.com=${subs[0]}`])))
    && [String(argsOf(["--in-task", "--expect-pool", POOL, "--staff", `someone+ops@firm.test=${subs[0]}`])), String(argsOf(["--in-task", "--expect-pool", POOL, "--staff", `${CS[0].email}=`]))].every((w) => !w.includes("@"))
    && /needs its pool user's sub/.test(String(argsOf(["--in-task", "--expect-pool", POOL, "--staff", `${CS[0].email}=`])))
    && /one pool sub/.test(String(argsOf(["--in-task", "--expect-pool", POOL, "--staff", `${CS[0].email}=${subs[0]},${CS[1].email}=${subs[0]}`])))
    && typeof argsOf(["--expect-pool", POOL, "--staff", staffArg]) === "string");
  for (const [what, s] of [["PLATFORM_ENVIRONMENT=production", { ...settings, environment: "production" }], ["PLATFORM_ENVIRONMENT=local", { ...settings, environment: "local" }],
    ["the stand-in (PLATFORM_SYSTEM_IDENTITY=local)", { ...settings, systemIdentity: { via: "local", userPoolId: null } }], ["another pool than --expect-pool", { ...settings, systemIdentity: { via: "cognito", userPoolId: FIRM_POOL } }]] as const) {
    const r = await linkContentStaff(db, s, A());
    ok(`2 fail (c): ${what} is refused in words (exit 2) and writes nothing: no person, no setting version`, r.code === 2 && /^Refused: /.test(r.lines[0] ?? "") && staffRows() === "" && domainCount() === 1, r);
  }
  const dry = await linkContentStaff(db, settings, argsOf(["--in-task", "--expect-pool", POOL, "--staff", CS.map((p) => `${p.email}=`).join(","), "--dry-run"]) as never);
  ok("2 dry run: says it would add each, writes nothing", dry.code === 0 && dry.lines.filter((l) => /^Would add \+/.test(l)).length === 3 && staffRows() === "", dry);
  ok("2 (d) dry run: only says 'Would add the aliases' domain to staff.approved_email_domains (version 2)', and writes no setting version",
    dry.lines.includes("Would add the aliases' domain to staff.approved_email_domains (version 2)") && dry.lines.every((l) => !l.includes("@") && !l.includes(DOMAIN)) && domainCount() === 1, { lines: dry.lines, versions: domainVersions() });
  ok("2 the domain the task adds is the aliases' own", A().domain === DOMAIN && CS.every((p) => p.email.endsWith(`@${DOMAIN}`)));
  const audit0 = auditCount();
  const real = await linkContentStaff(db, settings, A());
  const rows = staffRows().split("\n");
  ok("2 pass: a real run makes the three, ACTIVE, linked to their pool users by sub, each holding only its content role",
    real.code === 0 && rows.length === 3 && CS.every((p, i) => rows.includes(`${p.email}:${subs[i]}:ACTIVE:${p.role}`)), { real, rows });
  ok("2 (a) test env, domain missing: exactly one new version (2) holding the old list plus the aliases' domain, signed system:staging-content-staff with its reason; version 1 unchanged",
    real.lines[0] === "Added the aliases' domain to staff.approved_email_domains (version 2), signed system:staging-content-staff: done" && real.lines.every((l) => !l.includes("@")) && domainCount() === 2
    && domainVersions().split("\n")[1] === `2|${ADDED}|system:staging-content-staff|Staging content-staff task|Sample content staff on staging (STAGING-SAMPLE-DOMAIN)`
    && domainVersions().split("\n")[0].startsWith(`1|["expatready.com"]|seed:pf115|`), { lines: real.lines, versions: domainVersions() });
  ok("2 (a) no line in our staff's trail (it takes only our staff as the actor)", auditCount() === audit0, { before: audit0, after: auditCount() });
  ok("2 prints no sub", !JSON.stringify(real).includes(subs[0]));
  const again = await linkContentStaff(db, settings, A());
  ok("2 rerun: nothing changed (same rows, no new grant)", again.code === 0 && again.lines.filter((l) => /^\+.*nothing changed$/.test(l)).length === 3 && staffRows() === rows.join("\n"), again.lines);
  ok("2 (b) rerun: no new version; says the domain is already there", domainCount() === 2 && again.lines[0] === "The aliases' domain is already on staff.approved_email_domains (version 2); nothing changed", { lines: again.lines, versions: domainVersions() });
  // a Platform Owner takes the aliases' domain off again (version 3): a run refused for a person writes no setting version either
  ownerSets(["expatready.com"]);
  // a row linked to another pool user, or deactivated, is refused and the run writes nothing for anyone
  sql(`update plat_system_staff set identity_subject = null where email = '${CS[1].email}'`);
  sql(`update plat_system_staff set identity_subject = '${randomUUID()}' where email = '${CS[0].email}'`);
  const linked = await linkContentStaff(db, settings, A());
  ok("2 fail: a person linked to another pool user is refused, and the run writes nothing (the reviewer's row stays unlinked, no setting version)",
    linked.code === 2 && /linked to another pool user/.test(linked.lines.join()) && sql(`select coalesce(identity_subject::text, '-') from plat_system_staff where email = '${CS[1].email}'`) === "-" && domainCount() === 3, linked);
  sql(`update plat_system_staff set identity_subject = '${subs[0]}' where email = '${CS[0].email}'`);
  sql(`update plat_system_staff set status = 'DEACTIVATED' where email = '${CS[2].email}'`);
  const gone = await linkContentStaff(db, settings, A());
  ok("2 fail: a deactivated person is refused (never reactivated by the job)", gone.code === 2 && /not active/.test(gone.lines.join()), gone);
  sql(`update plat_system_staff set status = 'ACTIVE' where email = '${CS[2].email}'`);
  // break M1: a row holding another open role (platform-owner) is never adopted, and the run writes nothing (the reviewer stays unlinked)
  sql(`insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from plat_system_staff where email = '${CS[0].email}'`);
  const owner = await linkContentStaff(db, settings, A());
  ok("2 fail: a person holding another role (platform-owner) is refused, never linked to the job's pool user, and the run writes nothing",
    owner.code === 2 && /holds another role \(platform-owner\)/.test(owner.lines.join()) && sql(`select coalesce(identity_subject::text, '-') from plat_system_staff where email = '${CS[1].email}'`) === "-", owner);
  sql(`update plat_system_role_grant set ended_at = now() where role_code = 'platform-owner' and staff_id = (select id from plat_system_staff where email = '${CS[0].email}')`);
  sql(`update plat_system_role_grant set ended_at = now() where role_code = 'platform-content-reviewer'`);
  const mend = await linkContentStaff(db, settings, A());
  ok("2 pass: a missing link and an ended grant are put back (the reviewer linked again, a new open grant)", mend.code === 0 && staffRows() === rows.join("\n"), { mend, rows: staffRows() });
  ok("2 pass: the domain a Platform Owner took off is added again as a new version (4), never by changing one", domainCount() === 4
    && mend.lines[0] === "Added the aliases' domain to staff.approved_email_domains (version 4), signed system:staging-content-staff: done" && domainVersions().split("\n")[2].startsWith(`3|["expatready.com"]|staff:`), { lines: mend.lines, versions: domainVersions() });
  // a newest version written past the service that fails the key's schema: refused in words, nothing written (the tech lead decides)
  ownerSets(["Not A Domain"]);
  sql(`update plat_system_role_grant set ended_at = now() where role_code = 'platform-content-reviewer' and ended_at is null`);
  const bad = await linkContentStaff(db, settings, A());
  ok("2 fail: a newest version that fails its schema is refused (exit 2); no version and no grant written",
    bad.code === 2 && /newest version \(5\) does not pass its rules/.test(bad.lines.join()) && domainCount() === 5 && !staffRows().includes("platform-content-reviewer"), { bad, rows: staffRows() });
  ownerSets(["expatready.com"]);
  const healed = await linkContentStaff(db, settings, A());
  ok("2 pass: once a good version is back, the run adds the domain (version 7) and puts the grant back", healed.code === 0 && domainCount() === 7 && staffRows() === rows.join("\n"), { healed, rows: staffRows() });
  // review I1, break m1: a Platform Owner's change holds the key lock and commits a version while a real run waits for the
  // lock (its snapshot taken before it waits): the run's insert of the same number fails; refused in words, exit 2, the
  // Owner's version kept, nothing of the run's written (no version, no grant)
  ownerSets(["expatready.com"]);   // version 8: the domain off the list again
  sql(`update plat_system_role_grant set ended_at = now() where role_code = 'platform-content-reviewer' and ended_at is null`);
  const owner2 = spawn(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-c", `begin; select pg_advisory_xact_lock(hashtext('plat_setting_version'), hashtext('staff.approved_email_domains')); select pg_sleep(2); insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), 'staff.approved_email_domains', 9, '["expatready.com", "partner.example.com"]', 'staff:' || gen_random_uuid(), 'Sample Owner', 'Sample: the Owner''s change that races the task'); commit;`], { stdio: "ignore" });
  const ownerDone = new Promise<number>((r) => owner2.on("close", (code) => r(code ?? -1)));
  for (let i = 0; i < 50 && sql("select count(*) from pg_locks where locktype = 'advisory' and granted") === "0"; i++) await new Promise((r) => setTimeout(r, 100));
  const raced = await linkContentStaff(db, settings, A());
  const ownerCode = await ownerDone;
  ok("2 fail: a Platform Owner's version committed while a real run waits for the key lock: the run is refused in words (exit 2, run it again), the Owner's version 9 kept, nothing of the run's written",
    ownerCode === 0 && raced.code === 2 && /changed while this ran .* nothing changed: run it again/.test(raced.lines.join()) && domainCount() === 9
    && domainVersions().split("\n")[8].startsWith(`9|["expatready.com", "partner.example.com"]|staff:`) && !staffRows().includes("platform-content-reviewer"), { ownerCode, raced, versions: domainVersions() });
  const after = await linkContentStaff(db, settings, A());
  ok("2 pass: the rerun reads the Owner's version and adds the domain to it (version 10: the Owner's list kept) and puts the grant back",
    after.code === 0 && domainCount() === 10 && domainVersions().split("\n")[9].startsWith(`10|["expatready.com", "partner.example.com", "${DOMAIN}"]|system:staging-content-staff|`) && staffRows() === rows.join("\n"), { after, versions: domainVersions() });
  // break m2: two real runs at once: one adds the domain once; the other is refused in words (exit 2) or finds it there
  ownerSets(["expatready.com"]);   // version 11
  const both = await Promise.all([linkContentStaff(new Db(), settings, A()), linkContentStaff(new Db(), settings, A())]);
  ok("2 two real runs at once: the domain is added exactly once (version 12); each run is done or refused in words (exit 2), never a bare error",
    domainCount() === 12 && both.every((r) => r.code === 0 || (r.code === 2 && /changed while this ran/.test(r.lines.join()))) && both.some((r) => r.code === 0), { both, versions: domainVersions() });
  // break m3: the CLI itself, with settings the loader refuses or another environment: refused in words, exit 2, nothing written
  const cli = (env: Record<string, string | undefined>) => {
    const e: Record<string, string> = {}; for (const [k, v] of Object.entries({ ...process.env, ...env })) if (v !== undefined) e[k] = v;
    try { return { code: 0, out: execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api/tsconfig.json"), join(STUDIO, "tools/staging-content-staff.ts"), "--in-task", "--expect-pool", POOL, "--staff", staffArg], { env: e, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) }; }
    catch (x) { const f = x as { status?: number; stderr?: string; stdout?: string }; return { code: f.status ?? -1, out: `${f.stdout ?? ""}${f.stderr ?? ""}` }; }
  };
  const v12 = domainVersions();
  const clis = [cli({ PLATFORM_ENVIRONMENT: "production" }), cli({ PLATFORM_ENVIRONMENT: "Test" }), cli({ PLATFORM_ENVIRONMENT: undefined })];
  ok("2 fail (c): the tool run with PLATFORM_ENVIRONMENT=production, Test or none is refused in words, exit 2, and writes no version",
    clis.every((r) => r.code === 2 && /^Refused: this runs only where PLATFORM_ENVIRONMENT is test/m.test(r.out) && !/failed \(/.test(r.out)) && domainVersions() === v12, clis);
  ownerSets(["expatready.com"]);   // part 3 starts with the aliases' domain off the list

  // ------------------------------------------------------------------------------------------- 3. the token check
  const port = new CognitoIdentity({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true });
  port.cacheJwks({ keys: [{ ...(publicKey.export({ format: "jwk" }) as Record<string, string>), kid: KID, alg: "RS256", use: "sig" }] } as never);
  const modules = { get: () => new PlatformSettingService(db as never, { audit: async () => {} } as never) };
  const sys = new SystemIdentity(db as never, port, new PlatformClock(), undefined, modules as never);
  const who = async (token: string) => { try { return await sys.authenticate(token); } catch (e) { const r = (e as { getResponse?: () => { code?: string; status?: number } }).getResponse?.(); return { refused: r?.code ?? String(e) }; } };
  const before = await who(jwt({ sub: subs[0] }));
  ok("3 fail: before the aliases' domain is approved, the guard refuses the job's person (EMAIL_DOMAIN_NOT_APPROVED, SA-12-28)", (before as { refused?: string }).refused === "EMAIL_DOMAIN_NOT_APPROVED", before);
  approveDomain(DOMAIN);
  const results = await Promise.all(CS.map((_, i) => who(jwt({ sub: subs[i] }))));
  ok("3 pass: a token of the own-staff pool (Cognito double, test key) is checked by CognitoIdentity and resolved by SystemIdentity to the person the job linked, with their content keys",
    results.every((r, i) => "roles" in r && r.email === CS[i].email && r.roles.join() === CS[i].role && r.keys.some((k) => k.startsWith("system/content")) && r.via === "cognito"), results);
  const others = await Promise.all([jwt({ pool: FIRM_POOL, sub: subs[0] }), jwt({ client: FIRM_CLIENT, sub: subs[0] }), jwt({ sub: randomUUID() }), jwt({ sub: subs[0], use: "id" })].map(who));
  ok("3 fail: a token of the firm staff's pool, of another client, of an unknown sub, or an ID token, is refused (401)",
    others.every((r) => "refused" in r) && (others[2] as { refused: string }).refused === "UNKNOWN_STAFF", others);

  // ------------------------------------------------------------------------------------------- 4. the job, end to end
  await db.$disconnect(); fresh();   // the app's client connects again on its next query
  const state = join(work, "aws-state.json"), fakeAws = join(work, "bin", "aws");
  execFileSync("mkdir", ["-p", join(work, "bin")]);
  writeFileSync(fakeAws, `#!/usr/bin/env bash\nexec node ${JSON.stringify(join(STUDIO, "tests/runtime/fake-aws-content-staff.mjs"))} "$@"\n`); chmodSync(fakeAws, 0o755);
  // review round 1: jq stands in for itself and records its command line, as the fake aws does (a command line is readable by every process)
  const jqLog = join(work, "jq-args.log"), realJq = execFileSync("bash", ["-c", "command -v jq"], { encoding: "utf8" }).trim();
  writeFileSync(join(work, "bin", "jq"), `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >>${JSON.stringify(jqLog)}\nexec ${JSON.stringify(realJq)} "$@"\n`); chmodSync(join(work, "bin", "jq"), 0o755);
  const baseState = (o: Record<string, unknown> = {}) => ({
    secret: { versions: [{ id: "v0", value: "{}" }], current: "v0", previous: null }, users: {}, sessions: {}, used: {}, tasks: {}, calls: [],
    pool: POOL, client: CLIENT, sysEnv: { PLATFORM_SYSTEM_IDENTITY: "cognito", PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: POOL, PLATFORM_SYSTEM_COGNITO_CLIENT_ID: CLIENT },
    taskEnv: stagingEnv(DB), studio: STUDIO, ...o });
  const S = () => JSON.parse(readFileSync(state, "utf8"));
  // the stand-in staging server: GET /api/system/me is the app's own SystemIdentity on the scratch database
  const server = createServer((req, res) => {
    const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (req.method !== "GET" || req.url !== "/api/system/me") return send(404, {});
    const token = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1];
    sys.authenticate(token).then((c) => send(200, sys.me(c)), (e) => { const r = (e as { getResponse?: () => { code?: string; status?: number } }).getResponse?.(); send(r?.status ?? 500, { code: r?.code ?? "ERROR" }); });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r)); apps.push(server);
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const job = (dry: "0" | "1", s: Record<string, unknown> = baseState(), owner = OWNER) => {
    if (s !== null) writeFileSync(state, JSON.stringify(s));
    return new Promise<{ code: number; out: string }>((resolve) => {
      const env = { PATH: `${join(work, "bin")}:${process.env.PATH}`, HOME: work, STAGING_URL: url, CONTENT_DRY_RUN: dry, CONTENT_POLL_SECONDS: "0", FAKE_AWS_STATE: state, FAKE_AWS_KEY: join(work, "jwt.pem"), FAKE_KID: KID, TMPDIR: work, FAKE_OWNER_EMAIL: owner };
      const p = spawn("bash", [join(STUDIO, "tools/staging-content-staff.sh")], { env }); let out = "";
      p.stdout.on("data", (c) => (out += c)); p.stderr.on("data", (c) => (out += c));
      p.on("close", (code) => resolve({ code: code ?? -1, out }));
    });
  };
  const secrets = () => { const s = S(); const v = JSON.parse(s.secret.versions.find((x: { id: string }) => x.id === s.secret.current).value); return v as Record<string, { password: string; totpKey: string }>; };
  const leaks = (out: string) => { const s = S(); const vals = [...Object.values(secrets()).flatMap((p) => [p.password, p.totpKey]), ...Object.values(s.users as Record<string, { sub: string }>).map((u) => u.sub), ...(s.issued ?? []), ...Object.keys(s.sessions)]; return vals.filter((v) => v && out.includes(v)); };

  const d1 = await job("1");
  const d1Versions = domainCount();
  ok("4 dry run: exit 0, the task ran with --dry-run on the stack's own-staff pool, no pool user, password or secret written", d1.code === 0 && /PASS {2}content staff: DRY RUN/.test(d1.out)
    && S().calls.filter((c: string) => /admin-create-user|admin-set-user-password|put-secret-value|verify-software-token/.test(c)).length === 0
    && S().tasks && Object.values(S().tasks as Record<string, { cmd: string[] }>).some((t) => t.cmd.includes("--dry-run") && t.cmd[t.cmd.indexOf("--expect-pool") + 1] === POOL)
    && staffRows() === "" && Object.keys(secrets()).length === 0, d1.out.slice(-900));
  const r1 = await job("0");
  const madeRows = staffRows().split("\n");
  ok("4 dry run: the task only says it would add the aliases' domain (version 2); no setting version written",
    d1.out.includes("Would add the aliases' domain to staff.approved_email_domains (version 2)") && d1Versions === 1, d1.out.slice(-900));
  ok("4 real run, domain not approved: the task adds it (version 2, system:staging-content-staff), the three are made (pool users with an authenticator, rows, secret), and step 4's PASS line is unchanged",
    r1.code === 0 && r1.out.includes("PASS  content staff: all 3 signed in afresh (password, then a code of a later step) and GET /api/system/me answered 200 with their content role")
    && domainCount() === 2 && domainVersions().split("\n")[1].startsWith(`2|${ADDED}|system:staging-content-staff|`) && Object.keys(secrets()).length === 3 && madeRows.length === 3
    && Object.values(S().users as Record<string, { mfa: boolean; emailSent: boolean }>).every((u) => u.mfa && !u.emailSent), r1.out.slice(-1200));
  ok("4 the rows are linked to the pool users' subs and hold their content roles", CS.every((p) => madeRows.includes(`${p.email}:${S().users[p.email].sub}:ACTIVE:${p.role}`)), madeRows);
  ok("4 the secret holds each person's password and base32 authenticator key, nothing else", Object.entries(secrets()).every(([e, v]) => CS.some((p) => p.email === e) && Object.keys(v).sort().join() === "password,totpKey" && /^[A-Z2-7]+=*$/.test(v.totpKey) && v.password.length >= 20));
  ok("4 nothing printed holds a password, key, session, token or sub", leaks(d1.out + r1.out).length === 0, leaks(d1.out + r1.out).map((v) => v.slice(0, 4)));
  ok("4 nothing printed holds an address or the aliases' domain (STAGING-PRODUCTION-READY: lines name +author, +reviewer, +approver)", !/@/.test(d1.out + r1.out) && !(d1.out + r1.out).includes(DOMAIN) && /\+author/.test(r1.out), (d1.out + r1.out).match(/\S*@\S*/g));
  const secretValues = () => [...Object.values(secrets()).flatMap((p) => [p.password, p.totpKey]), ...Object.values(S().users as Record<string, { temp?: string; password?: string; key?: string }>).flatMap((u) => [u.temp, u.password, u.key])].filter((x): x is string => !!x);
  ok("4 jq got no password, temporary password or authenticator key on its command line (its environment only)",
    existsSync(jqLog) && secretValues().length >= 9 && !secretValues().some((x) => readFileSync(jqLog, "utf8").includes(x)), secretValues().filter((x) => readFileSync(jqLog, "utf8").includes(x)).map((x) => x.slice(0, 3)));
  ok("4 the AWS CLI got no password, session or code on its command line (files only)", !S().calls.some((c: string) => Object.values(secrets()).some((v) => c.includes(v.password))));
  const r2 = await job("0", { ...S(), calls: [], tasks: {} });
  ok("4 rerun once the domain is approved: all three sign in (password, then a code) and GET /api/system/me answers 200 with their content role; nothing changed (no write, no task)",
    r2.code === 0 && /all three in xr\/staging\/CONTENT_STAFF sign in .* nothing changed/.test(r2.out) && Object.keys(S().tasks).length === 0
    && !S().calls.some((c: string) => /admin-create-user|admin-set-user-password|put-secret-value|run-task/.test(c)) && domainCount() === 2, r2.out.slice(-900));
  // review round 1 (resume): a run that stopped after the password, before the authenticator: the author's pool user has a
  // password and no authenticator, and is not in the secret. The next run finishes it (new password, Cognito's MFA_SETUP), adds
  // it to the secret, links nothing new, and the three sign in.
  const stopped = { ...S(), calls: [], tasks: {} }, sv = secrets(), author = CS[0].email; delete sv[author];
  Object.assign(stopped.users[author], { mfa: false, key: null }); stopped.secret = { versions: [{ id: "v8", value: JSON.stringify(sv) }], current: "v8", previous: null };
  const rowsBefore = staffRows(), rs = await job("0", stopped);
  ok("4 resume: a pool user left with a password and no authenticator is finished, not made again; the secret gains it; the rows stay as they were; all three sign in",
    rs.code === 0 && /no authenticator yet \(an earlier run stopped\): it is finished, not made again/.test(rs.out) && S().users[author].mfa === true
    && Object.keys(secrets()).length === 3 && staffRows() === rowsBefore && !S().calls.some((c: string) => /admin-create-user/.test(c)) && leaks(rs.out).length === 0, rs.out.slice(-900));
  // a partial secret: the reviewer is missing from it (an earlier run lost it), so the reviewer's pool user is refused
  const partial = baseState({ ...S(), calls: [], tasks: {} }); const v = secrets(); delete v[CS[1].email];
  partial.secret = { versions: [{ id: "v9", value: JSON.stringify(v) }], current: "v9", previous: null };
  const r3 = await job("0", partial);
  ok("4 fail: a pool user with an authenticator the job does not know (not in the secret) is refused, and nothing is changed",
    r3.code === 1 && /authenticator this job does not know/.test(r3.out) && !S().calls.some((c: string) => /admin-create-user|admin-set-user-password|put-secret-value|run-task/.test(c)), r3.out.slice(-600));
  const r4 = await job("0", baseState({ sysEnv: { PLATFORM_COGNITO_USER_POOL_ID: FIRM_POOL } }));
  ok("4 fail: a service that does not sign our staff in with the stack's own-staff pool (not deployed yet) is refused before any change",
    r4.code === 1 && /deploy the stack with STAGING-SYSTEM-POOL first/.test(r4.out) && !S().calls.some((c: string) => /cognito-idp|put-secret-value|run-task/.test(c)), r4.out.slice(-500));
  const r5 = await job("0", baseState({ secret: { versions: [{ id: "v1", value: JSON.stringify({ "someone+ops@firm.test": { password: "x", totpKey: "AAAA" } }) }], current: "v1", previous: null } }));
  ok("4 fail: a secret naming anyone but the three (or not {}) is refused, nothing changed", r5.code === 1 && /is not \{\} or/.test(r5.out) && !S().calls.some((c: string) => /cognito-idp|put-secret-value|run-task/.test(c)), r5.out.slice(-400));
  const r6 = await job("0", baseState({ taskEnv: { ...stagingEnv(DB), PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: "ca-central-1_Elsewhere" } }));
  ok("4 fail: the task refuses when its own pool is not the stack's (exit 2), and the job FAILs naming the refusal", r6.code === 1 && /content-staff task refused/.test(r6.out) && /not the staging stack's own-staff pool/.test(r6.out), r6.out.slice(-700));
  // REVIEW-7522 I1: the job's own Owner-address guards (tools/staging-content-staff.sh step 0), not only the task's argsOf.
  // An example.com Owner address is refused before the job touches Cognito, the secret or the task.
  const r7 = await job("0", baseState(), "someone@sample.example.com");
  ok("4 fail: an example.com Owner address is refused by the job itself (exit 1, 'Sample example.com address'): no cognito-idp, put-secret-value or run-task call",
    r7.code === 1 && /is a Sample example\.com address/.test(r7.out) && S().calls.length > 0 && !S().calls.some((c: string) => /cognito-idp|put-secret-value|run-task/.test(c)) && !/@/.test(r7.out), { out: r7.out.slice(-500), calls: S().calls });
  // The founder's order (PR body step 6 then step 7): the Owner's secret holds someone+owner@...; a real run from nothing
  // (a fresh database, an empty pool and secret) drops +owner, so the pool users, the secret and the rows are
  // someone+author@..., never someone+owner+author@...
  await db.$disconnect(); fresh();
  const r8 = await job("0", baseState(), "someone+owner@firm.test");
  const r8State = JSON.stringify(S());
  ok("4 real run with the Owner's +owner address: its +tag is dropped; the pool users, the secret and the rows are someone+author/+reviewer/+approver@firm.test, and no +owner appears in any call, task or line",
    r8.code === 0 && r8.out.includes("PASS  content staff: all 3 signed in afresh")
    && Object.keys(S().users).sort().join() === CS.map((p) => p.email).sort().join() && Object.keys(secrets()).sort().join() === CS.map((p) => p.email).sort().join()
    && staffRows().split("\n").map((l) => l.split(":")[0]).join() === CS.map((p) => p.email).sort().join()
    && !r8State.includes("+owner") && !r8.out.includes("+owner") && !/@/.test(r8.out) && leaks(r8.out).length === 0,
    { out: r8.out.slice(-900), users: Object.keys(S().users), rows: staffRows() });
  // the job's RFC 6238 helpers, against the app's own totp()
  const helpers = readFileSync(join(STUDIO, "tools/staging-content-staff.sh"), "utf8").split("\n");
  const from = helpers.findIndex((l) => l.startsWith("hexbin()")), to = helpers.findIndex((l) => l.startsWith("# a code of a 30-second step"));
  writeFileSync(join(work, "totp.sh"), helpers.slice(from, to).join("\n"));
  const sample = Array.from({ length: 4 }, () => randomBytes(20));
  const same = sample.every((k, i) => execFileSync("bash", ["-c", `. ${join(work, "totp.sh")}; totp "$(b32hex "$1")" "$2"`, "x", base32(k), String(59000000 + i)], { encoding: "utf8" }) === totp(k, 59000000 + i));
  ok("4 the job's TOTP code is the app's totp() for the same key and step (RFC 6238)", same);
  const people = readFileSync(join(STUDIO, "tools/staging-content-staff.sh"), "utf8").match(/^PEOPLE="([^"]+)"/m)?.[1];
  ok("4 the job's three people are the in-task tool's CONTENT_STAFF (alias suffixes and roles)", people === CONTENT_STAFF.map((p) => `${p.suffix}=${p.role}`).join(" "), people);
} finally {
  for (const a of apps) a.close();
  await db.$disconnect().catch(() => {});
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the cluster's sweep */ }
  rmSync(work, { recursive: true, force: true });
}
process.exit(summary() ? 1 : 0);
