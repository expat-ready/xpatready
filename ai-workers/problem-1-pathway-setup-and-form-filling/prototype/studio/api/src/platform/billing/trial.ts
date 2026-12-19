// TRIAL-START (R1.19, QA-1545): the no-card trial's Checkout, one function for sign-up (firms/signup.ts, right after the
// firm is made) and for the firm's own "Finish starting your free trial" (account.ts startTrial, POST billing/start-trial).
//   * The price is the stored plan's for the stored period (PF-5 part 3); on the billing stand-in (a local server with no
//     Stripe key) a plan with no Stripe price uses the stand-in's (standInPrice). Elsewhere no price → null (not set up).
//   * The customer we stored wins; else BillingPort.ensureCustomer (Stripe's idempotency key per firm), linked where
//     none is stored, with its audit line, as before.
//   * Stripe keeps an idempotency key's answer only for about 24 hours ("Keys are eligible to be removed from the system
//     automatically after they're at least 24 hours old", Stripe API reference, Idempotent requests, read 19 Dec 2026), and
//     a Checkout Session expires 24 hours after it is made by default ("expires_at ... Defaults to 24 hours", Checkout
//     Sessions, Create, read 19 Dec 2026). So the firm's customer's trial Checkouts are read first: an open one is used
//     again (its address, nothing new); else a new one is made under the key of the next attempt (trialCheckoutKey), so an
//     expired session is replaced, and a double click (the same attempt, the same days) makes one.
//   * The trial's days are the caller's: sign-up gives the plan's; the firm's door gives the days left to the stored end.
import type { Prisma, PrismaClient } from "@prisma/client";
import { standInPrice, type BillingPort, type TrialCheckout } from "../../../../ports/billing.ts";
import type { AuditPort } from "../../../../ports/audit.ts";
import { firmScope } from "../firm-scope.ts";

type Tx = Prisma.TransactionClient;
export type TrialPorts = { billing: BillingPort; audit: AuditPort<Tx>; appUrl: string; standIn?: unknown };
export type TrialPlan = { code: string; stripeMonthlyPrice: string | null; stripeYearlyPrice: string | null };

/** The return pages of the trial's Checkout (both are routes of the web app: billing-page.tsx's trial pages). */
export const TRIAL_STARTED_PATH = "/sign-up/trial-started", TRIAL_CANCELLED_PATH = "/sign-up/trial";

/** The trial's price for this plan and period, or null when none can be charged here. */
export function trialPrice(ports: Pick<TrialPorts, "standIn">, plan: TrialPlan, period: "MONTHLY" | "YEARLY"): string | null {
  return (period === "YEARLY" ? plan.stripeYearlyPrice : plan.stripeMonthlyPrice) ?? (ports.standIn ? standInPrice(plan.code) : null);
}

/** The firm's trial Checkout (an open one used again, else a new one); null when no price can be charged here. Stripe's
 *  failures are thrown (the caller decides the words). */
export async function trialCheckout(db: PrismaClient, ports: TrialPorts, a: {
  firm: { id: string; operatingName: string; contactEmail: string }; subId: string; plan: TrialPlan; period: "MONTHLY" | "YEARLY"; trialDays: number; actor: string;
}): Promise<TrialCheckout | { waiting: true } | null> {
  const priceId = trialPrice(ports, a.plan, a.period);
  if (!priceId) return null;
  // The customer we stored wins: Stripe keeps an idempotency key about 24 hours only (review minor).
  const had = (await db.platformSubscription.findFirst({ where: firmScope(a.firm.id, { id: a.subId }), select: { stripeCustomerId: true } }))?.stripeCustomerId;
  const customerId = had ?? (await ports.billing.ensureCustomer({ firmId: a.firm.id, email: a.firm.contactEmail, name: a.firm.operatingName })).customerId;
  if (!had) await db.$transaction(async (tx) => {
    const linked = await tx.platformSubscription.updateMany({ where: firmScope(a.firm.id, { id: a.subId, stripeCustomerId: null }), data: { stripeCustomerId: customerId } });
    if (linked.count === 1) await ports.audit.record(tx, { firmId: a.firm.id, actor: a.actor, action: "platform.subscription.customer_linked", entity: "platform_subscription", entityKey: a.subId, summary: "The firm's billing customer was created", detail: { customerId }, before: { stripeCustomerId: null }, after: { stripeCustomerId: customerId } });
  });
  const stored = (await db.platformSubscription.findFirst({ where: firmScope(a.firm.id, { id: a.subId }), select: { stripeCustomerId: true } }))?.stripeCustomerId ?? customerId;
  const earlier = await ports.billing.trialCheckouts(stored);
  // Review (Major, 19 Dec): a finished trial Checkout means Stripe has made the subscription and its webhook is on the
  // way (seconds, or up to Stripe's 3 days of retries): a new Checkout then would make a second, untracked subscription.
  if (earlier.some((x) => x.status === "complete")) return { waiting: true };
  const open = earlier.find((x) => x.status === "open" && x.url);
  if (open?.url) return { sessionId: open.sessionId, url: open.url };
  return ports.billing.startTrialCheckout({ firmId: a.firm.id, customerId: stored, priceId, trialDays: a.trialDays, attempt: earlier.length,
    successUrl: `${ports.appUrl}${TRIAL_STARTED_PATH}`, cancelUrl: `${ports.appUrl}${TRIAL_CANCELLED_PATH}` });
}
