// FO-7c part 1 (R1.57; AG-16-14..18, AG-6-14; contracts §7 §2.5): the card rail, client money's own port to the payment
// processor. Nothing outside api/src/client-money/ calls it. Every call that acts on a firm's account names that account
// (a direct charge: the money, the fees and the disputes are the firm's, P-567 (3)); no call takes or returns a secret
// (AG-16-18). The interface holds the eight calls the row names; part 1 uses four (create account, account link, read
// account, verify an event), parts 2 and 3 use the rest and add their tests. `fakeCardRail` is the rail of every test and
// of a server with no Stripe key; the Stripe adapter is card/stripe-rail.ts.
import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";

export const AccountId = z.string().regex(/^acct_[A-Za-z0-9]{1,64}$/, "a connected account id (acct_…)");
const Firm = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, "a firm id (lower-case uuid)");
const Key = z.string().min(1).max(200);
const Url = z.url().max(2000);
const Currency = z.enum(["CAD", "USD"]);
const Minor = z.number().int().positive().max(99_999_999_99);

/** What the processor says about a connected account now: the two switches and whether it asks for more information. */
export type RailAccount = { id: string; chargesEnabled: boolean; payoutsEnabled: boolean; detailsSubmitted: boolean; requirementsDue: boolean };
/** A verified event's envelope: its id, its type and the connected account it is about (null: not an account's event).
 *  FO-7c part 2b: a payment event (PAYMENT_EVENT_TYPES) also names its payment intent (`intent`; null when the event's
 *  object names none, e.g. a session paid later by a bank debit). The intent's figures are always read from the rail, never
 *  taken from the event's body. */
export type RailEvent = { id: string; type: string; account: string | null; intent?: string | null; dispute?: string | null; refund?: string | null };
/** FO-7c part 2b: the payment events the connected-accounts hook records (checkout.session.completed and
 *  payment_intent.succeeded pay; payment_intent.payment_failed is a declined card). */
export const PAYMENT_EVENT_TYPES = new Set(["checkout.session.completed", "payment_intent.succeeded", "payment_intent.payment_failed"]);
/** CONNECT-DISPUTES-REFUNDS: the dispute events (Stripe's ChargeDispute*Event, stripe 23.1.0 Events.d.ts: created, updated
 *  "usually with evidence", closed "lost, warning_closed, or won") and the refund events (RefundFailedEvent, and
 *  RefundUpdatedEvent, whose refund may read failed or canceled) the connected-accounts hook records. Each names its
 *  object's id (`dispute` or `refund`); the figures and the state are read from the rail, never from the event's body. */
export const DISPUTE_EVENT_TYPES = new Set(["charge.dispute.created", "charge.dispute.updated", "charge.dispute.closed"]);
export const REFUND_EVENT_TYPES = new Set(["refund.updated", "refund.failed"]);
/** A dispute as the processor has it now: the intent it disputes (null when none is named), its amount and Stripe's status. */
export type RailDispute = { id: string; intent: string | null; amountMinor: number; currency: "CAD" | "USD"; status: string };
/** A refund as the processor has it now: Stripe's status (pending, requires_action, succeeded, failed, canceled) and, on a
 *  failure, its fixed reason code (Refunds.d.ts failure_reason), never free text. */
export type RailRefund = { id: string; intent: string | null; amountMinor: number; currency: "CAD" | "USD"; status: string; failureReason: string | null };
/** `failure`: the processor's words for the last failed attempt and its decline code (else its error code), never card data. */
export type RailIntent = { id: string; status: string; amountMinor: number; currency: "CAD" | "USD"; metadata: Record<string, string>; failure: { message: string; code: string | null } | null };

export const CreateAccountInput = z.strictObject({ firmId: Firm, idempotencyKey: Key });
export const AccountLinkInput = z.strictObject({ account: AccountId, refreshUrl: Url, returnUrl: Url });
export const HostedPaymentInput = z.strictObject({ account: AccountId, amountMinor: Minor, currency: Currency, description: z.string().min(1).max(200), metadata: z.record(z.string().max(40), z.string().max(200)), successUrl: Url, cancelUrl: Url, expiresAtSec: z.number().int().positive().optional(), idempotencyKey: Key });
export const RefundInput = z.strictObject({ account: AccountId, intentId: z.string().regex(/^pi_[A-Za-z0-9_]{1,200}$/), amountMinor: Minor, idempotencyKey: Key });
export type CreateAccountInput = z.input<typeof CreateAccountInput>;
export type AccountLinkInput = z.input<typeof AccountLinkInput>;
export type HostedPaymentInput = z.input<typeof HostedPaymentInput>;
export type RefundInput = z.input<typeof RefundInput>;

/** The event's signature does not match its body (or is missing, or too old): the door answers 400 and stores nothing. */
export class RailSignatureError extends Error { constructor() { super("the event's signature does not match"); } }
/** The account can no longer be read with our platform's access (the firm removed it, or it never was ours). */
export class RailAccountGone extends Error { constructor() { super("the connected account cannot be read"); } }
/** FO-7c2b (review round 1, I2): an intent that is not one a firm's invoice can take (another currency): never a 500. */
export class RailNotOurs extends Error { constructor(why: string) { super(why); } }
/** The processor refused a refund (part 3: "Record an offline refund instead"). */
/** `kind` is a fixed word for the log (Stripe's error type, code and status, or "fake"), never the processor's text (PF-23m). */
export class RailRefused extends Error { constructor(message: string, readonly kind = "refused") { super(message); } }

export interface CardRail {
  /** A new connected account for the firm, by controller properties: the firm pays the processor's fees, the processor
   *  carries payment losses and collects requirements, and the firm has the full dashboard. The same key → the same account. */
  createAccount(input: CreateAccountInput): Promise<{ id: string }>;
  /** A fresh hosted sign-up link for the account (short-lived; never stored). */
  accountLink(input: AccountLinkInput): Promise<{ url: string }>;
  /** The account as the processor has it now. Throws RailAccountGone when it cannot be read. */
  readAccount(account: string): Promise<RailAccount>;
  /** Part 2: a hosted payment page for the full amount, charged on the firm's account (a direct charge). */
  createHostedPayment(input: HostedPaymentInput): Promise<{ id: string; url: string }>;
  /** Part 2: one payment intent of the firm's account. */
  /** Break N1 (#3633): expires every other open hosted payment of this invoice on the account, so one page at most takes a card. */
  expireOtherHostedPayments(account: string, invoiceId: string, keepId: string): Promise<number>;
  readPaymentIntent(account: string, intentId: string): Promise<RailIntent>;
  /** Part 2: the account's succeeded intents created since `since` (the reconciliation poll). */
  listSucceededIntents(account: string, since: Date): Promise<RailIntent[]>;
  /** Part 3: a refund on the account the payment used. Throws RailRefused when the processor refuses it. */
  refund(input: RefundInput): Promise<{ id: string; status: string }>;
  /** CONNECT-DISPUTES-REFUNDS: one dispute of the firm's account. Throws RailAccountGone, or RailNotOurs when the account
   *  holds no such dispute (or it is in another currency). */
  readDispute(account: string, disputeId: string): Promise<RailDispute>;
  /** CONNECT-DISPUTES-REFUNDS: one refund of the firm's account. Throws as readDispute. */
  readRefund(account: string, refundId: string): Promise<RailRefund>;
  /** Checks the signature over the exact bytes received, then reads the envelope. Throws RailSignatureError. */
  verifyEvent(rawBody: string, signature: string | undefined): RailEvent;
}

/** The envelope of a signed event. Not strict: the processor adds fields over time, and the signature proves the sender. */
export const EventEnvelope = z.object({ id: z.string().regex(/^evt_[A-Za-z0-9_]{1,250}$/), object: z.literal("event"), type: z.string().min(1).max(100), account: AccountId.nullish(),
  data: z.object({ object: z.object({ id: z.string().max(255).nullish(), payment_intent: z.union([z.string().max(255), z.object({ id: z.string().max(255) })]).nullish() }) }).optional() });
/** As money_payment_intent_check (FO-7a): the shape the database stores. */
const IntentId = /^pi_[A-Za-z0-9]{1,64}$/;
/** As money_card_dispute_ids_check and money_refund_route_check: a dispute's and a card refund's id shapes. */
const DisputeId = /^(dp|du)_[A-Za-z0-9]{1,64}$/, RefundId = /^re_[A-Za-z0-9]{1,64}$/;
/** The envelope read after the signature (one rule for the fake and the adapter): a payment event adds its intent's id,
 *  from the session's `payment_intent` or the intent event's own object; anything not shaped as an intent id is null. */
export function envelopeOf(rawBody: string): RailEvent {
  const e = EventEnvelope.parse(JSON.parse(rawBody)), base: RailEvent = { id: e.id, type: e.type, account: e.account ?? null };
  const o = e.data?.object, own = typeof o?.id === "string" ? o.id : null;
  if (DISPUTE_EVENT_TYPES.has(e.type)) return { ...base, dispute: own && DisputeId.test(own) ? own : null };
  if (REFUND_EVENT_TYPES.has(e.type)) return { ...base, refund: own && RefundId.test(own) ? own : null };
  if (!PAYMENT_EVENT_TYPES.has(e.type)) return base;
  const pi = e.type === "checkout.session.completed" ? (typeof o?.payment_intent === "string" ? o.payment_intent : o?.payment_intent?.id) : o?.id;
  return { ...base, intent: typeof pi === "string" && IntentId.test(pi) ? pi : null };
}

export type FakeCardRail = CardRail & {
  /** Sets what the processor says about an account (as the hosted sign-up, or the processor's own review, would). */
  set(account: string, state: Partial<Omit<RailAccount, "id">>): void;
  /** The firm removed our platform from its account: it can no longer be read. */
  deauthorize(account: string): void;
  /** A paid hosted payment (part 2's tests). */
  succeed(account: string, paymentId: string, at: Date): RailIntent;
  /** Part 2b: a declined attempt on a hosted payment: the intent waits for another card, with the processor's words. */
  decline(account: string, paymentId: string, message: string, code: string | null): RailIntent;
  refuseRefunds(on: boolean): void;
  /** CONNECT-DISPUTES-REFUNDS: the card holder's bank disputes a paid intent (or the dispute moves on): Stripe's status
   *  word (needs_response, under_review, won, lost, warning_closed …), for `amountMinor` (the intent's amount when left out). */
  dispute(account: string, intentId: string, disputeId: string, status: string, amountMinor?: number): RailDispute;
  /** CONNECT-DISPUTES-REFUNDS: a refund the processor holds on a paid intent (as FO-7c part 3 will make), and its status. */
  refundState(account: string, intentId: string, refundId: string, status: string, amountMinor: number, failureReason?: string | null): RailRefund;
  /** A signed event of `type` about `object` on `account`, as the processor sends it to the connected-accounts hook. */
  event(type: string, account: string, object: Record<string, unknown>, id?: string): { body: string; signature: string };
  /** A signature header for a body, as the processor signs it (`t=<seconds>,v1=<hmac>`), with this or another secret. */
  sign(rawBody: string, secret?: string, at?: Date): string;
  calls(): { name: string; key?: string }[];
  /** FO-7c2b part 2 (the copy's own pay page): an open hosted payment's amount and its two return addresses; null when
   *  unknown, paid, expired or no longer open (the page's one 404). */
  hostedPage(paymentId: string): FakeHostedPage | null;
  /** FO-7c2b part 2: the page's button. "pay" succeeds the intent, "decline" declines it with the processor's words
   *  (Sample: Stripe's test-card generic decline), and either returns the signed event the processor would send to the
   *  connected-accounts hook and the address to go back to. Null as hostedPage. Records nothing: the hook does. */
  pageEvent(paymentId: string, outcome: "pay" | "decline"): { body: string; signature: string; back: string; undo(): void } | null;
};
export type FakeHostedPage = { id: string; amountMinor: number; currency: "CAD" | "USD"; description: string; successUrl: string; cancelUrl: string };
/** Sample: the words and code the fake page's "Decline (test card)" gives (Stripe's generic decline on its test cards). */
export const FAKE_DECLINE = { message: "Your card was declined.", code: "generic_decline" } as const;

/** In memory, no network. Signs and checks events with Stripe's own library and its own test secret, so the door's
 *  signature-first path is the real one. */
/** FO-7c2b part 2: `payBase` (a copy on PLATFORM_ENVIRONMENT=local with this fake bound) makes each hosted payment's
 *  address the copy's own page, `<payBase>/<session id>`, instead of the unreachable `.example` host; `anyAccount` takes a
 *  connected account it never made as active with charges on (the walk writes its ACTIVE account by SQL, j_61). */
export function fakeCardRail(opts: { webhookSecret?: string; now?: () => Date; payBase?: string; anyAccount?: boolean } = {}): FakeCardRail {
  const signing = opts.webhookSecret ?? "fake-rail-signing-value", now = opts.now ?? (() => new Date());
  const accounts = new Map<string, RailAccount>(), byKey = new Map<string, unknown>(), gone = new Set<string>(), log: { name: string; key?: string }[] = [];
  const payments = new Map<string, { account: string; intent: RailIntent; created: Date; paid: Date | null; expiresAt: number | null; open: boolean; description: string; successUrl: string; cancelUrl: string }>(), sent = new Map<string, string>();
  let n = 0, refusing = false;
  const disputes = new Map<string, { account: string; d: RailDispute }>(), refunds = new Map<string, { account: string; r: RailRefund }>();
  const once = <T>(name: string, key: string, make: () => T): T => { log.push({ name, key }); if (!byKey.has(`${name}:${key}`)) byKey.set(`${name}:${key}`, make()); return byKey.get(`${name}:${key}`) as T; };
  const have = (account: string) => {
    const id = AccountId.parse(account);
    if (opts.anyAccount && !gone.has(id) && !accounts.has(id)) accounts.set(id, { id, chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, requirementsDue: false });
    const a = gone.has(id) ? undefined : accounts.get(id); if (!a) throw new RailAccountGone(); return a;
  };
  let events = 0;
  const live = (paymentId: string) => { const p = typeof paymentId === "string" ? payments.get(paymentId) : undefined;
    return p && p.open && !p.paid && p.intent.status !== "succeeded" && (p.expiresAt === null || now().getTime() < p.expiresAt) ? p : null; };
  return {
    async createAccount(input) {
      const i = CreateAccountInput.parse(input);
      return once("createAccount", i.idempotencyKey, () => { const id = `acct_1Fake${String(++n).padStart(6, "0")}`; accounts.set(id, { id, chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false, requirementsDue: true }); return { id }; });
    },
    async accountLink(input) { const i = AccountLinkInput.parse(input); have(i.account); log.push({ name: "accountLink" }); return { url: `https://connect.fake-rail.example/setup/${i.account}/${++n}` }; },
    async readAccount(account) { log.push({ name: "readAccount" }); return { ...have(account) }; },
    async createHostedPayment(input) {
      const i = HostedPaymentInput.parse(input); if (!have(i.account).chargesEnabled) throw new RailRefused("charges are not enabled on this account");
      // As Stripe: a key reused with other parameters is refused (idempotency_error), never the old answer (break M1, #3633).
      const { idempotencyKey: _k, ...asked } = i, said = JSON.stringify(asked), was = sent.get(i.idempotencyKey);
      if (was !== undefined && was !== said) { log.push({ name: "createHostedPayment", key: i.idempotencyKey }); throw new RailRefused("this idempotency key was used with other parameters"); }
      sent.set(i.idempotencyKey, said);
      // Break M1 and m2 (#FO-7c2b part 2): on a copy (payBase) the ids carry a random part, so a restarted server never hands
      // out an intent id an earlier payment holds (recordCard would read it as a replay), and a page's address cannot be guessed.
      return once("createHostedPayment", i.idempotencyKey, () => { const tag = `${++n}${opts.payBase ? `r${randomBytes(12).toString("hex")}` : ""}`, id = `cs_fake_${tag}`, intent: RailIntent = { id: `pi_Fake${tag}`, status: "requires_payment_method", amountMinor: i.amountMinor, currency: i.currency, metadata: { ...i.metadata }, failure: null }; payments.set(id, { account: i.account, intent, created: now(), paid: null, expiresAt: i.expiresAtSec ? i.expiresAtSec * 1000 : null, open: true, description: i.description, successUrl: i.successUrl, cancelUrl: i.cancelUrl });
        return { id, url: opts.payBase ? `${opts.payBase}/${id}` : `https://pay.fake-rail.example/${id}` }; });
    },
    async expireOtherHostedPayments(account, invoiceId, keepId) {
      have(account); log.push({ name: "expireOtherHostedPayments" }); let n = 0;
      for (const [id, p] of payments) if (p.account === account && id !== keepId && p.open && !p.paid && p.intent.metadata.invoice_id === invoiceId) { p.open = false; n++; }
      return n;
    },
    async readPaymentIntent(account, intentId) { have(account); const p = [...payments.values()].find((x) => x.account === account && x.intent.id === intentId); if (!p) throw new RailNotOurs("no such payment intent on this account"); return { ...p.intent, metadata: { ...p.intent.metadata } }; },
    async listSucceededIntents(account, since) { have(account); return [...payments.values()].filter((p) => p.account === account && p.intent.status === "succeeded" && p.created >= since)   // by creation time, as Stripe lists them (review m6)
      .map((p) => ({ ...p.intent, metadata: { ...p.intent.metadata } })); },
    async refund(input) {
      const i = RefundInput.parse(input); have(i.account); if (refusing) throw new RailRefused("the processor refused this refund");
      return once("refund", i.idempotencyKey, () => ({ id: `re_fake_${++n}`, status: "pending" }));
    },
    async readDispute(account, disputeId) { have(account); const x = disputes.get(disputeId); if (!x || x.account !== account) throw new RailNotOurs("no such dispute on this account"); return { ...x.d }; },
    async readRefund(account, refundId) { have(account); const x = refunds.get(refundId); if (!x || x.account !== account) throw new RailNotOurs("no such refund on this account"); return { ...x.r }; },
    dispute(account, intentId, disputeId, status, amountMinor) {
      const p = [...payments.values()].find((x) => x.account === account && x.intent.id === intentId);
      const d: RailDispute = { id: disputeId, intent: intentId, amountMinor: amountMinor ?? p?.intent.amountMinor ?? 0, currency: p?.intent.currency ?? "CAD", status };
      disputes.set(disputeId, { account, d }); return { ...d };
    },
    refundState(account, intentId, refundId, status, amountMinor, failureReason = null) {
      const p = [...payments.values()].find((x) => x.account === account && x.intent.id === intentId);
      const r: RailRefund = { id: refundId, intent: intentId, amountMinor, currency: p?.intent.currency ?? "CAD", status, failureReason };
      refunds.set(refundId, { account, r }); return { ...r };
    },
    event(type, account, object, id = `evt_FakeEvent${++events}r${randomBytes(12).toString("hex")}`) {
      const created = Math.floor(now().getTime() / 1000), body = JSON.stringify({ id, object: "event", api_version: null, created, livemode: false, type, account, data: { object } });
      return { body, signature: Stripe.webhooks.generateTestHeaderString({ payload: body, secret: signing, timestamp: created }) };
    },
    verifyEvent(rawBody, signature) {
      // Checked by Stripe's own library (its signature rule and 300 seconds' tolerance), so the fake and the adapter cannot
      // read a header differently (round 2 n2).
      try { Stripe.webhooks.signature!.verifyHeader(rawBody, signature ?? "", signing); } catch { throw new RailSignatureError(); }
      return envelopeOf(rawBody);
    },
    set(account, state) { Object.assign(have(account), state); },
    deauthorize(account) { gone.add(account); },
    succeed(account, paymentId, at) { const p = payments.get(paymentId); if (!p || p.account !== account) throw new Error("no such hosted payment on this account");
      // As Stripe (break n4): an expired page, or one past its expires_at, takes no card.
      if (!p.open || (p.expiresAt !== null && at.getTime() >= p.expiresAt)) throw new Error("this hosted payment has expired"); p.intent.status = "succeeded"; p.intent.failure = null; p.paid = at; return { ...p.intent }; },
    decline(account, paymentId, message, code) { const p = payments.get(paymentId); if (!p || p.account !== account) throw new Error("no such hosted payment on this account");
      p.intent.status = "requires_payment_method"; p.intent.failure = { message, code }; return { ...p.intent }; },
    refuseRefunds(on) { refusing = on; },
    sign(rawBody, withSecret = signing, at = now()) { return Stripe.webhooks.generateTestHeaderString({ payload: rawBody, secret: withSecret, timestamp: Math.floor(at.getTime() / 1000) }); },
    calls: () => log.map((c) => ({ ...c })),
    hostedPage(paymentId) { const p = live(paymentId); return p ? { id: paymentId, amountMinor: p.intent.amountMinor, currency: p.intent.currency, description: p.description, successUrl: p.successUrl, cancelUrl: p.cancelUrl } : null; },
    pageEvent(paymentId, outcome) {
      const p = live(paymentId); if (!p) return null;
      const at = now(), created = Math.floor(at.getTime() / 1000), id = `evt_FakePage${++events}${Date.now().toString(36)}r${randomBytes(12).toString("hex")}`;   // restart-safe (Copilot on #4798: WebhookReceipt dedupes by event id)
      let object: Record<string, unknown>, type: string;
      const was = { status: p.intent.status, failure: p.intent.failure, paid: p.paid };
      // Break m1: a hook that did not take the event takes the card back, as a processor whose charge failed: the page can
      // be paid again and no later poll finds a second succeeded intent.
      // Break round 2 r2-m2: only while the intent is still as this event left it (a Pay that landed since is kept).
      const undo = () => { if (p.intent.status === set.status && p.intent.failure === set.failure && p.paid === set.paid) { p.intent.status = was.status; p.intent.failure = was.failure; p.paid = was.paid; } };
      if (outcome === "pay") {
        p.intent.status = "succeeded"; p.intent.failure = null; p.paid = at;
        type = "checkout.session.completed";
        object = { id: paymentId, object: "checkout.session", payment_intent: p.intent.id, payment_status: "paid", status: "complete", amount_total: p.intent.amountMinor, currency: p.intent.currency.toLowerCase(), metadata: { ...p.intent.metadata } };
      } else {
        p.intent.status = "requires_payment_method"; p.intent.failure = { message: FAKE_DECLINE.message, code: FAKE_DECLINE.code };
        type = "payment_intent.payment_failed";
        object = { id: p.intent.id, object: "payment_intent", status: "requires_payment_method", amount: p.intent.amountMinor, currency: p.intent.currency.toLowerCase(), metadata: { ...p.intent.metadata },
          last_payment_error: { type: "card_error", code: "card_declined", decline_code: FAKE_DECLINE.code, message: FAKE_DECLINE.message } };
      }
      const set = { status: p.intent.status, failure: p.intent.failure, paid: p.paid };
      const body = JSON.stringify({ id, object: "event", api_version: null, created, livemode: false, type, account: p.account, data: { object } });
      return { body, signature: Stripe.webhooks.generateTestHeaderString({ payload: body, secret: signing, timestamp: created }), back: outcome === "pay" ? p.successUrl : p.cancelUrl, undo };
    },
  };
}
