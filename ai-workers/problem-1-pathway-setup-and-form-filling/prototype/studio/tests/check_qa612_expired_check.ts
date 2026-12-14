// QA612-EXPIRED-CHECK (QA-612; founder P-1025, the firm's own rule P-735; Item R1.80): an identity check stops counting
// once its document expires. A check recorded through FO-13i's API with an expiry of the firm's today, then the test
// clock moved one day on, is a passport that expired yesterday: the retainer Send for that signer still warns ("No
// in-date identity check is recorded for …", on the answer and the audit line) and the person's check list marks it
// `expired: true`; a check of an in-date passport clears the warning and reads `expired: false`, as does, on its expiry
// day, a check expiring on the firm's today and a check with no expiry (review r1 I-1). Legal point:
// Unconfirmed: no counsel. The panel's "Expired" is tests/check_fo13s_identity_browser.ts's QA-612 case.
// One scratch database (every migration, the Sample firms, FO-1a's front-office seed), a Nest app of the two features'
// own classes beside PF-4's guard and the local sign-in stand-in, with a test clock. No server of the app, no browser, no
// model call (US$0). Dropped at the end.
//   tsx studio/tests/check_qa612_expired_check.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_qa612_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `qa612-check-${process.pid}`);
const DAY = 86_400_000;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const psql = (args: string[]) => execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => psql(["-Atc", q]);

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
mkdirSync(WORK, { recursive: true });
process.env.DATABASE_URL = URL; process.env.FO_FILES_DIR = join(WORK, "files"); process.env.FO_FILES_LINK_KEY = "qa612-check-link-key-0123456789abcdef";
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { readSetting, TIME_ZONE } = await import("../api/src/platform/settings.ts");
const { buildDocx } = await import("../api/src/front-office/retainers/docx.ts");
const { Retainers } = await import("../api/src/front-office/retainers/service.ts");
const { clearingConflicts } = await import("./lib/conflict-clear.ts");
const identity = (await import("../api/src/features/front-office-identity-check.ts")).default;
const retainers = (await import("../api/src/features/front-office-retainers.ts")).default;

const apps: { close(): Promise<void> }[] = [];
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) psql(["-f", join(MIG, d, "migration.sql")]);
  const db = new Db();
  await seedSampleFirms(db);
  await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key='sample-firm'`);
  const rid = sql(`select id from platform_staff where actor_id='user-R'`);
  const local = new LocalIdentity("qa612-check-signing-key-0123456789abcdef", () => Date.now());
  const R = { id: rid, token: local.issue(rid, { authTimeMs: Date.now() - 60_000, secondStep: true }) };

  let nowMs = Date.now();
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: { now: () => nowMs } }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    ...identity.providers, ...retainers.providers.filter((p) => !identity.providers.includes(p as never))];
  @Module({ controllers: [...identity.controllers, ...retainers.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/front-office`;
  type Check = { expired: boolean };
  type Body = { status?: string; warnings?: string[]; expired?: boolean; checks: Check[] };
  type Res = { status: number; body: Body };
  const call = async (method: string, path: string, body?: Record<string, unknown>): Promise<Res> => {
    const r = await fetch(`${BASE}/${path}`, { method, headers: { authorization: `Bearer ${R.token}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let b: unknown = { checks: [], text }; try { b = JSON.parse(text); } catch { /* text */ }
    return { status: r.status, body: b as Body };
  };

  // The firm's today, in its own zone, on the test clock (the service's own rule).
  const zone = await readSetting<string>(db, A, TIME_ZONE.key);
  const dayIn = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
  const TODAY = dayIn(nowMs);

  let n = 1;
  const u = () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  const person = (given: string) => {
    const id = u();
    sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${id}', '${A}', '${given}', 'Sample', '${given.toLowerCase().replace(/ /g, ".")}@example.com', 'test', now());
      insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values ('${u()}', '${A}', '${id}', 'MANUAL', 'WEBSITE', '${R.id}', 'test', now())`);
    return id;
  };
  const prospectOf = (p: string) => {
    const id = u();
    sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
      select '${id}', '${A}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${p}', '${p}', '${R.id}', 'test', now() from fo_lead l where l.person_id = '${p}';
      update fo_lead set state = 'ENGAGED', engaged_at = now(), engaged_by = 'test' where person_id = '${p}';
      insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${id}'`);
    return id;
  };
  const passport = (expiry: string) => ({ requestId: crypto.randomUUID(), method: "IN_PERSON", documentType: "PASSPORT", issuingCountry: "CA", documentExpiry: expiry, documentNumberLast4: "AB12", details: ["NAME"] });

  // Day 0: two signers, each with a passport check: one expiring on the firm's today, one in a year's time.
  const PX = person("Client X"), PY = person("Client Y");
  const inAYear = dayIn(nowMs + 365 * DAY);
  const cx = await call("POST", `people/${PX}/identity-checks`, passport(TODAY)), cy = await call("POST", `people/${PY}/identity-checks`, passport(inAYear));
  ok("QA-612 setup: both checks record (an expiry of today is still in date: FO-13i part 2)", cx.status === 201 && cy.status === 201, [cx, cy]);
  ok("QA-612 pass: on its expiry day the check still counts (`expired: false`)", cx.body.expired === false, cx.body);

  // Day 0 Sends (review r1 I-1): a signer whose only check expires on the firm's today, and one whose only check names no
  // document (no expiry), are not warned.
  clearingConflicts(db, { retainers: Retainers.prototype });   // FO-13c: the conflict check first
  const svc = app.get(Retainers), ctxR = { staffId: R.id, firmId: A, firmKey: "sample-firm", roles: [], keys: [], duties: [], authTime: 0, via: "local" as const };
  const tpl = await svc.uploadTemplate(ctxR, { name: "QA-612 retainer" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 });
  const draftFor = async (p: string) => (await svc.draft(ctxR, prospectOf(p), { templateId: tpl.id, fees: [{ label: "Fee", amountMinor: 100000, when: "ON_SIGNING" }] })).id;
  const warningOf = (rid: string) => sql(`select coalesce(detail->>'warning', 'none') from audit_event where action = 'retainer.sent' and entity_key = '${rid}'`);
  const PT = person("Client T"), PN = person("Client N");
  const ct = await call("POST", `people/${PT}/identity-checks`, passport(TODAY));
  const cn = await call("POST", `people/${PN}/identity-checks`, { requestId: crypto.randomUUID(), method: "IN_PERSON", details: ["NAME"] });
  const rt = await draftFor(PT), rn = await draftFor(PN);
  const st = await call("POST", `retainers/${rt}/send`, { expectedVersion: 1 }), sn = await call("POST", `retainers/${rn}/send`, { expectedVersion: 1 });
  ok("QA-612 fail: on its expiry day (the firm's today) a check still clears the Send's warning (answer and audit line)",
    ct.status === 201 && st.status === 200 && st.body.status === "SENT" && st.body.warnings?.length === 0 && warningOf(rt) === "none", [ct.status, st.body?.warnings, warningOf(rt)]);
  ok("QA-612 fail: a check with no expiry (no document named) still clears the Send's warning (answer and audit line)",
    cn.status === 201 && cn.body.expired === false && sn.status === 200 && sn.body.status === "SENT" && sn.body.warnings?.length === 0 && warningOf(rn) === "none", [cn.status, sn.body?.warnings, warningOf(rn)]);

  // Day 1: the clock moves one day on, so Client X's passport expired yesterday.
  nowMs += DAY;
  ok("QA-612: the test clock's firm day is now the day after Client X's expiry", dayIn(nowMs) > TODAY, { today: dayIn(nowMs), expiry: TODAY });
  const lx = await call("GET", `people/${PX}/identity-checks`), ly = await call("GET", `people/${PY}/identity-checks`);
  ok("QA-612 pass: a check whose passport expired yesterday is listed with `expired: true`", lx.status === 200 && lx.body.checks.length === 1 && lx.body.checks[0].expired === true, lx.body);
  ok("QA-612 fail: an in-date check is listed with `expired: false`", ly.status === 200 && ly.body.checks.length === 1 && ly.body.checks[0].expired === false, ly.body);

  const rx = await draftFor(PX), ry = await draftFor(PY);
  const sx = await call("POST", `retainers/${rx}/send`, { expectedVersion: 1 });
  const lineX = sql(`select summary || '|' || coalesce(detail->>'warning', 'none') from audit_event where action = 'retainer.sent' and entity_key = '${rx}'`);
  ok("QA-612 pass: Send for a signer whose only check's passport expired yesterday → 200 SENT, still warned (\"No in-date identity check is recorded for Client X Sample.\") on the answer and the audit line",
    sx.status === 200 && sx.body.status === "SENT" && JSON.stringify(sx.body.warnings) === JSON.stringify(["No in-date identity check is recorded for Client X Sample."])
    && /no in-date identity check is recorded for the signer\|NO_IDENTITY_CHECK$/.test(lineX), [sx.body?.warnings, lineX]);
  const sy = await call("POST", `retainers/${ry}/send`, { expectedVersion: 1 });
  const lineY = sql(`select coalesce(detail->>'warning', 'none') from audit_event where action = 'retainer.sent' and entity_key = '${ry}'`);
  ok("QA-612 fail: Send for a signer with an in-date check → 200 SENT and no warning (answer and audit line)",
    sy.status === 200 && sy.body.status === "SENT" && Array.isArray(sy.body.warnings) && sy.body.warnings.length === 0 && lineY === "none", [sy.body?.warnings, lineY]);
} catch (e) {
  fail++; console.log(`FAIL  QA-612: the run stopped — ${String((e as Error)?.stack ?? e).slice(0, 800)}`);
} finally {
  for (const a of apps) await a.close();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\nQA-612: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
