// PF-F3 part 6 (R1.66; map row 66; AG-9-55): a stored file's scan state in words, GET /api/platform/files/state?key=.
// Named tests, a pass and a fail each, one per "Done when" line:
//   ST1 staff see "Checking for viruses…" while SCANNING and SCAN_PENDING (a scanner down leaves it there), "Clean" once
//       clean, "Removed — infected file" when quarantined, each with the stored state
//   ST2 the state words differ for staff and client: the client sees "Uploaded ✓" at once (SCANNING, SCAN_PENDING,
//       CLEAN) and "This file could not be accepted" when quarantined, with state UPLOADED or NOT_ACCEPTED only
//   ST3 firm B asking firm A's state gives 404, the same answer as a key no file has; firm A's own staff get 200
//   ST4 a key with no upload record (a file the platform wrote) is 404; a malformed key (a ".." segment, upper case,
//       none) is 422 naming the key (PF-28); no session is 401
//   ST7 the query is parsed strictly (PF-28, Lead 18 on #4952): an unknown parameter or a repeated key is 422 naming it,
//       and nothing is read; the client's door gets the same rule through the service
//   ST5 the answer carries the key, the state and the words only: never the signature name, size or hash
//   ST6 behind agent/document:show (review I1): a Billing / Finance-only staff member is refused 403; a Case Officer reads it
// A scratch database (every migration), a Nest app of PF-4's guard, the walls and the platform-files feature, as xr_app
// (the API's role). No network, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pff3_state.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pff3s_${process.pid}`, WORK = join(STUDIO, "var", `pff3s-check-${process.pid}`);
const urlOf = (d: string) => `postgresql://xr_studio@127.0.0.1:54329/${d}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_FILES"]) delete process.env[k];

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const { PlatformJobs } = await import("../api/src/platform/jobs/platform-jobs.ts");
const { FileStates } = await import("../api/src/platform/files/scan/state.ts");
const { STATE_WORDS } = await import("../api/src/platform/files/scan/words.ts");
const feature = (await import("../api/src/features/platform-files.ts")).default;

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const local = new LocalIdentity("pff3s-check-signing-key-0123456789abcdef", () => clock.now());
const jobsSpy = { handle: async () => undefined, recurring: async () => undefined, enqueue: async () => ({ queued: false }), schedule: async () => ({ queued: false }) };
const store = new LocalFiles(join(WORK, "files"));
let app: { close(): Promise<void> } | null = null;
try {
  @Module({ controllers: [PlatformIdentityController, ...feature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: LocalFiles, useValue: store }, { provide: PlatformJobs, useValue: jobsSpy },
      (await import("../api/src/platform/register/holds/adapter.ts")).PgLegalHolds, ...feature.providers] as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); nest.use(requestMiddleware()); await nest.listen(0, "127.0.0.1"); app = nest;
  const port = (nest.getHttpServer().address() as { port: number }).port, base = `http://127.0.0.1:${port}`;
  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const signIn = async (actorId: string, firmKey = "sample-firm") => (await (await fetch(`${base}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) })).json()).token as string;
  const tA = await signIn("user-R"), tB = await signIn("user-S", "sample-solo");
  const get = async (token: string | null, key: string | null) => {
    const r = await fetch(`${base}/api/platform/files/state${key === null ? "" : `?key=${encodeURIComponent(key)}`}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null };
  };
  /** A plat_file of firm `firm` in `state`, written as the owner role (the scan job's writes are part 1's). */
  const fileIn = async (firm: string, state: "SCANNING" | "SCAN_PENDING" | "CLEAN" | "QUARANTINED") => {
    const key = `state-check/${randomUUID()}.pdf`;
    const { id } = await owner.platFile.create({ data: { firmId: firm, key, door: "STAFF", sha256: "a".repeat(64), sizeBytes: 10, mediaType: "application/pdf" }, select: { id: true } });   // a new file starts SCANNING (the table's own rule)
    if (state !== "SCANNING") await owner.platFile.update({ where: { id }, data: { scanState: state,
      ...(state === "CLEAN" || state === "QUARANTINED" ? { scannedAt: new Date() } : {}), ...(state === "QUARANTINED" ? { signatureName: "EICAR-Test-File" } : {}) } });
    return key;
  };
  const keys = { SCANNING: await fileIn(A, "SCANNING"), SCAN_PENDING: await fileIn(A, "SCAN_PENDING"), CLEAN: await fileIn(A, "CLEAN"), QUARANTINED: await fileIn(A, "QUARANTINED") };

  // ------------------------------------------------------------------------------------------------ ST1
  const staff: Record<string, { status: number; body: Record<string, unknown> | null }> = {};
  for (const [s, k] of Object.entries(keys)) staff[s] = await get(tA, k);
  ok("PF-F3 part 6 ST1 pass: staff see \"Checking for viruses…\" while SCANNING and SCAN_PENDING",
    staff.SCANNING!.status === 200 && staff.SCANNING!.body?.words === "Checking for viruses…" && staff.SCANNING!.body?.state === "SCANNING"
    && staff.SCAN_PENDING!.body?.words === "Checking for viruses…" && staff.SCAN_PENDING!.body?.state === "SCAN_PENDING", staff);
  ok("PF-F3 part 6 ST1 pass: staff see \"Clean\" once clean and \"Removed — infected file\" when quarantined",
    staff.CLEAN!.body?.words === "Clean" && staff.CLEAN!.body?.state === "CLEAN" && staff.QUARANTINED!.body?.words === "Removed — infected file" && staff.QUARANTINED!.body?.state === "QUARANTINED", staff);
  ok("PF-F3 part 6 ST1 fail: a file still waiting is never worded as clean or ready to staff",
    !/clean|ready|open/i.test(String(staff.SCANNING!.body?.words)) && !/clean|ready|open/i.test(String(staff.SCAN_PENDING!.body?.words)), staff);

  // ------------------------------------------------------------------------------------------------ ST2
  const states = nest.get(FileStates);
  const client: Record<string, unknown> = {};
  for (const [s, k] of Object.entries(keys)) client[s] = await states.of(A, k, "client");
  const c = client as Record<string, { state: string; words: string }>;
  ok("PF-F3 part 6 ST2 pass: the client sees \"Uploaded ✓\" at once (SCANNING, SCAN_PENDING, CLEAN), state UPLOADED",
    ["SCANNING", "SCAN_PENDING", "CLEAN"].every((s) => c[s]!.words === "Uploaded ✓" && c[s]!.state === "UPLOADED"), client);
  ok("PF-F3 part 6 ST2 pass: a quarantined file reads \"This file could not be accepted\" to the client, state NOT_ACCEPTED",
    c.QUARANTINED!.words === "This file could not be accepted" && c.QUARANTINED!.state === "NOT_ACCEPTED", client);
  ok("PF-F3 part 6 ST2 fail: the words differ for staff and client in every state, and the client is never told of checking or a removal",
    Object.keys(keys).every((s) => c[s]!.words !== staff[s]!.body?.words) && Object.values(c).every((x) => !/check|virus|infected|removed/i.test(x.words))
    && Object.keys(STATE_WORDS.staff).every((s) => (STATE_WORDS.staff[s as keyof typeof STATE_WORDS.staff] as string) !== STATE_WORDS.client[s as keyof typeof STATE_WORDS.client]), { client, staff });

  // ------------------------------------------------------------------------------------------------ ST3
  const bAsksA = await get(tB, keys.CLEAN), bAsksNone = await get(tB, `state-check/${randomUUID()}.pdf`);
  ok("PF-F3 part 6 ST3 fail: firm B asking firm A's file's state gets 404, the same answer as a key no file has",
    bAsksA.status === 404 && bAsksNone.status === 404 && JSON.stringify(bAsksA.body) === JSON.stringify(bAsksNone.body) && !JSON.stringify(bAsksA.body).includes("Clean"), { bAsksA, bAsksNone });
  const keyB = await fileIn(B, "SCANNING");
  const bOwn = await get(tB, keyB), aAsksB = await get(tA, keyB);
  ok("PF-F3 part 6 ST3 pass: each firm reads its own file's state (200) and not the other's (404)",
    bOwn.status === 200 && bOwn.body?.state === "SCANNING" && staff.CLEAN!.status === 200 && aAsksB.status === 404, { bOwn, aAsksB });
  let viaService: unknown = null;
  try { await states.of(B, keys.CLEAN, "staff"); } catch (e) { viaService = (e as { getStatus?: () => number }).getStatus?.(); }
  ok("PF-F3 part 6 ST3 fail: the service asked as firm B for firm A's key refuses with 404 (the wall and the firm id both)", viaService === 404, viaService);

  // ------------------------------------------------------------------------------------------------ ST4
  const platformKey = "firm-files/branding/logo.png";
  await store.put(A, platformKey, new TextEncoder().encode("a stored file with no upload record"), "image/png");   // review nit 3: the bytes exist, the plat_file row does not
  const noRecord = await get(tA, platformKey);
  ok("PF-F3 part 6 ST4 fail: a stored file with no upload record (a file the platform wrote) is 404", noRecord.status === 404 && (await store.get(A, platformKey)) !== null, noRecord);
  const bad = await Promise.all([get(tA, "state-check/../x.pdf"), get(tA, "State-Check/X.pdf"), get(tA, null), get(tA, "")]);
  ok("PF-F3 part 6 ST4 fail: a malformed key (\"..\", upper case, none, empty) is 422 with fields.key in plain words (PF-28)",
    bad.every((r) => r.status === 422 && r.body?.code === "INVALID" && typeof (r.body?.fields as Record<string, unknown> | undefined)?.key === "string"), bad);
  const anon = await get(null, keys.CLEAN);
  ok("PF-F3 part 6 ST4 fail: no session is 401 and says nothing of the file", anon.status === 401 && !JSON.stringify(anon.body).includes("Clean"), anon);
  const spaced = await get(tA, ` ${keys.SCANNING} `);
  ok("PF-F3 part 6 ST4 pass: a well-formed key with spaces around it is read (200)", spaced.status === 200 && spaced.body?.key === keys.SCANNING, spaced);

  // ------------------------------------------------------------------------------------------------ ST5
  ok("PF-F3 part 6 ST5 pass: the answer is the key, the state and the words", JSON.stringify(Object.keys(staff.QUARANTINED!.body ?? {}).sort()) === JSON.stringify(["key", "state", "words"]), staff.QUARANTINED);
  ok("PF-F3 part 6 ST5 fail: never the signature name, size or hash, to staff or client",
    !JSON.stringify(staff).includes("EICAR") && !JSON.stringify(client).includes("EICAR") && !/sha256|sizeBytes|signature/.test(JSON.stringify([staff, client])), { staff, client });

  // ------------------------------------------------------------------------------------------------ ST7 (PF-28)
  const raw = async (qs: string) => { const r = await fetch(`${base}/api/platform/files/state?${qs}`, { headers: { authorization: `Bearer ${tA}` } }); return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null }; };
  const k1 = encodeURIComponent(keys.CLEAN);
  const unknownParam = await raw(`key=${k1}&firmId=${B}`), repeated = await raw(`key=${k1}&key=${k1}`), bracket = await raw(`key[a]=${k1}`), plain = await raw(`key=${k1}`);
  const fieldsOf = (r: { body: Record<string, unknown> | null }) => (r.body?.fields ?? {}) as Record<string, string>;
  ok("PF-F3 part 6 ST7 fail: an unknown query parameter is 422 naming it, and nothing about the file is answered",
    unknownParam.status === 422 && fieldsOf(unknownParam).firmId === "This field is not allowed here." && !JSON.stringify(unknownParam.body).includes("Clean"), unknownParam);
  ok("PF-F3 part 6 ST7 fail: a repeated key (?key=a&key=a) and an object key (key[a]=) are 422 naming key",
    repeated.status === 422 && typeof fieldsOf(repeated).key === "string" && bracket.status === 422 && typeof fieldsOf(bracket).key === "string", { repeated, bracket });
  ok("PF-F3 part 6 ST7 pass: the one known parameter, once, is read (200)", plain.status === 200 && plain.body?.state === "CLEAN", plain);
  let serviceStatus: unknown = null;
  try { await states.of(A, ["state-check/x.pdf"], "client"); } catch (e) { serviceStatus = (e as { getStatus?: () => number }).getStatus?.(); }
  ok("PF-F3 part 6 ST7 fail: a caller of the service (the client's door) gets the same rule: a key that is not text is 422", serviceStatus === 422, serviceStatus);

  // ------------------------------------------------------------------------------------------------ ST6 (review I1)
  const actorWith = (role: string) => sql(`select s.actor_id from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and s.status = 'ACTIVE' group by s.actor_id having bool_and(g.role = '${role}') order by s.actor_id limit 1`);
  const officer = actorWith("CASE_OFFICER");
  // Round 6 on #6896: a person with one live grant (turned into Billing / Finance alone below); SE-2's front office (user-F)
  // holds two (Admin + Billing and finance), and moving both to one role breaks platform_role_grant_one_live.
  const billing = sql(`select s.actor_id from platform_staff s where s.firm_id = '${A}' and s.status = 'ACTIVE' and s.actor_id <> 'user-R' and s.actor_id <> '${officer}' and (select count(*) from platform_role_grant g where g.staff_id = s.id and g.ended_at is null) = 1 order by s.actor_id limit 1`);
  sql(`update platform_role_grant set role = 'BILLING_FINANCE' where ended_at is null and staff_id = (select id from platform_staff where actor_id = '${billing}' and firm_id = '${A}')`);
  const asOfficer = await get(await signIn(officer), keys.QUARANTINED), asBilling = await get(await signIn(billing), keys.QUARANTINED);
  ok("PF-F3 part 6 ST6 pass: a Case Officer (agent/document:show) reads the state", !!officer && asOfficer.status === 200 && asOfficer.body?.state === "QUARANTINED", { officer, asOfficer });
  ok("PF-F3 part 6 ST6 fail: a Billing / Finance-only staff member is refused 403 and told nothing of the file",
    !!billing && asBilling.status === 403 && !/infected|Removed|QUARANTINED/.test(JSON.stringify(asBilling.body)), { billing, asBilling });
} finally {
  await app?.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  rmSync(WORK, { recursive: true, force: true });
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the sweep */ }
}
console.log(`\nPF-F3 part 6: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
