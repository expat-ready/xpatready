// SE-4a (R1.80, R1.5; concept product/screens/SE-4/concept.md §3 (b), §5; Lead approval 9f8ebb2a48):
// tools/staging-member.ts --attach-in-task, a staff-pool sign-in bound to a staff member the Sample seed made, on the
// Cognito adapter over the recorded fake Cognito (tests/fixtures/pf4bs-cognito). One pass and one fail per rule:
//   * BR-1: the guard reads the process's own settings: production, local, PLATFORM_IDENTITY not cognito and another
//     staff pool are each refused (exit 2) before any write;
//   * BR-2: only a seeded row: a firm outside samples/firms.json, an actor not in the file, a DEACTIVATED row, a row whose
//     email a person changed, a locked or closed firm, and a provider sign-in already bound to another staff member are
//     each refused (exit 2) with nothing bound; a firm that is not here is exit 3;
//   * the dry run lists each sample-firm user with its roles and the seats, and writes nothing (rows, audit, provider);
//   * a real run binds each once (exactly one audit line each); a rerun is exit 4 and binds and writes nothing (BR-4);
//   * BR-3: the roles after the bind equal the roles before it and the file's rolesOf;
//   * BR-5: no email is printed by the tool's own process.
// Mutation: drop the email check in attachInTask → the "changed email" case fails.
// A scratch database, a random sealing key, no network, no AWS account, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_se4a_attach_in_task.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { fakeSignIn } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_se4a_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
execFileSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "deploy"], { cwd: STUDIO, env: { ...process.env, DATABASE_URL: urlOf(DB) }, stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
process.env.STUDIO_PUBLIC_URL = "https://studio.example.test";

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms, readSampleFirms, rolesOf } = await import("../api/src/platform/seed-sample-firms.ts");
const { CognitoIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const T = await import("../tools/staging-member.ts");

const POOL = "ca-central-1_EstateTest", CLIENT = "estatetest0123456789ab", KEYS = { accessKeyId: "AKIDESTATETESTONLY", secretAccessKey: "estate-made-up-secret" };
const fake = fakeSignIn(POOL, CLIENT, () => Date.now());
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const admin = new CognitoIdentityAdmin({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, box });
const raw = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });

const FIRM = "sample-firm";
const staging = { identity: "cognito" as const, environment: "test" as const, cognito: { userPoolId: POOL, clientId: CLIENT, mfaRequired: true } };
const count = (q: string) => Number(sql(q));
const bound = () => count(`select count(*) from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = '${FIRM}' and s.identity_subject is not null`);
const lines = () => count(`select count(*) from audit_event where action = '${T.ESTATE_BOUND}'`);
const staffRows = () => count("select count(*) from platform_staff");
const audits = () => count("select count(*) from audit_event");
const rolesFor = (actor: string) => sql(`select coalesce(string_agg(r.role::text, '+' order by r.role::text), '') from platform_staff s join platform_role_grant r on r.staff_id = s.id and r.ended_at is null where s.actor_id = '${actor}'`);

try {
  await seedSampleFirms(raw);
  const db = new Db();
  const deps = (identity: Record<string, unknown> = staging) => ({ db, admin, identity: identity as typeof staging });
  const args = (o: Partial<{ firm: string; actor: string; expectPool: string; dryRun: boolean }> = {}) => ({ firm: FIRM, actor: "user-O", expectPool: POOL, dryRun: false, ...o });
  const people = readSampleFirms().find((f) => f.key === FIRM)!.users;
  const before = Object.fromEntries(people.map((u) => [u.id, rolesFor(u.id)]));

  // 0. The arguments, and the seed's own email rule
  ok("SE-4a: --attach-in-task reads --firm, --actor, --expect-pool and --dry-run; refuses a missing actor, an unknown flag, an --email",
    JSON.stringify(T.attachArgsOf(["--attach-in-task", "--firm", FIRM, "--actor", "user-R", "--expect-pool", POOL, "--dry-run"])) === JSON.stringify({ firm: FIRM, actor: "user-R", expectPool: POOL, dryRun: true })
      && typeof T.attachArgsOf(["--attach-in-task", "--firm", FIRM, "--expect-pool", POOL]) === "string"
      && typeof T.attachArgsOf(["--attach-in-task", "--firm", FIRM, "--actor", "user-R", "--expect-pool", POOL, "--email", "x@example.com"]) === "string"
      && typeof T.attachArgsOf(["--firm", FIRM, "--actor", "user-R", "--expect-pool", POOL]) === "string");
  ok("SE-4a BR-5 fail (fresh review F-4): a --firm that is not a key (an address) is refused with the usage line, which does not repeat it",
    [T.attachArgsOf(["--attach-in-task", "--firm", "someone@sample-firm.example.com", "--actor", "user-R", "--expect-pool", POOL])].every((r) => typeof r === "string" && !r.includes("@")));
  const seededEmails = people.map((u) => sql(`select email from platform_staff where actor_id = '${u.id}'`));
  ok("SE-4a: seedEmailOf gives exactly the address the seed wrote, for every sample-firm user", people.every((u, i) => T.seedEmailOf(u, FIRM) === seededEmails[i]), seededEmails);

  // 1. BR-1: the guard reads the process's own settings
  for (const [name, identity] of [
    ["production", { ...staging, environment: "production" }], ["local", { ...staging, environment: "local" }],
    ["PLATFORM_IDENTITY local", { ...staging, identity: "local" }], ["another staff pool", { ...staging, cognito: { ...staging.cognito, userPoolId: "ca-central-1_Other" } }],
  ] as const) {
    const users = fake.users.size, r = await T.attachInTask(deps(identity), args());
    ok(`SE-4a BR-1 fail (${name}): exit 2 before any write`, r.code === 2 && /^Refused: /.test(r.words) && bound() === 0 && lines() === 0 && fake.users.size === users, r);
  }

  // 2. The dry run lists each person with roles and seats, and writes nothing
  const users0 = fake.users.size, rows0 = staffRows(), audits0 = audits();
  const dry = [];
  for (const u of people) dry.push(await T.attachInTask(deps(), args({ actor: u.id, dryRun: true })));
  ok("SE-4a dry run pass: exit 0 for each sample-firm user, naming the actor, its roles and the seats; nothing written (rows, bindings, audit, provider)",
    dry.every((r, i) => r.code === 0 && r.words.startsWith("Dry run: ") && r.words.includes(people[i].id) && r.words.includes(rolesOf(people[i] as never).map(String).sort().join(" + ")) && /seats \d+ of \d+/.test(r.words))
      && bound() === 0 && lines() === 0 && audits() === audits0 && staffRows() === rows0 && fake.users.size === users0, dry);

  // 3. BR-2 refusals, each with nothing bound
  const outside = await T.attachInTask(deps(), args({ firm: "not-a-sample-firm" }));
  ok("SE-4a BR-2 fail: a firm outside samples/firms.json is exit 2", outside.code === 2 && /not a Sample firm/.test(outside.words), outside);
  const stranger = await T.attachInTask(deps(), args({ actor: "user-Z" }));
  ok("SE-4a BR-2 fail: an actor not in the file's firm is exit 2", stranger.code === 2 && /not a user of sample-firm/.test(stranger.words), stranger);
  const otherFirm = await T.attachInTask(deps(), args({ actor: "user-S" }));
  ok("SE-4a BR-2 fail: another Sample firm's user named on this firm is exit 2", otherFirm.code === 2, otherFirm);
  sql(`update platform_staff set email = 'changed@sample-firm.example.com' where actor_id = 'user-O'`);
  const changed = await T.attachInTask(deps(), args());
  sql(`update platform_staff set email = '${T.seedEmailOf(people.find((u) => u.id === "user-O")!, FIRM)}' where actor_id = 'user-O'`);
  ok("SE-4a BR-2 fail (the mutation's case): a row whose email a person changed is exit 2, nothing bound", changed.code === 2 && /no longer the file's/.test(changed.words) && bound() === 0, changed);
  sql(`update platform_staff set status = 'DEACTIVATED', deactivation_reason = 'test' where actor_id = 'user-T'`);
  const gone = await T.attachInTask(deps(), args({ actor: "user-T" }));
  sql(`update platform_staff set status = 'ACTIVE', deactivation_reason = null where actor_id = 'user-T'`);
  ok("SE-4a BR-2 fail: a DEACTIVATED row is exit 2, nothing bound", gone.code === 2 && /deactivated/.test(gone.words) && bound() === 0, gone);
  const firmWas = sql(`select status from platform_firm where key = '${FIRM}'`);
  const closed: Record<string, unknown> = {};
  for (const st of ["SECURITY_LOCK", "DELETED"]) {
    sql(`update platform_firm set status = '${st}' where key = '${FIRM}'`);
    closed[st] = [await T.attachInTask(deps(), args()), await T.attachInTask(deps(), args({ dryRun: true }))];
  }
  sql(`update platform_firm set status = '${firmWas}' where key = '${FIRM}'`);
  ok("SE-4a BR-2 fail: a firm under SECURITY_LOCK or DELETED is exit 2, dry or real, nothing bound",
    Object.values(closed).every((p) => (p as { code: number }[]).every((r) => r.code === 2)) && bound() === 0 && lines() === 0, closed);
  const notHere = await T.attachInTask(deps(), args({ firm: "sample-missing", actor: "user-M" }), [{ key: "sample-missing", name: "x", solo: true, users: [{ id: "user-M", name: "x", duties: ["case"], licence: null }] }] as never);
  ok("SE-4a: a Sample firm that is not on this server is exit 3 (the seed carrier adds it, never a hand insert)", notHere.code === 3 && /never a hand insert/.test(notHere.words), notHere);
  sql(`update platform_staff set actor_id = null where actor_id = 'user-T'`);
  const noRow = await T.attachInTask(deps(), args({ actor: "user-T" }));
  sql(`update platform_staff set actor_id = 'user-T' where email = '${T.seedEmailOf(people.find((u) => u.id === "user-T")!, FIRM)}'`);
  ok("SE-4a: a file user with no row here is exit 3, nothing bound", noRow.code === 3 && /missing on this server/.test(noRow.words) && bound() === 0, noRow);
  // a provider sign-in already bound to another staff member: user-R's address made in the pool and bound to sample-solo's row
  const rEmail = T.seedEmailOf(people.find((u) => u.id === "user-R")!, FIRM);
  const { subject } = await admin.createUser(rEmail);
  sql(`update platform_staff set identity_subject = '${subject}' where actor_id = 'user-S'`);
  const stolen = await T.attachInTask(deps(), args({ actor: "user-R" }));
  sql(`update platform_staff set identity_subject = null where actor_id = 'user-S'`);
  ok("SE-4a BR-2 fail: a provider sign-in already bound to another staff member is exit 2, nothing bound, no audit line",
    stolen.code === 2 && /already belongs to another staff member/.test(stolen.words) && bound() === 0 && lines() === 0, stolen);

  // break M1 (BR-3): a seeded row whose live roles are no longer the file's is refused, dry or real; nothing bound
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), firm_id, id, 'OWNER', 'test' from platform_staff where actor_id = 'user-O'`);
  const widened = [await T.attachInTask(deps(), args({ dryRun: true })), await T.attachInTask(deps(), args())];
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'test' where role = 'OWNER' and staff_id = (select id from platform_staff where actor_id = 'user-O')`);
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'test' where staff_id = (select id from platform_staff where actor_id = 'user-O') and ended_at is null`);
  const roleless = await T.attachInTask(deps(), args());
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), firm_id, id, 'CASE_OFFICER', 'test' from platform_staff where actor_id = 'user-O'`);
  ok("SE-4a BR-3 fail (break M1): a row given an extra role (Owner), or with every grant ended, is exit 2 naming its live roles, dry or real; nothing bound, no audit line",
    widened.every((r) => r.code === 2 && /CASE_OFFICER \+ OWNER/.test(r.words)) && roleless.code === 2 && /no role/.test(roleless.words) && bound() === 0 && lines() === 0, { widened, roleless });

  // fresh review F-1: the re-checks under the firm's lock. Each change lands after the first read and before the lock
  // (inside the provider call, the one await between them), so only the lock-time check can refuse it.
  const oEmail = T.seedEmailOf(people.find((u) => u.id === "user-O")!, FIRM), oId = `(select id from platform_staff where actor_id = 'user-O')`;
  const meanwhile = async (change: string, undo: string) => {
    const late = { createUser: async (email: string) => { sql(change); return admin.createUser(email); } };
    try { return await T.attachInTask({ db, admin: late as never, identity: staging }, args()); } finally { sql(undo); }
  };
  const lateCases: [string, Awaited<ReturnType<typeof meanwhile>>, RegExp][] = [
    ["the firm put under SECURITY_LOCK", await meanwhile(`update platform_firm set status = 'SECURITY_LOCK' where key = '${FIRM}'`, `update platform_firm set status = '${firmWas}' where key = '${FIRM}'`), /locked or closed meanwhile/],
    ["the row deactivated", await meanwhile(`update platform_staff set status = 'DEACTIVATED', deactivation_reason = 'test' where actor_id = 'user-O'`, `update platform_staff set status = 'ACTIVE', deactivation_reason = null where actor_id = 'user-O'`), /the row changed meanwhile/],
    ["the row's email changed", await meanwhile(`update platform_staff set email = 'late@sample-firm.example.com' where actor_id = 'user-O'`, `update platform_staff set email = '${oEmail}' where actor_id = 'user-O'`), /the row changed meanwhile/],
    ["an Owner role granted", await meanwhile(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), firm_id, id, 'OWNER', 'test' from platform_staff where actor_id = 'user-O'`, `update platform_role_grant set ended_at = now(), ended_by = 'test' where role = 'OWNER' and ended_at is null and staff_id = ${oId}`), /the row changed meanwhile/],
  ];
  for (const [name, r, words] of lateCases)
    ok(`SE-4a BR-2/BR-3 fail (fresh review F-1): ${name} between the first read and the lock is exit 2 under the lock, nothing bound, no audit line`, r.code === 2 && words.test(r.words) && bound() === 0 && lines() === 0, r);
  // (each refusal's words are the lock-time branch's own, "meanwhile": the first read's refusals say "nothing changed")

  // review I-1: only an anchored Sample address (example.com or its own subdomain), never one that merely ends in the letters
  const alien = (email: string) => [{ key: FIRM, name: "x", solo: false, users: [{ id: "user-O", name: "x", email, duties: ["case"], licence: null }] }] as never;
  const u1 = fake.users.size, sneaky = await T.attachInTask(deps(), args(), alien("o@notexample.com")), sneaky2 = await T.attachInTask(deps(), args(), alien("o@evil.com.badexample.com"));
  ok("SE-4a BR-2 fail (review I-1): a file address that only ends in the letters example.com is exit 2, nothing bound, no provider user",
    sneaky.code === 2 && sneaky2.code === 2 && /not a Sample example.com address/.test(sneaky.words) && bound() === 0 && fake.users.size === u1, { sneaky, sneaky2 });
  ok("SE-4a BR-2 pass (review I-1): example.com and its own subdomains are Sample addresses",
    T.SAMPLE_ADDRESS.test("user-o@sample-firm.example.com") && T.SAMPLE_ADDRESS.test("a@example.com") && !T.SAMPLE_ADDRESS.test("a@notexample.com") && !T.SAMPLE_ADDRESS.test("a@example.com.evil.org"));
  const guardWords = await T.attachInTask(deps({ ...staging, environment: "production" }), args());
  ok("SE-4a (review N-1): the settings refusal names --attach-in-task, never --accept-in-task", /--attach-in-task/.test(guardWords.words) && !/--accept-in-task/.test(guardWords.words), guardWords);
  // review N-2: two runs for one person at once: one binds, the other answers 4 (bound meanwhile), one audit line
  const race = await Promise.all([T.attachInTask(deps(), args({ actor: "user-T" })), T.attachInTask(deps(), args({ actor: "user-T" }))]);
  ok("SE-4a (review N-2): two runs at once for one person give exit 0 and 4, one binding, one audit line",
    race.map((r) => r.code).sort().join(",") === "0,4" && bound() === 1 && lines() === 1, race);
  // user-T stays bound (audit lines are never deleted): the real run below answers 4 for it

  // 4. Real runs: each bound once, one audit line each; a rerun changes nothing
  const made = [];
  for (const u of people) made.push(await T.attachInTask(deps(), args({ actor: u.id })));
  ok("SE-4a pass: a real run binds each sample-firm user once (exit 0; user-T, bound by the race, exit 4), exactly one audit line each as system:staging-estate, no staff row added",
    made.every((r, i) => r.code === (people[i].id === "user-T" ? 4 : 0)) && bound() === people.length && lines() === people.length && staffRows() === rows0
      && count(`select count(*) from audit_event where action = '${T.ESTATE_BOUND}' and actor = '${T.ESTATE_ACTOR}'`) === people.length, made);
  const subjects = sql(`select string_agg(identity_subject, ',' order by actor_id) from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = '${FIRM}'`);
  const again = [];
  for (const u of people) again.push(await T.attachInTask(deps(), args({ actor: u.id })));
  ok("SE-4a BR-4 pass: a rerun is exit 4 for each, binds nothing new and writes no audit line",
    again.every((r) => r.code === 4) && lines() === people.length && sql(`select string_agg(identity_subject, ',' order by actor_id) from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = '${FIRM}'`) === subjects, again);
  ok("SE-4a BR-3 pass: every person's roles after the bind equal the roles before it and the file's rolesOf",
    people.every((u) => rolesFor(u.id) === before[u.id] && before[u.id] === rolesOf(u as never).map(String).sort().join("+")), { before, after: Object.fromEntries(people.map((u) => [u.id, rolesFor(u.id)])) });
  ok("SE-4a: the bound subject is the provider's own user for that address (the guard finds the person by it)",
    (await Promise.all(people.map(async (u) => (await admin.createUser(T.seedEmailOf(u, FIRM))).subject === sql(`select identity_subject from platform_staff where actor_id = '${u.id}'`)))).every(Boolean));

  // 5. BR-5: the tool's own process refuses off test and prints no email
  const run = spawnSync(process.execPath, ["--import", "tsx", join(STUDIO, "tools/staging-member.ts"), "--attach-in-task", "--firm", FIRM, "--actor", "user-R", "--expect-pool", POOL],
    { cwd: STUDIO, encoding: "utf8", env: { ...process.env, PLATFORM_ENVIRONMENT: "local", TSX_TSCONFIG_PATH: join(STUDIO, "api", "tsconfig.json") } });
  ok("SE-4a BR-1/BR-5 (the tool's own process): where PLATFORM_ENVIRONMENT is local it exits 2 naming the guard and prints no email",
    run.status === 2 && /only where PLATFORM_ENVIRONMENT is test/.test(run.stderr) && !/@[a-z0-9.-]+\.com/.test(run.stdout + run.stderr), { status: run.status, err: run.stderr.slice(0, 300) });
  const all = JSON.stringify([...dry, ...made, ...again, outside, stranger, changed, gone, stolen]);
  ok("SE-4a BR-5: no answer of the tool holds an email address", !/@[a-z0-9.-]+\.com/.test(all));
} catch (e) {
  ok("SE-4a: the check ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
} finally {
  await raw.$disconnect().catch(() => {});
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
