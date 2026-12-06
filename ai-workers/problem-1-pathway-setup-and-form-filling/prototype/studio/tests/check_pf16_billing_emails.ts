// R1.91-3 (PF-16 part 2; SA-4-53, SA-4-70, SA-4-76, SA-4-91, SA-4-31; SA-05 Appendix B.3; P-916): every plan change and
// every cancel sends our billing email once to SA-4-53's set; a non-Owner is refused and sends nothing; Stripe's portal
// session opens on a test key. A pass and a fail per rule. A scratch database (removed), the Sample firms, PF-4's classes
// in a Nest app, fake plan changes, fake mail, a fake clock, recorded Stripe answers for the portal; a real test-mode
// portal session only when PLATFORM_STRIPE_TEST_SECRET_KEY (sk_test_) is set and Stripe is reachable, else skipped by
// name. No model call (US$0).
//   tsx studio/tests/check_pf16_billing_emails.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeBilling, type BillingSubscription } from "../ports/billing.ts";
import { fakeCaseCount } from "../ports/case-count.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { fakeMail } from "../ports/mail.ts";
import { MessageRefused } from "../ports/messages.ts";
import { fakePlanChange } from "../ports/plan-change.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BREW = "/opt/homebrew/opt/postgresql@18/bin", bin = (n: string) => (existsSync(join(BREW, n)) ? join(BREW, n) : n);
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf16e_${process.pid}`, urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(bin("psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}) => {
  const r = await fetch(`${base}${path}`, { method, headers: { "content-type": "application/json", ...(o.token ? { authorization: `Bearer ${o.token}` } : {}) }, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: Record<string, unknown> = { text }; try { body = JSON.parse(text) as Record<string, unknown>; } catch { /* text */ }
  return { status: r.status, body };
};
const DAY = 86_400_000;
const PRICES = [
  { id: "price_teamMonth", unitAmount: 10_000, interval: "month" as const, currency: "cad" }, { id: "price_teamYear", unitAmount: 100_000, interval: "year" as const, currency: "cad" },
  { id: "price_liteMonth", unitAmount: 5_000, interval: "month" as const, currency: "cad" }, { id: "price_firmMonth", unitAmount: 20_000, interval: "month" as const, currency: "cad" },
];

/** Recorded Stripe answers for the portal hand-off and one subscription read (the shapes Stripe returns, cut to what the
 *  adapter reads). Keeps each request so the check can read what was sent. */
function recordedPortal() {
  const sent: { method: string; path: string; form: URLSearchParams; key: string | null }[] = [];
  let cancelAt: number | null = null;
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new globalThis.URL(String(input)), method = init?.method ?? "GET", form = new URLSearchParams(typeof init?.body === "string" ? init.body : "");
    sent.push({ method, path: url.pathname, form, key: new Headers(init?.headers).get("authorization") });
    const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_rec" } });
    if (method === "GET" && url.pathname === "/v1/billing_portal/configurations") return answer({ object: "list", data: [], has_more: false, url: "/v1/billing_portal/configurations" });
    if (method === "POST" && url.pathname === "/v1/billing_portal/configurations") return answer({ id: "bpc_rec1", object: "billing_portal.configuration", metadata: { pf5: "pf5-portal-v1" } });
    if (method === "POST" && url.pathname === "/v1/billing_portal/sessions") return answer({ id: "bps_rec1", object: "billing_portal.session", livemode: false, url: "https://billing.stripe.com/p/session/test_rec1", configuration: form.get("configuration") });
    if (method === "GET" && url.pathname === "/v1/subscriptions/sub_ca") return answer({ id: "sub_ca", object: "subscription", customer: "cus_ca", status: "active", metadata: {}, trial_end: null, cancel_at_period_end: false, cancel_at: cancelAt, default_payment_method: "pm_1", latest_invoice: null, items: { data: [{ id: "si_ca", current_period_end: 1_900_000_000 }] } });
    return answer({ error: { type: "invalid_request_error", message: `unrecorded ${method} ${url.pathname}` } }, 404);
  }) as typeof fetch;
  return { fetchFn, sent, setCancelAt: (v: number | null) => { cancelAt = v; } };
}

execFileSync(bin("dropdb"), [...PG, "--if-exists", DB]); execFileSync(bin("createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(bin("psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
const realTestKey = process.env.PLATFORM_STRIPE_TEST_SECRET_KEY ?? null;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_STRIPE_TEST_SECRET_KEY"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";   // PF-24w: required (the feature files load the messages pipeline)

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { PlanBookings } = await import("../api/src/platform/entitlements/plan-booking.ts");
const { PlanChanges } = await import("../api/src/platform/billing/plan-change/service.ts");
const { PLAN_CHANGES, PlanChangeController } = await import("../api/src/platform/billing/plan-change/routes.ts");
const { BILLING_PORTS, BillingController, PlatformBillingAccount } = await import("../api/src/platform/billing/routes.ts");
const { BillingEvents } = await import("../api/src/platform/billing/webhook.ts");
const { StripeBilling } = await import("../api/src/platform/billing/stripe.ts");
const { BILLING_EMAILS_CRON, BILLING_EMAILS_QUEUE, BillingEmails, EMAIL_NOT_SENT_ACTION, EMAIL_SENT_ACTION, SEND_WINDOW_DAYS } = await import("../api/src/platform/billing/emails/billing-emails.ts");
const { BILLING_EMAIL, BILLING_EMAIL_VERSION, billingEmailWords } = await import("../api/src/platform/billing/emails/words.ts");
const { CANCEL_SET_ACTION, CANCEL_UNDONE_ACTION } = await import("../api/src/platform/billing/emails/actions.ts");
const walls = await import("../api/src/platform/firm-scope.ts");
const { requestScope } = await import("../api/src/platform/observability/log.ts");
const emailsFeature = (await import("../api/src/features/platform-billing-emails.ts")).default;
const rulesFeature = (await import("../api/src/features/platform-billing-rules.ts")).default;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const fake = new FakeClock(new Date());
const clock = new (class extends PlatformClock { override now() { return fake.now().getTime(); } })();
const local = new LocalIdentity("pf16e-check-signing-key-0123456789abcdef", () => clock.now());
const billing = fakeBilling({ prices: PRICES.map((p) => ({ ...p, active: true })) });
const stripe = fakePlanChange({ prices: PRICES });
const cases = fakeCaseCount();
const bookings = new PlanBookings({ db, now: () => clock.now(), files: { usedBytes: async () => 0 }, cases: () => cases });
let failFor: string | null = null, refuseFor: string | null = null, holdFor: string | null = null;
const mail = fakeMail({ failOn: (m) => failFor !== null && m.to === failFor });
const sender = { async send(m: Parameters<typeof mail.send>[0]) { if (refuseFor !== null && m.to === refuseFor) { const e = new MessageRefused("suppressed (check)" as never); throw e; } const r = await mail.send(m); return holdFor !== null && m.to === holdFor ? { ...r, held: true } : r; } };
const APP = "https://app.example.test";
const emails = new BillingEmails({ db, mail: sender, audit: auditEvent, now: () => fake.now(), appUrl: APP });
const changes = new PlanChanges({ db, billing, plans: stripe, bookings, audit: auditEvent, clock: fake, emails });
const rec = recordedPortal();
const portalBilling = StripeBilling.fromKey("sk_test_recordedOnly000000", rec.fetchFn);

let app: { close(): Promise<void> } | null = null;
try {
  // ---------------------------------------------------------------------------------- the app and the Sample firms
  const ports = { audit: auditEvent, billing: portalBilling, clock: fake, appUrl: APP };
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: MAIL_PORT, useValue: fakeMail() }, { provide: PLAN_CHANGES, useValue: changes }, { provide: BILLING_PORTS, useValue: ports }, PlatformBillingAccount];
  @Module({ controllers: [PlatformIdentityController, PlanChangeController, BillingController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  await seedSampleFirms(db);
  const FIRM = sql(`select id from platform_firm where key = 'sample-firm'`), TEAM = sql(`select plan_id from platform_subscription where firm_id = '${FIRM}' and status <> 'ENDED'`);
  sql(`update platform_plan set code = 'team' where id = '${TEAM}' and code <> 'team'`);
  sql(`update platform_plan set stripe_monthly_price_id = 'price_teamMonth', stripe_yearly_price_id = 'price_teamYear' where id = '${TEAM}'`);
  sql(`update platform_plan set stripe_monthly_price_id = 'price_firmMonth' where code = 'firm'`);
  const TEAM_NAME = sql(`select name from platform_plan where id = '${TEAM}'`), FIRM_NAME = sql(`select name from platform_plan where code = 'firm'`);
  const OWNER_ID = sql(`select s.id from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.role = 'OWNER' and g.ended_at is null where s.firm_id = '${FIRM}' limit 1`);
  const OWNER_ACTOR = sql(`select actor_id from platform_staff where id = '${OWNER_ID}'`);
  const ADMIN_ID = sql(`select s.id from platform_staff s where s.firm_id = '${FIRM}' and s.status = 'ACTIVE' and s.id <> '${OWNER_ID}' and not exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.role = 'OWNER' and g.ended_at is null) limit 1`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FIRM}', '${ADMIN_ID}', 'ADMIN', 'seed:pf16e')`);
  const ADMIN_ACTOR = sql(`select actor_id from platform_staff where id = '${ADMIN_ID}'`);
  sql(`update platform_firm set billing_email = 'accounts@sample-firm.example' where id = '${FIRM}'`);
  const used = Number(sql(`select ((select count(*) from platform_staff where firm_id = '${FIRM}' and status in ('ACTIVE','SUSPENDED')) + (select count(*) from platform_invitation where firm_id = '${FIRM}' and accepted_at is null and revoked_at is null and expires_at > now()))::int`));
  sql(`update platform_plan set seats_limit = ${used + 5} where id = '${TEAM}'`);
  sql(`insert into platform_plan_limit (plan_id, metric, limit_value) values ('${TEAM}', 'ACTIVE_INDIVIDUAL_CASES', 50), ('${TEAM}', 'ACTIVE_CORPORATE_CASES', null), ('${TEAM}', 'STORAGE_MB', 1000) on conflict (plan_id, metric) do update set limit_value = excluded.limit_value`);
  const LITE = sql(`insert into platform_plan (id, code, name, seats_limit, stripe_monthly_price_id) values (gen_random_uuid(), 'pf16e-lite', 'Lite (Sample)', ${used + 2}, 'price_liteMonth') returning id`).split("\n")[0];
  sql(`insert into platform_plan_limit (plan_id, metric, limit_value) values ('${LITE}', 'ACTIVE_INDIVIDUAL_CASES', 5), ('${LITE}', 'ACTIVE_CORPORATE_CASES', 1), ('${LITE}', 'STORAGE_MB', 100)`);
  // A plan too small for the firm's staff (the downgrade check refuses it).
  sql(`insert into platform_plan (id, code, name, seats_limit, stripe_monthly_price_id) values (gen_random_uuid(), 'pf16e-tiny', 'Tiny (Sample)', 1, 'price_liteMonth')`);
  const ownerEmail = sql(`select email from platform_staff where id = '${OWNER_ID}'`), adminEmail = sql(`select email from platform_staff where id = '${ADMIN_ID}'`);
  const others = sql(`select s.email from platform_staff s where s.firm_id = '${FIRM}' and not exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.ended_at is null and g.role in ('OWNER', 'ADMIN'))`).split("\n").filter(Boolean);
  const SET = [ownerEmail, adminEmail, "accounts@sample-firm.example"].sort();
  ok("setup: the firm has an Owner, an Admin, a billing email and staff who are neither", ownerEmail && adminEmail && others.length >= 1, { ownerEmail, adminEmail, others });

  const setSub = async (status: string, periodDays: number, o: { trialEnd?: string | null; priceId?: string; interval?: "month" | "year"; unit?: number } = {}) => {
    await fake.advance({ seconds: 5 });
    sql(`update platform_subscription set status = '${status}', stripe_subscription_id = 'sub_f1', stripe_customer_id = 'cus_f1', current_period_end = now() + interval '${periodDays} days', trial_ends_at = ${o.trialEnd ? `'${o.trialEnd}'` : "null"}, plan_id = '${TEAM}' where firm_id = '${FIRM}' and status <> 'ENDED'`);
    stripe.subs.set("sub_f1", { id: "sub_f1", itemId: "si_f1", priceId: o.priceId ?? "price_teamMonth", interval: o.interval ?? "month", unitAmount: o.unit ?? 10_000, status: status === "TRIAL" ? "trialing" : "active", periodEnd: new Date(clock.now() + periodDays * DAY), trialEnd: o.trialEnd ? new Date(o.trialEnd) : null, scheduleId: null, pendingPriceId: null });
    stripe.renewals.clear();
    sql(`update platform_subscription_change set withdrawn_at = now() where withdrawn_at is null and applied_at is null`);
  };
  const owner = { firmId: FIRM, staffId: OWNER_ID } as never;
  const confirm = async (plan: string, period: "month" | "year" = "month") => walls.withFirm(FIRM, async () => { const p = await changes.preview(owner, { plan, period }); return changes.change(owner, { plan, period, prorationDate: p.prorationDate, kind: p.kind as never, amountDueNowCents: p.amountDueNowCents }); });
  const signIn = async (actorId: string) => (await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId, secondStep: true } })).body.token as string;
  const firmMail = () => mail.sent.filter((m) => "firmId" in m && m.firmId === FIRM.toLowerCase());
  const since = (n: number) => firmMail().slice(n);
  const sentLines = (firm = FIRM) => Number(sql(`select count(*) from audit_event where firm_id = '${firm}' and action = '${EMAIL_SENT_ACTION}'`));
  const toOf = (list: { to: string }[]) => list.map((m) => m.to).sort();

  // ---------------------------------------------------------------------------------- the feature and the job
  {
    const p = (emailsFeature.providers ?? []) as { provide?: unknown; inject?: unknown[] }[];
    const r = (rulesFeature.providers ?? []) as { provide?: unknown; inject?: unknown[] }[];
    ok("feature pass: platform-billing-emails.ts registers BillingEmails (billing ports, messages mail, PF-14's runner) and no route; PlanChanges is given it", p.length === 1 && p[0].provide === BillingEmails && (p[0].inject?.length ?? 0) === 4 && !("controllers" in emailsFeature)
      && (r[0].inject?.at(-1) as { token?: unknown; optional?: unknown } | undefined)?.token === BillingEmails && (r[0].inject?.at(-1) as { optional?: unknown }).optional === true, { n: p.length });
    const jc = new FakeClock("2026-12-05T05:00:00Z"), jobs = fakeJobs(jc);
    await new BillingEmails({ db, mail: sender, audit: auditEvent, now: () => jc.now(), appUrl: APP }).register(jobs);
    await jc.set("2026-12-05T05:06:00Z");
    ok("job pass: the sweep is on PF-14's runner every 5 minutes", BILLING_EMAILS_CRON === "*/5 * * * *" && jobs.jobs.filter((j) => j.name === BILLING_EMAILS_QUEUE).length >= 1, jobs.jobs.length);
    const { BILLING_EMAILS_SWEEP } = await import("../api/src/platform/billing/emails/billing-emails.bypass.ts");
    const real = await walls.asBypass(BILLING_EMAILS_SWEEP, async () => 1).then((v) => v === 1, () => false);
    const lookAlike = await walls.asBypass({ ...BILLING_EMAILS_SWEEP } as never, async () => 1).then(() => false, () => true);
    ok("job pass/fail: the sweep crosses only as its declared use job:platform.billing.emails (the declared value runs; a look-alike copy is refused)", BILLING_EMAILS_SWEEP.name === `job:${BILLING_EMAILS_QUEUE}` && real && lookAlike, { real, lookAlike });
  }

  // ---------------------------------------------------------------- a non-Owner is refused and sends nothing
  await setSub("ACTIVE", 15);
  const tO = await signIn(OWNER_ACTOR), tA = await signIn(ADMIN_ACTOR);
  const n0 = firmMail().length, l0 = sentLines();
  const admChange = await call(base, "POST", "/api/platform/billing/change-plan", { token: tA, body: { plan: "firm", period: "month", prorationDate: fake.now().toISOString(), kind: "now", amountDueNowCents: 0 } });
  const admPortal = await call(base, "POST", "/api/platform/billing/portal", { token: tA });
  await walls.withFirm(FIRM, () => emails.sendFor(FIRM)); await emails.sweep();
  ok("R1.91-3 fail (non-Owner): an Admin's plan change → 403 and the portal (which can cancel) → 403; no billing email, no line", admChange.status === 403 && admPortal.status === 403 && firmMail().length === n0 && sentLines() === l0, { admChange: admChange.status, admPortal: admPortal.status, n: firmMail().length - n0 });

  // ------------------------------------------------------------------- a raise, by the Owner on the routes
  {
    const n = firmMail().length;
    const pv = await call(base, "POST", "/api/platform/billing/change-plan/preview", { token: tO, body: { plan: "firm", period: "month" } });
    const ch = await call(base, "POST", "/api/platform/billing/change-plan", { token: tO, body: { plan: "firm", period: "month", prorationDate: pv.body.prorationDate, kind: pv.body.kind, amountDueNowCents: pv.body.amountDueNowCents } });
    const got = since(n);
    ok("R1.91-3 pass (plan change confirmation, SA-4-70): the Owner's raise → one email to the Owner, the Admin and the billing email, at once (no sweep)", ch.status === 200 && got.length === 3 && JSON.stringify(toOf(got)) === JSON.stringify(SET) && got.every((m) => m.templateKey === BILLING_EMAIL.PLAN_CHANGED), { ch, to: toOf(got), SET });
    ok("R1.91-3 pass (words): it names the old and new plan, the prorated amount charged and the billing page; the billing period only when it changed (here it did not)", got.every((m) => m.text.includes(`from ${TEAM_NAME} to ${FIRM_NAME}`) && !/billed (monthly|yearly)/.test(m.text) && /CAD\s?50\.00 was charged now/.test(m.text) && m.text.includes(`${APP}/settings/billing`)) && got[0].subject.includes(FIRM_NAME), got[0]?.text);
    ok("R1.91-3 fail (SA-4-53): no staff member who is neither Owner nor Admin gets it", !got.some((m) => others.includes(m.to)), toOf(got));
    const l1 = sentLines(); await emails.sweep(); await walls.withFirm(FIRM, () => emails.sendFor(FIRM));
    ok("R1.91-3 fail (once): the sweep and a second send after it send nothing more; one email_sent line, its version and template recorded", firmMail().length === n + 3 && sentLines() === l1 && Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_SENT_ACTION}' and detail->>'email' = '${BILLING_EMAIL.PLAN_CHANGED}' and (detail->>'version')::int = ${BILLING_EMAIL_VERSION}`)) === 1, { sent: firmMail().length - n, l1 });
  }

  // ------------------------------------------- the after-change send and the sweep at once (review Nit 3)
  {
    await setSub("ACTIVE", 15); const n = firmMail().length, l = sentLines();
    const quiet = new PlanChanges({ db, billing, plans: stripe, bookings, audit: auditEvent, clock: fake });   // the line waits for the race below
    await walls.withFirm(FIRM, async () => { const p = await quiet.preview(owner, { plan: "firm", period: "month" }); return quiet.change(owner, { plan: "firm", period: "month", prorationDate: p.prorationDate, kind: p.kind as never, amountDueNowCents: p.amountDueNowCents }); });
    await Promise.all([walls.withFirm(FIRM, () => emails.sendFor(FIRM)), emails.sweep(), walls.withFirm(FIRM, () => emails.sendFor(FIRM)), emails.sweep()]);
    ok("R1.91-3 fail (once, at once): two sends and two sweeps racing on one change send one email to each and write one email_sent line", since(n).length === 3 && sentLines() === l + 1, { sent: since(n).length, lines: sentLines() - l });
  }

  // --------------------------------------------------------------------------------- monthly → yearly (now)
  {
    await setSub("ACTIVE", 15); const n = firmMail().length;
    const r = await confirm("team", "year"), got = since(n);
    ok("R1.91-3 pass (yearly): monthly → yearly on the same plan → one plan change confirmation each, billed yearly", r.kind === "now" && got.length === 3 && got.every((m) => m.templateKey === BILLING_EMAIL.PLAN_CHANGED && /billed yearly/.test(m.text)), { r, got: got.map((m) => m.text) });
    // Review Important 1: a period change starts a new period today; the charge is never called "the rest of the current billing period".
    ok("R1.91-3 pass/fail (yearly, money words): the amount charged is named as a new yearly period starting today after a credit, never as the rest of the current period", r.chargedCents > 0 && got.every((m) => /A new yearly billing period starts today: CAD\s?[\d,.]+ was charged now, after a credit/.test(m.text) && !/rest of the current billing period/.test(m.text)), { r, text: got[0]?.text });
  }

  // --------------------------------------------------------------------------------- a trial switch (free)
  {
    await setSub("TRIAL", 10, { trialEnd: new Date(clock.now() + 10 * DAY).toISOString() }); const n = firmMail().length;
    const r = await confirm("firm"), got = since(n);
    ok("R1.91-3 pass (trial): a trial switch → one plan change confirmation each, with no amount charged", r.kind === "trial" && got.length === 3 && got.every((m) => m.templateKey === BILLING_EMAIL.PLAN_CHANGED && !/charged/.test(m.text)), { r, got: got.map((m) => m.text) });
  }

  // ------------------------- R1.91-5 (j_91 W9 on main, run 47614267808): the at-once send inside the Owner's request
  // The routes above run with no request scope (this test app has no hook.ts middleware), so AuditPort's request rule
  // (audit-event.ts: in a signed-in request a line names that request's own actor) never applied here; on the running app
  // it refused the email_sent line and only the sweep wrote it, minutes later. Here the request scope hook.ts sets.
  {
    const ownerWord = `staff:${OWNER_ID}`;
    const asOwnersRequest = <T>(fn: () => Promise<T>) => requestScope.run({ correlationId: "pf16e-r191-5", firmId: () => FIRM, audit: () => ({ actor: ownerWord, actorType: "FIRM_STAFF" as const }) }, () => walls.withFirm(FIRM, fn));
    // Fail: the cause, kept as a check: the system's own word in the Owner's request is refused by AuditPort.
    const refused = await asOwnersRequest(() => db.$transaction((tx) => auditEvent.record(tx, { firmId: FIRM, actor: "system:platform.billing.emails", action: EMAIL_SENT_ACTION, entity: "platform_subscription", entityKey: "billing-email:pf16e-r191-5-probe",
      summary: "probe (never written)", detail: {}, before: null, after: null }))).then(() => "written", (e: Error) => e.message);
    ok("R1.91-5 fail (the cause of j_91 W9): in a signed-in request AuditPort refuses a line whose actor is the system's word, not the request's own", /this request is staff:/.test(refused) && sentLines() === Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_SENT_ACTION}' and entity_key <> 'billing-email:pf16e-r191-5-probe'`)), refused);
    // Pass: a trial switch confirmed in the Owner's request records its email_sent line at once, naming the Owner.
    await setSub("TRIAL", 10, { trialEnd: new Date(clock.now() + 10 * DAY).toISOString() }); const n = firmMail().length, l = sentLines();
    const r = await asOwnersRequest(async () => { const pv = await changes.preview(owner, { plan: "firm", period: "month" }); return changes.change(owner, { plan: "firm", period: "month", prorationDate: pv.prorationDate, kind: pv.kind as never, amountDueNowCents: pv.amountDueNowCents }); });
    const line = sql(`select actor || '|' || (detail->>'source') from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_SENT_ACTION}' order by at desc, seq desc nulls first limit 1`);
    ok("R1.91-5 pass (j_91 W9): a trial switch in the Owner's signed-in request → its email to each, and its one email_sent line at once (no sweep), naming the Owner's request", r.kind === "trial" && since(n).length === 3 && sentLines() === l + 1 && line === `${ownerWord}|plan.change.applied`, { r, sent: since(n).length, lines: sentLines() - l, line });
    await emails.sweep(); await asOwnersRequest(() => emails.sendFor(FIRM));
    ok("R1.91-5 fail (once): the sweep and a second send in a request after it send nothing more and write no second line", since(n).length === 3 && sentLines() === l + 1, { sent: since(n).length, lines: sentLines() - l });
    // Fail (review Nit 1, break m1): a line the Owner did not write (here another staff member's change, as a webhook's
    // cancel would be) is not sent or closed by the Owner's request: it waits for the sweep, which names the system.
    {
      await setSub("TRIAL", 10, { trialEnd: new Date(clock.now() + 10 * DAY).toISOString() });
      const quietOther = new PlanChanges({ db, billing, plans: stripe, bookings, audit: auditEvent, clock: fake });
      const other = { firmId: FIRM, staffId: ADMIN_ID } as never;
      await walls.withFirm(FIRM, async () => { const pv = await quietOther.preview(other, { plan: "firm", period: "month" }).catch(() => null); if (pv) await quietOther.change(other, { plan: "firm", period: "month", prorationDate: pv.prorationDate, kind: pv.kind as never, amountDueNowCents: pv.amountDueNowCents }).catch(() => null); });
      const src = sql(`select id from audit_event where firm_id = '${FIRM}' and actor = 'staff:${ADMIN_ID}' and action in ('plan.change.applied', 'platform.plan.changed') order by at desc, seq desc nulls first limit 1`);
      const n2 = firmMail().length;
      await asOwnersRequest(() => emails.sendFor(FIRM));
      const afterOwner = sql(`select count(*) from audit_event where firm_id = '${FIRM}' and entity_key = 'billing-email:${src}'`);
      await emails.sweep();
      const afterSweep = sql(`select actor from audit_event where firm_id = '${FIRM}' and entity_key = 'billing-email:${src}'`);
      ok("R1.91-5 fail (another person's line): the Owner's request leaves a line it did not write (no email, no line); the sweep sends it, in the system's word", !!src && afterOwner === "0" && since(n2).length === 3 && afterSweep === "system:platform.billing.emails", { src: !!src, afterOwner, sent: since(n2).length, afterSweep });
    }
    // The sweep (a job, no request) still writes the system's word: a line from the quiet change below.
    await setSub("TRIAL", 10, { trialEnd: new Date(clock.now() + 10 * DAY).toISOString() });
    const quiet = new PlanChanges({ db, billing, plans: stripe, bookings, audit: auditEvent, clock: fake });
    await walls.withFirm(FIRM, async () => { const pv = await quiet.preview(owner, { plan: "firm", period: "month" }); return quiet.change(owner, { plan: "firm", period: "month", prorationDate: pv.prorationDate, kind: pv.kind as never, amountDueNowCents: pv.amountDueNowCents }); });
    await emails.sweep();
    const swept = sql(`select actor from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_SENT_ACTION}' order by at desc, seq desc nulls first limit 1`);
    ok("R1.91-5 pass (the sweep's word): a line the sweep sends, outside any request, is still recorded as system:platform.billing.emails", swept === "system:platform.billing.emails", swept);
  }

  // ------------------------------------------------------------------------------ a lower plan booked (SA-4-76)
  {
    await setSub("ACTIVE", 15); const n = firmMail().length;
    const r = await confirm("pf16e-lite"), got = since(n);
    const end = sql(`select to_char(current_period_end at time zone 'America/Toronto', 'FMDD Mon YYYY') from platform_subscription where firm_id = '${FIRM}' and status <> 'ENDED'`);
    ok("R1.91-3 pass (lower plan booked): a lower move → one email each naming the new plan and its date (must-keep newPlan, effectiveDate)", r.kind === "renewal" && got.length === 3 && got.every((m) => m.templateKey === BILLING_EMAIL.LOWER_BOOKED && m.text.includes("Lite (Sample)")) && got[0].subject.includes("Lite (Sample)"), { r, end, subject: got[0]?.subject });
    ok("R1.91-3 pass (featuresLost): it lists what the lower plan gives less of (seats, individual and corporate cases, storage) and says no refund", got.every((m) => /staff seats/.test(m.text) && /5 active individual cases \(now 50\)/.test(m.text) && /1 active corporate cases \(now unlimited\)/.test(m.text) && /100 MB of storage \(now 1000\)/.test(m.text) && /no refund/.test(m.text)), got[0]?.text);
    // Withdrawn: no email (no B.3 email names it); a refused lower move: nothing booked, no email.
    const n2 = firmMail().length;
    await walls.withFirm(FIRM, () => changes.withdraw(owner)); await emails.sweep();
    const refused = await confirm("pf16e-tiny").then(() => null, (e: { getStatus?: () => number }) => e.getStatus?.());
    await emails.sweep();
    ok("R1.91-3 fail (lower plan): withdrawing the booking sends none, and a lower move the downgrade check refuses (409) books and sends nothing", refused === 409 && firmMail().length === n2, { refused, n: firmMail().length - n2 });
  }

  // ---------------------------------------------------------------------------- yearly → monthly (SA-4-91)
  {
    await setSub("ACTIVE", 200, { priceId: "price_teamYear", interval: "year", unit: 100_000 }); const n = firmMail().length;
    const r = await confirm("team", "month"), got = since(n);
    ok("R1.91-3 pass (yearly to monthly notice): yearly → monthly is booked for the anniversary → one notice each with the date and no refund", r.kind === "renewal" && got.length === 3 && got.every((m) => m.templateKey === BILLING_EMAIL.YEARLY_TO_MONTHLY && /from yearly to monthly billing on \d{1,2} \w{3} \d{4}/.test(m.text) && /no refund/.test(m.text)), { r, got: got.map((m) => m.text) });
  }

  // ------------------------------------------------- yearly → monthly on another plan (break M2, SA-4-91)
  {
    await setSub("ACTIVE", 200, { priceId: "price_teamYear", interval: "year", unit: 100_000 }); const n = firmMail().length;
    const r = await confirm("pf16e-lite", "month"), got = since(n);
    const lower = got.filter((m) => m.templateKey === BILLING_EMAIL.LOWER_BOOKED), notice = got.filter((m) => m.templateKey === BILLING_EMAIL.YEARLY_TO_MONTHLY);
    ok("R1.91-3 pass (break M2): yearly Team → monthly Lite sends the lower plan booked email and the yearly to monthly notice, each once to each, the notice naming Lite", r.kind === "renewal" && lower.length === 3 && notice.length === 3 && notice.every((m) => /from then it is Lite \(Sample\), billed monthly/.test(m.text)), { r, keys: got.map((m) => m.templateKey) });
    // Break m2: a send fails for the Admin, the Owner withdraws, the retry sends nothing more and closes both lines unsent.
    await setSub("ACTIVE", 200, { priceId: "price_teamYear", interval: "year", unit: 100_000 });
    failFor = adminEmail; const n2 = firmMail().length;
    await confirm("pf16e-lite", "month"); failFor = null;
    const firstTry = since(n2).length;
    await walls.withFirm(FIRM, () => changes.withdraw(owner)); await emails.sweep();
    const closed = Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_NOT_SENT_ACTION}' and detail->>'reason' = 'the booked move was withdrawn'`));
    ok("R1.91-3 fail (break m2): after the Owner withdraws, the retry sends the Admin no \"booked\" email; both lines are closed unsent", firstTry === 4 && since(n2).length === 4 && !since(n2).some((m) => m.to === adminEmail) && closed === 2, { firstTry, after: since(n2).length, closed });
    await emails.sweep();
    ok("R1.91-3 fail (closed once): a closed line is never tried again", since(n2).length === 4 && Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_NOT_SENT_ACTION}'`)) === 2);
  }

  // -------------------------------------------------------------- the cancel, from Stripe's portal (SA-4-31)
  {
    await setSub("ACTIVE", 15); await walls.withFirm(FIRM, () => changes.withdraw(owner)).catch(() => undefined);
    const hooks = new BillingEvents(db, { audit: auditEvent, billing, clock: fake, appUrl: APP });
    const SUB = sql(`select id from platform_subscription where firm_id = '${FIRM}' and status <> 'ENDED'`);
    const END = new Date(clock.now() + 15 * DAY);
    const snap = (cancel: boolean): BillingSubscription => ({ id: "sub_f1", customerId: "cus_f1", firmId: null, status: "active", trialEnd: null, periodEnd: END, cancelAtPeriodEnd: cancel, hasCard: true, latestInvoice: { id: "in_f1", status: "paid", taxNeedsAddress: false } });
    const cancelLines = () => sql(`select coalesce(string_agg(action, ',' order by at), '') from audit_event where firm_id = '${FIRM}' and action in ('${CANCEL_SET_ACTION}', '${CANCEL_UNDONE_ACTION}')`);
    const n = firmMail().length;
    billing.subs.set("sub_f1", snap(false)); await hooks.refresh(SUB, FIRM, "sub_f1"); await emails.sweep();
    ok("R1.91-3 fail (cancel): a subscription update with no cancel leaves no cancel line and sends nothing", cancelLines() === "" && firmMail().length === n, { lines: cancelLines() });
    billing.subs.set("sub_f1", snap(true)); await hooks.refresh(SUB, FIRM, "sub_f1");
    const r = await emails.sweep(), got = since(n);
    ok("R1.91-3 pass (cancellation confirmation): a cancel set in the portal → one line and, by the sweep, one email each with the date use ends and no refund", cancelLines() === CANCEL_SET_ACTION && r.emailed === 1 && got.length === 3 && JSON.stringify(toOf(got)) === JSON.stringify(SET) && got.every((m) => m.templateKey === BILLING_EMAIL.CANCEL_CONFIRMED && /keeps full use until \d{1,2} \w{3} \d{4}/.test(m.text) && /no refund/.test(m.text) && /Manage plan and billing/.test(m.text)), { r, lines: cancelLines(), got: got.map((m) => m.text) });
    await hooks.refresh(SUB, FIRM, "sub_f1"); await hooks.refresh(SUB, FIRM, "sub_f1"); await emails.sweep();
    ok("R1.91-3 fail (once): Stripe's same state read again (a repeated or late event) adds no line and no email", cancelLines() === CANCEL_SET_ACTION && firmMail().length === n + 3, { lines: cancelLines(), n: firmMail().length - n });
    billing.subs.set("sub_f1", snap(false)); await hooks.refresh(SUB, FIRM, "sub_f1"); await emails.sweep();
    ok("R1.91-3 pass/fail (undo): undoing the cancel leaves one undo line and sends no email", cancelLines() === `${CANCEL_SET_ACTION},${CANCEL_UNDONE_ACTION}` && firmMail().length === n + 3, cancelLines());
    billing.subs.set("sub_f1", snap(true)); await hooks.refresh(SUB, FIRM, "sub_f1"); await emails.sweep();
    ok("R1.91-3 pass (a new cancel): cancelling again is a new cancel → one more email each", cancelLines() === `${CANCEL_SET_ACTION},${CANCEL_UNDONE_ACTION},${CANCEL_SET_ACTION}` && firmMail().length === n + 6, { lines: cancelLines(), n: firmMail().length - n });
    // Break M1: set then undone before the sweep → no "cancelled" email; the line closes unsent.
    billing.subs.set("sub_f1", snap(false)); await hooks.refresh(SUB, FIRM, "sub_f1"); await emails.sweep();
    const n2 = firmMail().length;
    billing.subs.set("sub_f1", snap(true)); await hooks.refresh(SUB, FIRM, "sub_f1");
    billing.subs.set("sub_f1", snap(false)); await hooks.refresh(SUB, FIRM, "sub_f1");
    await emails.sweep();
    const notSent = Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_NOT_SENT_ACTION}' and detail->>'reason' like 'the cancel was undone%'`));
    ok("R1.91-3 fail (break M1): a cancel undone before the sweep sends no cancellation email; its line is closed unsent", firmMail().length === n2 && notSent === 1, { n: firmMail().length - n2, notSent });
    // Break m1: set, undone, set again before one sweep → one email each (the newest cancel only).
    billing.subs.set("sub_f1", snap(true)); await hooks.refresh(SUB, FIRM, "sub_f1");
    billing.subs.set("sub_f1", snap(false)); await hooks.refresh(SUB, FIRM, "sub_f1");
    billing.subs.set("sub_f1", snap(true)); await hooks.refresh(SUB, FIRM, "sub_f1");
    await emails.sweep();
    ok("R1.91-3 pass/fail (break m1): set, undone and set again before one sweep → one cancellation email each, not two", since(n2).length === 3 && since(n2).every((m) => m.templateKey === BILLING_EMAIL.CANCEL_CONFIRMED), since(n2).length);
    ok("R1.91-3 pass (m5 words): the emails say the firm's Owner withdraws or undoes (an Admin cannot)", since(n2).every((m) => /Your firm's Owner can undo the cancel/.test(m.text)));
    billing.subs.set("sub_f1", snap(false)); await hooks.refresh(SUB, FIRM, "sub_f1");
    // PR comment (Copilot): a cancel emailed only after the subscription ended (a retry past the period end) still names its plan.
    const n3 = firmMail().length;
    billing.subs.set("sub_f1", snap(true)); await hooks.refresh(SUB, FIRM, "sub_f1");
    sql(`update platform_subscription set status = 'ENDED' where id = '${SUB}'`);
    await emails.sweep();
    sql(`update platform_subscription set status = 'ACTIVE' where id = '${SUB}'`);
    ok("R1.91-3 pass (a cancel sent after the end): the email names the cancelled plan, not \"your plan\"", since(n3).length === 3 && since(n3).every((m) => m.text.includes(`subscription to ${TEAM_NAME} is cancelled`)), since(n3).map((m) => m.text.slice(0, 120)));
    billing.subs.set("sub_f1", snap(false)); await hooks.refresh(SUB, FIRM, "sub_f1");
  }

  // ----------------------------------------------------------------- a failed send, a refused address, the window
  {
    await setSub("ACTIVE", 15); const n = firmMail().length, l = sentLines();
    failFor = adminEmail;
    await confirm("team", "year");
    const first = since(n);
    ok("R1.91-3 fail (a send fails): the others are sent, the change stands, and no email_sent line is written", first.length === 2 && !first.some((m) => m.to === adminEmail) && sentLines() === l && sql(`select p.code from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = '${FIRM}' and s.status <> 'ENDED'`) === "team", { to: toOf(first) });
    failFor = null; await emails.sweep();
    const all = since(n);
    ok("R1.91-3 pass (retry): the next sweep sends only to the one missing, then records it once", all.length === 3 && all.filter((m) => m.to === ownerEmail).length === 1 && sentLines() === l + 1, toOf(all));
    await setSub("ACTIVE", 15); const n2 = firmMail().length;
    refuseFor = "accounts@sample-firm.example";
    await confirm("team", "year"); refuseFor = null;
    const refusedLine = sql(`select detail->>'refused' from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_SENT_ACTION}' order by at desc limit 1`);
    ok("R1.91-3 pass (a refused address): a suppressed address is final for it, never holds back the others; the line counts it", since(n2).length === 2 && refusedLine === "1", { n: since(n2).length, refusedLine });
    // PR comment (Copilot): an email the firm's daily cap holds (queued for the next day) is never counted as sent.
    await setSub("ACTIVE", 15); holdFor = "accounts@sample-firm.example";
    await confirm("team", "year"); holdFor = null;
    const heldLine = sql(`select (detail->>'held') || '|' || (detail->>'refused') || '|' || summary from audit_event where firm_id = '${FIRM}' and action = '${EMAIL_SENT_ACTION}' order by at desc limit 1`);
    ok("R1.91-3 fail (a held email): an email held by the firm's daily limit is recorded as held and queued, never as sent", heldLine.startsWith("1|0|") && /sent to 2 recipient\(s\); 1 held by the firm's daily email limit/.test(heldLine), heldLine);
    // The window: a line older than SEND_WINDOW_DAYS is not sent late.
    await setSub("ACTIVE", 15);
    const late = new BillingEmails({ db, mail: sender, audit: auditEvent, now: () => new Date(fake.now().getTime() + (SEND_WINDOW_DAYS + 1) * DAY), appUrl: APP });
    const quiet = new PlanChanges({ db, billing, plans: stripe, bookings, audit: auditEvent, clock: fake });   // no emails wired: the line waits
    await walls.withFirm(FIRM, async () => { const p = await quiet.preview(owner, { plan: "team", period: "year" }); return quiet.change(owner, { plan: "team", period: "year", prorationDate: p.prorationDate, kind: p.kind as never, amountDueNowCents: p.amountDueNowCents }); });
    const n3 = firmMail().length, lateRun = await late.sweep();
    ok(`R1.91-3 fail (window): a change not emailed within ${SEND_WINDOW_DAYS} days is not sent late`, lateRun.emailed === 0 && firmMail().length === n3, lateRun);
    const onTime = await emails.sweep();
    ok("R1.91-3 pass (window): within the window the sweep sends it", onTime.emailed === 1 && firmMail().length === n3 + 3, onTime);
  }

  // ---------------------------------------------------------- another firm's change never reaches this firm
  {
    const SOLO = sql(`select id from platform_firm where key = 'sample-solo'`), n = mail.sent.length;
    await walls.withFirm(SOLO, () => emails.sendFor(SOLO));
    // PR comment (Copilot): the renewal's own apply (actor system) sends no email, so the sweep never picks its firm (no bypass line every 5 minutes).
    await walls.withFirm(SOLO, () => db.$transaction((tx) => auditEvent.record(tx, { firmId: SOLO, actor: "system:platform.entitlements", action: "plan.change.applied", entity: "platform_subscription", entityKey: SOLO, summary: "Sample renewal apply (check).", detail: { fromPlan: "firm", toPlan: "team" } })));
    const crossings = () => Number(sql(`select count(*) from audit_event where firm_id = '${SOLO}' and action = 'platform.bypass' and detail->>'use' = 'job:platform.billing.emails'`));
    const c0 = crossings(); await emails.sweep(); await emails.sweep();
    ok("R1.91-3 fail (sweep): a renewal's own apply (actor system) never makes the sweep cross into its firm", crossings() === c0 && mail.sent.length === n, { crossings: crossings() - c0 });
    ok("R1.91-3 fail (walls): sending for another firm sends none of this firm's changes", mail.sent.length === n && !mail.sent.some((m) => "firmId" in m && m.firmId === SOLO.toLowerCase()), mail.sent.length - n);
  }

  // ----------------------------------------------------------------------------------------- the words
  {
    const f = { firmName: "Firm A", plan: "Lite (Sample)", fromPlan: "Team", period: "month" as const, effectiveDate: "1 Jan 2027", chargedCents: 1234, currency: "CAD", featuresLost: ["3 staff seats (now 8)"] };
    const all = Object.values(BILLING_EMAIL).map((k) => billingEmailWords(k, f, `${APP}/settings/billing`));
    ok("R1.91-3 pass (fixed templates): four B.3 emails, English, each naming the billing page; version 1", all.length === 4 && BILLING_EMAIL_VERSION === 1 && all.every((w) => w.text.includes(`${APP}/settings/billing`) && w.subject.length <= 200));
    ok("R1.91-3 fail (SA-4-49): no email promises a refund (only \"no refund\")", all.every((w) => !/refund(?!\sfor)/i.test(w.text.replace(/no refund/gi, ""))), all.map((w) => w.text));
  }

  // --------------------------------------------- Stripe's billing portal from Plan and billing (test mode)
  {
    await setSub("ACTIVE", 15);
    const before = rec.sent.length;
    const p = await call(base, "POST", "/api/platform/billing/portal", { token: tO });
    const reqs = rec.sent.slice(before), conf = reqs.find((r) => r.method === "POST" && r.path === "/v1/billing_portal/configurations"), sess = reqs.find((r) => r.path === "/v1/billing_portal/sessions");
    ok("R1.91-3 pass (portal, recorded test-mode answers): the Owner's Open portal → 200 with Stripe's hosted session (billing.stripe.com) for the firm's customer, returning to Plan and billing, on a test key", p.status === 200 && /^https:\/\/billing\.stripe\.com\//.test(String(p.body.url)) && sess?.form.get("customer") === "cus_f1" && sess?.form.get("return_url") === `${APP}/settings/billing` && sess?.form.get("configuration") === "bpc_rec1" && /^Bearer sk_test_/.test(sess?.key ?? ""), { p, sess: sess?.form.toString() });
    ok("R1.91-3 pass (portal configuration, P-916): card, invoices and cancel at the period's end on; plan switching off (plan changes are ours)", conf?.form.get("features[payment_method_update][enabled]") === "true" && conf?.form.get("features[invoice_history][enabled]") === "true" && conf?.form.get("features[subscription_cancel][enabled]") === "true" && conf?.form.get("features[subscription_cancel][mode]") === "at_period_end" && conf?.form.get("features[subscription_update][enabled]") === "false", conf?.form.toString());
    // The adapter reads a cancel set by date (cancel_at) as a cancel too.
    const noCancel = (await portalBilling.subscription("sub_ca")).cancelAtPeriodEnd; rec.setCancelAt(1_900_000_000);
    const byDate = (await portalBilling.subscription("sub_ca")).cancelAtPeriodEnd;
    ok("R1.91-3 pass/fail (adapter): cancel_at_period_end false and no cancel_at → no cancel; a cancel_at date → a cancel", noCancel === false && byDate === true, { noCancel, byDate });
    if (realTestKey && /^sk_test_[A-Za-z0-9]+$/.test(realTestKey)) {
      const real = await StripeBilling.fromKey(realTestKey).ensureCustomer({ firmId: FIRM, email: "r191-3@example.test", name: "R1.91-3 check (Sample)" } as never).then((c) => StripeBilling.fromKey(realTestKey).portal({ customerId: c.customerId, returnUrl: `${APP}/settings/billing` }), (e: unknown) => ({ error: String(e) }));
      ok("R1.91-3 pass (portal, Stripe test mode): a real portal session opens on the test key", "url" in real && /^https:\/\/billing\.stripe\.com\//.test(real.url), real);
    } else if (realTestKey) {
      ok("R1.91-3 fail (no live key): a key that is not sk_test_ is never used", false, "PLATFORM_STRIPE_TEST_SECRET_KEY is not a test key");
    } else console.log("SKIP  R1.91-3 portal on Stripe test mode itself: PLATFORM_STRIPE_TEST_SECRET_KEY not set here (the keyed j_91 run, R1.91-4, proves it)");
  }
} catch (e) {
  fail++; console.log(`FAIL  the check stopped: ${e instanceof Error ? e.stack : String(e)}`);
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect();
  if (!process.env.KEEP_DB) try { execFileSync(bin("dropdb"), [...PG, "--if-exists", "--force", DB]); }   // break m7: --force, a pool may still hold a connection
   catch { /* the database is left for a look */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
