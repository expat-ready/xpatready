// STAGING-PRODUCTION-READY (R1.1; founder D1 and D3, 17 Dec): the two in-task steps tools/staging-wall-user.sh
// WALL_KIND=people runs, on the Cognito adapter over the recorded fake Cognito (tests/fixtures/pf4bs-cognito):
//   A  --attach-in-task --email <plus-alias>: the Film 1 person (user-R, user-O of sample-firm; user-S of sample-solo)
//      gets a staff-pool user on the alias, bound, and the row's email moves to it, one audit line holding no address;
//      the roles and the display name stay the file's; a rerun is exit 4 and writes nothing; a dry run writes nothing;
//      refused (exit 2, nothing bound): an --email that is not a staging alias (example.com, no suffix, two +tags), a row
//      already signing in on its Sample address, a row on the alias with no sign-in, an alias another row holds;
//   R  --retire-in-task: the person replaced (not seeded) is deactivated by the app's own deactivation as the Film 1 Owner
//      (sessions revoked, the platform.staff.deactivated line); a rerun is exit 4; a dry run writes nothing; refused: a
//      seeded person, --by not a signing-in Film 1 person, --by without staff:manage, the same person twice; the only
//      Owner rule stays (a firm whose one active Owner is the person replaced: exit 2);
//   P  no answer holds an email address.
// Mutation: drop the "another staff member already has that alias" check → A's alias-taken case binds (fails).
// A scratch database, a random sealing key, no network, no AWS account, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_people_tasks.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";
import { fakeSignIn } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_people_scratch_${process.pid}`;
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

const POOL = "ca-central-1_PeopleTest", CLIENT = "peopletest0123456789ab", KEYS = { accessKeyId: "AKIDPEOPLETESTONLY", secretAccessKey: "people-made-up-secret" };
const fake = fakeSignIn(POOL, CLIENT, () => Date.now());
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const admin = new CognitoIdentityAdmin({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, box });
const raw = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const staging = { identity: "cognito" as const, environment: "test" as const, cognito: { userPoolId: POOL, clientId: CLIENT, mfaRequired: true } };
const BASE = "someone@firm.test";   // a made-up base address (.test is reserved: never a real one)
const count = (q: string) => Number(sql(q));
const lines = () => count(`select count(*) from audit_event where action = '${T.ESTATE_BOUND}'`);
const row = (actor: string) => sql(`select email || '|' || coalesce(identity_subject, '') || '|' || display_name || '|' || status from platform_staff where actor_id = '${actor}'`).split("|");
const rolesFor = (actor: string) => sql(`select coalesce(string_agg(r.role::text, '+' order by r.role::text), '') from platform_staff s join platform_role_grant r on r.staff_id = s.id and r.ended_at is null where s.actor_id = '${actor}'`);
const answers: unknown[] = [];

try {
  await seedSampleFirms(raw);
  const db = new Db();
  const deps = { db, admin, identity: staging };
  const files = readSampleFirms();
  const person = (firm: string, actor: string) => files.find((f) => f.key === firm)!.users.find((u) => u.id === actor)!;

  // A. the arguments
  const at = (extra: string[]) => T.attachArgsOf(["--attach-in-task", "--firm", "sample-firm", "--actor", "user-R", "--expect-pool", POOL, ...extra]);
  ok("A --email takes a staging plus-alias (lower-cased)", JSON.stringify(at(["--email", "Someone+Owner@Firm.Test"])) === JSON.stringify({ firm: "sample-firm", actor: "user-R", expectPool: POOL, dryRun: false, email: "someone+owner@firm.test" }), at(["--email", "Someone+Owner@Firm.Test"]));
  ok("A --email refuses an example.com alias, a plain address, an unknown suffix, two +tags and a missing value",
    ["x+owner@example.com", BASE, "someone+admin@firm.test", "someone+old+owner@firm.test"].every((e) => typeof at(["--email", e]) === "string") && typeof at(["--email"]) === "string");

  // A. dry, then real, for the three Film 1 people
  const users0 = fake.users.size, lines0 = lines();
  const dry = await Promise.all(T.STAGING_PEOPLE.map((p) => T.attachInTask(deps, { firm: p.firm, actor: p.actor, expectPool: POOL, dryRun: true, email: T.aliasOf(BASE, p.suffix) })));
  answers.push(...dry);
  ok("A dry run: exit 0 for each, naming the alias move; nothing bound, no provider user, no audit line",
    dry.every((r) => r.code === 0 && /on the alias given/.test(r.words)) && fake.users.size === users0 && lines() === lines0 && T.STAGING_PEOPLE.every((p) => row(p.actor)[1] === ""), dry);
  const before = Object.fromEntries(T.STAGING_PEOPLE.map((p) => [p.actor, row(p.actor)[2]]));
  const made = [];
  for (const p of T.STAGING_PEOPLE) made.push(await T.attachInTask(deps, { firm: p.firm, actor: p.actor, expectPool: POOL, dryRun: false, email: T.aliasOf(BASE, p.suffix) }));
  answers.push(...made);
  ok("A real run: exit 0 for each; the row's email is the alias, bound to the provider's user for the alias", made.every((r) => r.code === 0)
    && (await Promise.all(T.STAGING_PEOPLE.map(async (p) => { const r = row(p.actor); return r[0] === T.aliasOf(BASE, p.suffix) && r[1] === (await admin.createUser(T.aliasOf(BASE, p.suffix))).subject; }))).every(Boolean), made);
  ok("A the display name stays the Film 1 copy's and the roles the file's", T.STAGING_PEOPLE.every((p) => row(p.actor)[2] === before[p.actor] && before[p.actor] === person(p.firm, p.actor).name && rolesFor(p.actor) === rolesOf(person(p.firm, p.actor) as never).map(String).sort().join("+")), before);
  ok("A one audit line each, holding no address", lines() === lines0 + 3 && count(`select count(*) from audit_event where action = '${T.ESTATE_BOUND}' and to_jsonb(audit_event)::text ~ '@'`) === 0);
  const again = [];
  for (const p of T.STAGING_PEOPLE) again.push(await T.attachInTask(deps, { firm: p.firm, actor: p.actor, expectPool: POOL, dryRun: false, email: T.aliasOf(BASE, p.suffix) }));
  answers.push(...again);
  ok("A rerun: exit 4 for each, nothing written", again.every((r) => r.code === 4) && lines() === lines0 + 3, again);

  // A. refusals
  const tEmail = T.seedEmailOf(person("sample-firm", "user-T"), "sample-firm");
  sql(`update platform_staff set email = '${T.aliasOf(BASE, "reviewer")}' where actor_id = 'user-F'`);   // another row on an alias
  const taken = await T.attachInTask(deps, { firm: "sample-firm", actor: "user-T", expectPool: POOL, dryRun: false, email: T.aliasOf(BASE, "reviewer") });
  sql(`update platform_staff set email = '${T.seedEmailOf(person("sample-firm", "user-F"), "sample-firm")}' where actor_id = 'user-F'`);
  ok("A an alias another staff member holds: exit 2, nothing bound", taken.code === 2 && /already has that alias/.test(taken.words) && row("user-T")[1] === "" && row("user-T")[0] === tEmail, taken);
  await T.attachInTask(deps, { firm: "sample-firm", actor: "user-T", expectPool: POOL, dryRun: false });   // bound on its Sample address (SE-4 style)
  const onSample = await T.attachInTask(deps, { firm: "sample-firm", actor: "user-T", expectPool: POOL, dryRun: false, email: T.aliasOf(BASE, "approver") });
  ok("A a row already signing in on its Sample address: exit 2 (never moved under a live sign-in)", onSample.code === 2 && /not the alias/.test(onSample.words) && row("user-T")[0] === tEmail, onSample);
  sql(`update platform_staff set email = '${T.aliasOf(BASE, "author")}' where actor_id = 'user-F'`);
  const unbound = await T.attachInTask(deps, { firm: "sample-firm", actor: "user-F", expectPool: POOL, dryRun: false, email: T.aliasOf(BASE, "author") });
  sql(`update platform_staff set email = '${T.seedEmailOf(person("sample-firm", "user-F"), "sample-firm")}' where actor_id = 'user-F'`);
  ok("A a row on the alias with no sign-in: exit 2", unbound.code === 2 && /no sign-in/.test(unbound.words) && row("user-F")[1] === "", unbound);
  const bad = await T.attachInTask(deps, { firm: "sample-firm", actor: "user-F", expectPool: POOL, dryRun: false, email: "x+owner@example.com" });
  ok("A a non-alias --email reaching the task: exit 2", bad.code === 2, bad);
  answers.push(taken, onSample, unbound, bad);

  // R. the retire task: an old smoke-style Owner and an old leaver on sample-firm (not seeded: no actor id)
  const firmId = sql("select id from platform_firm where key = 'sample-firm'");
  const mk = (role: string) => { const id = randomUUID(); sql(`insert into platform_staff (id, firm_id, email, display_name, identity_subject, status, updated_at) values ('${id}', '${firmId}', 'old-${role.toLowerCase()}-${id.slice(0, 6)}@firm.test', 'Old ${role}', 'sub-${id}', 'ACTIVE', now())`); sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firmId}', '${id}', '${role}', 'test')`); return id; };
  const oldOwner = mk("OWNER"), oldLeaver = mk("CASE_OFFICER");
  const elena = sql("select id from platform_staff where actor_id = 'user-R'"), jordan = sql("select id from platform_staff where actor_id = 'user-O'");
  const status = (id: string) => sql(`select status from platform_staff where id = '${id}'`);
  const R = (o: Partial<{ firm: string; staff: string; by: string; dryRun: boolean }>) => T.retireInTask(deps, { firm: "sample-firm", staff: oldOwner, by: elena, expectPool: POOL, dryRun: false, ...o });
  ok("R args: --retire-in-task reads firm, staff, by, expect-pool; refuses a non-UUID and an unknown flag",
    typeof T.retireArgsOf(["--retire-in-task", "--firm", "sample-firm", "--staff", oldOwner, "--by", elena, "--expect-pool", POOL]) === "object"
      && typeof T.retireArgsOf(["--retire-in-task", "--firm", "sample-firm", "--staff", "x", "--by", elena, "--expect-pool", POOL]) === "string"
      && typeof T.retireArgsOf(["--retire-in-task", "--firm", "sample-firm", "--staff", oldOwner, "--by", elena, "--expect-pool", POOL, "--force"]) === "string");
  const rDry = await R({ dryRun: true });
  ok("R dry run: exit 0, nothing changed", rDry.code === 0 && /^Dry run/.test(rDry.words) && status(oldOwner) === "ACTIVE", rDry);
  const rSeeded = await R({ staff: jordan }), rSelf = await R({ staff: elena }), rByOld = await R({ staff: oldLeaver, by: oldOwner }), rByCo = await R({ staff: oldLeaver, by: jordan });
  ok("R refusals: a seeded person, the same person, --by not a Film 1 person, --by without staff:manage: each exit 2, nothing changed",
    [rSeeded, rSelf, rByOld, rByCo].every((r) => r.code === 2) && /person the Sample seed made/.test(rSeeded.words) && /without|does not hold/.test(rByCo.words) && status(jordan) === "ACTIVE" && status(oldLeaver) === "ACTIVE", { rSeeded, rSelf, rByOld, rByCo });
  const r1 = await R({}), r2 = await R({ staff: oldLeaver });
  ok("R real run: the old Owner and the old leaver deactivated as the Film 1 Owner; sessions revoked; one platform.staff.deactivated line each",
    r1.code === 0 && r2.code === 0 && status(oldOwner) === "DEACTIVATED" && status(oldLeaver) === "DEACTIVATED"
      && count(`select count(*) from platform_session_revocation where staff_id in ('${oldOwner}', '${oldLeaver}')`) === 2
      && count(`select count(*) from audit_event where action = 'platform.staff.deactivated' and entity_key in ('${oldOwner}', '${oldLeaver}')`) === 2, { r1, r2 });
  const r3 = await R({});
  ok("R rerun: exit 4, nothing changed", r3.code === 4, r3);
  // the only-Owner rule stays: sample-solo's one Owner is user-S (Film 1); a non-seeded second person there cannot retire them,
  // and retiring a non-seeded only Owner as a person without the Owner role is refused by the app's own rules
  const soloId = sql("select id from platform_firm where key = 'sample-solo'"), hannah = sql("select id from platform_staff where actor_id = 'user-S'");
  const lone = randomUUID();
  sql(`insert into platform_staff (id, firm_id, email, display_name, identity_subject, status, updated_at) values ('${lone}', '${soloId}', 'lone@firm.test', 'Lone', 'sub-${lone}', 'ACTIVE', now())`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${soloId}', '${lone}', 'OWNER', 'test')`);
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'test' where staff_id = '${hannah}' and role = 'OWNER'`);
  const onlyOwner = await T.retireInTask(deps, { firm: "sample-solo", staff: lone, by: hannah, expectPool: POOL, dryRun: false });
  ok("R the app's own rules stay: an Owner deactivated by a person who is not an Owner is refused (exit 2), nothing changed", onlyOwner.code === 2 && status(lone) === "ACTIVE", onlyOwner);
  answers.push(rDry, rSeeded, rSelf, rByOld, rByCo, r1, r2, r3, onlyOwner);

  // P
  ok("P no answer holds an email address", !/@[A-Za-z0-9.-]+\.[a-z]+/.test(JSON.stringify(answers)), answers.filter((a) => /@/.test(JSON.stringify(a))));
} catch (e) {
  ok("the check ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
} finally {
  await raw.$disconnect().catch(() => {});
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
