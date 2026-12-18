Entry points: PRICING-APPLY (P-1044): GET /api/public/plans adds each plan's `includedApplications` (prepared applications a month) and `overage` (cents and currency) from `platform_plan.included_applications` and `overage_price_cents`; null = not set, no line. Invariant: the overage is shown only, nothing charges it (a charge only ever uses a Stripe price id).
Tables: platformPlan (two columns added)
Tests: tests/check_pricing_apply.ts
