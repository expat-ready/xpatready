// R1.91-2 (concept PF-5s concept-change-plan r2, approved by the Lead 3 Dec; BR-1..BR-9): the shapes of PF-16's plan
// change routes and of GET /api/public/plans, and the Change plan panel's words worked out from them. No React and no
// "@/" imports, so the browser check reads the same words in Node. Plan names, prices and wording Sample; tax and refund
// readings Unconfirmed: no counsel.
import { z } from "zod";
import { day, money, type Billing } from "./billing-contract.ts";
import { plainPlanName } from "../signup/pricing-included.ts";   // PL-3b: one plain name per plan

export type Period = "month" | "year";
const Price = z.object({ amountCents: z.number(), currency: z.string(), interval: z.enum(["month", "year"]) }).nullable();
/** GET /api/public/plans: the active plans (SA-2-22) with Stripe's prices; `pricesAvailable` false when Stripe did not answer. */
export const Plans = z.object({ plans: z.array(z.object({ code: z.string(), name: z.string(), seatsLimit: z.number().nullable(), monthly: Price, yearly: Price })), pricesAvailable: z.boolean() });
export type Plans = z.infer<typeof Plans>;
/** GET /api/platform/billing/change-plan (Owner): the period now and the move booked for the renewal. */
export const ChangeState = z.object({ period: z.enum(["month", "year"]).nullable(), cancelAtPeriodEnd: z.boolean().nullable(),
  booked: z.object({ plan: z.object({ code: z.string(), name: z.string() }).nullable(), period: z.enum(["month", "year"]), effectiveAt: z.string().nullable() }).nullable() });
export type ChangeState = z.infer<typeof ChangeState>;
export const Conflict = z.object({ metric: z.string(), used: z.number(), limit: z.number(), reduce: z.number(), words: z.string() });
/** POST change-plan/preview. */
export const Preview = z.object({ kind: z.enum(["trial", "now", "renewal", "repair"]), plan: z.object({ code: z.string(), name: z.string() }), period: z.enum(["month", "year"]),
  prorationDate: z.string(), effectiveAt: z.string().nullable(), renewsAt: z.string().nullable(), amountDueNowCents: z.number(), nextPriceCents: z.number(), currency: z.string(),
  refund: z.boolean(), taxNote: z.string(), conflicts: z.array(Conflict) });
export type Preview = z.infer<typeof Preview>;
/** POST change-plan. */
export const Changed = z.object({ kind: z.string(), plan: z.string(), period: z.enum(["month", "year"]), chargedNow: z.boolean(), chargedCents: z.number(), effectiveAt: z.string().nullable().optional(), appliedAt: z.string().nullable().optional() });
export const Withdrawn = z.object({ withdrawn: z.boolean() });

/** The permission key the Change plan button needs (PF-16: Owner only; the API's 403 stays the guard). */
export const CHANGE_KEY = "agent/subscription:upgrade";
export const per = (p: Period) => (p === "month" ? "month" : "year");
export const periodWord = (p: Period) => (p === "month" ? "monthly" : "yearly");
/** Plan names carry "(Sample)" on the Sample catalogue; every screen shows the plain name (PL-3b: one name per plan, the
 *  Sample data ribbon labels it). The one helper is pricing-included.ts's plainPlanName. */
export const plainName = plainPlanName;
const date = (iso: string | null | undefined) => (iso ? day(iso) : "the next renewal");

/** BR-2: a plan's price for a period, or why it cannot be picked. */
export function choice(plan: Plans["plans"][number], period: Period, current: { code: string; period: Period | null }, pricesAvailable: boolean) {
  const price = period === "month" ? plan.monthly : plan.yearly;
  if (plan.code === current.code && period === current.period) return { pick: false, isCurrent: true, price, note: "Current" };
  if (!pricesAvailable) return { pick: false, isCurrent: false, price: null, note: "Price not available" };
  if (!price) return { pick: false, isCurrent: false, price: null, note: "Not offered" };
  return { pick: true, isCurrent: false, price, note: null };
}
export const priceWords = (p: { amountCents: number; currency: string; interval: Period } | null) => (p ? `${money(p.amountCents, p.currency)} / ${per(p.interval)}` : null);

/** BR-3 (and challenge M2, M5, m6): what the change does, in one or two sentences, by kind. */
/** A price as a year's cost (12 months), to compare plans across periods. */
export const yearly = (cents: number, period: Period) => (period === "year" ? cents : cents * 12);

export function whatHappens(p: Preview, from: { code: string; name: string }, fromPeriod: Period | null, fromYearlyCents: number | null = null, seats: { from: number | null; to: number | null } | null = null): string[] {
  const name = plainName(p.plan.name), price = `${money(p.nextPriceCents, p.currency)} / ${per(p.period)}`;
  if (p.kind === "trial") return [`Changes now. Nothing is charged; your trial still ends ${date(p.renewsAt)}.`, `Then ${price}.`];
  if (p.kind === "repair") return [`Your billing already shows ${name}; this brings our record in line. Nothing is charged.`];
  if (p.kind === "now" && fromPeriod === "month" && p.period === "year") return [`Changes today and your year starts today. You pay ${money(p.amountDueNowCents, p.currency)} now (a year, less the unused part of this month), and renew on ${date(p.renewsAt)}.`];
  if (p.kind === "now") return [`Changes today. You pay ${money(p.amountDueNowCents, p.currency)} now for the rest of this period (Stripe works out the difference), then ${price} from ${date(p.renewsAt)}.`];
  // Break m1: the limits line only for a lower plan (a year's cost below the current one); a higher plan booked at the
  // renewal (yearly → monthly) is refused at confirm (PLAN_RAISE_NOT_BOOKED) and gets no such line.
  // P-897 (founder, 3 Dec): at the same year's cost, fewer seats is lower too.
  const toYear = yearly(p.nextPriceCents, p.period), fewer = !!seats && seats.to !== null && (seats.from === null || seats.to < seats.from);
  const lower = p.plan.code !== from.code && (fromYearlyCents === null || toYear < fromYearlyCents || (toYear === fromYearlyCents && fewer));
  return [`Changes on ${date(p.effectiveAt)}, at your renewal. Nothing is charged now and nothing is refunded.`, `Then ${price}.`,
    ...(lower ? [`${name}'s limits apply from today; its features change on ${date(p.effectiveAt)}.`] : [])];
}
/** The Confirm button names the move (concept §4). */
export function confirmLabel(p: Preview) {
  if (p.kind === "now" && p.amountDueNowCents > 0) return `Pay ${money(p.amountDueNowCents, p.currency)} and change`;
  if (p.kind === "renewal") return `Book for ${date(p.effectiveAt)}`;
  return "Change now";
}
/** BR-6: the booked line under the plan. */
export function bookedLine(s: ChangeState, currentCode: string) {
  if (!s.booked) return null;
  if (!s.booked.plan) return `A change is booked for ${date(s.booked.effectiveAt)}.`;   // review Important 3: its price names no plan
  const name = plainName(s.booked.plan.name), lower = s.booked.plan.code !== currentCode;
  return `Moves to ${name}, ${periodWord(s.booked.period)} on ${date(s.booked.effectiveAt)}.${lower ? ` ${name}'s limits already apply.` : ""}`;
}
/** BR-6, BR-7, BR-9: why Change plan is off, or null when it is on. */
export function offReason(b: Billing, s: ChangeState | null, stateError: string | null = null): string | null {
  if (b.status === "PAYMENT_HOLD" || b.firmStatus === "PAYMENT_HOLD" || b.status === "OVERDUE") return "Pay the open invoice first: Update card or pay.";
  if (b.status === "ENDED") return "This subscription has ended.";
  const end = b.status === "TRIAL" ? b.trialEndsAt ?? b.currentPeriodEnd : b.currentPeriodEnd;
  if (b.cancelAtPeriodEnd || s?.cancelAtPeriodEnd) return `Your subscription is set to cancel on ${date(end)}. Undo the cancel in Manage plan and billing to change plan.`;
  if (s?.booked) return "Withdraw the booked change first.";
  if (stateError) return stateError;   // break m6: the period and bookings unknown: no guessing (a server with no Stripe key says so)
  return null;
}

export const CHANGE_WORDS = {
  hint: "You'll see the price before anything changes.",
  noPlans: "No other plans are offered right now.",
  plansError: "We couldn't load the plans. Try again.",
  pricesDown: "Prices are not available right now. Try again.",
  working: "Working out the price with Stripe…",
  stale: "The amount or timing changed. Check it again before confirming.",
  pick: "Pick a plan to see what changes.",
  conflicts: "Reduce these first; nothing can be booked until they fit:",
} as const;
