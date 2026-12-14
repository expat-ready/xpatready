// CONNECT-DISPUTES-REFUNDS (vendor audit item 3; FO-7c, R1.57; AG-6-1 rule 7, AG-6-23, AG-16-16; P-567 (3)): a chargeback or
// a failed card refund no longer leaves an invoice showing as paid. Every line of the row's Done when, each with a pass
// and a fail: paid → dispute created → Disputed and outstanding; lost → reversal recorded; won → Paid again; refund
// failed → the refund undone and the alert shows; the same event twice changes nothing; unknown event types ignored.
// A scratch database (every migration), a Nest app of PF-4's guard, PF-12's walls and the connected-accounts hook; the
// fake rail and signed fixture events built from Stripe's published types (tests/fixtures/connect-disputes-stripe/, each
// file says it is not recorded). No network, no key, live AI off, US$0.
//   tsx studio/tests/check_connect_disputes_refunds.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import Stripe from "stripe";
import { NOTIFICATION_KIND, fakeNotifications } from "../ports/notifications.ts";
import { PaymentAccounts } from "../api/src/client-money/card/account.ts";
import { CardDisputes, disputeState } from "../api/src/client-money/card/disputes.ts";
import { CardPayments } from "../api/src/client-money/card/payments.ts";
import { notPayable } from "../api/src/client-money/card/pay.ts";
import { fakeCardRail } from "../api/src/client-money/card/rail.ts";
import { StripeCardRail } from "../api/src/client-money/card/stripe-rail.ts";
import { FACTS_LATERAL, statusSql } from "../api/src/client-money/reads/status-sql.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), FIX = join(import.meta.dirname, "fixtures", "connect-disputes-stripe");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cdr_scratch_${process.pid}`, urlOf = (user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
type Fixture = { source: string; event: { id: string; account: string; type: string; data: { object: Record<string, unknown> } } };
const fixture = (name: string) => JSON.parse(readFileSync(join(FIX, `${name}.json`), "utf8")) as Fixture;

// ------------------------------------------------------------- the envelope: the fake and the Stripe adapter alike
const hookSecret = ["whsec", randomBytes(24).toString("hex")].join("_");
const stripeLib = new Stripe(["sk", "test", randomBytes(24).toString("hex")].join("_"));
const rail = fakeCardRail({ webhookSecret: hookSecret }), real = new StripeCardRail(stripeLib, hookSecret);
ok("CDR fixtures: five files, each says it is not recorded from Stripe and names the stripe package version and the date",
  readdirSync(FIX).length === 5 && readdirSync(FIX).every((f) => /NOT recorded from Stripe.*stripe` package 23\.1\.0.*14 Dec 2026/.test((JSON.parse(readFileSync(join(FIX, f), "utf8")) as Fixture).source)));
{ const env = (name: string, patch: Record<string, unknown> = {}) => { const f = fixture(name).event, b = JSON.stringify({ ...f, data: { object: { ...f.data.object, ...patch } } }); return [rail.verifyEvent(b, rail.sign(b)), real.verifyEvent(b, rail.sign(b))]; };
  const [df, dr] = env("charge.dispute.created"), [cf] = env("charge.dispute.closed"), [rf, rr] = env("refund.failed");
  ok("CDR envelope pass (fake and Stripe adapter alike): a dispute event names its dispute, a refund event its refund",
    JSON.stringify(df) === JSON.stringify(dr) && df.dispute === "dp_SampleCdr" && cf.dispute === "dp_SampleCdr" && JSON.stringify(rf) === JSON.stringify(rr) && rf.refund === "re_SampleCdr", [df, rf]);
  const [bad] = env("charge.dispute.created", { id: "not-a-dispute" }), [badR] = env("refund.failed", { id: "pyr_x" });
  ok("CDR envelope fail: an object id not shaped as a dispute or a card refund names none (null)", bad.dispute === null && badR.refund === null, [bad, badR]); }
ok("CDR states pass: Stripe's statuses map to OPEN (needs_response, under_review, warning_needs_response, appeal_*, an unknown word), LOST (lost), WON (won, warning_closed, prevented)",
  ["needs_response", "under_review", "warning_needs_response", "warning_under_review", "appeal_needs_response", "appeal_under_review", "something_new"].every((s) => disputeState(s) === "OPEN")
  && disputeState("lost") === "LOST" && ["won", "warning_closed", "prevented"].every((s) => disputeState(s) === "WON"));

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
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { StripeConnectHookController, connectRawBody } = await import("../api/src/client-money/card/routes.ts");
const { firmOfAccount } = await import("../api/src/features/client-money-card.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { InvoiceMoney } = await import("../api/src/client-money/invoices/money.ts");
const { InvoiceDrafts } = await import("../api/src/client-money/invoices/drafts.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { Refunds } = await import("../api/src/client-money/invoices/refunds.ts");
const { MoneySummary } = await import("../api/src/client-money/reports/summary.ts");
const { MoneyStatement } = await import("../api/src/client-money/reports/statement.ts");
const { openSql } = await import("../api/src/client-money/reports/metrics.ts");

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const local = new LocalIdentity("cdr-check-signing-key-0123456789abcdef01", () => clock.now());
const notes = fakeNotifications();
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
let app: { close(): Promise<void> } | null = null;
try {
  const moneyOf = (db: InstanceType<typeof Db>) => new InvoiceMoney(db, auditEvent, { now: () => new Date() }, null, undefined, async () => "ALL");
  const accounts = { provide: PaymentAccounts, useFactory: (db: InstanceType<typeof Db>) => new PaymentAccounts(db, { rail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: "https://app.example.test", firmOfAccount: firmOfAccount(db),
    notifications: notes, ...(() => { const payments = new CardPayments({ rail, audit: auditEvent, money: moneyOf(db) }); return { payments, disputes: new CardDisputes({ rail, audit: auditEvent, notifications: notes, payments }) }; })() }), inject: [Db] };
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, accounts];
  @Module({ controllers: [StripeConnectHookController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); connectRawBody(nest as never); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`, db = nest.get(Db);
  const read = async (r: Response): Promise<Res> => { const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b }; };
  const money = moneyOf(db), drafts = new InvoiceDrafts(db, auditEvent, undefined, undefined, async () => "ALL");

  await seedSampleFirms(owner); await seedSampleFirmsFrontOffice(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const staff = (actor: string, firm: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${firm}'`);
  const ctxOf = (firm: string, actor: string) => ({ firmId: firm, staffId: staff(actor, firm), keys: [], authTime: Date.now() / 1000 }) as never;
  const ACT = { [A]: "user-R", [B]: "user-S" };
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:CDR', now())`);
  const person = (firm: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Client', 'Sample', 'cdr.${Math.random().toString(36).slice(2)}@example.org', 'seed:CDR', now()) returning id`);
  const PA = person(A), PB = person(B);
  /** An issued invoice of one 1,000.00 fee line (Sample), through FO-7b's own issue, due in 30 days. */
  const invoice = async (firm: string, party: string) => {
    const id = sql(`insert into money_invoice (firm_id, person_id, currency, created_by, updated_at) values ('${firm}', '${party}', 'CAD', 'seed:CDR', now()) returning id`);
    sql(`insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency) values ('${firm}', '${id}', 1, 'FEE', 'Professional fee (Sample)', 1, 100000, 100000, 0, 0, 'CAD')`);
    await withFirm(firm, () => money.issue(ctxOf(firm, ACT[firm]), id, { dueDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10) }));
    return id;
  };
  const connect = async (firm: string) => {
    const { id } = await rail.createAccount({ firmId: firm, idempotencyKey: `cdr-${firm}` });
    rail.set(id, { chargesEnabled: true, payoutsEnabled: true, requirementsDue: false });
    sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${firm}', '${id}', 'ACTIVE', true, true, now())`);
    return id;
  };
  const acctA = await connect(A), acctB = await connect(B);
  let n = 0;
  /** An invoice paid by card through the hook (the processor's own event), as FO-7c2b records it. Answers its intent. */
  const paidByCard = async (firm: string, account: string, inv: string, amountMinor = 100000) => {
    const s = await rail.createHostedPayment({ account, amountMinor, currency: "CAD", description: "Invoice (Sample)", metadata: { firm_id: firm, invoice_id: inv },
      successUrl: "https://app.example.test/done", cancelUrl: "https://app.example.test/back", idempotencyKey: `cdr-page-${++n}` });
    const e = rail.pageEvent(s.id, "pay")!; const r = await post(e.body, e.signature);
    if (r.status !== 200) throw new Error(`pay hook ${r.status}`);
    return sql(`select stripe_payment_intent_id from money_payment where invoice_id = '${inv}'`);
  };
  const post = async (body: string, signature: string | undefined) => read(await fetch(`${base}/api/hooks/stripe-connect`, { method: "POST", headers: { "content-type": "application/json", ...(signature ? { "stripe-signature": signature } : {}) }, body }));
  /** A fixture event (`name`) about `objectId` on `account`, under event id `id`, signed by the fake processor and posted. */
  const hook = async (name: string, account: string, id: string, objectId: string, patch: Record<string, unknown> = {}, sign = true) => {
    const f = fixture(name).event, body = JSON.stringify({ ...f, id, account, data: { object: { ...f.data.object, id: objectId, ...patch } } });
    return post(body, sign ? rail.sign(body) : undefined);
  };
  const view = async (firm: string, inv: string) => withFirm(firm, () => drafts.read(ctxOf(firm, ACT[firm]), inv));
  const count = (q: string) => Number(sql(`select count(*) from ${q}`));
  const steps = (dp: string) => sql(`select coalesce(string_agg(state::text || '/' || amount_minor, ',' order by seq), '') from money_card_dispute where stripe_dispute_id = '${dp}'`);
  const outcome = (ev: string) => sql(`select coalesce(max(outcome), '') from webhook_receipt where event_id = '${ev}'`);
  const sqlStatus = async (firm: string, inv: string) => (await withFirm(firm, () => db.$queryRaw<{ s: string; due: bigint }[]>(Prisma.sql`select ${statusSql(new Date().toISOString().slice(0, 10))} as s, money_invoice_due(i.firm_id, i.id) as due from money_invoice i, ${FACTS_LATERAL} where i.firm_id = ${firm}::uuid and i.id = ${inv}::uuid`))).map((r) => ({ s: r.s, due: Number(r.due) }))[0];
  const ownersA = Number(sql(`select count(distinct s.id) from platform_staff s join platform_role_grant g on g.firm_id = s.firm_id and g.staff_id = s.id where s.firm_id = '${A}' and s.status = 'ACTIVE' and g.role = 'OWNER' and g.ended_at is null`));
  const alerts = (kind: string) => notes.sent().filter((x) => x.kind === kind && x.item.id === A).length;

  // ------------------------------------------------------------------------- dispute created: Disputed, outstanding
  const I1 = await invoice(A, PA), pi1 = await paidByCard(A, acctA, I1);
  const v0 = await view(A, I1);
  ok("CDR setup: the invoice paid by card through the hook reads Paid, nothing due", v0.statusWord === "Paid" && v0.dueMinor === 0 && v0.paidMinor === 100000, v0);
  rail.dispute(acctA, pi1, "dp_Cdr1", "needs_response");
  const c1 = await hook("charge.dispute.created", acctA, "evt_cdr_created_1", "dp_Cdr1");
  const v1 = await view(A, I1), s1 = await sqlStatus(A, I1);
  ok("CDR dispute pass: charge.dispute.created → the invoice reads Disputed (never Paid), 1,000.00 outstanding, one OPEN step, one audit line payment.card_disputed, each Owner alerted",
    c1.status === 200 && v1.statusWord === "Disputed" && v1.dueMinor === 100000 && v1.paidMinor === 0 && steps("dp_Cdr1") === "OPEN/100000"
    && count(`audit_event where action = 'payment.card_disputed' and entity_key = '${I1}' and actor = 'system:stripe-connect'`) === 1 && ownersA > 0 && alerts(NOTIFICATION_KIND.CARD_PAYMENT_DISPUTED) === ownersA, [c1, v1, steps("dp_Cdr1"), outcome("evt_cdr_created_1")]);
  ok("CDR dispute pass (the SQL twin and the database agree): the list's status reads Disputed and money_invoice_due is 1,000.00", s1.s === "Disputed" && Number(s1.due) === 100000, s1);
  ok("CDR dispute fail: a disputed invoice takes no new card pay link (no second charge while the bank holds the money)", notPayable(v1)?.code === "DISPUTED", notPayable(v1));
  const again = await hook("charge.dispute.created", acctA, "evt_cdr_created_1", "dp_Cdr1");
  const upd = await hook("charge.dispute.updated", acctA, "evt_cdr_updated_1", "dp_Cdr1", { status: "under_review" });
  ok("CDR idempotent fail: the same event id again → stored once, nothing more written; an update that leaves it open → no new step, no new line",
    again.status === 200 && count(`webhook_receipt where event_id = 'evt_cdr_created_1'`) === 1 && upd.status === 200 && steps("dp_Cdr1") === "OPEN/100000"
    && count(`audit_event where action = 'payment.card_disputed' and entity_key = '${I1}'`) === 1 && outcome("evt_cdr_updated_1").includes("no change"), [outcome("evt_cdr_updated_1"), steps("dp_Cdr1")]);
  // The body's figures are never trusted: a forged amount in the event changes nothing, the rail's read is what counts.
  const forged = await hook("charge.dispute.updated", acctA, "evt_cdr_forged_1", "dp_Cdr1", { amount: 1, status: "won" });
  ok("CDR body fail: an event whose body says won for 0.01 while the processor says open → nothing changes (the rail's read is what counts)",
    forged.status === 200 && steps("dp_Cdr1") === "OPEN/100000" && (await view(A, I1)).statusWord === "Disputed", steps("dp_Cdr1"));

  // ------------------------------------------------------------------------- dispute lost: reversal recorded
  rail.dispute(acctA, pi1, "dp_Cdr1", "lost");
  const lost = await hook("charge.dispute.closed", acctA, "evt_cdr_closed_1", "dp_Cdr1");
  const v2 = await view(A, I1), s2 = await sqlStatus(A, I1);
  ok("CDR lost pass: charge.dispute.closed (lost) → the reversal recorded (a LOST step, audit line payment.card_dispute_lost), the invoice reads Open with 1,000.00 outstanding, never Paid",
    lost.status === 200 && steps("dp_Cdr1") === "OPEN/100000,LOST/100000" && count(`audit_event where action = 'payment.card_dispute_lost' and entity_key = '${I1}'`) === 1
    && v2.statusWord === "Open" && v2.dueMinor === 100000 && s2.s === "Open" && Number(s2.due) === 100000 && notPayable(v2) === null, [v2, s2, steps("dp_Cdr1")]);
  const lostAgain = await hook("charge.dispute.closed", acctA, "evt_cdr_closed_1b", "dp_Cdr1");
  ok("CDR lost fail: a second closed event (another id) for the same lost dispute → no second reversal", lostAgain.status === 200 && steps("dp_Cdr1") === "OPEN/100000,LOST/100000" && count(`audit_event where action = 'payment.card_dispute_lost'`) === 1, steps("dp_Cdr1"));

  // ------------------------------------------------------------------------- dispute won: Paid again
  const I2 = await invoice(A, PA), pi2 = await paidByCard(A, acctA, I2);
  rail.dispute(acctA, pi2, "dp_Cdr2", "warning_needs_response");
  await hook("charge.dispute.created", acctA, "evt_cdr_created_2", "dp_Cdr2");
  const mid = await view(A, I2);
  rail.dispute(acctA, pi2, "dp_Cdr2", "won");
  const won = await hook("charge.dispute.closed", acctA, "evt_cdr_closed_2", "dp_Cdr2");
  const v3 = await view(A, I2), s3 = await sqlStatus(A, I2);
  ok("CDR won pass: open (Disputed) then charge.dispute.closed (won) → Paid again, nothing due, a WON step and one audit line payment.card_dispute_won",
    mid.statusWord === "Disputed" && won.status === 200 && v3.statusWord === "Paid" && v3.dueMinor === 0 && s3.s === "Paid" && Number(s3.due) === 0 && steps("dp_Cdr2") === "OPEN/100000,WON/100000"
    && count(`audit_event where action = 'payment.card_dispute_won' and entity_key = '${I2}'`) === 1, [v3, s3]);
  // Out of order: the closed event first, the created event after it: the rail's read (won) stands.
  const I3 = await invoice(A, PA), pi3 = await paidByCard(A, acctA, I3);
  rail.dispute(acctA, pi3, "dp_Cdr3", "lost");
  await hook("charge.dispute.closed", acctA, "evt_cdr_closed_3", "dp_Cdr3");
  await hook("charge.dispute.created", acctA, "evt_cdr_created_3", "dp_Cdr3");
  ok("CDR order fail: closed (lost) arrives before created → one LOST step; the late created event changes nothing (it reads the processor's state now)",
    steps("dp_Cdr3") === "LOST/100000" && (await view(A, I3)).statusWord === "Open", steps("dp_Cdr3"));

  // ------------------------------------------------------------------------- not ours
  const IB = await invoice(B, PB), piB = await paidByCard(B, acctB, IB);
  rail.dispute(acctB, piB, "dp_CdrB", "needs_response");
  const crossAcct = await hook("charge.dispute.created", acctA, "evt_cdr_cross_1", "dp_CdrB");
  const unknownAcct = await hook("charge.dispute.created", "acct_1UnknownCdr", "evt_cdr_cross_2", "dp_CdrB");
  ok("CDR walls fail: firm B's dispute sent on firm A's account → not read there (not ours), nothing written; an unknown account → no receipt; firm B's invoice still Paid",
    crossAcct.status === 200 && outcome("evt_cdr_cross_1").includes("not ours") && count(`money_card_dispute where stripe_dispute_id = 'dp_CdrB'`) === 0
    && unknownAcct.status === 200 && count(`webhook_receipt where event_id = 'evt_cdr_cross_2'`) === 0 && (await view(B, IB)).statusWord === "Paid", outcome("evt_cdr_cross_1"));
  const unsigned = await hook("charge.dispute.created", acctB, "evt_cdr_unsigned", "dp_CdrB", {}, false);
  ok("CDR door fail: an unsigned dispute event → 400, nothing stored", unsigned.status === 400 && count(`webhook_receipt where event_id = 'evt_cdr_unsigned'`) === 0 && count(`money_card_dispute where stripe_dispute_id = 'dp_CdrB'`) === 0, unsigned.body);
  const unknownType = await hook("charge.dispute.created", acctB, "evt_cdr_funds", "dp_CdrB", {}, true).then(async () => {
    const f = fixture("charge.dispute.created").event, body = JSON.stringify({ ...f, id: "evt_cdr_funds_withdrawn", type: "charge.dispute.funds_withdrawn", account: acctB, data: { object: { ...f.data.object, id: "dp_CdrB" } } });
    return post(body, rail.sign(body));
  });
  ok("CDR unknown fail: an event type the hook does not handle (charge.dispute.funds_withdrawn) → 200, no receipt, nothing written",
    unknownType.status === 200 && count(`webhook_receipt where event_id = 'evt_cdr_funds_withdrawn'`) === 0, unknownType.body);

  // ------------------------------------------------------------------------- refund failed: undone, the alert shows
  const I4 = await invoice(A, PA), pi4 = await paidByCard(A, acctA, I4), pay4 = sql(`select id from money_payment where invoice_id = '${I4}'`);
  // A card refund of 300.00 as FO-7c part 3 will write it (route CARD, the processor's refund id).
  sql(`select set_config('app.firm_id', '${A}', false); insert into money_refund (firm_id, payment_id, amount_minor, currency, reason, route, stripe_refund_id, idempotency_key, created_by) values ('${A}', '${pay4}', 30000, 'CAD', 'Sample refund', 'CARD', 're_Cdr4', 'cdr-refund-4', 'seed:CDR')`);
  rail.refundState(acctA, pi4, "re_Cdr4", "succeeded", 30000);
  const before4 = await view(A, I4);
  const okUpd = await hook("refund.updated", acctA, "evt_cdr_refund_ok", "re_Cdr4");
  ok("CDR refund fail: refund.updated with the refund succeeded → nothing recorded (no failure row, no line); the invoice Part paid, 300.00 due",
    okUpd.status === 200 && before4.statusWord === "Part paid" && before4.dueMinor === 30000 && count(`money_refund_failure`) === 0 && outcome("evt_cdr_refund_ok").includes("succeeded: nothing"), [before4, outcome("evt_cdr_refund_ok")]);
  rail.refundState(acctA, pi4, "re_Cdr4", "failed", 30000, "expired_or_canceled_card");
  const a0 = alerts(NOTIFICATION_KIND.CARD_REFUND_FAILED);
  const failed = await hook("refund.failed", acctA, "evt_cdr_refund_failed", "re_Cdr4");
  const v4 = await view(A, I4), s4 = await sqlStatus(A, I4);
  ok("CDR refund pass: refund.failed → the refund is undone (one money_refund_failure row; the invoice reads Paid again, 1,000.00 paid: the 300.00 is the client's again, owed back), one audit line payment.card_refund_failed, each Owner alerted",
    failed.status === 200 && count(`money_refund_failure where reason = 'expired_or_canceled_card'`) === 1 && v4.statusWord === "Paid" && v4.paidMinor === 100000 && s4.s === "Paid" && Number(s4.due) === 0
    && count(`audit_event where action = 'payment.card_refund_failed' and entity = 'money_refund' and summary like '%owed back to the client%'`) === 1 && alerts(NOTIFICATION_KIND.CARD_REFUND_FAILED) - a0 === ownersA && ownersA > 0, [v4, s4, outcome("evt_cdr_refund_failed")]);
  const failedAgain = await hook("refund.updated", acctA, "evt_cdr_refund_failed_2", "re_Cdr4");
  ok("CDR refund idempotent fail: the same failure in another event (refund.updated, status failed) → already recorded, no second row or line",
    failedAgain.status === 200 && count(`money_refund_failure`) === 1 && count(`audit_event where action = 'payment.card_refund_failed'`) === 1 && outcome("evt_cdr_refund_failed_2").includes("already recorded"), outcome("evt_cdr_refund_failed_2"));
  rail.refundState(acctA, pi4, "re_CdrNotOurs", "failed", 30000, "declined");
  const strange = await hook("refund.failed", acctA, "evt_cdr_refund_strange", "re_CdrNotOurs");
  ok("CDR refund fail: a failed refund this firm never made (the firm's own dashboard) → ignored, nothing written", strange.status === 200 && count(`money_refund_failure`) === 1 && outcome("evt_cdr_refund_strange").includes("ignored"), outcome("evt_cdr_refund_strange"));

  // ------------------------------------------------------------------------- breaker round 1 (each Major: a fail test)
  const refunds = new Refunds(db, auditEvent, { now: () => new Date() }, async () => "ALL" as never);
  const tryIt = async <T>(f: () => Promise<T>): Promise<{ ok: true; v: T } | { ok: false; status: number; code: string }> => { try { return { ok: true, v: await f() }; } catch (e) { const r = (e as { getResponse?: () => { code?: string } }).getResponse?.(); return { ok: false, status: (e as { getStatus?: () => number }).getStatus?.() ?? 500, code: String(r?.code ?? (e as Error).message) }; } };
  // M1: the dispute arrives before the payment's own event: the payment is recorded first, then disputed; never dropped.
  const I5 = await invoice(A, PA);
  const s5 = await rail.createHostedPayment({ account: acctA, amountMinor: 100000, currency: "CAD", description: "Invoice (Sample)", metadata: { firm_id: A, invoice_id: I5 }, successUrl: "https://app.example.test/done", cancelUrl: "https://app.example.test/back", idempotencyKey: `cdr-page-${++n}` });
  rail.succeed(acctA, s5.id, new Date());
  const pi5 = (await rail.readPaymentIntent(acctA, `pi_Fake${s5.id.split("_").pop()}`)).id;
  rail.dispute(acctA, pi5, "dp_Cdr5", "needs_response");
  const early = await hook("charge.dispute.created", acctA, "evt_cdr_early_5", "dp_Cdr5");
  const v5 = await view(A, I5);
  const late = rail.event("payment_intent.succeeded", acctA, { id: pi5, object: "payment_intent", status: "succeeded" }, "evt_cdr_late_5"); await post(late.body, late.signature);
  ok("CDR break M1 fail→pass: a dispute before its payment's event → the payment is recorded (once) and the invoice reads Disputed with 1,000.00 outstanding; the late payment event records no second payment",
    early.status === 200 && v5.statusWord === "Disputed" && v5.dueMinor === 100000 && steps("dp_Cdr5") === "OPEN/100000" && count(`money_payment where invoice_id = '${I5}'`) === 1 && (await view(A, I5)).statusWord === "Disputed", [v5, outcome("evt_cdr_early_5")]);
  // M2: a payment lost to a chargeback is not refunded again.
  const pay1 = sql(`select id from money_payment where invoice_id = '${I1}'`);
  const r2 = await tryIt(() => withFirm(A, () => refunds.refund(ctxOf(A, "user-R"), pay1, { amountMinor: 100000, method: "BANK_TRANSFER", reason: "Sample", idempotencyKey: "cdr-m2-refund-1" })));
  const st2 = await withFirm(A, () => db.$transaction((tx) => refunds.standing(tx as never, A, pay1)));
  ok("CDR break M2 fail: a card payment lost to the bank → nothing left to refund (409 OVER_REFUND; the refund offer is 0.00), so the client is never paid back twice",
    !r2.ok && r2.status === 409 && r2.code === "OVER_REFUND" && st2?.refundableMinor === 0 && count(`money_refund where payment_id = '${pay1}'`) === 0, [r2, st2]);
  // M3: a lost dispute on a partly refunded payment holds back only what the payment still pays: Open, not Refunded.
  const I6 = await invoice(A, PA), pi6 = await paidByCard(A, acctA, I6), pay6 = sql(`select id from money_payment where invoice_id = '${I6}'`);
  const r6 = await tryIt(() => withFirm(A, () => refunds.refund(ctxOf(A, "user-R"), pay6, { amountMinor: 30000, method: "BANK_TRANSFER", reason: "Sample", idempotencyKey: "cdr-m3-refund-6" })));
  rail.dispute(acctA, pi6, "dp_Cdr6", "lost"); await hook("charge.dispute.closed", acctA, "evt_cdr_closed_6", "dp_Cdr6");
  rail.dispute(acctA, pi6, "dp_Cdr6b", "lost"); await hook("charge.dispute.closed", acctA, "evt_cdr_closed_6b", "dp_Cdr6b");
  const v6 = await view(A, I6), s6 = await sqlStatus(A, I6);
  ok("CDR break M3 (and m1) fail: refunded 300.00, then two lost disputes of 1,000.00 → held back only 700.00: the invoice reads Open with 1,000.00 due (never Refunded, never more than its total), and takes a pay link",
    r6.ok && v6.statusWord === "Open" && v6.dueMinor === 100000 && s6.s === "Open" && s6.due === 100000 && notPayable(v6) === null, [r6, v6, s6]);
  // M4: no money by hand on a Disputed invoice.
  const I7 = await invoice(A, PA), pi7 = await paidByCard(A, acctA, I7);
  rail.dispute(acctA, pi7, "dp_Cdr7", "needs_response"); await hook("charge.dispute.created", acctA, "evt_cdr_created_7", "dp_Cdr7");
  const h7 = await tryIt(() => withFirm(A, () => money.record(ctxOf(A, "user-R"), I7, { method: "BANK_TRANSFER", amountMinor: 100000, idempotencyKey: "cdr-m4-pay-7" })));
  ok("CDR break M4 fail: a payment recorded by hand on a Disputed invoice → 409 DISPUTED, nothing saved", !h7.ok && h7.status === 409 && h7.code === "DISPUTED" && count(`money_payment where invoice_id = '${I7}'`) === 1, h7);
  // Review round 2 (R2-I2): trust never pays a Disputed invoice (the same firm with trust on; no balance, so a payable invoice says NOT_AVAILABLE).
  sql(`select set_config('app.firm_id', '${A}', false); update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'seed:CDR', trust_answered_at = now() where firm_id = '${A}'`);
  const { applyTrust } = await import("../api/src/client-money/trust/money-out.ts");
  const tr = (inv: string) => tryIt(() => withFirm(A, () => db.$transaction((tx) => applyTrust(tx as never, auditEvent, { firmId: A, by: "staff:cdr", today: new Date().toISOString().slice(0, 10), invoiceId: inv, amountMinor: 100 }))));
  const t7 = await tr(I7), t1 = await tr(I1);
  ok("CDR review R2-I2 fail: paying a Disputed invoice from trust → 409 DISPUTED, no trust entry; an Open invoice is refused for another reason (no balance)",
    !t7.ok && t7.status === 409 && t7.code === "DISPUTED" && !t1.ok && t1.code !== "DISPUTED" && count(`money_trust_entry where invoice_id in ('${I7}', '${I1}')`) === 0, [t7, t1]);
  // Break round 2 (R2-M1, R2-m1, R2-m4): the held amount decides, never the status word.
  const { WriteOffs } = await import("../api/src/client-money/write-offs/write-off.ts");
  const wo = new WriteOffs(db as never, auditEvent, { now: () => new Date() }, async () => "ALL");
  const w7 = await tryIt(() => withFirm(A, () => wo.writeOff(ctxOf(A, "user-R"), I7, { reason: "Sample write-off" })));
  ok("CDR break R2-m1 fail: a Disputed invoice cannot be written off (409 DISPUTED, no write-off)", !w7.ok && w7.status === 409 && w7.code === "DISPUTED" && count(`money_write_off where invoice_id = '${I7}'`) === 0, w7);
  const IW = await invoice(A, PA), piW = await paidByCard(A, acctA, IW, 50000);
  const wW = await tryIt(() => withFirm(A, () => wo.writeOff(ctxOf(A, "user-R"), IW, { reason: "Sample write-off" })));
  rail.dispute(acctA, piW, "dp_CdrW", "needs_response"); await hook("charge.dispute.created", acctA, "evt_cdr_created_w", "dp_CdrW");
  const vW = await view(A, IW);
  const hW = await tryIt(() => withFirm(A, () => money.record(ctxOf(A, "user-R"), IW, { method: "BANK_TRANSFER", amountMinor: 50000, idempotencyKey: "cdr-r2m1-pay-w" })));
  const tW = await tr(IW);
  ok("CDR break R2-M1 fail: a Written off invoice whose card payment is then disputed (500.00 held) → a hand payment and a trust payment are both refused 409 DISPUTED, nothing saved",
    wW.ok && vW.statusWord === "Written off" && vW.dueMinor === 50000 && !hW.ok && hW.code === "DISPUTED" && !tW.ok && tW.code === "DISPUTED"
      && count(`money_payment where invoice_id = '${IW}'`) === 1 && count(`money_trust_entry where invoice_id = '${IW}'`) === 0, [wW, vW, hW, tW]);
  const IR = await invoice(A, PA), piR = await paidByCard(A, acctA, IR), payR = sql(`select id from money_payment where invoice_id = '${IR}'`);
  sql(`select set_config('app.firm_id', '${A}', false); insert into money_refund (firm_id, payment_id, amount_minor, currency, reason, route, stripe_refund_id, idempotency_key, created_by) values ('${A}', '${payR}', 100000, 'CAD', 'Sample refund', 'CARD', 're_CdrR', 'cdr-refund-r', 'seed:CDR')`);
  rail.dispute(acctA, piR, "dp_CdrR", "needs_response"); await hook("charge.dispute.created", acctA, "evt_cdr_created_r", "dp_CdrR");
  const hR = await tryIt(() => withFirm(A, () => money.record(ctxOf(A, "user-R"), IR, { method: "BANK_TRANSFER", amountMinor: 100000, idempotencyKey: "cdr-r2m4-pay-r" })));
  ok("CDR break R2-m4 fail: a dispute on a payment already refunded in full holds nothing → a bank payment is recorded", hR.ok, hR);
  // Review round 2 (R2-I1): a dispute step waits for the invoice's lock, as a refund or a payment takes it.
  const I9 = await invoice(A, PA), pi9 = await paidByCard(A, acctA, I9);
  rail.dispute(acctA, pi9, "dp_Cdr9", "needs_response");
  let during = "x";
  await withFirm(A, () => db.$transaction(async (tx) => {
    await tx.$queryRaw`select 1 from money_invoice where firm_id = ${A}::uuid and id = ${I9}::uuid for update`;
    const pending = hook("charge.dispute.created", acctA, "evt_cdr_lock_9", "dp_Cdr9");
    await new Promise((r) => setTimeout(r, 1500));
    during = steps("dp_Cdr9");
    void pending.catch(() => undefined);
  }, { timeout: 20_000 }));
  for (let i = 0; i < 40 && steps("dp_Cdr9") === ""; i++) await new Promise((r) => setTimeout(r, 250));
  ok("CDR review R2-I1 fail: while a refund or payment holds the invoice's lock, the dispute event waits (nothing written), then writes its step once the lock is released",
    during === "" && steps("dp_Cdr9") === "OPEN/100000" && (await view(A, I9)).statusWord === "Disputed", { during, after: steps("dp_Cdr9") });
  // M5: credit kept from a disputed payment: the line says to reverse it.
  const I8 = await invoice(A, PA), pi8 = await paidByCard(A, acctA, I8, 150000), pay8 = sql(`select id from money_payment where invoice_id = '${I8}'`);
  const k8 = await tryIt(() => withFirm(A, () => refunds.choose(ctxOf(A, "user-R"), pay8, { choice: "KEEP_AS_CREDIT" })));
  rail.dispute(acctA, pi8, "dp_Cdr8", "lost"); await hook("charge.dispute.closed", acctA, "evt_cdr_closed_8", "dp_Cdr8");
  ok("CDR break M5 fail: 500.00 kept as credit from a payment then lost to the bank → the reversal's line names the kept credit to reverse (keptCreditMinor 50000)",
    k8.ok && count(`audit_event where action = 'payment.card_dispute_lost' and entity_key = '${I8}' and summary like '%reverse the kept credit%' and (detail->>'keptCreditMinor')::int = 50000`) === 1, [k8, sql(`select summary from audit_event where action = 'payment.card_dispute_lost' and entity_key = '${I8}'`)]);

  // ------------------------------------------------------------------------- review round 1 I1: the reports agree with the invoice
  const PZ = person(A);
  const IZ1 = await invoice(A, PZ), piZ1 = await paidByCard(A, acctA, IZ1);
  rail.dispute(acctA, piZ1, "dp_CdrZ1", "needs_response"); await hook("charge.dispute.created", acctA, "evt_cdr_z1", "dp_CdrZ1");
  const IZ2 = await invoice(A, PZ), piZ2 = await paidByCard(A, acctA, IZ2);
  rail.dispute(acctA, piZ2, "dp_CdrZ2", "lost"); await hook("charge.dispute.closed", acctA, "evt_cdr_z2", "dp_CdrZ2");
  const IZ3 = await invoice(A, PZ), piZ3 = await paidByCard(A, acctA, IZ3), payZ3 = sql(`select id from money_payment where invoice_id = '${IZ3}'`);
  sql(`select set_config('app.firm_id', '${A}', false); insert into money_refund (firm_id, payment_id, amount_minor, currency, reason, route, stripe_refund_id, idempotency_key, created_by) values ('${A}', '${payZ3}', 30000, 'CAD', 'Sample refund', 'CARD', 're_CdrZ3', 'cdr-refund-z3', 'seed:CDR')`);
  rail.refundState(acctA, piZ3, "re_CdrZ3", "failed", 30000, "declined"); await hook("refund.failed", acctA, "evt_cdr_z3", "re_CdrZ3");
  const IZ4 = await invoice(A, PZ), piZ4 = await paidByCard(A, acctA, IZ4);
  rail.dispute(acctA, piZ4, "dp_CdrZ4", "warning_needs_response"); await hook("charge.dispute.created", acctA, "evt_cdr_z4a", "dp_CdrZ4");
  rail.dispute(acctA, piZ4, "dp_CdrZ4", "won"); await hook("charge.dispute.closed", acctA, "evt_cdr_z4b", "dp_CdrZ4");
  const views = await Promise.all([IZ1, IZ2, IZ3, IZ4].map((i) => view(A, i)));
  const owed = views.reduce((t, v) => t + v.dueMinor, 0), extra = views.reduce((t, v) => t + v.extraMinor, 0);
  const ALL = async () => "ALL" as never, ctxZ = ctxOf(A, "user-R");
  const sum = await withFirm(A, () => new MoneySummary(db, ALL).summary(ctxZ, "person", PZ)), cad = sum.totals.find((t: { currency: string }) => t.currency === "CAD") as { owedMinor: number; waitingMinor: number };
  const st = await withFirm(A, () => new MoneyStatement(db, ALL).statement(ctxZ, "person", PZ, {})) as unknown as { accounts: { account: string; currency: string; closingMinor: number }[]; items: { kind: string; amountMinor: number }[] };
  const inv = st.accounts.find((a) => a.account === "INVOICES" && a.currency === "CAD");
  const fr = { firmId: A, who: (x: string) => Prisma.sql`${Prisma.raw(x)}.firm_id = ${A}::uuid`, zone: "UTC", from: null, to: null };
  const ageing = await withFirm(A, () => db.$queryRaw<{ due: bigint }[]>`select o.due::bigint as due from (${openSql(fr as never, new Date().toISOString().slice(0, 10))}) o where o.person_id = ${PZ}::uuid`);
  const aged = ageing.reduce((t, r) => t + Number(r.due), 0);
  // Fresh review F-I1: fees collected (both money dashboards) leaves out what the bank holds back and counts a failed refund as never paid out.
  const { collectedSql } = await import("../api/src/client-money/reports/metrics.ts");
  const frZ = { ...fr, who: (x: string) => Prisma.sql`${Prisma.raw(x)}.firm_id = ${A}::uuid and ${Prisma.raw(x)}.person_id = ${PZ}::uuid` };
  const coll = await withFirm(A, () => db.$queryRaw<{ currency: string; amount: string }[]>`${collectedSql(frZ as never)}`);
  const collected = Number(coll.find((r) => r.currency === "CAD")?.amount ?? 0);
  ok("CDR fresh review F-I1 fail: fees collected for that client → 2,000.00 (the open and the lost dispute held back, the failed refund never paid out, the won one paid)", collected === 200000, coll);
  ok("CDR review I1 pass: one client with an open dispute, a lost one, a failed refund and a won one → the invoices owe 2,000.00, and the summary's owed, the statement's closing balance and the ageing report's due say the same",
    views.map((v) => v.statusWord).join(",") === "Disputed,Open,Paid,Paid" && owed === 200000 && extra === 0 && cad?.owedMinor === owed && inv?.closingMinor === owed && aged === owed
    && st.items.some((x) => x.kind === "CARD_DISPUTE" && x.amountMinor === 100000) && st.items.some((x) => x.kind === "REFUND_FAILED" && x.amountMinor === -30000), [views.map((v) => [v.statusWord, v.dueMinor]), cad, inv, aged, st.items?.map((x) => [x.kind, x.amountMinor])]);
  // Review N1: the won-before-seen-open line is written once.
  const IZ5 = await invoice(A, PZ), piZ5 = await paidByCard(A, acctA, IZ5);
  rail.dispute(acctA, piZ5, "dp_CdrZ5", "won"); await hook("charge.dispute.closed", acctA, "evt_cdr_z5a", "dp_CdrZ5"); await hook("charge.dispute.updated", acctA, "evt_cdr_z5b", "dp_CdrZ5");
  ok("CDR review N1 fail: a dispute first seen already won, then another event about it → one audit line, no step, Paid", count(`audit_event where action = 'payment.card_dispute_won' and detail->>'disputeId' = 'dp_CdrZ5'`) === 1 && steps("dp_CdrZ5") === "" && (await view(A, IZ5)).statusWord === "Paid");

  // ------------------------------------------------------------------------- the database's own rules
  const offline = sql(`select id from money_payment where invoice_id = '${I1}'`);
  let refused = "";
  try { sql(`select set_config('app.firm_id', '${A}', false); insert into money_card_dispute (firm_id, payment_id, stripe_dispute_id, state, amount_minor, currency, event_id) values ('${A}', '${offline}', 'dp_CdrBig', 'OPEN', 100001, 'CAD', 'evt_cdr_big')`); } catch (e) { refused = String((e as { stderr?: string }).stderr ?? e); }
  let refused2 = "";
  try { sql(`select set_config('app.firm_id', '${A}', false); update money_card_dispute set state = 'WON' where stripe_dispute_id = 'dp_Cdr1'`); } catch (e) { refused2 = String((e as { stderr?: string }).stderr ?? e); }
  ok("CDR database fail: a dispute for more than its payment is refused, and a step is never changed (insert-only)", /more than the payment/.test(refused) && /never changed/.test(refused2), [refused.slice(0, 200), refused2.slice(0, 200)]);
} catch (e) {
  fail++; console.log("FAIL  the check stopped:", e);
} finally {
  await app?.close(); await owner.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for a look */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
