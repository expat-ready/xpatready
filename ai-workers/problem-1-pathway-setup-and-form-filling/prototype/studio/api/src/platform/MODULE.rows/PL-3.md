Entry points: PL-3 (G12): GET /api/public/plans adds each plan's `limits` (metric, limit) from `platform_plan_limit`, so Pricing's "What's included" is read from the plan table.
Tests: tests/check_pl3_pricing_browser.ts, tests/journeys/j_89.ts
