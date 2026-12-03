// FO-7c2b part 2 (R1.57, R1.61 j_61 W5; row FO-7c2b in product/design/backlog-drafts-S1-2026-12-02.md, "Part 2"; the
// signing stand-in's rule, Lead 29 on #3490): the copy's own fake pay page. Every bullet of the row's Part 2 tests, each
// with a pass and a fail: on local with the fake rail the session's address is the copy's own and "Pay (test card)"
// records one CARD payment through the hook (the page writes nothing itself: with the hook's handler stubbed, nothing is
// paid); "Decline (test card)" leaves the invoice unpaid with the decline words; test and production refuse the page at
// start and a request to it is 404; test with the key but no webhook secret: 404 and the card still not offered; local
// with both settings (Stripe bound): 404; an unknown or used session id: 404.
// A scratch database (every migration), a Nest app of PF-4's guard, PF-12's walls, the connected-accounts hook, the
// client's pay door and the page. No network (loopback only), no key, live AI off, US$0.
//   tsx studio/tests/check_fo7c2b_fake_pay_page.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => { try { execFileSync(join(b, "psql"), ["--version"]); return true; } catch { return false; } }) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo7c2bp2_${process.pid}`, urlOf = (user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf();
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "APP_DATABASE_URL", "PLATFORM_STRIPE_SECRET_KEY", "PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET"]) delete process.env[k];

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { StripeConnectHookController, PublicPayController, connectRawBody } = await import("../api/src/client-money/card/routes.ts");
const { PaymentAccounts } = await import("../api/src/client-money/card/account.ts");
const { CardPay } = await import("../api/src/client-money/card/pay.ts");
const { CardPayments } = await import("../api/src/client-money/card/payments.ts");
const { StripeCardRail } = await import("../api/src/client-money/card/stripe-rail.ts");
const { FAKE_DECLINE } = await import("../api/src/client-money/card/rail.ts");
const { FAKE_PAY_SOURCE, FakePayPageController, assertFakePayPageAllowed } = await import("../api/src/client-money/card/fake-pay-page.ts");
const { cardFeatureFor, firmOfAccount, makeCardRail } = await import("../api/src/features/client-money-card.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { InvoiceMoney } = await import("../api/src/client-money/invoices/money.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const local = new LocalIdentity("fo7c2b-part2-check-key-0123456789abcdef", () => clock.now());
type Res = { status: number; body: any; text: string; location: string | null; type?: string | null; cache?: string | null; csp?: string | null };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const read = async (r: Response): Promise<Res> => { const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* html */ } return { status: r.status, body: b, text: t, location: r.headers.get("location"), type: r.headers.get("content-type"), cache: r.headers.get("cache-control"), csp: r.headers.get("content-security-policy") }; };
let app: { close(): Promise<void> } | null = null;
try {
  // The copy's own origin: the port is chosen first, so the rail's page address is this server's (as appUrl() on a copy).
  const port = await new Promise<number>((done) => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = (s.address() as { port: number }).port; s.close(() => done(p)); }); });
  const base = `http://127.0.0.1:${port}`;
  const made = makeCardRail({ environment: "local", secretKey: null, connectWebhookSecret: null, appUrl: base });
  const rail = made.rail;
  ok("FO-7c2b part 2 pass: on local with neither Stripe setting, the fake is bound, the card is offered (notReady cleared) and the page's fake is set",
    made.notReady === null && made.fakePay === rail && typeof made.fakePay?.pageEvent === "function");
  /** What the page reads at each request (switched below to other environments and rails). */
  let source: { environment: string | undefined; fake: typeof made.fakePay } = { environment: "local", fake: made.fakePay };
  /** The hook's handler, stubbed on demand: receives the event, records nothing (the page must not record it either). */
  const stub = { on: false, fail: false, after: false };
  const payPorts = { rail, notReady: made.notReady as string | null, audit: auditEvent, clock: { now: () => new Date() }, appUrl: base, scopeOf: async () => "ALL" as const };
  const moneyOf = (db: InstanceType<typeof Db>) => new InvoiceMoney(db, auditEvent, { now: () => new Date() }, null, undefined, async () => "ALL");
  const accounts = { provide: PaymentAccounts, useFactory: (db: InstanceType<typeof Db>) => {
    const real = new PaymentAccounts(db, { rail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: base, firmOfAccount: firmOfAccount(db), payments: new CardPayments({ rail, audit: auditEvent, money: moneyOf(db) }) });
    return new Proxy(real, { get: (t, k) => k === "receive" && stub.fail ? async () => { throw new Error("stubbed hook failure"); } : k === "receive" && stub.after ? async (...a: unknown[]) => { await (t.receive as (...x: unknown[]) => Promise<unknown>)(...a); throw new Error("stubbed failure after recording"); } : k === "receive" && stub.on ? async () => ({ received: true }) : ((v) => typeof v === "function" ? v.bind(t) : v)(Reflect.get(t, k)) });
  }, inject: [Db] };
  const pay = { provide: CardPay, useFactory: (db: InstanceType<typeof Db>) => new CardPay(db, payPorts as never), inject: [Db] };
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, accounts, pay, { provide: FAKE_PAY_SOURCE, useValue: () => source }];
  @Module({ controllers: [StripeConnectHookController, PublicPayController, FakePayPageController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); connectRawBody(nest as never); await nest.listen(port, "127.0.0.1"); app = nest;
  const db = nest.get(Db), money = moneyOf(db);

  await seedSampleFirms(owner); await seedSampleFirmsFrontOffice(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const ctx = { firmId: A, staffId: sql(`select id from platform_staff where actor_id = 'user-R' and firm_id = '${A}'`), keys: [], authTime: Date.now() / 1000 } as never;
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7c2b-2', now())`);
  const PA = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client', 'Sample', 'fo7c2b.p2@example.org', 'seed:FO-7c2b-2', now()) returning id`);
  // The walk's stand-in (j_61): the firm's ACTIVE connected account written by SQL; the local fake takes it as charges on.
  sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${A}', 'acct_1SampleFo7c2bP2', 'ACTIVE', true, true, now())`);
  const invoice = async () => {
    const id = sql(`insert into money_invoice (firm_id, person_id, currency, deposit, created_by, updated_at) values ('${A}', '${PA}', 'CAD', false, 'seed:FO-7c2b-2', now()) returning id`);
    sql(`insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency) values ('${A}', '${id}', 1, 'FEE', 'Professional fee (Sample)', 1, 100000, 100000, 0, 0, 'CAD')`);
    await withFirm(A, () => money.issue(ctx, id, {}));
    return id;
  };
  const tokenOf = async (inv: string) => (await withFirm(A, () => nest.get(CardPay).makeLink(ctx, inv))).url.split("/money/pay/")[1];
  const payments = (inv: string) => sql(`select count(*) || ':' || coalesce(string_agg(method || '/' || received_into || '/' || amount_minor, ','), '') from money_payment where invoice_id = '${inv}'`);
  const door = async (token: string) => read(await fetch(`${base}/api/public/pay/${token}`));
  const session = async (token: string) => read(await fetch(`${base}/api/public/pay/${token}/session`, { method: "POST" }));
  const view = async (url: string) => read(await fetch(url));
  const press = async (url: string, button: "pay" | "decline") => read(await fetch(`${url}/${button}`, { method: "POST", redirect: "manual" }));

  // --------------------------------------------------------------------------- Pay: the copy's own page, by the hook
  const I1 = await invoice(), T1 = await tokenOf(I1), d1 = await door(T1), s1 = await session(T1), url1 = String(s1.body?.url ?? "");
  ok("FO-7c2b part 2 pass: with the fake rail on local, the door offers the card and the session's address is on the copy's own origin (/api/public/fake-rail/pay/<session id>), not the .example host",
    d1.status === 200 && d1.body.card?.offered === true && s1.status === 200 && new RegExp(`^${base}/api/public/fake-rail/pay/cs_fake_[0-9]+r[0-9a-f]{24}$`).test(url1), { d1: d1.body?.card, s1: s1.body });
  const v1 = await view(url1);
  ok("FO-7c2b part 2 pass: the page shows the amount and the two buttons, as HTML with no script, no-store and a CSP; nothing is paid by opening it",
    v1.status === 200 && v1.text.includes("CAD 1,000.00") && v1.text.includes("Pay (test card)") && v1.text.includes("Decline (test card)") && !/<script/i.test(v1.text) && payments(I1) === "0:"
    && /^text\/html/.test(v1.type ?? "") && v1.cache === "no-store" && /default-src 'none'/.test(v1.csp ?? "") && /frame-ancestors 'none'/.test(v1.csp ?? ""), { type: v1.type, cache: v1.cache, csp: v1.csp, status: v1.status, text: v1.text.slice(0, 300) });
  const id1 = url1.split("/").pop()!;
  ok("FO-7c2b part 2 pass (break n1): the buttons post to absolute addresses, so the page opened with a trailing slash still pays the right session",
    v1.text.includes(`action="/api/public/fake-rail/pay/${id1}/pay"`) && v1.text.includes(`action="/api/public/fake-rail/pay/${id1}/decline"`) && (await view(`${url1}/`)).status === 200, { text: v1.text.slice(-500) });
  // Break m2: the id cannot be guessed: the same counter with another random part, or the counter alone, is the one 404.
  const guess = await view(url1.replace(/r[0-9a-f]{24}$/, `r${"0".repeat(24)}`)), bare = await view(url1.replace(/r[0-9a-f]{24}$/, ""));
  ok("FO-7c2b part 2 fail (break m2): a guessed session id (right counter, wrong random part; or the counter alone) is the one 404",
    guess.status === 404 && bare.status === 404 && guess.text.includes("This test payment page does not work."), { guess: guess.status, bare: bare.status });
  const p1 = await press(url1, "pay");
  ok("FO-7c2b part 2 pass: \"Pay (test card)\" records one CARD payment into OPERATING through the hook and returns to the success address (303); nothing is due and the link is settled",
    p1.status === 303 && p1.location === `${base}/money/pay/${T1}/done` && p1.cache === "no-store" && /default-src 'none'/.test(p1.csp ?? "") && payments(I1) === "1:CARD/OPERATING/100000" && (await door(T1)).status === 404, { status: p1.status, location: p1.location, payments: payments(I1) });
  const again = await press(url1, "pay"), againView = await view(url1);
  ok("FO-7c2b part 2 fail: a used session id is the one 404 (Pay again and the page), and still one payment",
    again.status === 404 && againView.status === 404 && again.text.includes("This test payment page does not work.") && /^text\/html/.test(again.type ?? "") && !/^\s*\{/.test(again.text) && payments(I1) === "1:CARD/OPERATING/100000", { again: again.status, view: againView.status, payments: payments(I1) });
  // The page writes nothing itself: with the hook's handler stubbed, a Pay records no payment.
  const I2 = await invoice(), T2 = await tokenOf(I2), url2 = String((await session(T2)).body?.url ?? "");
  stub.on = true; const p2 = await press(url2, "pay"); stub.on = false;
  ok("FO-7c2b part 2 fail: with the hook's handler stubbed, \"Pay (test card)\" pays nothing (the page records nothing; the event does)",
    p2.status === 303 && payments(I2) === "0:" && (await door(T2)).body?.invoice?.dueMinor === 100000, { status: p2.status, payments: payments(I2) });

  // ------------------------------------------- the hook does not take the event (break m1): 502, the card taken back
  const I6 = await invoice(), T6 = await tokenOf(I6), url6 = String((await session(T6)).body?.url ?? ""), id6 = url6.split("/").pop()!;
  const succeeded = async () => (await rail.listSucceededIntents("acct_1SampleFo7c2bP2", new Date(0))).filter((i) => i.metadata?.invoice_id === I6).length;
  stub.fail = true; const f6 = await press(url6, "pay"); stub.fail = false;
  const v6 = await view(url6), succeededAfterFail = await succeeded();
  ok("FO-7c2b part 2 fail (break m1): a hook that does not take the event is a 502 that claims nothing (it did not confirm the payment); the intent is not succeeded, nothing is recorded and the page is still open",
    f6.status === 502 && f6.text.includes("did not confirm the test payment") && !/nothing was recorded|no test card was charged/i.test(f6.text) && succeededAfterFail === 0 && payments(I6) === "0:" && v6.status === 200, { f6: f6.status, succeeded: succeededAfterFail, v6: v6.status });
  const g6 = await press(url6, "pay");
  ok("FO-7c2b part 2 pass (break m1): trying again after the 502 records exactly one payment, and one succeeded intent",
    g6.status === 303 && payments(I6) === "1:CARD/OPERATING/100000" && (await succeeded()) === 1, { g6: g6.status, payments: payments(I6) });

  // Break round 2 r2-m1: the hook records, then fails: the 502's words claim nothing, the door shows it paid, and a
  // second Pay never records twice.
  const I7 = await invoice(), T7 = await tokenOf(I7), url7 = String((await session(T7)).body?.url ?? "");
  stub.after = true; const f7 = await press(url7, "pay"); stub.after = false;
  const g7 = await press(url7, "pay");
  ok("FO-7c2b part 2 fail (break r2-m1): a hook that records and then fails is a 502 whose words claim nothing; the door is settled (404) and a second Pay still leaves one payment",
    f7.status === 502 && !/nothing was recorded|no test card was charged/i.test(f7.text) && payments(I7) === "1:CARD/OPERATING/100000" && (await door(T7)).status === 404 && [303, 404].includes(g7.status) && payments(I7) === "1:CARD/OPERATING/100000", { f7: f7.status, g7: g7.status, payments: payments(I7) });
  // Break round 2 r2-m2: a Decline whose hook failed late never undoes a Pay that succeeded in the meantime.
  const I8 = await invoice(), T8 = await tokenOf(I8), url8 = String((await session(T8)).body?.url ?? ""), id8 = url8.split("/").pop()!;
  const lateDecline = made.fakePay!.pageEvent(id8, "decline");
  const p8 = await press(url8, "pay"); lateDecline?.undo();
  ok("FO-7c2b part 2 fail (break r2-m2): a late Decline's undo after a Pay keeps the payment: the page stays the one 404 and one succeeded intent",
    !!lateDecline && p8.status === 303 && (await view(url8)).status === 404 && payments(I8) === "1:CARD/OPERATING/100000"
    && (await rail.listSucceededIntents("acct_1SampleFo7c2bP2", new Date(0))).filter((i) => i.metadata?.invoice_id === I8).length === 1, { p8: p8.status });

  // -------------------------------------- a restarted copy never reuses an intent id (break M1): fresh rails, new ids
  const freshA = makeCardRail({ environment: "local", secretKey: null, connectWebhookSecret: null, appUrl: base }).rail, freshB = makeCardRail({ environment: "local", secretKey: null, connectWebhookSecret: null, appUrl: base }).rail;
  const input = { account: "acct_1SampleFo7c2bP2", amountMinor: 100000, currency: "CAD" as const, description: "Sample", metadata: {} as Record<string, string>, successUrl: `${base}/ok`, cancelUrl: `${base}/no`, idempotencyKey: "fo7c2b-p2-restart" };
  const [hA, hB] = [await freshA.createHostedPayment(input), await freshB.createHostedPayment(input)];
  const [iA, iB] = [(freshA as typeof made.fakePay)!.hostedPage(hA.id), (freshB as typeof made.fakePay)!.hostedPage(hB.id)];
  const evA = JSON.parse((freshA as typeof made.fakePay)!.pageEvent(hA.id, "pay")!.body).id as string, evB = JSON.parse((freshB as typeof made.fakePay)!.pageEvent(hB.id, "pay")!.body).id as string;
  ok("FO-7c2b part 2 fail (Copilot on #4798): two fresh rails' first page events never share an event id (the hook's receipt dedupes by it), each with a random part",
    evA !== evB && /r[0-9a-f]{24}$/.test(evA) && /r[0-9a-f]{24}$/.test(evB), { evA, evB });
  ok("FO-7c2b part 2 fail (break M1): two fresh local rails (a restart) never hand out the same session or intent id, so a payment after a restart is never read as a replay",
    hA.id !== hB.id && /^cs_fake_1r[0-9a-f]{24}$/.test(hA.id) && /^cs_fake_1r[0-9a-f]{24}$/.test(hB.id) && !!iA && !!iB, { hA: hA.id, hB: hB.id });

  // ------------------------------------------------------------------------------------------------------- Decline
  const I3 = await invoice(), T3 = await tokenOf(I3), url3 = String((await session(T3)).body?.url ?? ""), x3 = await press(url3, "decline"), d3 = await door(T3);
  ok("FO-7c2b part 2 fail: \"Decline (test card)\" leaves the invoice unpaid (no payment, 1,000.00 due), returns to the cancel address, and the door shows the decline words",
    x3.status === 303 && x3.location === `${base}/money/pay/${T3}` && payments(I3) === "0:" && d3.body?.invoice?.dueMinor === 100000 && d3.body?.declined === FAKE_DECLINE.message, { x3: [x3.status, x3.location], d3: d3.body?.declined, payments: payments(I3) });
  const p3 = await press(url3, "pay");
  ok("FO-7c2b part 2 pass: after a decline the same page still takes a card: Pay records one payment and clears the decline", p3.status === 303 && payments(I3) === "1:CARD/OPERATING/100000", { status: p3.status, payments: payments(I3) });

  // ------------------------------------------------------------------------------------------ unknown or malformed
  const unknown = await view(`${base}/api/public/fake-rail/pay/cs_fake_999999r${"a".repeat(24)}`), odd = await view(`${base}/api/public/fake-rail/pay/x'><script>`), unknownPay = await press(`${base}/api/public/fake-rail/pay/cs_fake_999999r${"a".repeat(24)}`, "pay");
  ok("FO-7c2b part 2 fail: an unknown or malformed session id is the one 404, on the page and on its buttons", unknown.status === 404 && odd.status === 404 && unknownPay.status === 404 && unknown.text.includes("This test payment page does not work.") && /^text\/html/.test(unknown.type ?? "") && unknown.cache === "no-store");

  // ------------------------------------------------------------------------------------------ test and production
  for (const env of ["test", "production"]) {
    let refused = false; try { assertFakePayPageAllowed([FakePayPageController], env); } catch (e) { refused = /exists only in local/.test(String(e)); }
    let ctorRefused = false; try { new FakePayPageController(() => ({ environment: env, fake: made.fakePay })); } catch (e) { ctorRefused = /exists only in local/.test(String(e)); }
    const feature = cardFeatureFor(env);
    ok(`FO-7c2b part 2 fail: with PLATFORM_ENVIRONMENT=${env} the feature does not register the page, and the server refuses to start with it registered (the guard and the page's own constructor)`,
      refused && ctorRefused && !(feature.controllers as unknown[]).includes(FakePayPageController));
    const I = await invoice(), T = await tokenOf(I), url = String((await session(T)).body?.url ?? "");
    source = { environment: env, fake: made.fakePay };
    const r = await view(url), b = await press(url, "pay");
    source = { environment: "local", fake: made.fakePay };
    ok(`FO-7c2b part 2 fail: a request to the page on ${env} (checked again at each request) is the one 404, and nothing is paid`, r.status === 404 && b.status === 404 && payments(I) === "0:", { r: r.status, b: b.status });
  }
  ok("FO-7c2b part 2 pass: with PLATFORM_ENVIRONMENT=local the feature registers the page (and the guard lets it start)",
    (cardFeatureFor("local").controllers as unknown[]).includes(FakePayPageController) && (() => { try { assertFakePayPageAllowed([FakePayPageController], "local"); return true; } catch { return false; } })());

  // ------------------------------------------------------- test with the key but no webhook secret: the fake, not ready
  const testFake = makeCardRail({ environment: "test", secretKey: ["sk", "test", "fo7c2bP2Sample0123456789"].join("_"), connectWebhookSecret: null, appUrl: base });
  const I4 = await invoice(), T4 = await tokenOf(I4), url4 = String((await session(T4)).body?.url ?? "");
  source = { environment: "test", fake: testFake.fakePay }; payPorts.notReady = testFake.notReady;
  const r4 = await view(url4), d4 = await door(T4), s4 = await session(T4);
  source = { environment: "local", fake: made.fakePay }; payPorts.notReady = made.notReady;
  ok("FO-7c2b part 2 fail: on test with the key but no webhook secret (the fake bound), notReady is kept, the page's fake is not set, the page is 404 and the card is not offered",
    testFake.notReady !== null && testFake.fakePay === null && !(testFake.rail instanceof StripeCardRail) && r4.status === 404 && d4.body?.card?.offered === false && s4.status === 409 && payments(I4) === "0:", { notReady: testFake.notReady, r4: r4.status, d4: d4.body?.card, s4: s4.status });

  // ------------------------------------------------------------- local with both settings: the Stripe rail, no page
  const both = makeCardRail({ environment: "local", secretKey: ["sk", "test", "fo7c2bP2Sample0123456789"].join("_"), connectWebhookSecret: ["whsec", "fo7c2bP2Sample0123456789"].join("_"), appUrl: base });
  const I5 = await invoice(), T5 = await tokenOf(I5), url5 = String((await session(T5)).body?.url ?? "");
  source = { environment: "local", fake: both.fakePay };
  const r5 = await view(url5), b5 = await press(url5, "pay");
  source = { environment: "local", fake: made.fakePay };
  ok("FO-7c2b part 2 fail: on local with both settings the Stripe rail is bound (no page fake), and the page is the one 404; nothing is paid",
    both.rail instanceof StripeCardRail && both.fakePay === null && both.notReady === null && r5.status === 404 && b5.status === 404 && payments(I5) === "0:", { r5: r5.status, b5: b5.status });
  ok("FO-7c2b part 2 fail: no card payment went into trust (P-567 (3))", Number(sql(`select count(*) from money_payment where method = 'CARD' and received_into = 'TRUST'`)) === 0 && Number(sql(`select count(*) from money_trust_entry`)) === 0);
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  await app?.close(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
