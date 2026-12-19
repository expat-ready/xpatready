// PF-5 part 2 (contracts §7 §1.1; SA-4-54, -67, SA-4-52, AG-1-65, SA-2-24): the firm's billing page and its profile.
//   * view: plan, status, trial or period end, seats used of the limit, card on file and cancel at period end (Stripe's,
//     read through BillingPort; null when Stripe is unreachable, never guessed), why the firm is held, and the deletion
//     date (90 days from the hold, contracts §7 "Firm exit"; the clock that acts on it is part 3);
//   * invoices: our invoices to the firm with Stripe's hosted links (drafts never shown);
//   * address: the business address (platform_firm.business_address, the office shape), also put on the Stripe customer
//     so Stripe Tax can tax the first invoice (Lead B, step 0 fact 3); works on hold;
//   * card and portal hand-offs: a card Checkout (its completion resumes a held subscription, webhook.ts) and the
//     Customer Portal (plan switching off; PF-16's). The firm profile (GET|PUT firm/profile) is part 3's (P-610 size).
// Stripe not set up or unreachable answers 503 with plain words, never a made-up link (break m5, m6).
import { HttpException } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { standInCustomer, type BillingAddress } from "../../../../ports/billing.ts";
import { EVENT } from "../../../../ports/events.ts";
import { firmScope } from "../firm-scope.ts";
import { parseInput } from "../http/input.ts";
import type { StaffContext } from "../identity/keys.ts";
import { TaxNumbers, taxNumbersView, taxOf, type TaxNumbersInput } from "./tax-numbers.ts";
import { trialCheckout, trialPrice } from "./trial.ts";
import { currentAlerts } from "../observability/alerts.ts";
import { ADDRESS_NEEDED, type BillingPorts } from "./webhook.ts";

export const DELETION_DAYS = 90;
const problem = (status: number, code: string, title: string, detail: string, extra: Record<string, unknown> = {}) => new HttpException({ type: `https://expatready.local/problems/${code.toLowerCase().replace(/_/g, "-")}`, title, status, detail, code, ...extra }, status);
const text = (max: number) => z.string().trim().min(1).max(max).refine((s) => !/(?![\u200C\u200D])[\p{Cc}\p{Cf}]/u.test(s), "no control characters")   // ZWNJ and ZWJ are letters' joiners (break m1);

/** The office shape (samples/firms.json), as platform_firm.business_address keeps it. */
export const Address = z.strictObject({
  unit: text(20).nullable().default(null), street_number: text(20), street_name: text(150), city: text(100), province_state: z.enum(["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]),
  postal_code: z.string().trim().toUpperCase().regex(/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/, "a Canadian postal code (A1A 1A1)"),   // Canada Post's letters (break m4)
});
const toStripe = (a: z.output<typeof Address>, country: string): BillingAddress => ({ line1: `${a.street_number} ${a.street_name}`, ...(a.unit ? { line2: `Unit ${a.unit}` } : {}), city: a.city, province: a.province_state, postalCode: a.postal_code, country });

/** QA-594: before and after take flat values, so the address goes in field by field (address_city, …); the firm's
 *  address is not a secret and is kept in full (P-687). */
const flatAddress = (a: Record<string, unknown>) => Object.fromEntries(Object.entries(a).filter(([k]) => /^[A-Za-z][A-Za-z0-9_]{0,55}$/.test(k))
  .map(([k, v]) => [`address_${k}`, v === null || ["string", "number", "boolean"].includes(typeof v) ? (v as string | number | boolean | null) : JSON.stringify(v)]));
const unavailable = () => problem(503, "BILLING_UNAVAILABLE", "Billing is unavailable", "We could not reach our billing provider. Try again in a few minutes.");
// BILLING-NO-CUSTOMER (R1.1, founder 17 Dec): a firm with no Stripe customer where card payments are not set up hears the
// truth, never "sign in again" (signing in never makes the customer). The code stays NO_BILLING_ACCOUNT (QA-775's notes).
const STAYS: Record<string, string> = { ACTIVE: "Your plan stays active.", OVERDUE: "Your plan stays active.", TRIAL: "Your free trial goes on." };
export const notConnectedWords = (status: string) => `Card payments are not set up for this firm yet. ${STAYS[status] ?? "Nothing on your plan was changed."}`;
const notConnected = (status: string) => problem(409, "NO_BILLING_ACCOUNT", "Card payments are not set up yet", notConnectedWords(status));
export const ENDED_WORDS = "This firm's plan has ended, so it has no card payments to manage.";   // break m2
// TRIAL-START (R1.19, QA-1545): the words of POST billing/start-trial (billing-contract.ts shows the same).
export const TRIAL_WORDS = {
  started: "Your free trial has already started.",
  passed: "Your free trial's dates have passed. Ask us through Help (the ? at the top of the page).",
  notSetUp: "Trials are not set up on this server yet. Nothing was changed.",
  // Review Major (19 Dec): the firm finished Stripe's page and its webhook is not handled yet; no second Checkout is made.
  waiting: "Stripe has your free trial. We are waiting for its confirmation: refresh this page in a minute.",
} as const;
const DAY_MS = 86_400_000;
/** The trial days left to the stored end, rounded up (a part day counts); 0 when the end has passed. */
export const trialDaysLeft = (trialEndsAt: Date | null, now: Date) => trialEndsAt ? Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / DAY_MS)) : 0;
/** A firm that signed up and has not finished starting its trial: the door's own test (and the view's `trialToStart`). */
export const trialPending = (firmStatus: string, sub: { status: string; stripeSubscriptionId: string | null }) => firmStatus === "PROVISIONING" && sub.status === "TRIAL" && !sub.stripeSubscriptionId;
type SubRow = { id: string; firmId: string; status: string; stripeCustomerId: string | null };

export class BillingAccount {
  constructor(private readonly db: PrismaClient, private readonly ports: BillingPorts) {}
  private ready() { if (this.ports.notReady) throw problem(503, "BILLING_NOT_SET_UP", "Billing is not set up here", this.ports.notReady); }
  /** Card payments can start here: a Stripe key with its webhook secret (never the local stand-in, which is no Stripe). */
  private get cardPayments() { return !this.ports.notReady && !this.ports.standIn; }

  /** BILLING-NO-CUSTOMER self-heal (Stripe Billing: the customer exists before any billing page): a firm with a live
   *  subscription and no Stripe customer gets one through the call sign-up makes (ensureCustomer, Stripe idempotency key
   *  per firm), linked only where none is stored, so a double click or two tabs link one customer. Null where card
   *  payments are not set up here or the subscription has ended; a Stripe failure throws (the caller decides). */
  private async customerOf(s: StaffContext, sub: SubRow): Promise<string | null> {
    if (sub.stripeCustomerId) return sub.stripeCustomerId;
    if (!this.cardPayments || sub.status === "ENDED") return null;
    // Break m6: a customer the firm already has (an older subscription row) is used again, never a second one.
    const earlier = (await this.db.platformSubscription.findFirst({ where: firmScope(s.firmId, { stripeCustomerId: { not: null } }), orderBy: { createdAt: "desc" }, select: { stripeCustomerId: true } }))?.stripeCustomerId;
    const firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: s.firmId }, select: { id: true, operatingName: true, contactEmail: true, countryCode: true, businessAddress: true } });
    // The same request sign-up sends (the same idempotency key must carry the same parameters); the address follows.
    // Break m7: only Stripe's own failure is "could not reach our billing provider"; our database's is not.
    const customerId = earlier ?? (await this.ports.billing.ensureCustomer({ firmId: firm.id, email: firm.contactEmail, name: firm.operatingName }).catch(() => { throw unavailable(); })).customerId;
    await this.db.$transaction(async (tx) => {
      const linked = await tx.platformSubscription.updateMany({ where: firmScope(s.firmId, { id: sub.id, stripeCustomerId: null }), data: { stripeCustomerId: customerId } });
      if (linked.count === 1) await this.ports.audit.record(tx, { firmId: s.firmId, actor: `staff:${s.staffId}`, action: "platform.subscription.customer_linked", entity: "platform_subscription", entityKey: sub.id, summary: "The firm's billing customer was created when its billing page was used", detail: { customerId, via: "billing" }, before: { stripeCustomerId: null }, after: { stripeCustomerId: customerId } });
    });
    // The stored customer wins (a second tab may have linked first).
    const stored = (await this.db.platformSubscription.findFirst({ where: firmScope(s.firmId, { id: sub.id }), select: { stripeCustomerId: true } }))?.stripeCustomerId ?? customerId;
    // A saved business address goes on the new customer for Stripe Tax, as setAddress does; best effort (saving the
    // address again repeats it).
    const saved = Object.fromEntries(Object.entries((firm.businessAddress ?? {}) as Record<string, unknown>).filter(([k]) => k !== "country" && k !== "phone"));
    const addr = Address.safeParse(saved);
    if (addr.success) await this.ports.billing.updateCustomerAddress(stored, toStripe(addr.data, firm.countryCode)).catch(() => undefined);
    return stored;
  }
  /** card and portal: the customer, made if missing; the plain truth where card payments are not set up. */
  private async customerFor(s: StaffContext) {
    const sub = await this.current(s.firmId);
    const customerId = await this.customerOf(s, sub);
    if (!customerId) throw this.cardPayments ? problem(409, "NO_BILLING_ACCOUNT", "This plan has ended", ENDED_WORDS) : notConnected(sub.status);
    this.ready();
    return customerId;
  }

  private async current(firmId: string) {
    const sub = await this.db.platformSubscription.findFirst({ where: firmScope(firmId, { status: { not: "ENDED" as const } }), orderBy: { createdAt: "desc" }, include: { plan: true } })
      ?? await this.db.platformSubscription.findFirst({ where: firmScope(firmId), orderBy: { createdAt: "desc" }, include: { plan: true } });
    if (!sub) throw problem(404, "NOT_FOUND", "Not found", "We could not find your firm's plan. Ask us through Help (the ? at the top of the page).");
    return sub;
  }

  async view(s: StaffContext) {
    const firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: s.firmId } }), sub = await this.current(s.firmId);
    const now = this.ports.clock.now();
    const [staff, invites] = await Promise.all([
      this.db.platformStaff.count({ where: firmScope(s.firmId, { status: { in: ["ACTIVE" as const, "SUSPENDED" as const] } }) }),
      this.db.platformInvitation.count({ where: firmScope(s.firmId, { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } }) }),
    ]);
    // BILLING-NO-CUSTOMER: opening billing makes a missing customer (a Stripe failure here leaves it for the next press).
    const customerId = await this.customerOf(s, sub).catch(() => null);
    const live = sub.stripeSubscriptionId ? await this.ports.billing.subscription(sub.stripeSubscriptionId).catch(() => null) : null;
    const hold = firm.status === "PAYMENT_HOLD" ? await this.db.moduleEvent.findFirst({ where: firmScope(s.firmId, { type: EVENT.FIRM_PAYMENT_HOLD }), orderBy: { seq: "desc" } }) : null;
    const reason = (hold?.payload as { reason?: string } | null)?.reason ?? null;
    return {
      plan: { code: sub.plan.code, name: sub.plan.name, seatsLimit: sub.plan.seatsLimit }, status: sub.status, firmStatus: firm.status,
      trialEndsAt: sub.trialEndsAt, currentPeriodEnd: sub.currentPeriodEnd, seatsUsed: staff + invites, seatsLimit: sub.plan.seatsLimit,
      cardOnFile: live?.hasCard ?? null, cancelAtPeriodEnd: live?.cancelAtPeriodEnd ?? null, billingAvailable: !sub.stripeSubscriptionId || live !== null,
      hold: hold ? { reason: reason === ADDRESS_NEEDED ? ADDRESS_NEEDED : "payment needed", since: hold.occurredAt, deletionDate: new Date(hold.occurredAt.getTime() + DELETION_DAYS * 86_400_000) } : null,
      businessAddress: firm.businessAddress ?? null,
      taxNumbers: taxNumbersView(firm, await taxOf(this.db, s.firmId)),   // SA4-TAXNUM
      // QA-1308 (breaker I-1): whether a billing provider is set up here, so the page reads the plan change state (the
      // period and a booked move, BR-6) on open only where it can answer; on a copy without one it reads on a press only.
      planChangeReady: !this.ports.notReady && this.ports.planChanges === true,   // a Stripe key, as the change-plan routes ask (NO_KEY)
      // BILLING-NO-CUSTOMER: false only where the firm has no Stripe customer and card payments are not set up here: the
      // page then says so and shows no button to Stripe.
      cardPayments: !!customerId || (this.cardPayments && sub.status !== "ENDED"),
      ...(customerId ? {} : !this.cardPayments ? { cardPaymentsNote: notConnectedWords(sub.status) } : sub.status === "ENDED" ? { cardPaymentsNote: ENDED_WORDS } : {}),
      // Break M1: whether the plan is billed through a Stripe subscription. Without one a saved card has nothing to pay,
      // so the page never waits for Stripe to confirm it.
      onStripe: !!sub.stripeSubscriptionId,
      // TRIAL-START: the firm signed up and its trial is not started yet (the page's "Finish starting your free trial").
      trialToStart: trialPending(firm.status, sub), trialDaysLeft: trialDaysLeft(sub.trialEndsAt, now),
    };
  }

  async invoices(s: StaffContext) {
    const sub = await this.current(s.firmId);
    // R1.21 (P-796): on the billing stand-in (a local server with no Stripe key) a firm with no Stripe customer reads its
    // stand-in customer's invoices (stand-in.ts); anywhere else no customer means no invoices.
    // Break m1: a firm that also has a stored customer on the stand-in reads both.
    const customers = [...new Set([sub.stripeCustomerId, this.ports.standIn ? standInCustomer(s.firmId) : null].filter((c): c is string => !!c))];
    if (!customers.length) return { invoices: [] };
    this.ready();
    const list = (await Promise.all(customers.map((c) => this.ports.billing.invoices(c))).catch(() => { throw unavailable(); })).flat();
    return { invoices: list.filter((i) => i.status !== "draft").map((i) => ({ id: i.id, number: i.number, status: i.status, amountDueCents: i.amountDueCents, currency: i.currency.toUpperCase(), createdAt: i.createdAt, hostedUrl: i.hostedUrl,
      subtotalCents: i.subtotalCents, taxCents: i.taxCents, taxLines: i.taxLines.map((t) => ({ name: t.name, jurisdiction: t.jurisdiction, ratePpm: t.ratePpm, amountCents: t.amountCents })) })) };
  }

  async setAddress(s: StaffContext, body: unknown) {
    const p = { data: parseInput(Address, body ?? {}) };   // PF-28 (R1.10): 422 with the field named, the one input rule
    const firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: s.firmId } });
    const old = (firm.businessAddress ?? {}) as Record<string, unknown>;
    const value = { ...p.data, country: old.country ?? "canada", ...(old.phone ? { phone: old.phone } : {}) } as Prisma.InputJsonValue;
    await this.db.$transaction(async (tx) => {
      await tx.platformFirm.updateMany({ where: { id: s.firmId }, data: { businessAddress: value } });
      await this.ports.audit.record(tx, { firmId: s.firmId, actor: `staff:${s.staffId}`, action: "platform.firm.address_changed", entity: "platform_firm", entityKey: s.firmId, summary: "The firm's business address was changed", detail: { province: p.data.province_state }, before: flatAddress(old), after: flatAddress(value as Record<string, unknown>) });
    });
    const sub = await this.current(s.firmId);
    const onStripe = sub.stripeCustomerId && !this.ports.notReady ? await this.ports.billing.updateCustomerAddress(sub.stripeCustomerId, toStripe(p.data, firm.countryCode)).then(() => true, () => false) : null;
    // A draft held for want of the address may finalize now, with its tax; its payment ends the hold (break M3).
    if (onStripe && sub.stripeSubscriptionId) {
      const inv = (await this.ports.billing.subscription(sub.stripeSubscriptionId).catch(() => null))?.latestInvoice;
      if (inv?.status === "draft" && !(await this.ports.billing.holdDraftInvoice(inv.id, true).then(() => true, () => false))) return { saved: true, onStripe, next: "Saved. Your held invoice could not be released yet: save the address again in a few minutes." };   // break r1
    }
    return { saved: true, onStripe, ...(onStripe === false ? { next: "Saved here. We could not update our billing provider yet: save it again in a few minutes." } : {}) };
  }

  /** SA4-TAXNUM: the firm's GST/HST and QST numbers, or its "not registered" (tax-numbers.ts). */
  setTaxNumbers(s: StaffContext, body: TaxNumbersInput) { return new TaxNumbers(this.db, this.ports).set(s, body); }

  /** TRIAL-START (R1.19, QA-1545): POST billing/start-trial. Only a PROVISIONING firm whose current subscription is a TRIAL
   *  with no Stripe subscription; the stored plan and period, the days left to the stored end (never a fresh trial), through
   *  trial.ts's one function (an open Checkout is used again). Answers the Checkout's address (`standIn` on the stand-in).
   *  No status is set here: the webhook of the finished Checkout moves the firm (webhook.ts refresh). */
  async startTrial(s: StaffContext) {
    const firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: s.firmId }, select: { id: true, status: true, operatingName: true, contactEmail: true } });
    const sub = await this.current(s.firmId);
    if (!trialPending(firm.status, sub)) throw problem(409, "TRIAL_ALREADY_STARTED", "Your trial has started", TRIAL_WORDS.started);
    const days = trialDaysLeft(sub.trialEndsAt, this.ports.clock.now());
    if (days < 1) throw problem(409, "TRIAL_DATES_PASSED", "The trial's dates have passed", TRIAL_WORDS.passed);
    const period = sub.billingPeriod;
    // Lead 21 (19 Dec): no price for the plan here (migration 20261217130100 cleared them; stripe-setup.ts writes them back)
    // is said in plain words, raises an alert for us, and never sends the person to an empty page.
    if (this.ports.notReady || !trialPrice(this.ports, sub.plan, period)) {
      await currentAlerts().raise("billing_not_set_up", { rule: this.ports.notReady ? "TRIAL-START.stripe-not-ready" : "TRIAL-START.no-price", firmId: s.firmId, entity: "platform_plan", entityKey: sub.plan.code }).catch(() => undefined);
      throw problem(503, "TRIAL_NOT_SET_UP", "Trials are not set up here", TRIAL_WORDS.notSetUp);
    }
    const out = await trialCheckout(this.db, this.ports, { firm, subId: sub.id, plan: sub.plan, period, trialDays: days, actor: `staff:${s.staffId}` }).catch(() => { throw unavailable(); });
    if (!out) throw problem(503, "TRIAL_NOT_SET_UP", "Trials are not set up here", TRIAL_WORDS.notSetUp);
    if (!("url" in out)) throw problem(409, "TRIAL_WAITING_FOR_STRIPE", "Waiting for Stripe", TRIAL_WORDS.waiting);
    return { url: out.url, ...(this.ports.standIn ? { standIn: true, sessionId: out.sessionId } : {}) };
  }

  async card(s: StaffContext) {
    const customerId = await this.customerFor(s);
    return this.ports.billing.cardCheckout({ firmId: s.firmId, customerId, successUrl: `${this.ports.appUrl}/settings/billing?card=saved`, cancelUrl: `${this.ports.appUrl}/settings/billing` }).catch(() => { throw unavailable(); });
  }

  async portal(s: StaffContext) {
    const customerId = await this.customerFor(s);
    return this.ports.billing.portal({ customerId, returnUrl: `${this.ports.appUrl}/settings/billing` }).catch(() => { throw unavailable(); });
  }
}
