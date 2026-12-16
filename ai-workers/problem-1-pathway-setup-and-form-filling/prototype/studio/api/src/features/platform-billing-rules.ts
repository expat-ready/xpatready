// PF-16 part 1a: the plan change routes; PlanChanges over BillingPort's prices, PlanChangePort (Stripe with a key, the fake
// without) and PF-15 part 1b's PlanBookings.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { fakePlanChange } from "../../../ports/plan-change.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { BILLING_PORTS } from "../platform/billing/routes.ts";
import type { BillingPorts } from "../platform/billing/webhook.ts";
import { PLAN_CHANGES, PlanChangeController } from "../platform/billing/plan-change/routes.ts";
import { PlanChanges } from "../platform/billing/plan-change/service.ts";
import { planChangeKey, StripePlanChange } from "../platform/billing/plan-change/stripe-plan-change.ts";
import { PlanBookings } from "../platform/entitlements/plan-booking.ts";
import { BillingEmails } from "../platform/billing/emails/billing-emails.ts";

/** R1.91-2 (review Important 4, the Lead's Q2): a server with no Stripe key cannot change plan; it says so in words. */
// QA-1308 round 3 (review N-4): business words, the same as the page's WORDS.planChangeNotReady (no "server").
export const NO_KEY = "Plan changes are not available yet: our billing provider is not connected. Nothing was changed.";

export default {
  controllers: [PlanChangeController],
  providers: [{ provide: PLAN_CHANGES, useFactory: (db: Db, ports: BillingPorts, bookings: PlanBookings, emails: BillingEmails | undefined) => {
    const key = planChangeKey();
    return new PlanChanges({ db, billing: ports.billing, plans: key ? StripePlanChange.fromKey(key) : fakePlanChange({ prices: [] }), bookings, audit: auditEvent, clock: ports.clock, notReady: ports.notReady ?? (key ? null : NO_KEY), emails: emails ?? null });
  }, inject: [Db, BILLING_PORTS, PlanBookings, { token: BillingEmails, optional: true }] }],   // R1.91-3: the billing emails after a change
} satisfies Feature;
