// FO-7c2b part 1 (R1.57, R1.61; row FO-7c2b in product/design/backlog-drafts-S1-2026-12-02.md; shape screens/FO-7c/
// shape-r1.57.md row 2, Q2 and Q3, Lead 4 on #3633; P-567 (3); Lead 5 on #3633): a card payment recorded from the
// processor's event through FO-7b's recorder, never from the client's return; a declined card; the hourly poll. Every
// bullet of the row's Part 1 tests, each with a pass and a fail: DW6, DW3, DW4, the decline, DW7, the extra, DW10.
// A scratch database (every migration), a Nest app of PF-4's guard, PF-12's walls, the connected-accounts hook and the
// client's pay door; the fake rail and events built from Stripe's published types (tests/fixtures/fo7c2b-stripe/, each
// file says it is not recorded). No network, no key, live AI off, US$0.
//   tsx studio/tests/check_fo7c2b_card_event.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import Stripe from "stripe";
import { PaymentAccounts } from "../api/src/client-money/card/account.ts";
import { CardPay } from "../api/src/client-money/card/pay.ts";
import { CardPayments, declineWords } from "../api/src/client-money/card/payments.ts";
import { CARD_POLL_QUEUE, CardPoll } from "../api/src/client-money/card/poll.ts";
import { CARD_POLL_BYPASS } from "../api/src/client-money/card/poll.bypass.ts";
import { JobName } from "../ports/jobs.ts";
import { RailAccountGone, RailNotOurs, fakeCardRail, type CardRail } from "../api/src/client-money/card/rail.ts";
import { StripeCardRail } from "../api/src/client-money/card/stripe-rail.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), FIX = join(import.meta.dirname, "fixtures", "fo7c2b-stripe");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo7c2b_scratch_${process.pid}`, urlOf = (user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${DB}`;
const sql = (q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
/** Everything the run says (DW10 scans it). */
const said: string[] = [];
for (const out of [process.stdout, process.stderr]) { const was = out.write.bind(out); out.write = ((chunk: unknown, ...a: unknown[]) => { said.push(String(chunk)); return (was as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof out.write; }
const SECRET = /\b(sk|rk)_(test|live)_[A-Za-z0-9]{8,}|whsec_[A-Za-z0-9+/=]{8,}/;
type Fixture = { source: string; event: { id: string; account: string; type: string; data: { object: Record<string, unknown> } } };
const fixture = (name: string) => JSON.parse(readFileSync(join(FIX, `${name}.json`), "utf8")) as Fixture;

// ------------------------------------------------------------- the envelope: the fake and the Stripe adapter alike
const hookSecret = ["whsec", randomBytes(24).toString("hex")].join("_");
const stripeLib = new Stripe(["sk", "test", randomBytes(24).toString("hex")].join("_"));
const rail = fakeCardRail({ webhookSecret: hookSecret }), real = new StripeCardRail(stripeLib, hookSecret);
ok("FO-7c2b fixtures: each file says it is not recorded from Stripe and names the stripe package version and the date",
  readdirSync(FIX).length === 3 && readdirSync(FIX).every((f) => /NOT recorded from Stripe.*stripe` package 23\.1\.0.*3 Dec 2026/.test((JSON.parse(readFileSync(join(FIX, f), "utf8")) as Fixture).source)));
{ const env = (name: string, patch: Record<string, unknown> = {}) => { const f = fixture(name).event, b = JSON.stringify({ ...f, data: { object: { ...f.data.object, ...patch } } }); return [rail.verifyEvent(b, rail.sign(b)), real.verifyEvent(b, rail.sign(b))]; };
  const [sf, sr] = env("checkout.session.completed"), [pf, pr] = env("payment_intent.succeeded"), [ff] = env("payment_intent.payment_failed");
  ok("FO-7c2b envelope pass (fake and Stripe adapter alike): a session's event names its payment intent; an intent's event names itself",
    JSON.stringify(sf) === JSON.stringify(sr) && sf.intent === "pi_SampleFo7c2b" && JSON.stringify(pf) === JSON.stringify(pr) && pf.intent === "pi_SampleFo7c2b" && ff.intent === "pi_SampleFo7c2b", [sf, pf]);
  const [nf, nr] = env("checkout.session.completed", { payment_intent: null }), [xf] = env("checkout.session.completed", { payment_intent: "not-an-intent" });
  ok("FO-7c2b envelope fail: a session with no payment intent, or one not shaped as an intent id, names none (null), on both", nf.intent === null && nr.intent === null && xf.intent === null, [nf, xf]); }

// --------------------------------------------------------------------------------------------- the scratch database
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
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { StripeConnectHookController, PublicPayController, connectRawBody } = await import("../api/src/client-money/card/routes.ts");
const { firmOfAccount } = await import("../api/src/features/client-money-card.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { InvoiceMoney } = await import("../api/src/client-money/invoices/money.ts");
const { InvoiceDrafts } = await import("../api/src/client-money/invoices/drafts.ts");
const { receiptData } = await import("../api/src/client-money/invoices/documents.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { localDate, readFirmCalendar } = await import("../api/src/platform/calendar/working-days.ts");

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const local = new LocalIdentity("fo7c2b-check-signing-key-0123456789abcdef", () => clock.now());
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
let app: { close(): Promise<void> } | null = null;
try {
  const moneyOf = (db: InstanceType<typeof Db>) => new InvoiceMoney(db, auditEvent, { now: () => new Date() }, null, undefined, async () => "ALL");
  const accounts = { provide: PaymentAccounts, useFactory: (db: InstanceType<typeof Db>) => new PaymentAccounts(db, { rail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: "https://app.example.test", firmOfAccount: firmOfAccount(db),
    payments: new CardPayments({ rail, audit: auditEvent, money: moneyOf(db) }) }), inject: [Db] };
  const pay = { provide: CardPay, useFactory: (db: InstanceType<typeof Db>) => new CardPay(db, { rail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: "https://app.example.test", scopeOf: async () => "ALL" }), inject: [Db] };
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, accounts, pay];
  @Module({ controllers: [PlatformIdentityController, StripeConnectHookController, PublicPayController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); connectRawBody(nest as never); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`, db = nest.get(Db);
  const read = async (r: Response): Promise<Res> => { const t = await r.text(); said.push(t); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b }; };
  const money = moneyOf(db), drafts = new InvoiceDrafts(db, auditEvent, undefined, undefined, async () => "ALL");
  const payments = new CardPayments({ rail, audit: auditEvent, money });
  const poll = new CardPoll({ db, rail, clock: { now: () => new Date() }, payments });

  await seedSampleFirms(owner); await seedSampleFirmsFrontOffice(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const staff = (actor: string, firm: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${firm}'`);
  const ctxOf = (firm: string, actor: string) => ({ firmId: firm, staffId: staff(actor, firm), keys: [], authTime: Date.now() / 1000 }) as never;
  const ACT = { [A]: "user-R", [B]: "user-S" };
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:FO-7c2b', now())`);
  const person = (firm: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Client', 'Sample', 'fo7c2b.${Math.random().toString(36).slice(2)}@example.org', 'seed:FO-7c2b', now()) returning id`);
  const PA = person(A), PB = person(B);
  /** An issued invoice of one 1,000.00 fee line (Sample), through FO-7b's own issue. */
  const invoice = async (firm: string, party: string, deposit = false) => {
    const id = sql(`insert into money_invoice (firm_id, person_id, currency, deposit, created_by, updated_at) values ('${firm}', '${party}', 'CAD', ${deposit}, 'seed:FO-7c2b', now()) returning id`);
    sql(`insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency) values ('${firm}', '${id}', 1, 'FEE', 'Professional fee (Sample)', 1, 100000, 100000, 0, 0, 'CAD')`);
    await withFirm(firm, () => money.issue(ctxOf(firm, ACT[firm]), id, {}));
    return id;
  };
  /** The firm's connected account, ACTIVE with charges on (as the walk's stand-in writes it by SQL). */
  const connect = async (firm: string) => {
    const { id } = await rail.createAccount({ firmId: firm, idempotencyKey: `fo7c2b-${firm}` });
    rail.set(id, { chargesEnabled: true, payoutsEnabled: true, requirementsDue: false });
    sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${firm}', '${id}', 'ACTIVE', true, true, now())`);
    return id;
  };
  const acctA = await connect(A), acctB = await connect(B);
  /** A hosted payment on `account` for an invoice (the pay page's own metadata), as card/pay.ts asks for it. */
  let n = 0;
  const page = (account: string, firm: string, invoiceId: string, amountMinor = 100000) => rail.createHostedPayment({ account, amountMinor, currency: "CAD", description: "Invoice (Sample)",
    metadata: { firm_id: firm, invoice_id: invoiceId }, successUrl: "https://app.example.test/money/pay/x/done", cancelUrl: "https://app.example.test/money/pay/x", idempotencyKey: `fo7c2b-page-${++n}` });
  const intentOf = async (account: string, sessionId: string) => (await rail.readPaymentIntent(account, `pi_Fake${sessionId.split("_").pop()}`)).id;
  /** A fixture event for `account`, its object pointing at `intent`, under `id`; signed (or not), posted as raw bytes. */
  const hook = async (name: string, account: string, id: string, intent: string, sign: (b: string) => string | undefined = (b) => rail.sign(b)) => {
    const f = fixture(name).event, object = name === "checkout.session.completed" ? { ...f.data.object, id: `cs_fake_for_${intent}`, payment_intent: intent } : { ...f.data.object, id: intent };
    const body = JSON.stringify({ ...f, id, account, data: { object } }), s = sign(body);
    return read(await fetch(`${base}/api/hooks/stripe-connect`, { method: "POST", headers: { "content-type": "application/json", ...(s ? { "stripe-signature": s } : {}) }, body }));
  };
  const payments_ = (inv: string) => sql(`select count(*) || ':' || coalesce(string_agg(method || '/' || received_into || '/' || amount_minor || '/' || coalesce(stripe_payment_intent_id, ''), ','), '') from money_payment where invoice_id = '${inv}'`);
  const count = (q: string) => Number(sql(`select count(*) from ${q}`));
  const dueOf = async (firm: string, inv: string) => (await withFirm(firm, () => drafts.read(ctxOf(firm, ACT[firm]), inv))).dueMinor;
  const succeeded = (intent: string) => count(`module_event where type = 'payment.succeeded' and payload->>'externalId' = '${intent}'`);
  const receipts = (inv: string) => count(`money_receipt r join money_payment p on p.id = r.payment_id where p.invoice_id = '${inv}'`);

  // ------------------------------------------------------------------------- DW6: by the event, never by the redirect
  const I1 = await invoice(A, PA), s1 = await page(acctA, A, I1), pi1 = await intentOf(acctA, s1.id);
  const link = await withFirm(A, () => new CardPay(db, { rail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: "https://app.example.test", scopeOf: async () => "ALL" }).makeLink(ctxOf(A, "user-R"), I1));
  const T1 = link.url.split("/money/pay/")[1];
  rail.succeed(acctA, s1.id, new Date());
  const back = await read(await fetch(`${base}/api/public/pay/${T1}`));   // the client returns to the site: the door is read, no event yet
  ok("FO-7c2b DW6 fail: the card paid and the client returned (the redirect) with no event → the invoice stays unpaid: no payment, no receipt, 1,000.00 still due",
    back.status === 200 && back.body.invoice.dueMinor === 100000 && payments_(I1) === "0:" && receipts(I1) === 0 && (await dueOf(A, I1)) === 100000, [back.body?.invoice, payments_(I1)]);
  const e1 = await hook("checkout.session.completed", acctA, "evt_fo7c2b_dw6_a", pi1);
  ok("FO-7c2b DW6 pass: the session's event records one payment: CARD, received_into OPERATING, the intent's id; one receipt; payment.succeeded once; nothing due; actor system:stripe-connect",
    e1.status === 200 && payments_(I1) === `1:CARD/OPERATING/100000/${pi1}` && receipts(I1) === 1 && succeeded(pi1) === 1 && (await dueOf(A, I1)) === 0
    && sql(`select actor from audit_event where action = 'payment.recorded' and detail->>'invoiceId' = '${I1}'`) === "system:stripe-connect", [e1, payments_(I1)]);
  const e1b = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw6_b", pi1);
  ok("FO-7c2b DW6 fail: the same intent in a second event (payment_intent.succeeded after the session's) → still one payment, one receipt, payment.succeeded once",
    e1b.status === 200 && payments_(I1) === `1:CARD/OPERATING/100000/${pi1}` && receipts(I1) === 1 && succeeded(pi1) === 1, [e1b, payments_(I1)]);
  const gone = await read(await fetch(`${base}/api/public/pay/${T1}`));
  ok("FO-7c2b DW6 pass: once paid, the client's link is the one not-found (settled)", gone.status === 404 && gone.body.code === "LINK_NOT_WORKING", gone.body);

  // ------------------------------------------------------------------------------------------- DW3: the door
  const I2 = await invoice(A, PA), s2 = await page(acctA, A, I2), pi2 = await intentOf(acctA, s2.id); rail.succeed(acctA, s2.id, new Date());
  const r0 = count(`webhook_receipt`), unsigned = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw3_x", pi2, () => undefined);
  const wrong = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw3_y", pi2, (b) => stripeLib.webhooks.generateTestHeaderString({ payload: b, secret: ["whsec", randomBytes(24).toString("hex")].join("_") }));
  ok("FO-7c2b DW3 fail: an unsigned payment event and one signed with another secret → 400 each, nothing stored (no receipt, no payment)",
    unsigned.status === 400 && wrong.status === 400 && count(`webhook_receipt`) === r0 && payments_(I2) === "0:", [unsigned.body, wrong.body]);
  const d1 = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw3_z", pi2), d2 = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw3_z", pi2);
  ok("FO-7c2b DW3 pass: the same event id twice → stored once (one receipt, handled once with its outcome), one payment",
    d1.status === 200 && d2.status === 200 && count(`webhook_receipt where event_id = 'evt_fo7c2b_dw3_z'`) === 1 && sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_dw3_z'`).startsWith("payment_intent.succeeded: recorded") && payments_(I2).startsWith("1:"), [d2.body, payments_(I2)]);
  const unknown = await hook("payment_intent.succeeded", "acct_1UnknownFo7c2b", "evt_fo7c2b_dw3_u", pi2);
  ok("FO-7c2b DW3 fail: an event of an unknown account → 200 with nothing written (no receipt, no payment, no audit line)",
    unknown.status === 200 && count(`webhook_receipt where event_id = 'evt_fo7c2b_dw3_u'`) === 0 && payments_(I2).startsWith("1:") && count(`audit_event where detail::text like '%evt_fo7c2b_dw3_u%'`) === 0, unknown.body);

  // -------------------------------------------------------------------------- DW4: the metadata's firm = the account's
  const IB = await invoice(B, PB), sx = await page(acctA, B, IB), pix = await intentOf(acctA, sx.id); rail.succeed(acctA, sx.id, new Date());
  const cross = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw4_a", pix);
  const sy = await page(acctA, A, IB), piy = await intentOf(acctA, sy.id); rail.succeed(acctA, sy.id, new Date());
  const cross2 = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw4_b", piy);
  ok("FO-7c2b DW4 fail: firm A's account event naming firm B (firm B's invoice) pays nothing; naming firm A with firm B's invoice id pays nothing either; each written down once on firm A for a refund, firm B's invoice not named",
    cross.status === 200 && cross2.status === 200 && payments_(IB) === "0:" && count(`money_payment where stripe_payment_intent_id in ('${pix}', '${piy}')`) === 0
    && count(`audit_event where action = 'payment.card_not_recorded' and firm_id = '${A}'`) === 2 && count(`audit_event where firm_id = '${B}' and action like 'payment.%'`) === 0
    && count(`audit_event where action = 'payment.card_not_recorded' and detail::text like '%${IB}%' and detail->>'intentId' = '${pix}'`) === 0, [cross.body, payments_(IB)]);
  const IA = await invoice(A, PA), sz = await page(acctA, B, IA), piz = await intentOf(acctA, sz.id); rail.succeed(acctA, sz.id, new Date());
  const cross3 = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dw4_d", piz);
  ok("FO-7c2b DW4 fail: firm A's account event whose metadata names firm B, even with firm A's own invoice id, pays nothing (the metadata's firm must be the account's)",
    cross3.status === 200 && payments_(IA) === "0:" && (await dueOf(A, IA)) === 100000 && count(`audit_event where action = 'payment.card_not_recorded' and detail->>'intentId' = '${piz}'`) === 1, [cross3.body, payments_(IA)]);
  const sb = await page(acctB, B, IB), pib = await intentOf(acctB, sb.id); rail.succeed(acctB, sb.id, new Date());
  const own = await hook("payment_intent.succeeded", acctB, "evt_fo7c2b_dw4_c", pib);
  ok("FO-7c2b DW4 pass: firm B's own account event for firm B's invoice records it, on firm B", own.status === 200 && payments_(IB) === `1:CARD/OPERATING/100000/${pib}` && count(`money_payment where id in (select id from money_payment where invoice_id = '${IB}') and firm_id = '${B}'`) === 1, payments_(IB));

  // ------------------------------------------------------------------------------------------------ a declined card
  const I3 = await invoice(A, PA), s3 = await page(acctA, A, I3), pi3 = await intentOf(acctA, s3.id);
  const T3 = (await withFirm(A, () => new CardPay(db, { rail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: "https://app.example.test", scopeOf: async () => "ALL" }).makeLink(ctxOf(A, "user-R"), I3))).url.split("/money/pay/")[1];
  rail.decline(acctA, s3.id, "Your card was declined.", "generic_decline");
  const f1 = await hook("payment_intent.payment_failed", acctA, "evt_fo7c2b_dec_a", pi3), ans = await read(await fetch(`${base}/api/public/pay/${T3}`)), staffView = await withFirm(A, () => drafts.read(ctxOf(A, "user-R"), I3));
  ok("FO-7c2b decline pass: a declined card leaves the balance unchanged (no payment, 1,000.00 due); the pay answer and the invoice show the processor's words; one payment.failed and one audit line with the decline code",
    f1.status === 200 && payments_(I3) === "0:" && staffView.dueMinor === 100000 && ans.body.declined === "Your card was declined." && staffView.cardFailure?.words === "Your card was declined." && staffView.cardFailure?.code === "generic_decline"
    && count(`module_event where type = 'payment.failed' and payload->>'externalId' = '${pi3}'`) === 1 && count(`audit_event where action = 'payment.card_failed' and entity_key = '${I3}'`) === 1, [ans.body, staffView.cardFailure]);
  rail.decline(acctA, s3.id, "Card 4000 0000 0000 0002 exp 12/34 was declined.", "Generic Decline; drop table");
  const f2 = await hook("payment_intent.payment_failed", acctA, "evt_fo7c2b_dec_b", pi3);
  const stored = sql(`select coalesce(string_agg(t, ' '), '') from (select row_to_json(e)::text t from audit_event e union all select row_to_json(m)::text from module_event m union all select row_to_json(w)::text from webhook_receipt w) x`);
  const ans2 = await read(await fetch(`${base}/api/public/pay/${T3}`));
  ok("FO-7c2b decline fail: words carrying a card number and an expiry → both are cut out before anything is stored or shown, and a malformed code is dropped (null); no card number or expiry is stored",
    f2.status === 200 && !/4000\s?0000\s?0000\s?0002|4000000000000002|12\/34/.test(stored + JSON.stringify(ans2.body)) && ans2.body.declined.includes("[number removed]") && (await withFirm(A, () => drafts.read(ctxOf(A, "user-R"), I3))).cardFailure?.code === null
    && declineWords("4242-4242-4242-4242") === "[number removed]" && payments_(I3) === "0:", ans2.body);
  rail.succeed(acctA, s3.id, new Date()); await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_dec_c", pi3);
  ok("FO-7c2b decline pass: a later paid attempt on the same intent records it and the decline words no longer show on the invoice",
    payments_(I3) === `1:CARD/OPERATING/100000/${pi3}` && (await withFirm(A, () => drafts.read(ctxOf(A, "user-R"), I3))).cardFailure === undefined);

  // ------------------------------------------------------------------------------------------- DW7: the hourly poll
  const I4 = await invoice(A, PA), s4 = await page(acctA, A, I4), pi4 = await intentOf(acctA, s4.id); rail.succeed(acctA, s4.id, new Date());
  const I5 = await invoice(A, PA), s5 = await page(acctA, A, I5), pi5 = await intentOf(acctA, s5.id);   // not paid: the poll leaves it
  const notOurs = await rail.createHostedPayment({ account: acctA, amountMinor: 5000, currency: "CAD", description: "The firm's own sale (Sample)", metadata: {}, successUrl: "https://x.example/ok", cancelUrl: "https://x.example/no", idempotencyKey: "fo7c2b-not-ours" });
  rail.succeed(acctA, notOurs.id, new Date());
  { const asked: string[] = []; await poll.register({ handle: async (q) => { asked.push(`handle ${q}`); }, recurring: async (q, cron, zone) => { asked.push(`recurring ${q} ${cron} ${zone}`); } });
    ok("FO-7c2b DW7 pass: the poll registers hourly on PF-14's runner under a name the runner accepts (JobName), and its bypass use is job:<that name>",
      JobName.safeParse(CARD_POLL_QUEUE).success && asked.join("|") === `handle ${CARD_POLL_QUEUE}|recurring ${CARD_POLL_QUEUE} 23 * * * * UTC` && CARD_POLL_BYPASS.name === `job:${CARD_POLL_QUEUE}` && CARD_POLL_BYPASS.entry.audit === "per-firm", asked);
    ok("FO-7c2b DW7 fail: a hyphenated queue name (the first build's) is refused by the runner's rule", !JobName.safeParse("client-money.card-poll").success); }
  const before = count(`money_payment`), run1 = await poll.run();
  ok("FO-7c2b DW7 pass: a succeeded intent whose event was missed is recorded once by the poll (CARD, OPERATING, one receipt)",
    payments_(I4) === `1:CARD/OPERATING/100000/${pi4}` && receipts(I4) === 1 && succeeded(pi4) === 1 && run1.recorded === 1 && count(`money_payment`) === before + 1, [run1, payments_(I4)]);
  ok("FO-7c2b DW7 fail: the poll leaves an unpaid intent and a charge our pay page did not make (no firm or invoice named): nothing recorded, nothing written down",
    payments_(I5) === "0:" && count(`money_payment where stripe_payment_intent_id = '${pi5}'`) === 0 && count(`audit_event where action = 'payment.card_not_recorded' and detail->>'intentId' = 'pi_Fake${notOurs.id.split("_").pop()}'`) === 0);
  const run2 = await poll.run(), late = await hook("checkout.session.completed", acctA, "evt_fo7c2b_dw7_late", pi4);
  ok("FO-7c2b DW7 fail: the poll twice is still one payment, and the event arriving after the poll makes no second payment (handled: already recorded)",
    run2.recorded === 0 && late.status === 200 && payments_(I4) === `1:CARD/OPERATING/100000/${pi4}` && succeeded(pi4) === 1 && sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_dw7_late'`).includes("already recorded"), [run2, late.body]);
  const DEP = await invoice(A, PA, true), sd = await page(acctA, A, DEP), pid = await intentOf(acctA, sd.id); rail.succeed(acctA, sd.id, new Date());
  await poll.run(); await poll.run();
  ok("FO-7c2b DW7 fail (P-567 (3)): a paid page on a deposit invoice is never booked (nor into trust): written down once for a refund across two polls",
    payments_(DEP) === "0:" && count(`audit_event where action = 'payment.card_not_recorded' and detail->>'intentId' = '${pid}'`) === 1, payments_(DEP));

  // ------------------------------------------------------------------------------- the extra (Lead 5 on #3633)
  const I6 = await invoice(A, PA), s6 = await page(acctA, A, I6), pi6 = await intentOf(acctA, s6.id);
  await withFirm(A, () => money.record(ctxOf(A, "user-R"), I6, { method: "E_TRANSFER", amountMinor: 40000, idempotencyKey: "fo7c2b-offline-part" }));   // an offline part lands while the page is open
  rail.succeed(acctA, s6.id, new Date()); await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_extra", pi6);
  const line = JSON.parse(sql(`select detail::text from audit_event where action = 'payment.recorded' and detail->>'paymentId' = (select id::text from money_payment where stripe_payment_intent_id = '${pi6}')`)) as Record<string, unknown>;
  const v6 = await withFirm(A, () => drafts.read(ctxOf(A, "user-R"), I6));
  ok("FO-7c2b extra pass: a card paying 1,000.00 after 400.00 landed offline → the whole 1,000.00 is recorded; 600.00 applied, 400.00 is the invoice's extra (FO-7b's, waiting for Refund · Keep as credit), never fees",
    line.appliedMinor === 60000 && line.extraMinor === 40000 && line.method === "CARD" && line.receivedInto === "OPERATING" && v6.dueMinor === 0 && v6.extraMinor === 40000, [line, v6.extraMinor]);
  ok("FO-7c2b extra fail: a card paying exactly what is due has no extra (DW6's invoice: 1,000.00 applied, 0 extra)",
    sql(`select detail->>'extraMinor' || ':' || (detail->>'appliedMinor') from audit_event where action = 'payment.recorded' and detail->>'invoiceId' = '${I1}'`) === "0:100000");

  // ------------------------------------------------------------------------------- Copilot's findings on #4722
  { // (1) a firm id but no invoice id is not one of our pay pages: ignored, nothing written down for a refund.
    const n0 = count(`audit_event where action = 'payment.card_not_recorded'`);
    const o = await rail.createHostedPayment({ account: acctA, amountMinor: 7800, currency: "CAD", description: "A sale naming the firm only (Sample)", metadata: { firm_id: A }, successUrl: "https://x.example/ok", cancelUrl: "https://x.example/no", idempotencyKey: "fo7c2b-cp-firm-only" });
    rail.succeed(acctA, o.id, new Date()); await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_cp_firm_only", await intentOf(acctA, o.id));
    ok("FO-7c2b Copilot 1 pass: a paid intent naming this firm but no invoice id → ignored (not one of our pay pages), nothing written down",
      count(`audit_event where action = 'payment.card_not_recorded'`) === n0 && count(`money_payment where amount_minor = 7800`) === 0 && sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_cp_firm_only'`).includes("not one of our pay pages"), [count(`audit_event where action = 'payment.card_not_recorded'`) - n0, sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_cp_firm_only'`)]);
    const ghost = "00000000-0000-4000-8000-0000000c0b11", g = await page(acctA, A, ghost, 7900); rail.succeed(acctA, g.id, new Date());
    const pg = await intentOf(acctA, g.id); await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_cp_ghost", pg);
    ok("FO-7c2b Copilot 1 fail: a page naming this firm and an invoice id that is not this firm's is still written down once for a refund",
      count(`audit_event where action = 'payment.card_not_recorded' and detail->>'intentId' = '${pg}'`) === 1 && count(`money_payment where amount_minor = 7900`) === 0, sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_cp_ghost'`));

    // (2) a decline in another currency than the invoice's writes nothing; the same decline in its currency does.
    const I12 = await invoice(A, PA), lines = () => count(`audit_event where action = 'payment.card_failed' and entity_key = '${I12}'`);
    const eur = await rail.createHostedPayment({ account: acctA, amountMinor: 100000, currency: "USD", description: "Invoice (Sample)", metadata: { firm_id: A, invoice_id: I12 }, successUrl: "https://x.example/ok", cancelUrl: "https://x.example/no", idempotencyKey: "fo7c2b-cp-eur" });
    rail.decline(acctA, eur.id, "Your card was declined.", "generic_decline"); const pe = await intentOf(acctA, eur.id);
    await hook("payment_intent.payment_failed", acctA, "evt_fo7c2b_cp_eur", pe);
    ok("FO-7c2b Copilot 2 pass: a declined USD intent naming a CAD invoice → no audit line, no payment.failed, nothing on the invoice",
      lines() === 0 && count(`module_event where type = 'payment.failed' and payload->>'externalId' = '${pe}'`) === 0 && (await withFirm(A, () => drafts.read(ctxOf(A, "user-R"), I12))).cardFailure === undefined);
    const cad = await page(acctA, A, I12); rail.decline(acctA, cad.id, "Your card was declined.", "generic_decline");
    await hook("payment_intent.payment_failed", acctA, "evt_fo7c2b_cp_cad", await intentOf(acctA, cad.id));
    ok("FO-7c2b Copilot 2 fail: the same decline in the invoice's currency is written down and shown", lines() === 1 && (await withFirm(A, () => drafts.read(ctxOf(A, "user-R"), I12))).cardFailure?.code === "generic_decline");

    // (3) an older page's decline arriving after a newer page paid the invoice is not shown (nothing is due).
    const I13 = await invoice(A, PA), older = await page(acctA, A, I13), newer = await page(acctA, A, I13);
    rail.succeed(acctA, newer.id, new Date()); await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_cp_new", await intentOf(acctA, newer.id));
    rail.decline(acctA, older.id, "Your card was declined.", "generic_decline"); await hook("payment_intent.payment_failed", acctA, "evt_fo7c2b_cp_old", await intentOf(acctA, older.id));
    const v13 = await withFirm(A, () => drafts.read(ctxOf(A, "user-R"), I13));
    ok("FO-7c2b Copilot 3 pass: a late decline of an older page on an invoice already paid → no cardFailure on the invoice (nothing due)", v13.dueMinor === 0 && v13.cardFailure === undefined, v13.cardFailure);
    ok("FO-7c2b Copilot 3 fail: the late decline is still on the trail (one audit line), only not shown", count(`audit_event where action = 'payment.card_failed' and entity_key = '${I13}'`) === 1);

    // (4) a card receipt says "by card", not the raw enum.
    const rec = (method: string) => receiptData({ number: "INV-1", currency: "CAD", totalMinor: 100000, taxMinor: 0 } as never, { receiptNumber: "R-1", issuedOn: "2026-12-03", amountMinor: 100000, method, receivedOn: "2026-12-03", reference: null, cleared: true, balanceMinor: 0, extraMinor: 0, keptInTrust: false }, { firmName: "Firm (Sample)", taxNumber: null, billTo: "Client" }).method;
    ok("FO-7c2b Copilot 4 pass: a card receipt's method reads \"card\"", rec("CARD") === "card", rec("CARD"));
    ok("FO-7c2b Copilot 4 fail: never the raw enum CARD, and the card terminal keeps its own word", rec("CARD") !== "CARD" && rec("CARD_TERMINAL") === "card terminal"); }

  // ------------------------------------------------------------------------------- review and break round 1 (#FO-7c2b)
  { // I1 / M1: the firm's own sale on its own account (full dashboard), through the hook
    const own = await rail.createHostedPayment({ account: acctA, amountMinor: 7700, currency: "CAD", description: "The firm's own sale (Sample)", metadata: {}, successUrl: "https://x.example/ok", cancelUrl: "https://x.example/no", idempotencyKey: "fo7c2b-own-sale" });
    rail.succeed(acctA, own.id, new Date()); const piOwn = await intentOf(acctA, own.id), n0 = count(`audit_event where action = 'payment.card_not_recorded'`);
    const h1 = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_own_a", piOwn), h2 = await hook("checkout.session.completed", acctA, "evt_fo7c2b_own_b", piOwn);
    ok("FO-7c2b review I1 pass: the firm's own sale on its account (no firm or invoice named) through the hook → 200, nothing recorded and nothing written down for a refund",
      h1.status === 200 && h2.status === 200 && count(`money_payment where stripe_payment_intent_id = '${piOwn}'`) === 0 && count(`audit_event where action = 'payment.card_not_recorded'`) === n0
      && sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_own_a'`).includes("not one of our pay pages"), [h1.body, sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_own_a'`)]);
    for (const [k, meta] of [["inv", { invoice_id: "INV-2026-0042" }], ["firm", { firm_id: "acme-shop" }], ["uuidinv", { invoice_id: I1 }]] as const) {
      const o = await rail.createHostedPayment({ account: acctA, amountMinor: 7700, currency: "CAD", description: "The firm's own sale (Sample)", metadata: { ...meta }, successUrl: "https://x.example/ok", cancelUrl: "https://x.example/no", idempotencyKey: `fo7c2b-own-${k}` });
      rail.succeed(acctA, o.id, new Date()); await hook("payment_intent.succeeded", acctA, `evt_fo7c2b_own_${k}`, await intentOf(acctA, o.id)); }
    ok("FO-7c2b round 2 n1 pass: the firm's own sales whose metadata uses invoice_id or a firm_id that is not a firm id → ignored, nothing written down",
      count(`audit_event where action = 'payment.card_not_recorded'`) === n0 && count(`money_payment where amount_minor = 7700`) === 0);
    ok("FO-7c2b review I1 fail: a page naming another firm is still written down (DW4's line), once", count(`audit_event where action = 'payment.card_not_recorded' and detail->>'intentId' = '${pix}'`) === 1); }
  { // I2 / M2 / m4: the Stripe adapter's refusals in words (canned answers, no network)
    const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_fo7c2b" } });
    const pi = (id: string, currency: string) => ({ id, object: "payment_intent", status: "succeeded", amount: 1000, currency, metadata: { firm_id: A, invoice_id: I1 }, last_payment_error: null });
    let canned: (url: string) => Response = () => answer(500, {});
    const stripeRail = StripeCardRail.fromKey(["sk", "test", randomBytes(12).toString("hex")].join("_"), hookSecret, (async (u: string | URL | Request) => canned(String(u))) as typeof fetch);
    const refusal = async (f: () => Promise<unknown>) => { try { await f(); return "read"; } catch (e) { return e instanceof RailNotOurs ? "not ours" : e instanceof RailAccountGone ? "gone" : `other: ${(e as Error).name}`; } };
    canned = () => answer(200, pi("pi_Eur1", "eur")); const eur = await refusal(() => stripeRail.readPaymentIntent(acctA, "pi_Eur1"));
    canned = () => answer(200, pi("pi_Cad1", "cad")); const cad = await refusal(() => stripeRail.readPaymentIntent(acctA, "pi_Cad1"));
    canned = () => answer(403, { error: { type: "invalid_request_error", code: "account_invalid", message: "The provided key does not have access to account (Sample)." } }); const removed = await refusal(() => stripeRail.readPaymentIntent(acctA, "pi_Cad1")), removedList = await refusal(() => stripeRail.listSucceededIntents(acctA, new Date(0)));
    canned = () => answer(404, { error: { type: "invalid_request_error", code: "resource_missing", message: "No such payment_intent (Sample)." } }); const missing = await refusal(() => stripeRail.readPaymentIntent(acctA, "pi_Nope1"));
    canned = () => answer(200, { object: "list", url: "/v1/payment_intents", has_more: false, data: [pi("pi_Eur2", "eur"), pi("pi_Cad2", "cad")] }); const listed = (await stripeRail.listSucceededIntents(acctA, new Date(0))).map((i) => i.id);
    ok("FO-7c2b review I2 pass (Stripe adapter): an intent in another currency is RailNotOurs, the list skips it and keeps the CAD one; a removed account is RailAccountGone on the read and the list; an intent not on the account is RailNotOurs",
      eur === "not ours" && cad === "read" && removed === "gone" && removedList === "gone" && missing === "not ours" && JSON.stringify(listed) === JSON.stringify(["pi_Cad2"]), { eur, cad, removed, removedList, missing, listed });
    // Through the hook: a rail whose read answers RailNotOurs (the EUR intent, or one the account does not hold) → 200, handled, nothing written.
    const notOursRail: CardRail = { ...rail, readPaymentIntent: async () => { throw new RailNotOurs("a payment in EUR is not ours"); } };
    const hookNotOurs = new PaymentAccounts(db, { rail: notOursRail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: "https://app.example.test", firmOfAccount: firmOfAccount(db), payments: new CardPayments({ rail: notOursRail, audit: auditEvent, money }) });
    const body = JSON.stringify({ ...fixture("payment_intent.succeeded").event, id: "evt_fo7c2b_eur", account: acctA, data: { object: { ...fixture("payment_intent.succeeded").event.data.object, id: "pi_Eur1", currency: "eur" } } });
    const r = await hookNotOurs.receive(Buffer.from(body), rail.sign(body)).then((x) => x, (e) => ({ thrown: String(e) }));
    const m4 = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_m4", "pi_Nowhere1");
    ok("FO-7c2b review I2 fail (break M2, m4): an EUR intent's event and an event naming an intent the account does not hold → 200 and handled once (never a 500 the processor retries for days), nothing recorded",
      JSON.stringify(r) === JSON.stringify({ received: true }) && sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_eur'`).includes("not ours") && m4.status === 200
      && sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_m4'`).includes("not ours") && count(`money_payment where stripe_payment_intent_id in ('pi_Eur1', 'pi_Nowhere1')`) === 0, [r, m4.body]); }
  { // m1: the decline words
    const cases = ["Card 4242  4242  4242  4242 was declined", "4242.4242.4242.4242", "\uff14\uff12\uff14\uff12\uff14\uff12\uff14\uff12\uff14\uff12\uff14\uff12\uff14\uff12\uff14\uff12", "exp 12-34", "a\u202edeclined\u202c b", "4242,4242,4242,4242", "4242 | 4242 | 4242 | 4242", "4242\u00ad4242\u00ad4242\u00ad4242", "\u0664\u0662\u0664\u0662\u0664\u0662\u0664\u0662\u0664\u0662"].map(declineWords);
    ok("FO-7c2b break m1 pass: card-shaped numbers with doubled spaces, dots or full-width digits, an expiry as 12-34 and direction-changing characters are all cut",
      !cases.some((w) => /\p{Nd}{4}|12-34|[\u202a-\u202e\u00ad]/u.test(w)) && cases[0] === "Card [number removed] was declined" && cases[4] === "adeclined b", cases);
    ok("FO-7c2b break m1 fail: ordinary words and a short code stay as the processor gave them", declineWords("Your card has insufficient funds.") === "Your card has insufficient funds." && declineWords("Error 402 from the bank") === "Error 402 from the bank" && declineWords("A fee of 12.50 was refused.") === "A fee of 12.50 was refused."); }
  { // m2: a person's payment that took the card's key
    const I7 = await invoice(A, PA), I8 = await invoice(A, PA), s8 = await page(acctA, A, I8), pi8 = await intentOf(acctA, s8.id);
    await withFirm(A, () => money.record(ctxOf(A, "user-R"), I7, { method: "E_TRANSFER", amountMinor: 1000, idempotencyKey: `card:${pi8}` }));
    rail.succeed(acctA, s8.id, new Date()); const h = await hook("payment_intent.succeeded", acctA, "evt_fo7c2b_m2", pi8);
    ok("FO-7c2b break m2 pass: a person's payment that used the key card:<intent> never blocks the card: 200, one CARD payment under the next free key",
      h.status === 200 && payments_(I8) === `1:CARD/OPERATING/100000/${pi8}` && sql(`select idempotency_key from money_payment where stripe_payment_intent_id = '${pi8}'`) === `card:${pi8}:2`, [h.body, payments_(I8)]);
    ok("FO-7c2b break m2 fail: the person's payment is untouched (still one E_TRANSFER of 10.00 on its own invoice)", payments_(I7) === "1:E_TRANSFER/OPERATING/1000/"); }
  { // nit 4: the event and the poll at the same moment on one paid intent
    const I9 = await invoice(A, PA), s9 = await page(acctA, A, I9), pi9 = await intentOf(acctA, s9.id); rail.succeed(acctA, s9.id, new Date());
    const [h, p1, p2] = await Promise.all([hook("checkout.session.completed", acctA, "evt_fo7c2b_race", pi9), poll.run(), hook("payment_intent.succeeded", acctA, "evt_fo7c2b_race_b", pi9)]);
    ok("FO-7c2b review nit 4 pass: the session's event, the poll and the intent's event at the same moment → one payment, one receipt, payment.succeeded once",
      h.status === 200 && p2.status === 200 && payments_(I9) === `1:CARD/OPERATING/100000/${pi9}` && receipts(I9) === 1 && succeeded(pi9) === 1, [h.body, p1, p2.body, payments_(I9)]);
    ok("FO-7c2b review nit 4 fail: and no 500 on either event (each handled, receipt stored)", count(`webhook_receipt where event_id in ('evt_fo7c2b_race', 'evt_fo7c2b_race_b') and handled_at is not null`) === 2); }
  { // m3: the firm removed us, then a paid event arrives
    const IB2 = await invoice(B, PB), sb2 = await page(acctB, B, IB2), pib2 = await intentOf(acctB, sb2.id); rail.succeed(acctB, sb2.id, new Date()); rail.deauthorize(acctB);
    const g1 = await hook("payment_intent.succeeded", acctB, "evt_fo7c2b_m3a", pib2), g2 = await hook("checkout.session.completed", acctB, "evt_fo7c2b_m3b", pib2);
    ok("FO-7c2b break m3 pass: a paid event of an account that can no longer be read → 200, written down once on that firm for a person to check (not lost silently)",
      g1.status === 200 && g2.status === 200 && count(`audit_event where firm_id = '${B}' and action = 'payment.card_not_recorded' and detail->>'intentId' = '${pib2}'`) === 1, [g1.body, g2.body]);
    ok("FO-7c2b break m3 fail: nothing is recorded on the invoice from an account we cannot read", payments_(IB2) === "0:"); }
  { // round 2 n2: a payment already booked, then the account removed, then another event of the same intent
    const acctC = await rail.createAccount({ firmId: A, idempotencyKey: "fo7c2b-acct-c" }); rail.set(acctC.id, { chargesEnabled: true, payoutsEnabled: true, requirementsDue: false });
    sql(`update money_payment_account set stripe_account_id = '${acctC.id}' where firm_id = '${A}'`);
    const I10 = await invoice(A, PA), s10 = await page(acctC.id, A, I10), pi10 = await intentOf(acctC.id, s10.id); rail.succeed(acctC.id, s10.id, new Date());
    await hook("checkout.session.completed", acctC.id, "evt_fo7c2b_n2a", pi10); rail.deauthorize(acctC.id);
    const n2 = await hook("payment_intent.succeeded", acctC.id, "evt_fo7c2b_n2b", pi10);
    ok("FO-7c2b round 2 n2 pass: an intent already recorded, its account then removed, a second event → 200 'already recorded', no 'could not be read' line",
      n2.status === 200 && payments_(I10) === `1:CARD/OPERATING/100000/${pi10}` && sql(`select outcome from webhook_receipt where event_id = 'evt_fo7c2b_n2b'`).includes("already recorded")
      && count(`audit_event where action = 'payment.card_not_recorded' and detail->>'intentId' = '${pi10}'`) === 0, n2.body);
    ok("FO-7c2b round 2 n2 fail: an intent not yet recorded on that removed account is still written down once (m3's line)", count(`audit_event where action = 'payment.card_not_recorded' and detail->>'why' = 'the account cannot be read'`) === 1); }

  // ------------------------------------------------------------------------------- the firm's day (Lead 6 on #4722)
  { // A card paid at 22:30 in the firm's zone is that day's payment, not the next UTC day's (utc-day-check).
    const zone = (await readFirmCalendar(db, A)).zone, AT = new Date("2026-12-04T03:30:00Z"), firmDay = localDate(zone, AT);
    const late = new InvoiceMoney(db, auditEvent, { now: () => AT }, null, undefined, async () => "ALL");
    const I11 = await invoice(A, PA), s11 = await page(acctA, A, I11), pi11 = await intentOf(acctA, s11.id);
    const r = await withFirm(A, () => db.$transaction((tx) => late.recordCard(tx, A, I11, { intentId: pi11, amountMinor: 100000, currency: "CAD" })));
    const on = sql(`select detail->>'receivedOn_after' from audit_event where action = 'payment.recorded' and detail->>'invoiceId' = '${I11}'`);
    ok("FO-7c2b firm day pass: a card paid at 03:30 UTC on 4 Dec, 22:30 on 3 Dec in the firm's zone, is received on the firm's day (3 Dec)",
      "paymentId" in r && zone === "America/Toronto" && firmDay === "2026-12-03" && on === firmDay, [zone, firmDay, on, r]);
    ok("FO-7c2b firm day fail: it is not the UTC day (4 Dec), which the old dayOf(now) gave", on !== AT.toISOString().slice(0, 10)); }

  // ------------------------------------------------------------------------------------------------- DW10: secrets
  const columns = sql(`select coalesce(string_agg(t, ' '), '') from (select row_to_json(a)::text t from money_payment_account a union all select row_to_json(w)::text from webhook_receipt w union all select row_to_json(e)::text from audit_event e union all select row_to_json(p)::text from money_payment p union all select row_to_json(m)::text from module_event m) x`);
  const spoken = [...said, columns, JSON.stringify(rail.calls())].join("\n");
  ok("FO-7c2b DW10 pass: no sk_, rk_ or whsec_ value in any answer, log line or column of the run (the signing values were in use throughout)", !SECRET.test(spoken) && !spoken.includes(hookSecret) && spoken.length > 1000);
  ok("FO-7c2b DW10 fail: the scan does catch a planted signing value and a planted key", SECRET.test(`x ${hookSecret} y`) && SECRET.test(["sk", "test", "0123456789abcdef"].join("_")));
  ok("FO-7c2b DW10 pass (P-567 (3)): no card payment went into trust and no trust entry was written: every CARD payment is OPERATING",
    count(`money_trust_entry`) === 0 && count(`money_payment where method = 'CARD' and received_into = 'TRUST'`) === 0 && count(`money_payment where method = 'CARD'`) >= 5);
  { const src = ["payments.ts", "poll.ts"].map((f) => readFileSync(join(STUDIO, "api", "src", "client-money", "card", f), "utf8")).join("\n"), m = readFileSync(join(STUDIO, "api", "src", "client-money", "invoices", "money.ts"), "utf8");
    const card = m.slice(m.indexOf("async recordCard("), m.indexOf("async sendCardReceipt("));
    ok("FO-7c2b DW10 fail: no card path names trust: the recorder's card method books into OPERATING only and the card files never write money_trust_entry or TRUST",
      card.includes('into: "OPERATING"') && !/TRUST|moneyTrustEntry|money_trust_entry/.test(card) && !/TRUST|moneyTrustEntry|money_trust_entry/.test(src)); }
} finally {
  await app?.close(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
