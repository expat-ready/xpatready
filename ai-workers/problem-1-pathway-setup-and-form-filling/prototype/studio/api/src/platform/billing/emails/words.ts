// R1.91-3 (PF-16 part 2; SA-4-53, SA-4-70, SA-4-76, SA-4-91, SA-4-31; SA-05 Appendix B.3; P-916): the words of our billing
// emails, fixed ExpatReady templates in code (SA4-D32: ExpatReady-owned; English required, French optional: no French
// version yet, so every recipient gets English). Versioned: a change to any words below raises BILLING_EMAIL_VERSION, and
// each sent email's audit line records the version it went out with. Firms cannot edit them. They state only our own
// facts (the plan, the dates, the amount Stripe charged); no refund promise (SA-4-49: none on a downgrade or a cancel).
// The plan names and limits are the catalogue's (Sample values on this copy).

export const BILLING_EMAIL_VERSION = 1;   // not yet sent anywhere: the round-1 wording fix stays version 1

/** The four emails of SA-05 Appendix B.3 a plan change or a cancel sends (B.3's names). */
export const BILLING_EMAIL = {
  PLAN_CHANGED: "platform.billing.plan_changed",          // "Plan change confirmation" (SA-4-70)
  LOWER_BOOKED: "platform.billing.lower_plan_booked",     // "Move to a lower plan booked" (SA-4-76; must keep newPlan, effectiveDate, featuresLost)
  YEARLY_TO_MONTHLY: "platform.billing.yearly_to_monthly", // "Yearly to monthly notice" (SA-4-91)
  CANCEL_CONFIRMED: "platform.billing.cancel_confirmed",  // "Cancellation confirmation" (SA-4-31)
} as const;
export type BillingEmailKey = (typeof BILLING_EMAIL)[keyof typeof BILLING_EMAIL];

export type BillingEmailFacts = {
  firmName: string;
  /** The plan's name after the change (or the plan being cancelled). */
  plan: string;
  /** The plan before, for a change. */
  fromPlan?: string | null;
  period?: "month" | "year" | null;
  /** When it takes effect (a booking) or ends (a cancel); words already on the firm's calendar. */
  effectiveDate?: string | null;
  /** The amount charged now, in cents, and its currency (a raise). */
  chargedCents?: number | null;
  currency?: string | null;
  /** SA-4-76's {featuresLost}: what the lower plan gives less of, in words (no plan feature list on main: the limits). */
  featuresLost?: string[] | null;
};

const period = (p: BillingEmailFacts["period"]) => (p === "year" ? "yearly" : p === "month" ? "monthly" : null);
const money = (cents: number, currency: string) => `${(cents / 100).toLocaleString("en-CA", { style: "currency", currency, currencyDisplay: "code" })}`;

/** The subject and text of one billing email. `billingUrl` is the firm's Plan and billing page. */
export function billingEmailWords(key: BillingEmailKey, f: BillingEmailFacts, billingUrl: string): { subject: string; text: string } {
  const where = `Your plan, invoices and card are on your billing page: ${billingUrl}.`;
  const sign = "\n\nExpatReady";
  switch (key) {
    case BILLING_EMAIL.PLAN_CHANGED: {
      // Review Important 1: a change of billing period starts a new period today (Stripe charges the new period less a
      // credit for the unused time); a change within the same period charges the difference for the rest of it.
      const amount = f.chargedCents && f.chargedCents > 0 && f.currency ? money(f.chargedCents, f.currency) : null, p = period(f.period);
      const charged = !amount ? "" : p ? ` A new ${p} billing period starts today: ${amount} was charged now, after a credit for the unused time of your previous billing period.` : ` ${amount} was charged now for the rest of the current billing period.`;
      const first = f.fromPlan && f.fromPlan !== f.plan ? `${f.firmName}'s ExpatReady plan changed from ${f.fromPlan} to ${f.plan}${p ? `, billed ${p}` : ""}.` : `${f.firmName}'s ExpatReady plan is now ${f.plan}${p ? `, billed ${p}` : ""}.`;
      return { subject: `Your ExpatReady plan has changed to ${f.plan}`, text: `${first}${charged}\n\n${where}${sign}` };
    }
    case BILLING_EMAIL.LOWER_BOOKED: {
      const on = f.effectiveDate ?? "your next renewal";
      const lost = f.featuresLost?.length ? `\n\nOn ${f.plan} your firm will have:\n${f.featuresLost.map((l) => `- ${l}`).join("\n")}` : "";
      return { subject: `Your move to ${f.plan} is booked for ${on}`, text: `${f.firmName}'s move to ${f.plan} is booked. It starts on ${on}, at your renewal; until then you keep your current plan, and there is no refund for the current period.${lost}\n\nYour firm's Owner can withdraw the move on the billing page before that date. ${where}${sign}` };
    }
    case BILLING_EMAIL.YEARLY_TO_MONTHLY: {
      const on = f.effectiveDate ?? "your next renewal";
      return { subject: `Your ExpatReady billing changes to monthly on ${on}`, text: `${f.firmName}'s ExpatReady subscription changes from yearly to monthly billing on ${on}, at the end of the year you have paid for; from then it is ${f.plan}, billed monthly. There is no refund for the current year.\n\nYour firm's Owner can withdraw the change on the billing page before that date. ${where}${sign}` };
    }
    case BILLING_EMAIL.CANCEL_CONFIRMED: {
      const on = f.effectiveDate ?? "the end of the current billing period";
      return { subject: `Your ExpatReady subscription is cancelled from ${on}`, text: `${f.firmName}'s ExpatReady subscription to ${f.plan} is cancelled. Your firm keeps full use until ${on}; nothing more is charged after that, and there is no refund for the current period.\n\nChanged your mind? Your firm's Owner can undo the cancel before that date: on the billing page, choose Manage plan and billing. ${where}${sign}` };
    }
  }
}
