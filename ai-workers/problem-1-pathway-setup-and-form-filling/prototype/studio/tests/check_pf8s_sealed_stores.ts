// PF-8s part 1 (R1.15; SA-8-1, SA-8-3, SA-8-4, AG-16-18): the sealed-store registry, its report, the secret-source list
// and the environ tripwire (api/src/platform/secret-box/stores.ts, tools/sealed-store-report.ts). Every line of the row's
// part 1 "Done when", each with a passing and a failing case: main's schema, then planted columns; the CHECK proven
// on the migrated database, then on planted migrations each rolled back; one scratch database with every migration, the Sample firms and two sealed values (made by this run);
// main's Dockerfile, then planted installs. No server, no network, no AWS, no model call (US$0). The database is dropped
// at the end.
//   tsx studio/tests/check_pf8s_sealed_stores.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { SETTINGS } from "../api/src/platform/config/settings.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { COUNT_FN, credentialShaped, environTripwire, registryFindings, sealedCheckFindings, sealedStoreReport, sealedStoreVerdict, secretSources, STORES } from "../api/src/platform/secret-box/stores.ts";
import { apiCode } from "../tools/sealed-store-report.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf8s_${process.pid}`, BLIND = `xr_pf8s_blind_${process.pid}`, OWNER = `xr_pf8s_owner_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const psql = (args: string[]) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const sql = (q: string) => psql(["-Atc", q]).trim();

const schemas = readdirSync(SCHEMA).filter((f) => f.endsWith(".prisma")).map((f) => readFileSync(join(SCHEMA, f), "utf8"));
const migrationDirs = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
const model = (body: string) => `model PlantedThing {\n  id String @id\n${body}\n  @@map("planted_thing")\n}\n`;

console.log("== 1. the registry: every credential-shaped String column is a registered sealed store with its CHECK");
{
  ok("PF-8s pass: main's schema holds (msg_mailbox.credential registered, a String column)", registryFindings({ schemas }).length === 0 && STORES.some((s) => s.table === "msg_mailbox" && s.column === "credential"), registryFindings({ schemas }));
  const a = registryFindings({ schemas: [...schemas, model("  accessToken String @map(\"access_token\")")] });
  ok("PF-8s fail: a planted `accessToken String` column fails, naming the table and column", a.length === 1 && a[0]!.startsWith("planted_thing.access_token "), a);
  const k = registryFindings({ schemas: [...schemas, model("  apiKey String?")] });
  ok("PF-8s fail: a planted `apiKey String?` column fails, naming the table and column", k.length === 1 && k[0]!.startsWith("planted_thing.apiKey "), k);
  const unregistered = registryFindings({ schemas, stores: [] });
  // FO-3s1: one finding per registered store (each new store adds one line to STORES), msg_mailbox's among them.
  ok("PF-8s fail: with msg_mailbox.credential taken out of the registry, the guard names it", unregistered.length === STORES.length && unregistered.some((f) => f.startsWith("msg_mailbox.credential ")) && STORES.every((s) => unregistered.some((f) => f.startsWith(`${s.table}.${s.column} `))), unregistered);
  const ghost = registryFindings({ schemas, stores: [...STORES, { table: "msg_mailbox", column: "nothing_here", id: "id", row: "planted" }] });
  ok("PF-8s fail: a registered column that is not in the schema fails", ghost.some((f) => f.startsWith("msg_mailbox.nothing_here is in STORES but no such")), ghost);
  const hashes = registryFindings({ schemas: [...schemas, model("  tokenHash String\n  linkTokenSha256 String\n  publicToken String\n  secretHash String?")] });
  ok("PF-8s pass: tokenHash, linkTokenSha256, publicToken and secretHash do not trip it", hashes.length === 0, hashes);
  ok("PF-8s pass/fail: credentialShaped says yes to credential, clientSecret, password, apiKey, accessToken, refreshToken, no to name and tokenHash",
    ["credential", "clientSecret", "password", "apiKey", "access_token", "refreshToken"].every(credentialShaped) && !["name", "tokenHash", "publicToken", "address"].some(credentialShaped));
}

console.log("== 2. the environ tripwire (deploy/RUNBOOK-secrets.md §1, known limit)");
{
  const dockerfile = readFileSync(join(STUDIO, "Dockerfile"), "utf8"), service = readFileSync(join(STUDIO, "deploy", "cdk", "lib", "service.ts"), "utf8");
  ok("PF-8s pass: main's Dockerfile installs no child-process file reader", environTripwire(dockerfile, service).length === 0, environTripwire(dockerfile, service));
  const plant = (line: string) => dockerfile.replace(/^USER node$/m, `${line}\nUSER node`);
  const pop = environTripwire(plant("RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*"), service);
  ok("PF-8s fail: a planted `apt-get install -y poppler-utils` fails, naming the runbook's known limit and its two ways out", pop.length === 1 && /poppler-utils/.test(pop[0]!) && /RUNBOOK-secrets\.md §1, known limit/.test(pop[0]!) && /Secrets Manager at start/.test(pop[0]!) && /another user or in their own task/.test(pop[0]!), pop);
  const py = environTripwire(plant("RUN apt-get update \\\n && apt-get install -y \\\n    python3 qpdf"), service);
  ok("PF-8s fail: a planted python3 (with qpdf, over continued lines) fails, naming each", py.length === 2 && /python3/.test(py[0]!) && /qpdf/.test(py[1]!), py);
  ok("PF-8s fail: python3.11 and a fully named python base image fail too (review nit 5)", environTripwire(plant("RUN apt-get install -y python3.11"), service).length === 1
    && environTripwire(dockerfile.replace(/^FROM node:\S+ AS run$/m, "FROM docker.io/library/python:3.13-slim AS run"), service).length === 1);
  ok("PF-8s fail: a python base image fails too", environTripwire(dockerfile.replace(/^FROM node:\S+ AS run$/m, "FROM python:3.13-slim AS run"), service).length === 1);
  ok("PF-8s pass: a comment naming poppler-utils does not trip it", environTripwire(plant("# later: RUN apt-get install -y poppler-utils"), service).length === 0);
  ok("PF-8s pass: once secrets no longer arrive as environment values (no fromSecretsManager in service.ts), poppler-utils is allowed",
    environTripwire(plant("RUN apt-get install -y poppler-utils"), service.replaceAll("ecs.Secret.fromSecretsManager(", "fetchedAtStart(")).length === 0);
  const runbook = readFileSync(join(STUDIO, "deploy", "RUNBOOK-secrets.md"), "utf8");
  ok("PF-8s pass: RUNBOOK-secrets.md §1's known limit points to the tripwire", /Known limit[^\n]*environTripwire[^\n]*check_pf8s_sealed_stores\.ts/.test(runbook));
}

console.log("== 3. every secret setting the code reads, with its source");
{
  const service = readFileSync(join(STUDIO, "deploy", "cdk", "lib", "service.ts"), "utf8"), code = apiCode();
  const { sources, findings } = secretSources({ settings: SETTINGS, serviceTs: service, code });
  for (const s of sources) console.log(`      ${s.name}: ${s.source}`);
  const loaderSecrets = SETTINGS.filter((s) => s.secret).map((s) => s.name);
  ok(`PF-8s pass: every one of the loader's ${loaderSecrets.length} secret settings and APP_DATABASE_URL is listed with a source; no finding`,
    findings.length === 0 && [...loaderSecrets, "APP_DATABASE_URL"].every((n) => sources.some((s) => s.name === n && s.source !== "none")), findings);
  ok("PF-8s pass: DATABASE_URL's source is the owner's secret xr/<stage>/DATABASE_OWNER_URL, the box keys' xr/<stage>/PLATFORM_SECRET_BOX_KEYS",
    sources.find((s) => s.name === "DATABASE_URL")?.source.includes("xr/<stage>/DATABASE_OWNER_URL") && sources.find((s) => s.name === "PLATFORM_SECRET_BOX_KEYS")?.source.includes("xr/<stage>/PLATFORM_SECRET_BOX_KEYS"));
  const planted = secretSources({ settings: SETTINGS, serviceTs: service, code: [...code, "const k = process.env.PLATFORM_NEW_PARTNER_API_KEY;"] });
  ok("PF-8s fail: a planted read of process.env.PLATFORM_NEW_PARTNER_API_KEY with no source fails, naming it", planted.findings.length === 1 && planted.findings[0]!.startsWith("PLATFORM_NEW_PARTNER_API_KEY "), planted.findings);
  const destructured = secretSources({ settings: SETTINGS, serviceTs: service, code: [...code, "const { PARTNER_DB_PASS, STUDIO_PORT } = process.env;"] });
  ok("PF-8s fail: a secret read by destructuring process.env (a name ending _PASS) fails, naming it (review nit 4)", destructured.findings.length === 1 && destructured.findings[0]!.startsWith("PARTNER_DB_PASS "), destructured.findings);
  const unwired = secretSources({ settings: SETTINGS, serviceTs: service.replace(/"PLATFORM_BOLDSIGN_API_KEY",\s*/, ""), code });
  ok("PF-8s fail: a required loader secret no longer injected by service.ts has no source, named", unwired.findings.length === 1 && unwired.findings[0]!.startsWith("PLATFORM_BOLDSIGN_API_KEY "), unwired.findings);
}

console.log("== 4. the sealed-store report and its verdict (a scratch database with every migration)");
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const reader = async (role?: string) => { const c = new pg.Client({ connectionString: urlOf(DB), ...(role ? { options: `-c role=${role}` } : {}) }); await c.connect(); return c; };
try {
  for (const d of migrationDirs) psql(["-f", join(MIG, d, "migration.sql")]);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB) }) });
  await seedSampleFirms(prisma);
  await prisma.$disconnect();

  // the CHECK, proven on the migrated database: each planted migration runs in a transaction that is rolled back
  const checkAfter = async (planted: string) => { const x = await reader(); try { await x.query("begin"); if (planted) await x.query(planted); return await sealedCheckFindings(x, STORES, { inTransaction: true }); } finally { await x.query("rollback"); await x.end(); } };
  const main = await checkAfter("");
  ok("PF-8s pass: after every migration msg_mailbox.credential's CHECK refuses unsealed values and admits sb1.v<n> and fake1.v<n>", main.length === 0, main);
  const planted: [string, string][] = [
    ["its CHECK dropped", `ALTER TABLE "msg_mailbox" DROP CONSTRAINT "msg_mailbox_credential_check"`],
    ["its CHECK dropped by a schema-qualified ALTER", `ALTER TABLE IF EXISTS "public"."msg_mailbox" DROP CONSTRAINT "msg_mailbox_credential_check"`],
    ["the column dropped and re-added as plain text", `ALTER TABLE "msg_mailbox" DROP COLUMN "credential" CASCADE; ALTER TABLE "msg_mailbox" ADD COLUMN "credential" TEXT`],
    ["a CHECK re-added with a pattern ending |.*", `ALTER TABLE "msg_mailbox" DROP CONSTRAINT "msg_mailbox_credential_check", ADD CONSTRAINT "msg_mailbox_credential_check" CHECK ("credential" IS NULL OR "credential" ~ '^sb1\\.v[0-9]+\\.|.*')`],
    ["a CHECK re-added with OR true", `ALTER TABLE "msg_mailbox" DROP CONSTRAINT "msg_mailbox_credential_check", ADD CONSTRAINT "msg_mailbox_credential_check" CHECK ("credential" ~ '^sb1\\.v' OR "credential" ~ '^fake1\\.v' OR true)`],
    ["a CHECK re-added with OR LIKE '%'", `ALTER TABLE "msg_mailbox" DROP CONSTRAINT "msg_mailbox_credential_check", ADD CONSTRAINT "msg_mailbox_credential_check" CHECK ("credential" ~ '^sb1\\.v' OR "credential" LIKE '%')`],
    ["a CHECK re-added that refuses the real box's values too", `ALTER TABLE "msg_mailbox" DROP CONSTRAINT "msg_mailbox_credential_check", ADD CONSTRAINT "msg_mailbox_credential_check" CHECK ("credential" IS NULL)`],
  ];
  for (const [what, q] of planted) {
    const f = await checkAfter(q);
    ok(`PF-8s fail: ${what} fails, naming msg_mailbox.credential`, f.length === 1 && f[0]!.startsWith("msg_mailbox.credential has no CHECK in force"), f);
  }

  let c = await reader();
  const empty = await sealedStoreReport(c); await c.end();
  const emptyVerdict = sealedStoreVerdict(empty, { production: true, ring: [1, 2] });
  ok("PF-8s pass: with no rows the verdict says so, never a bare PASS", emptyVerdict.length === 1 && emptyVerdict[0] === `PASS: no sealed value stored yet (0 rows in ${STORES.length} stores)`, emptyVerdict);

  const b = (n: number) => randomBytes(n).toString("base64url");
  const SB1 = `sb1.v2.${b(12)}.${b(16)}.${b(40)}`, FAKE1 = `fake1.v1.${b(30)}`;
  const firm = sql(`select id from platform_firm where key='sample-firm'`), staff = sql(`select id from platform_staff where actor_id='user-R' and firm_id='${firm}'`);
  sql(`insert into msg_firm (firm_id) values ('${firm}') on conflict do nothing`);
  const mailbox = (address: string, value: string) => sql(`insert into msg_mailbox (id, firm_id, provider, address, status, credential, connected_by, updated_at) values (gen_random_uuid(), '${firm}', 'GOOGLE', '${address}', 'CONNECTED', '${value}', 'staff:${staff}', now()) returning 'ok'`);
  mailbox("a.pf8s@example.test", SB1); mailbox("b.pf8s@example.test", FAKE1);

  c = await reader();
  const two = await sealedStoreReport(c); await c.end();
  const line = JSON.stringify(two), mb = two.stores.find((s) => s.store === "msg_mailbox.credential");
  ok("PF-8s pass: one sb1.v2 and one fake1.v1 value report as {\"sb1\":{\"2\":1},\"fake1\":1,...}, other 0, empty 0", line.includes(`"sb1":{"2":1},"fake1":1,"other":0,"empty":0`) && mb && "rows" in mb && mb.rows === 2, line);
  ok("PF-8s pass: the report holds no sealed value (nor any part of one)", !line.includes(SB1) && !SB1.split(".").slice(2).some((p) => line.includes(p)) && !line.includes(FAKE1.split(".")[2]!), line);
  const prod = sealedStoreVerdict(two, { production: true, ring: [1, 2] }), test = sealedStoreVerdict(two, { production: false, ring: [1, 2] });
  ok("PF-8s fail: in production a fake1 count of 1 fails", prod.length === 1 && /^FAIL: msg_mailbox\.credential holds 1 fake1/.test(prod[0]!), prod);
  ok("PF-8s pass: outside production the same counts pass (2 sealed values)", test.length === 1 && test[0]!.startsWith("PASS: 2 sealed value(s)"), test);
  const ring = sealedStoreVerdict(two, { production: false, ring: [1, 3] });
  ok("PF-8s fail: a key version not in the ring fails, naming the version", ring.length === 1 && /key version 2, not in the key ring/.test(ring[0]!), ring);
  const fake0 = sealedStoreVerdict({ stores: [{ ...(mb as Exclude<typeof mb, undefined> & { rows: number }), fake1: 0, rows: 1 }] }, { production: true, ring: [2] });
  ok("PF-8s pass: in production fake1 0 with sb1 on a ring version passes", fake0.length === 1 && fake0[0]!.startsWith("PASS: 1 sealed value(s)") && fake0[0]!.includes("none fake1"), fake0);

  // who reads (part 3, the 5 Dec CloudShell run's S7, Lead 28): an RDS-shaped owner (no superuser, no BYPASSRLS, under
  // FORCE row-level security) counts every firm's rows through the narrow count function; xr_staff_bypass is never used
  sql(`create role ${OWNER} nologin; grant select on msg_mailbox to ${OWNER}; grant execute on function ${COUNT_FN}(text) to ${OWNER}`);
  c = await reader(OWNER);
  const own = await sealedStoreReport(c); await c.end();
  ok(`PF-8s pass (part 3): a reader with no superuser or BYPASSRLS, under FORCE walls, counts every firm's rows (2) through ${COUNT_FN}`, JSON.stringify(own) === line, own);
  ok(`PF-8s pass (part 3): ${COUNT_FN} is owned by xr_wall_reader, SECURITY DEFINER, STABLE, its search_path pinned; EXECUTE not for PUBLIC or xr_app`,
    sql(`select pg_get_userbyid(p.proowner) || ',' || p.prosecdef || ',' || p.provolatile::text || ',' || array_to_string(p.proconfig, ';') || ',' || has_function_privilege('xr_app', p.oid, 'EXECUTE') || ',' || (coalesce(p.proacl::text, '') ~ '(^|[{,])=X') from pg_proc p where p.proname = '${COUNT_FN}'`)
      === "xr_wall_reader,true,s,search_path=pg_catalog, public, pg_temp,false,false");
  for (const st of STORES) ok(`PF-8s pass (part 3): ${COUNT_FN} knows the registered store ${st.table}.${st.column} (a new store adds its branch)`, Number(sql(`select coalesce(sum(n), 0) from ${COUNT_FN}('${st.table}.${st.column}')`)) >= 0);
  let unknown = ""; try { sql(`select * from ${COUNT_FN}('msg_mailbox.address')`); } catch (e) { unknown = String((e as { stderr?: string }).stderr ?? e); }
  ok(`PF-8s fail (part 3): ${COUNT_FN} refuses a store it does not know (never a silent zero, never another column)`, unknown.includes("is not a registered sealed store"), unknown);
  c = await reader("xr_app");
  const app = await sealedStoreReport(c); await c.end();
  ok("PF-8s pass (part 3): the app role (no EXECUTE) is reported blind; it no longer becomes xr_staff_bypass to count", app.stores.every((s) => "blind" in s && s.blind.includes(COUNT_FN)), app);
  sql(`create role ${BLIND} nologin; grant select on msg_mailbox to ${BLIND}`);
  c = await reader(BLIND);
  const blind = await sealedStoreReport(c); await c.end();
  const bv = sealedStoreVerdict(blind, { production: false, ring: [1, 2] });
  ok("PF-8s fail: a reader that forced row-level security hides rows from is reported blind, and the verdict fails (never a silent 0)", blind.stores.every((s) => "blind" in s) && bv.length === STORES.length && bv.every((l) => l.startsWith("FAIL: ")) && bv.some((l) => l.startsWith("FAIL: msg_mailbox.credential could not be counted")), { blind, bv });
  ok("PF-8s pass: the report wrote nothing (its transaction is read-only and rolled back)", sql(`select count(*) from msg_mailbox`) === "2");
  // an unsealed value can only be planted past the CHECK (the guard of section 1 is what keeps it there)
  sql(`alter table msg_mailbox drop constraint msg_mailbox_credential_check`);
  const otherId = sql(`insert into msg_mailbox (id, firm_id, provider, address, status, credential, connected_by, updated_at) values (gen_random_uuid(), '${firm}', 'GOOGLE', 'c.pf8s@example.test', 'CONNECTED', 'plain-token-${b(8)}', 'staff:${staff}', now()) returning id`).split("\n")[0]!;
  c = await reader();
  const other = await sealedStoreReport(c); await c.end();
  const ov = sealedStoreVerdict(other, { production: false, ring: [1, 2] }), oline = JSON.stringify(other);
  ok("PF-8s fail: an unsealed value counts as other, with its row id only, and fails", /"other":1/.test(oline) && oline.includes(otherId) && !oline.includes("plain-token") && ov.some((l) => l.startsWith("FAIL: msg_mailbox.credential holds 1 value(s) that are not sealed") && l.includes(otherId)), { oline, ov });
  c = await reader(OWNER);
  const viaFn = await sealedStoreReport(c); await c.end();
  ok(`PF-8s fail (part 3): through ${COUNT_FN} the same unsealed value counts as other, with its row id only`, JSON.stringify(viaFn) === oline, { viaFn, oline });
  // FO-3s1's calendar token store (main, 5 Dec): COUNT_FN has its branch; one fake1.v1 token counts there, read as the RDS-shaped owner
  const calFake = `fake1.v1.${b(30)}`;
  sql(`insert into fo_calendar_connection (firm_id, staff_id, provider, token_credential) values ('${firm}', '${staff}', 'GOOGLE', '${calFake}') returning 'ok'`);
  c = await reader(OWNER);
  const cal = await sealedStoreReport(c); await c.end();
  const calLine = JSON.stringify(cal.stores.find((s) => s.store === "fo_calendar_connection.token_credential"));
  ok(`PF-8s pass (part 3): through ${COUNT_FN} one calendar fake1.v1 token counts as fake1 1, rows 1, never the value`, /"rows":1,"sb1":\{\},"fake1":1,"other":0,"empty":0/.test(calLine ?? "") && !JSON.stringify(cal).includes(calFake.split(".")[2]!), calLine);

} finally {
  for (const r of [BLIND, OWNER]) try { sql(`drop owned by ${r}; drop role if exists ${r}`); } catch { /* the role was never made */ }
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
