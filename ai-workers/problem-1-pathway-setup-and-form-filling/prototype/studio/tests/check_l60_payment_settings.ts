// L-60 (R1.60 back to Partial, P-488; human sample 7 Dec): the firm's Owner creates the firm's payment settings, so a fresh
// firm can answer the trust question (FO-7t's PUT …/trust/answer refused PAYMENTS_NOT_SET_UP with nothing to create the row).
// POST /api/front-office/money/payment-settings: Owner only, step-up, firm from the session (never the body), idempotent
// (again, and two at once, change nothing and write no second audit line), one audit line payment_settings.created; GET
// answers any staff member whether they are saved. Each rule a pass and a fail. A scratch database (every migration, the
// Sample firms with no settings row), a Nest app of PF-4's guard, PF-12's walls and the settings and trust controllers, local
// sign-in stand-in. No network, no model call, no mail (US$0). Legal reading (trust): Unconfirmed: no counsel.
//   tsx studio/tests/check_l60_payment_settings.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_l60_scratch_${process.pid}`, urlOf = () => `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf();
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "APP_DATABASE_URL"]) delete process.env[k];

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { default: feature } = await import("../api/src/features/client-money-settings.ts");
const { PaymentSettingsController } = await import("../api/src/client-money/settings/routes.ts");
const { PaymentSettingsSetUp, OWNER_ONLY_WORDS } = await import("../api/src/client-money/settings/service.ts");
const { TrustController } = await import("../api/src/client-money/trust/routes.ts");
const { TrustMoney } = await import("../api/src/client-money/trust/service.ts");
const { TrustReads } = await import("../api/src/client-money/trust/reads.ts");
const { TrustRequestList } = await import("../api/src/client-money/trust/list.ts");
const { moneyScopeOf } = await import("../api/src/client-money/visibility-adapter.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(), options: "-c TimeZone=UTC" }) });
let ahead = 0;   // the service's clock, moved ahead for the step-up case
const clock = new PlatformClock();   // the sign-in's clock; the step-up reads the service's clock below (ahead)
const local = new LocalIdentity("l60-check-signing-key-0123456789abcdef", () => clock.now());
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
let app: { close(): Promise<void> } | null = null;
try {
  type D = InstanceType<typeof Db>;
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor },
    { provide: PaymentSettingsSetUp, useFactory: (db: D) => new PaymentSettingsSetUp(db, auditEvent, { now: () => new Date(Date.now() + ahead) }), inject: [Db] },
    { provide: TrustMoney, useFactory: (db: D) => new TrustMoney(db, auditEvent, { now: () => new Date() }, null, moneyScopeOf(db)), inject: [Db] },
    { provide: TrustReads, useFactory: (db: D) => new TrustReads(db, moneyScopeOf(db)), inject: [Db] },
    { provide: TrustRequestList, useFactory: (db: D) => new TrustRequestList(db, moneyScopeOf(db)), inject: [Db] }];
  @Module({ controllers: [PlatformIdentityController, PaymentSettingsController, TrustController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = async (token: string | undefined, method: string, path: string, body?: unknown): Promise<Res> => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
  };
  ok("setup: the feature registers the settings controller and its service", feature.controllers[0] === PaymentSettingsController && (feature.providers[0] as { provide: unknown }).provide === PaymentSettingsSetUp);

  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const staff = (actor: string, firm: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${firm}'`);
  const signIn = async (actorId: string, firmKey: string) => { const r = await call(undefined, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const tOwner = await signIn("user-R", "sample-firm"), tOfficer = await signIn("user-O", "sample-firm"), tB = await signIn("user-S", "sample-solo");
  const rows = (firm: string) => Number(sql(`select count(*) from money_payment_settings where firm_id = '${firm}'`));
  const audits = (firm: string) => Number(sql(`select count(*) from audit_event where action = 'payment_settings.created' and firm_id = '${firm}'`));
  const GO = { setUp: true }, SET = "/front-office/money/payment-settings", ANS = "/front-office/money/trust/answer";

  // ------------------------------------------------------------------------------ the gap: a fresh firm, no settings row
  const fresh = await call(tOfficer, "GET", SET), early = await call(tOwner, "PUT", ANS, { answer: "YES" });
  ok("L-60 fresh firm: no settings row for either Sample firm; GET says not saved (to any staff member); the trust answer is refused PAYMENTS_NOT_SET_UP (the gap this row closes)",
    rows(A) === 0 && rows(B) === 0 && fresh.status === 200 && fresh.body?.saved === false && fresh.body?.savedAt === null && early.status === 409 && early.body?.code === "PAYMENTS_NOT_SET_UP", [fresh.body, early.body]);

  // ------------------------------------------------------------------------------------- who may set up: the Owner only
  const officer = await call(tOfficer, "POST", SET, GO), anon = await call(undefined, "POST", SET, GO), anonRead = await call(undefined, "GET", SET);
  ok("L-60 Owner fail: a Case Officer → 403 OWNER_ONLY in words; not signed in → 401 on the write and the read; no row, no audit line",
    officer.status === 403 && officer.body?.code === "OWNER_ONLY" && officer.body?.detail === OWNER_ONLY_WORDS && anon.status === 401 && anonRead.status === 401 && rows(A) === 0 && audits(A) === 0, [officer.body, anon.status]);
  ahead = 6 * 60_000; const stale = await call(tOwner, "POST", SET, GO); ahead = 0;
  ok("L-60 step-up fail: the Owner whose sign-in is 6 minutes old → 401 STEP_UP_REQUIRED (\"Confirm it's you\"), no row, no audit line",
    stale.status === 401 && stale.body?.code === "STEP_UP_REQUIRED" && /Confirm it's you/.test(stale.body?.detail ?? "") && rows(A) === 0 && audits(A) === 0, stale.body);

  // ------------------------------------------------------------------------------------- the wall: the firm is the session's
  const named = await call(tOwner, "POST", SET, { ...GO, firmId: B }), odd = await call(tOwner, "POST", SET, { ...GO, trustAnswer: "YES" }), arr = await call(tOwner, "POST", SET, []);
  const empty = await call(tOwner, "POST", SET, {}), none = await call(tOwner, "POST", SET), no = await call(tOwner, "POST", SET, { setUp: false });
  ok("L-60 wall fail: a body naming a firm (firm B's id), a field (trustAnswer) or not an object → 400/422 naming it; no row in either firm",
    [named, odd, arr].every((r) => r.status === 400 || r.status === 422) && rows(A) === 0 && rows(B) === 0, [named.status, odd.status, arr.status, named.body?.errors]);
  ok("L-60 empty fail (PF-28 \"an empty body may pass only when it changes nothing\"): {} and { setUp: false } → 422 naming setUp, no body → 400/422; no row, no audit line",
    empty.status === 422 && no.status === 422 && JSON.stringify(empty.body?.errors ?? empty.body).includes("setUp") && [400, 422].includes(none.status) && rows(A) === 0 && audits(A) === 0, [empty.status, no.status, none.status, empty.body?.errors]);

  // ------------------------------------------------------------------------------------- the set-up, once
  const first = await call(tOwner, "POST", SET, GO);
  ok("L-60 set-up pass: the Owner, just signed in → 200 created, one row for firm A only, with the schema's defaults (trust Unanswered, CAD, due in 14 days, not registered, payments to Operating), updated by the Owner",
    first.status === 200 && first.body?.saved === true && first.body?.created === true && typeof first.body?.savedAt === "string" && rows(A) === 1 && rows(B) === 0
      && sql(`select concat_ws(':', trust_answer, default_currency, due_in_days, tax_registered, invoice_payments_go_to, updated_by, coalesce(operating_details, '-')) from money_payment_settings where firm_id = '${A}'`) === `UNANSWERED:CAD:14:f:OPERATING:staff:${staff("user-R", A)}:-`, first.body);
  ok("L-60 audit pass: exactly one payment_settings.created line, by the Owner, in firm A's records",
    sql(`select count(*) || ':' || min(actor) || ':' || min(entity) from audit_event where action = 'payment_settings.created' and firm_id = '${A}'`) === `1:staff:${staff("user-R", A)}:money_payment_settings`
      && audits(B) === 0, sql(`select row_to_json(e)::text from audit_event e where action = 'payment_settings.created'`));

  // ------------------------------------------------------------------------------------- idempotent
  const [again, twin, third] = await Promise.all([call(tOwner, "POST", SET, GO), call(tOwner, "POST", SET, GO), call(tOwner, "POST", SET, GO)]);
  ok("L-60 idempotent pass: again, and two at once → 200 created false, still one row and one audit line",
    [again, twin, third].every((r) => r.status === 200 && r.body?.saved === true && r.body?.created === false) && rows(A) === 1 && audits(A) === 1, [again.body, twin.body, third.body]);
  const seen = await call(tOfficer, "GET", SET);
  ok("L-60 read pass: a Case Officer now reads saved (and when), nothing else", seen.status === 200 && JSON.stringify(Object.keys(seen.body).sort()) === JSON.stringify(["saved", "savedAt"]) && seen.body.saved === true, seen.body);

  // ------------------------------------------------------------------------------------- trust can be turned on
  const yes = await call(tOwner, "PUT", ANS, { answer: "YES" });
  ok("L-60 trust pass: with the settings saved, the Owner answers Yes (200) and the firm's trust answer is YES", yes.status === 200 && yes.body?.answer === "YES" && sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`) === "YES", yes.body);
  sql(`update money_payment_settings set operating_details = 'Operating account (Sample L-60)' where firm_id = '${A}'`);
  const later = await call(tOwner, "POST", SET, GO);
  ok("L-60 idempotent fail: setting up again later never resets what was saved (trust stays YES, the details stay), and writes no audit line",
    later.status === 200 && later.body?.created === false && sql(`select trust_answer || ':' || operating_details from money_payment_settings where firm_id = '${A}'`) === "YES:Operating account (Sample L-60)" && audits(A) === 1, later.body);

  // ------------------------------------------------------------------------------------- another firm, its own row
  // Review Nit 2: a true race on a firm with no row yet (firm B): three first calls at once make one row and one audit line.
  const readB = await call(tB, "GET", SET), raceB = await Promise.all([call(tB, "POST", SET, GO), call(tB, "POST", SET, GO), call(tB, "POST", SET, GO)]);
  ok("L-60 race pass (firm B, no row yet): three first set-ups at once → all 200, exactly one created, one row, one audit line, its after read from the row (trust Unanswered, CAD, 14 days)",
    readB.body?.saved === false && raceB.every((r) => r.status === 200 && r.body?.saved === true) && raceB.filter((r) => r.body?.created === true).length === 1 && rows(B) === 1 && audits(B) === 1
      && sql(`select concat_ws(':', detail->>'trustAnswer_after', detail->>'defaultCurrency_after', detail->>'dueInDays_after', detail->>'invoicePaymentsGoTo_after') from audit_event where action = 'payment_settings.created' and firm_id = '${B}'`) === "UNANSWERED:CAD:14:OPERATING", raceB.map((r) => r.body));
  ok("L-60 wall pass: firm B's Owner read not saved (firm A's row is not theirs) and set up firm B's own row; firm A's row and audit line are untouched",
    audits(A) === 1 && sql(`select trust_answer || ':' || coalesce(operating_details, '-') from money_payment_settings where firm_id = '${B}'`) === "UNANSWERED:-" && sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`) === "YES");
} finally {
  await app?.close(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
