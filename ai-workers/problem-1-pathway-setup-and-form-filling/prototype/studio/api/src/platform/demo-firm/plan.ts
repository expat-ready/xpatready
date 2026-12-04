// PF-118 part 1: Internal ($0), Sample reading (no plan is coded Internal on main): both prices 0 or empty and no Stripe
// price (break m2: a plan with a Stripe price is charged whatever its display prices say), as the database's
// platform_plan_is_free (migration 20261204124500_shared__pf118_demo_firm).
export type PlanPrices = { monthlyPriceCents: number | null; yearlyPriceCents: number | null; stripeMonthlyPrice: string | null; stripeYearlyPrice: string | null };
export const isFreePlan = (p: PlanPrices) => (p.monthlyPriceCents ?? 0) === 0 && (p.yearlyPriceCents ?? 0) === 0 && p.stripeMonthlyPrice === null && p.stripeYearlyPrice === null;
