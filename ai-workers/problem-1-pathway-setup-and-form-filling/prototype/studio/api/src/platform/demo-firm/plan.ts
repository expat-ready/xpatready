// PF-118 part 1: Internal ($0), Sample reading (no plan is coded Internal on main): both prices 0 or empty, as the
// database's platform_plan_is_free (migration 20261204124500_shared__pf118_demo_firm).
export const isFreePlan = (p: { monthlyPriceCents: number | null; yearlyPriceCents: number | null }) => (p.monthlyPriceCents ?? 0) === 0 && (p.yearlyPriceCents ?? 0) === 0;
