// FO-7c part 1: CardRail's real adapter, Stripe Connect through Stripe's own library (the `stripe` package PF-5 installed;
// no new package). A firm's account is made by controller properties and every payment call names it (`stripeAccount`:
// the Stripe-Account header, a direct charge). Test-mode keys only, never in CI or a lane: there the rail is the fake.
// The calls are written to the library's types (step 0's docs read was blocked on the cloud network); only the event check
// runs in the suite (no network). tests/journeys/stripe-proof.ts calls each once on Stripe test mode; a call leaves the
// list below only when a committed run record shows its step PASS (check_stripe_proof_lines.ts, STRIPE-PROOF-TEST-MODE).
// NOT PROVEN ON STRIPE YET: createAccount, accountLink, readAccount, createHostedPayment, expireOtherHostedPayments, readPaymentIntent, listSucceededIntents, refund, readDispute, readRefund, verifyEvent
import Stripe from "stripe";
import { AccountId, AccountLinkInput, CreateAccountInput, HostedPaymentInput, envelopeOf, RailAccountGone, RailNotOurs, RailRefused, RailSignatureError, RefundInput, type CardRail, type RailAccount, type RailDispute, type RailIntent, type RailRefund } from "./rail.ts";

/** Review round 1 (I2): another currency is RailNotOurs (the hook ignores it, the poll's list skips it), never a 500. */
const currencyOf = (c: string): "CAD" | "USD" => { const u = c.toUpperCase(); if (u !== "CAD" && u !== "USD") throw new RailNotOurs(`a payment in ${u.replace(/[^A-Z]/g, "").slice(0, 3)} is not ours`); return u; };
/** FO-7c part 2b: the last failed attempt's words (Stripe: "For card errors, these messages can be shown to your users",
 *  PaymentIntents.d.ts LastPaymentError.message, stripe 23.1.0) and its decline code, else its error code; nothing else. */
const failureOf = (e: Stripe.PaymentIntent.LastPaymentError | null | undefined) => (e && (e.message || e.decline_code || e.code) ? { message: e.message ?? "The card was declined.", code: e.decline_code ?? e.code ?? null } : null);
const intentOf = (p: Stripe.PaymentIntent): RailIntent => ({ id: p.id, status: p.status, amountMinor: p.amount, currency: currencyOf(p.currency), metadata: { ...p.metadata }, failure: failureOf(p.last_payment_error) });

/** The processor's refusals the card paths answer in words: a removed account, an intent not on it; anything else as is. */
function gone(e: unknown, what = "payment intent"): unknown {
  if (e instanceof Stripe.errors.StripePermissionError || (e as { code?: string }).code === "account_invalid") return new RailAccountGone();
  if (e instanceof Stripe.errors.StripeInvalidRequestError && (e as { code?: string }).code === "resource_missing") return new RailNotOurs(`no such ${what} on this account`);
  return e;
}

export class StripeCardRail implements CardRail {
  constructor(private readonly stripe: Stripe, private readonly connectWebhookSecret: string | null = null) {}

  /** From the platform's secret key and the Connect endpoint's signing secret; `fetchFn` replaces the network. */
  static fromKey(secretKey: string, connectWebhookSecret: string | null = null, fetchFn?: typeof fetch): StripeCardRail {
    return new StripeCardRail(new Stripe(secretKey, { maxNetworkRetries: 2, timeout: 10_000, ...(fetchFn ? { httpClient: Stripe.createFetchHttpClient(fetchFn) } : {}) }), connectWebhookSecret);
  }

  async createAccount(input: CreateAccountInput) {
    const i = CreateAccountInput.parse(input);
    const a = await this.stripe.accounts.create({
      country: "CA", metadata: { firm_id: i.firmId },
      controller: { fees: { payer: "account" }, losses: { payments: "stripe" }, requirement_collection: "stripe", stripe_dashboard: { type: "full" } },
    }, { idempotencyKey: i.idempotencyKey });
    return { id: AccountId.parse(a.id) };
  }

  async accountLink(input: AccountLinkInput) {
    const i = AccountLinkInput.parse(input);
    return { url: (await this.stripe.accountLinks.create({ account: i.account, type: "account_onboarding", refresh_url: i.refreshUrl, return_url: i.returnUrl })).url };
  }

  async readAccount(account: string): Promise<RailAccount> {
    let a: Stripe.Account;
    try { a = await this.stripe.accounts.retrieve(AccountId.parse(account)); } catch (e) {
      if (e instanceof Stripe.errors.StripePermissionError || (e as { code?: string }).code === "account_invalid") throw new RailAccountGone();
      throw e;
    }
    const due = [...(a.requirements?.currently_due ?? []), ...(a.requirements?.past_due ?? [])];
    return { id: a.id, chargesEnabled: a.charges_enabled, payoutsEnabled: a.payouts_enabled, detailsSubmitted: a.details_submitted, requirementsDue: due.length > 0 };
  }

  async createHostedPayment(input: HostedPaymentInput) {
    const i = HostedPaymentInput.parse(input);
    let s: Stripe.Checkout.Session;
    try {
      s = await this.stripe.checkout.sessions.create({
        // QA-885 (Lead 37): card only. R1.57 books a card payment; another method (Link, a bank debit) settles by a path it
        // does not book, and Checkout's dynamic methods collapse the card form. stripe 23.1.0 removed payment_method_types
        // from Checkout (CHANGELOG 23.0.0); allowed_payment_method_types is its filter, as platform billing uses.
        mode: "payment", allowed_payment_method_types: ["card"], success_url: i.successUrl, cancel_url: i.cancelUrl, metadata: i.metadata, payment_intent_data: { metadata: i.metadata },
        ...(i.expiresAtSec ? { expires_at: i.expiresAtSec } : {}),
        line_items: [{ quantity: 1, price_data: { currency: i.currency.toLowerCase(), unit_amount: i.amountMinor, product_data: { name: i.description } } }],
      }, { stripeAccount: i.account, idempotencyKey: i.idempotencyKey });
    } catch (e) {
      // Break m1 (#3633): the account revoked or invalid → gone; any other refusal (a reused key, live charges not
      // possible, a bad request) → refused. Either way the client gets the offline details, never a 500.
      if (e instanceof Stripe.errors.StripePermissionError || (e as { code?: string }).code === "account_invalid") throw new RailAccountGone();
      // Break n2: Stripe down, rate-limited or refusing our key is still "card not offered now" for the client (offline
      // details, never a 500); the reason, with Stripe's type and code (never a key), goes to the log by the caller.
      if (e instanceof Stripe.errors.StripeError) { const kind = `stripe ${e.type}${e.code ? `/${e.code}` : ""}${e.statusCode ? ` (${e.statusCode})` : ""}`; throw new RailRefused("the processor refused this hosted payment", kind.replace(/[^\w ./()-]/g, "").slice(0, 80)); }
      throw e;
    }
    if (!s.url) throw new Error("Stripe answered a Checkout session without a url");
    return { id: s.id, url: s.url };
  }

  async expireOtherHostedPayments(account: string, invoiceId: string, keepId: string) {
    const acct = AccountId.parse(account); let n = 0;
    for await (const s of this.stripe.checkout.sessions.list({ status: "open", created: { gte: Math.floor(Date.now() / 1000) - 25 * 3600 }, limit: 100 }, { stripeAccount: acct })) {
      if (s.id === keepId || s.metadata?.invoice_id !== invoiceId) continue;
      try { await this.stripe.checkout.sessions.expire(s.id, {}, { stripeAccount: acct }); n++; } catch (e) { if (!(e instanceof Stripe.errors.StripeInvalidRequestError)) throw e; }   // completed meanwhile: not ours to expire
    }
    return n;
  }

  /** Break round 1 (M2, m4): a removed account is RailAccountGone and an intent the account does not hold is RailNotOurs, as
   *  on the fake, so the hook never answers 500 for them (the processor would retry for days). */
  async readPaymentIntent(account: string, intentId: string) {
    let p: Stripe.PaymentIntent;
    try { p = await this.stripe.paymentIntents.retrieve(intentId, {}, { stripeAccount: AccountId.parse(account) }); } catch (e) { throw gone(e); }
    return intentOf(p);
  }

  async listSucceededIntents(account: string, since: Date) {
    const out: RailIntent[] = [];
    try {
      for await (const p of this.stripe.paymentIntents.list({ created: { gte: Math.floor(since.getTime() / 1000) }, limit: 100 }, { stripeAccount: AccountId.parse(account) })) if (p.status === "succeeded" && ["cad", "usd"].includes(String(p.currency).toLowerCase())) out.push(intentOf(p));
    } catch (e) { throw gone(e); }
    return out;
  }

  async refund(input: RefundInput) {
    const i = RefundInput.parse(input);
    try {
      const r = await this.stripe.refunds.create({ payment_intent: i.intentId, amount: i.amountMinor }, { stripeAccount: i.account, idempotencyKey: i.idempotencyKey });
      return { id: r.id, status: r.status ?? "pending" };
    } catch (e) { if (e instanceof Stripe.errors.StripeInvalidRequestError || e instanceof Stripe.errors.StripeCardError) throw new RailRefused("the processor refused this refund"); throw e; }
  }

  /** CONNECT-DISPUTES-REFUNDS (stripe 23.1.0 Disputes.d.ts, Refunds.d.ts): read on the firm's account, never from the
   *  event's body. Both are named on this file's not-proven marker line above its imports (STRIPE-PROOF-TEST-MODE). */
  async readDispute(account: string, disputeId: string): Promise<RailDispute> {
    let d: Stripe.Dispute;
    try { d = await this.stripe.disputes.retrieve(disputeId, {}, { stripeAccount: AccountId.parse(account) }); } catch (e) { throw gone(e, "dispute"); }
    const pi = typeof d.payment_intent === "string" ? d.payment_intent : d.payment_intent?.id ?? null;
    return { id: d.id, intent: pi, amountMinor: d.amount, currency: currencyOf(d.currency), status: String(d.status) };
  }

  async readRefund(account: string, refundId: string): Promise<RailRefund> {
    let r: Stripe.Refund;
    try { r = await this.stripe.refunds.retrieve(refundId, {}, { stripeAccount: AccountId.parse(account) }); } catch (e) { throw gone(e, "refund"); }
    const pi = typeof r.payment_intent === "string" ? r.payment_intent : r.payment_intent?.id ?? null;
    return { id: r.id, intent: pi, amountMinor: r.amount, currency: currencyOf(r.currency), status: String(r.status ?? "pending"), failureReason: r.failure_reason ?? null };
  }

  verifyEvent(rawBody: string, signature: string | undefined) {
    if (!this.connectWebhookSecret) throw new Error("PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET is not set");
    // The signature over the exact bytes first (Stripe's own check, 300 seconds' tolerance); the body is read after it.
    try { this.stripe.webhooks.signature!.verifyHeader(rawBody, signature ?? "", this.connectWebhookSecret); } catch { throw new RailSignatureError(); }
    return envelopeOf(rawBody);
  }
}
