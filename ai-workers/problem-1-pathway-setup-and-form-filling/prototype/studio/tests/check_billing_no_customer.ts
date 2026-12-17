// BILLING-NO-CUSTOMER (R1.1; founder 17 Dec via desk 3): on staging an Active firm with no Stripe customer pressed "Manage
// plan and billing" / "Update card" and read "Your free trial has not started yet. Sign in again to finish starting it.",
// which is untrue (signing in never makes the customer). Done when:
//   1. Stripe set up (the fake BillingPort; a test key's place): opening billing makes the customer through the call
//      sign-up makes (ensureCustomer), linked once with one audit line; card and portal then open; a double press and
//      two tabs at once link one customer; a Stripe failure answers "try again" (503) and links nothing, and the page
//      still opens.
//   2. Stripe not set up (a server without its key, or the local stand-in): card and portal answer the plain truth
//      ("Card payments are not set up for this firm yet. Your plan stays active."), the page's read says no button to
//      Stripe, and nothing is linked.
//   3. No NO_BILLING_ACCOUNT caller says "Sign in again" or "trial has not started" (the change-plan route too), and the
//      billing page hides its Stripe buttons where the read says card payments are off.
// A pass and a fail per rule. A scratch database (removed), the Sample firms, fakes only: no Stripe call, no model (US$0).
//   tsx studio/tests/check_billing_no_customer.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fakeBilling } from "../ports/billing.ts";
import { fakeCaseCount } from "../ports/case-count.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakePlanChange } from "../ports/plan-change.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BREW = "/opt/homebrew/opt/postgresql@18/bin", bin = (n: string) => (existsSync(join(BREW, n)) ? join(BREW, n) : n);
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_bnc_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(bin("psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const problemOf = async (f: () => Promise<unknown>) => { try { await f(); return null; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => unknown }; return x.getStatus ? { status: x.getStatus(), body: x.getResponse?.() as Record<string, unknown> } : { status: 0, body: { error: String(e) } }; } };
const UNTRUE = /sign in again|trial has not started|start your trial first/i;
const OLD_WORDS = /Sign in again to finish starting it|Your free trial has not started yet|"Start your trial first"/;   // the untrue answer, as main had it
const TRUTH = "Card payments are not set up for this firm yet. Your plan stays active.";

execFileSync(bin("dropdb"), [...PG, "--if-exists", DB]); execFileSync(bin("createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(bin("psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_SAMPLE_SEED", "PLATFORM_STRIPE_SECRET_KEY", "PLATFORM_STRIPE_TEST_SECRET_KEY"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { BillingAccount } = await import("../api/src/platform/billing/account.ts");
const { PlanChanges } = await import("../api/src/platform/billing/plan-change/service.ts");
const { PlanBookings } = await import("../api/src/platform/entitlements/plan-booking.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
const clock = new FakeClock(new Date());
try {
  await seedSampleFirms(db);
  const FIRM = sql(`select id from platform_firm where key = 'sample-firm'`);
  // The staging firm's state: Active, plan Active, no Stripe customer and no Stripe subscription.
  sql(`update platform_subscription set status = 'ACTIVE', stripe_customer_id = null, stripe_subscription_id = null where firm_id = '${FIRM}' and status <> 'ENDED'`);
  const SUB = sql(`select id from platform_subscription where firm_id = '${FIRM}' and status <> 'ENDED'`);
  ok("setup: the Sample firm's plan is Active with no Stripe customer", sql(`select status || ':' || coalesce(stripe_customer_id, '-') from platform_subscription where id = '${SUB}'`) === "ACTIVE:-");
  const owner = { staffId: sql(`select s.id from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.role = 'OWNER' and g.ended_at is null where s.firm_id = '${FIRM}' limit 1`), firmId: FIRM, firmKey: "sample-firm", roles: ["OWNER"], keys: [], duties: [], authTime: 0, via: "local" as const };
  const customerOf = () => sql(`select coalesce(stripe_customer_id, '') from platform_subscription where id = '${SUB}'`);
  const linkLines = () => Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = 'platform.subscription.customer_linked'`));
  const base = { audit: auditEvent, clock, appUrl: "https://app.example.test" };

  // ------------------------------------------------------------------------- 2. not set up: the truth, nothing linked
  for (const [label, ports] of [
    ["a server without its Stripe key", { ...base, billing: fakeBilling(), notReady: "Stripe is not set up on this server (PLATFORM_STRIPE_SECRET_KEY)" }],
    ["the local stand-in", (() => { const f = fakeBilling(); return { ...base, billing: f, standIn: f }; })()],
  ] as const) {
    const acct = new BillingAccount(db, ports as never);
    const card = await problemOf(() => acct.card(owner)), portal = await problemOf(() => acct.portal(owner));
    const said = [card?.body?.detail, portal?.body?.detail].map(String);
    ok(`not set up (${label}): Update card and Manage plan and billing answer the truth, 409`, card?.status === 409 && portal?.status === 409 && said.every((d) => d === TRUTH), { card, portal });
    ok(`not set up (${label}) fail: neither says "Sign in again" nor "trial has not started" on an Active plan`, said.every((d) => !UNTRUE.test(d)) && ![card?.body?.title, portal?.body?.title].some((t) => UNTRUE.test(String(t))), said);
    const view = await acct.view(owner) as Record<string, unknown>;
    ok(`not set up (${label}): the page's read says card payments are off, with the same words`, view.cardPayments === false && view.cardPaymentsNote === TRUTH, { cardPayments: view.cardPayments, note: view.cardPaymentsNote });
    ok(`not set up (${label}) fail: nothing linked, no Stripe customer made`, customerOf() === "" && linkLines() === 0 && (ports.billing as ReturnType<typeof fakeBilling>).customers.length === 0);
  }
  {   // a trial with no customer hears its own second sentence
    sql(`update platform_subscription set status = 'TRIAL' where id = '${SUB}'`);
    const p = await problemOf(() => new BillingAccount(db, { ...base, billing: fakeBilling(), notReady: "no key" } as never).card(owner));
    ok("not set up (trial): the trial goes on, never \"sign in again\"", p?.status === 409 && p.body.detail === "Card payments are not set up for this firm yet. Your free trial goes on.", p);
    sql(`update platform_subscription set status = 'ACTIVE' where id = '${SUB}'`);
  }

  // --------------------------------------------------------------------- 1. set up: a Stripe failure links nothing
  let down = true;
  const billing = fakeBilling({ failOn: (c) => down && c === "ensureCustomer" });
  const acct = new BillingAccount(db, { ...base, billing } as never);
  const viewDown = await problemOf(() => acct.view(owner));
  const cardDown = await problemOf(() => acct.card(owner));
  ok("set up, Stripe failing: the page still opens (no error) and offers the buttons", viewDown === null && (await acct.view(owner) as Record<string, unknown>).cardPayments === true, viewDown);
  ok("set up, Stripe failing: Update card answers \"try again\" (503 BILLING_UNAVAILABLE), never the old words", cardDown?.status === 503 && cardDown.body.code === "BILLING_UNAVAILABLE" && !UNTRUE.test(String(cardDown.body.detail)), cardDown);
  ok("set up, Stripe failing fail: nothing linked", customerOf() === "" && linkLines() === 0);

  // ------------------------------------------------------------------------ 1. set up: self-heal, once, then go on
  down = false;
  const view = await acct.view(owner) as Record<string, unknown>;
  const cus = customerOf();
  ok("set up: opening billing makes the customer through ensureCustomer (the firm's id, its contact email and name) and links it", /^cus_fake/.test(cus) && billing.customers.length === 1 && billing.customers[0].firmId === FIRM.toLowerCase() && view.cardPayments === true && view.cardPaymentsNote === undefined, { cus, customers: billing.customers });
  ok("set up: one audit line names the customer linked", linkLines() === 1 && sql(`select detail->>'customerId' from audit_event where firm_id = '${FIRM}' and action = 'platform.subscription.customer_linked'`) === cus);
  const card = await acct.card(owner) as { url?: string }, portal = await acct.portal(owner) as { url?: string };
  ok("set up: Update card then opens Stripe's card page, and Manage plan and billing its portal", typeof card?.url === "string" && typeof portal?.url === "string", { card, portal });
  ok("set up fail: a second open makes no second customer and no second line", billing.customers.length === 1 && linkLines() === 1 && customerOf() === cus);

  // ---------------------------------------------------------------- breaker: a double press and two tabs at once
  sql(`update platform_subscription set stripe_customer_id = null where id = '${SUB}'`); const before = linkLines();
  const fresh = fakeBilling(), twin = new BillingAccount(db, { ...base, billing: fresh } as never);
  const races = await Promise.all([twin.card(owner), twin.card(owner), twin.portal(owner), new BillingAccount(db, { ...base, billing: fresh } as never).view(owner)].map((p) => p.then(() => "ok", (e) => String(e))));
  ok("breaker: a double press plus a second tab at once all go on, with one customer and one link line", races.every((r) => r === "ok") && fresh.customers.length === 1 && linkLines() === before + 1 && customerOf() === fresh.customers[0].customerId, { races, customers: fresh.customers.length, lines: linkLines() - before });

  // ------------------------------------------- breaker M1: no Stripe subscription, so the card return does not wait
  {
    const v = await twin.view(owner) as Record<string, unknown>;
    const page = readFileSync(join(STUDIO, "web", "src", "modules", "platform", "saas", "billing-page.tsx"), "utf8");
    ok("breaker M1: the read says the plan is not billed through a Stripe subscription, and the page stops waiting and says so on a card return",
      v.onStripe === false && /!notBilledOnStripe\(query\.state\.data\)/.test(page) && /data-card-no-subscription/.test(page), { onStripe: v.onStripe });
    sql(`update platform_subscription set stripe_subscription_id = 'sub_bnc1' where id = '${SUB}'`);
    ok("breaker M1 fail: a plan billed through Stripe still waits for Stripe's confirmation (onStripe true)", (await twin.view(owner).catch(() => ({ onStripe: "error" })) as Record<string, unknown>).onStripe !== false);
    sql(`update platform_subscription set stripe_subscription_id = null where id = '${SUB}'`);
  }

  // ------------------------------------------- breaker m6: a customer on an older subscription row is used again
  {
    sql(`update platform_subscription set stripe_customer_id = null where id = '${SUB}'`);
    const plan = sql(`select plan_id from platform_subscription where id = '${SUB}'`);
    sql(`insert into platform_subscription (id, firm_id, plan_id, status, stripe_customer_id, created_at, updated_at) values (gen_random_uuid(), '${FIRM}', '${plan}', 'ENDED', 'cus_EARLIER0001', now() - interval '400 days', now())`);
    const again = fakeBilling(), n = linkLines();
    await new BillingAccount(db, { ...base, billing: again } as never).card(owner);
    ok("breaker m6: the firm's earlier customer is linked again; no new Stripe customer is made", customerOf() === "cus_EARLIER0001" && again.customers.length === 0 && linkLines() === n + 1, { cus: customerOf(), made: again.customers.length });
  }

  // ------------------------------------------- breaker m2: an Ended plan on a server with Stripe hears the truth
  {
    sql(`update platform_subscription set stripe_customer_id = null where firm_id = '${FIRM}'`);
    sql(`update platform_subscription set status = 'ENDED' where id = '${SUB}'`);
    const ended = new BillingAccount(db, { ...base, billing: fakeBilling() } as never);
    const p = await problemOf(() => ended.card(owner)), v = await ended.view(owner) as Record<string, unknown>;
    ok("breaker m2: an Ended plan with Stripe set up shows no Stripe button and says the plan has ended, never \"not set up\"",
      p?.status === 409 && p.body.detail === "This firm's plan has ended, so it has no card payments to manage." && v.cardPayments === false && v.cardPaymentsNote === p.body.detail, { p, v: { c: v.cardPayments, n: v.cardPaymentsNote } });
    ok("breaker m2 fail: no customer is made for an Ended plan", customerOf() === "");
    sql(`update platform_subscription set status = 'ACTIVE' where id = '${SUB}'`);
  }

  // ---------------------------------------------------------------- 3. the change-plan route's no-subscription words
  const changes = new PlanChanges({ db, billing: fakeBilling(), plans: fakePlanChange({ prices: [] }), bookings: new PlanBookings({ db, now: () => clock.now().getTime(), files: { usedBytes: async () => 0 }, cases: () => fakeCaseCount() }), audit: auditEvent, clock, emails: null } as never);
  const pc = await problemOf(() => changes.preview(owner, { plan: "firm", period: "month" }));
  ok("change plan with no Stripe subscription: 409 NO_BILLING_ACCOUNT in plain words", pc?.status === 409 && pc.body.code === "NO_BILLING_ACCOUNT" && /not set up for this firm yet/.test(String(pc.body.detail)), pc);
  ok("change plan fail: never \"Sign in again\" nor \"trial has not started\" on an Active plan", pc !== null && !UNTRUE.test(String(pc.body.detail)) && !UNTRUE.test(String(pc.body.title)), pc);

  // ------------------------------------------------------------ 3. every caller's source, and the page's buttons
  const API = join(STUDIO, "api", "src", "platform", "billing");
  const files = [join(API, "account.ts"), join(API, "plan-change", "service.ts")];
  ok("audit: no NO_BILLING_ACCOUNT caller in billing says \"Sign in again\" or \"trial has not started\"", files.every((f) => !OLD_WORDS.test(readFileSync(f, "utf8"))), files.filter((f) => OLD_WORDS.test(readFileSync(f, "utf8"))));
  const page = readFileSync(join(STUDIO, "web", "src", "modules", "platform", "saas", "billing-page.tsx"), "utf8");
  ok("page: Update card and Manage plan and billing are hidden where the read says card payments are off, and the truth is shown",
    /cardPayments !== false/.test(page) && /canCard = canStripe &&/.test(page) && /canPortal = canStripe &&/.test(page) && /data-card-payments-off/.test(page) && /canEdit=\{isPortal\}/.test(page) && /\{portalButton \|\| cardButton \? <p[^>]*data-stripe-hint>\{WORDS\.hint\}/.test(page), null);
} finally {
  await db.$disconnect();
  execFileSync(bin("dropdb"), [...PG, "--if-exists", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
