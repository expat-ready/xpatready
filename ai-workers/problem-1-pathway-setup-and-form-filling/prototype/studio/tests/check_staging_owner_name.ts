// STAGING-OWNER-NAME (R1.80; Lead 7, 17 Dec, after FILM-STAGING-SIGNIN's hand run: the film's Home said "Smoke staff",
// the film copy's Owner is the Sample Owner of samples/firms.json): tools/staging-member.ts --rename-in-task, the
// staging smoke user's display name set to a Sample person's name from the file. One pass and one fail per rule:
//   * the arguments: --firm, --staff (a staff id), --like (an actor id), --expect-pool, --dry-run; no --email, no --name;
//   * the guard reads the process's own settings: production, local, PLATFORM_IDENTITY not cognito and another staff
//     pool are each refused (exit 2) before any write;
//   * only the smoke user's kind of row: a firm outside the file, an actor not in the file, a locked firm, a DEACTIVATED
//     row, a row with no sign-in and a person the seed made are each refused (exit 2); a firm or a staff member that is
//     not here is exit 3; nothing renamed, no audit line;
//   * the dry run writes nothing; a real run changes the display name only (the email, the sign-in subject, the status
//     and the roles stay) with exactly one audit line holding before and after; a rerun is exit 4 and writes nothing;
//   * no answer and no output of the tool's own process holds an email address.
// Mutation: drop the "a person the seed made" refusal in renameInTask → the seeded-person case fails.
// A scratch database, no network, no AWS account, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_owner_name.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_owner_name_scratch_${process.pid}`;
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
const { seedSampleFirms, readSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const T = await import("../tools/staging-member.ts");
const raw = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });

const FIRM = "sample-firm", POOL = "ca-central-1_OwnerNameTest";
const staging = { identity: "cognito" as const, environment: "test" as const, cognito: { userPoolId: POOL, clientId: "ownernametest0123456789", mfaRequired: true } };
const count = (q: string) => Number(sql(q));
const lines = () => count(`select count(*) from audit_event where action = '${T.RENAMED}' and actor = '${T.RENAME_ACTOR}'`);
const audits = () => count("select count(*) from audit_event");
const rowOf = (id: string) => sql(`select display_name || '|' || email || '|' || coalesce(identity_subject, '') || '|' || status::text || '|' || coalesce((select string_agg(r.role::text, '+' order by r.role::text) from platform_role_grant r where r.staff_id = s.id and r.ended_at is null), '') from platform_staff s where id = '${id}'`);

try {
  await seedSampleFirms(raw);
  const db = new Db();
  const deps = (identity: Record<string, unknown> = staging) => ({ db, identity: identity as typeof staging });
  const want = String((readSampleFirms().find((f) => f.key === FIRM)!.users.find((u) => u.id === "user-R") as { name?: string }).name);
  const firmId = sql(`select id from platform_firm where key = '${FIRM}'`);
  // The smoke user as staging has it: invited (no actor id), signs in (a subject), an Owner; and one who never signed in
  const person = (name: string, subject: string | null, status = "ACTIVE") => {
    const id = randomUUID();
    sql(`insert into platform_staff (id, firm_id, email, display_name, identity_subject, status, updated_at) values ('${id}', '${firmId}', '${id.slice(0, 8)}@staging-walk.example.com', '${name}', ${subject ? `'${subject}'` : "null"}, '${status}', now())`);
    return id;
  };
  const SMOKE = person("Smoke staff", `sub-${randomUUID()}`), NO_SIGN_IN = person("Never signed in", null), LEFT = person("Left the firm", `sub-${randomUUID()}`, "DEACTIVATED");
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), firm_id, '${SMOKE}', role, granted_by from platform_role_grant where staff_id = (select id from platform_staff where actor_id = 'user-R') and ended_at is null`);
  const seededOwner = sql("select id from platform_staff where actor_id = 'user-R'"), seededOfficer = sql("select id from platform_staff where actor_id = 'user-O'");
  const args = (o: Partial<{ firm: string; staff: string; like: string; expectPool: string; dryRun: boolean }> = {}) => ({ firm: FIRM, staff: SMOKE, like: "user-R", expectPool: POOL, dryRun: false, ...o });
  const smokeBefore = rowOf(SMOKE), auditsBefore = audits();
  ok("the test's smoke user is an invited person who signs in and holds the seeded Owner's roles; the file names user-R", smokeBefore.startsWith("Smoke staff|") && smokeBefore.split("|")[4].length > 0 && want.length > 0 && want !== "Smoke staff", { smokeBefore });

  // 0. The arguments
  const base = ["--rename-in-task", "--firm", FIRM, "--staff", SMOKE, "--like", "user-R", "--expect-pool", POOL];
  ok("--rename-in-task reads --firm, --staff, --like, --expect-pool and --dry-run", JSON.stringify(T.renameArgsOf([...base, "--dry-run"])) === JSON.stringify({ firm: FIRM, staff: SMOKE, like: "user-R", expectPool: POOL, dryRun: true }));
  ok("fail: a missing --staff or --like, a --staff that is not an id, an --email, a --name, an unknown flag, or no --rename-in-task is the usage line (which repeats no value)",
    [base.filter((_, i) => i !== 3 && i !== 4), base.filter((_, i) => i !== 5 && i !== 6), base.map((v) => (v === SMOKE ? "someone@sample-firm.example.com" : v)), [...base, "--email", "x@example.com"], [...base, "--name", "Any Name"], [...base, "--force"], base.slice(1)]
      .every((a) => { const r = T.renameArgsOf(a); return typeof r === "string" && r.startsWith("usage: ") && !r.includes("@"); }));

  // 1. The guard reads the process's own settings
  for (const [name, identity] of [
    ["production", { ...staging, environment: "production" }], ["local", { ...staging, environment: "local" }],
    ["PLATFORM_IDENTITY local", { ...staging, identity: "local" }], ["another staff pool", { ...staging, cognito: { ...staging.cognito, userPoolId: "ca-central-1_Other" } }],
  ] as const) {
    const r = await T.renameInTask(deps(identity), args());
    ok(`fail: refused where the settings say ${name} (exit 2), nothing renamed`, r.code === 2 && /^Refused: /.test(r.words) && !/--accept-in-task/.test(r.words) && rowOf(SMOKE) === smokeBefore && audits() === auditsBefore, r);
  }

  // 2. Only the smoke user's kind of row
  const refusals: [string, ReturnType<typeof args>, 2 | 3, RegExp][] = [
    ["a firm outside samples/firms.json", args({ firm: "not-a-sample-firm" }), 2, /not a Sample firm/],
    ["an actor that is not the firm's user in the file", args({ like: "user-S" }), 2, /not a user of sample-firm with a name/],
    ["a staff member who is not on that firm", args({ staff: randomUUID() }), 3, /not on sample-firm here/],
    ["a deactivated staff member", args({ staff: LEFT }), 2, /is deactivated/],
    ["a staff member with no sign-in", args({ staff: NO_SIGN_IN }), 2, /has no sign-in/],
    ["a person the Sample seed made (user-O)", args({ staff: seededOfficer }), 2, /a person the Sample seed made/],
  ];
  const answers: unknown[] = [];
  for (const [name, a, code, words] of refusals) {
    const before = [SMOKE, LEFT, NO_SIGN_IN, seededOfficer, seededOwner].map(rowOf).join("\n");
    const r = await T.renameInTask(deps(), a); answers.push(r);
    ok(`fail: ${name} is exit ${code}; no row and no audit line changed`, r.code === code && words.test(r.words) && [SMOKE, LEFT, NO_SIGN_IN, seededOfficer, seededOwner].map(rowOf).join("\n") === before && audits() === auditsBefore, r);
  }
  {
    const twoFirms = [...readSampleFirms(), { ...readSampleFirms()[0], key: "sample-nowhere" }];
    const r = await T.renameInTask(deps(), args({ firm: "sample-nowhere" }), twoFirms as never); answers.push(r);
    ok("fail: a Sample firm of the file that is not on this server is exit 3", r.code === 3 && /is not here/.test(r.words) && audits() === auditsBefore, r);
    sql(`update platform_firm set status = 'SECURITY_LOCK' where id = '${firmId}'`);
    const locked = await T.renameInTask(deps(), args()); answers.push(locked);
    sql(`update platform_firm set status = 'ACTIVE' where id = '${firmId}'`);
    ok("fail: a locked firm is refused (exit 2), nothing renamed", locked.code === 2 && /security_lock/.test(locked.words) && rowOf(SMOKE) === smokeBefore && audits() === auditsBefore, locked);
  }

  // 3. The dry run, the real run, the rerun
  const dry = await T.renameInTask(deps(), args({ dryRun: true })); answers.push(dry);
  ok("pass: the dry run is exit 0, says what a real run would do, and writes nothing", dry.code === 0 && /^Dry run: /.test(dry.words) && /Nothing was written/.test(dry.words) && rowOf(SMOKE) === smokeBefore && audits() === auditsBefore, dry);
  const made = await T.renameInTask(deps(), args()); answers.push(made);
  const after = rowOf(SMOKE);
  ok("pass: a real run is exit 0 and the smoke user's display name is user-R's name from the file", made.code === 0 && after.split("|")[0] === want, { made, after });
  ok("pass: only the name changed: the email, the sign-in subject, the status and the roles are as before", after.split("|").slice(1).join("|") === smokeBefore.split("|").slice(1).join("|"), { smokeBefore, after });
  const line = sql(`select actor || '|' || entity || '|' || entity_key || '|' || (detail->>'displayName_before') || '|' || (detail->>'displayName_after') from audit_event where action = '${T.RENAMED}' and actor = '${T.RENAME_ACTOR}'`);
  ok("pass: exactly one audit line, by system:staging-owner-name on that staff row, holding the name before and after; no other audit line", lines() === 1 && audits() === auditsBefore + 1 && line === `${T.RENAME_ACTOR}|platform_staff|${SMOKE}|Smoke staff|${want}`, { line });
  ok("pass: the seeded Owner's own row is untouched (two people now carry the name: the PR says so)", rowOf(seededOwner).split("|")[0] === want && count(`select count(*) from platform_staff where firm_id = '${firmId}' and display_name = '${want.replaceAll("'", "''")}'`) === 2);
  const again = await T.renameInTask(deps(), args()); answers.push(again);
  ok("pass: a rerun is exit 4 and writes nothing (no second audit line)", again.code === 4 && /already named/.test(again.words) && rowOf(SMOKE) === after && audits() === auditsBefore + 1, again);
  const [one, two] = await (async () => { sql(`update platform_staff set display_name = 'Smoke staff' where id = '${SMOKE}'`); return Promise.all([T.renameInTask(deps(), args()), T.renameInTask(deps(), args())]); })();
  ok("pass: two runs at once give one rename and one \"nothing changed\" (0 and 4), with one audit line more", [one.code, two.code].sort().join(",") === "0,4" && lines() === 2 && rowOf(SMOKE).split("|")[0] === want, [one, two]);

  // 4. No email anywhere
  const run = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), [join(STUDIO, "tools", "staging-member.ts"), ...base],
    { cwd: STUDIO, encoding: "utf8", env: { ...process.env, PLATFORM_ENVIRONMENT: "local", TSX_TSCONFIG_PATH: join(STUDIO, "api", "tsconfig.json") } });
  ok("fail (the tool's own process): where PLATFORM_ENVIRONMENT is local it exits 2 naming the guard and prints no email",
    run.status === 2 && /only where PLATFORM_ENVIRONMENT is test/.test(run.stderr) && !/@[a-z0-9.-]+\.com/.test(run.stdout + run.stderr), { status: run.status, err: run.stderr.slice(0, 300) });
  ok("no answer of the tool holds an email address", !/@[a-z0-9.-]+\.com/.test(JSON.stringify([...answers, one, two])));
} catch (e) {
  ok("the check ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
} finally {
  await raw.$disconnect().catch(() => {});
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
