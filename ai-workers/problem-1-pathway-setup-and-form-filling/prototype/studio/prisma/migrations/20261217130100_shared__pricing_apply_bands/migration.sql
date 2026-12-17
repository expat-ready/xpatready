-- migration · PRICING-APPLY part 2 of 2: data only (no table, column, type, constraint, policy or function changes).
-- The founder's prices, P-1044 (DECISIONS.md, 17 Dec 08:1x IST, "Option B (Recommended)"; research
-- product/design/pricing-research-2026-12-17.md §5 Option B): plans per firm with users included in four bands
-- (AIW-D142): Solo (1 user) CAD 149, up to 4 users CAD 279, up to 10 users CAD 449, above 10 users CAD 599 a month;
-- 8 / 20 / 40 / 80 prepared applications included each month; CAD 29 per application above the allowance (AIW-D111,
-- AIW-D115, AIW-D199). These monthly figures are decided, no longer Sample.
-- Still Sample (AGENTS rule 4; not decided, P-1044: "yearly prices and discounts are not decided"): the yearly prices
-- (research §5's rule, 10 x monthly, two months free) and the top band's 25-user edge (a Proposal in AIW-D142). The
-- pricing page labels the yearly prices Sample; the existing case and storage limits stay as they were (Sample).
--   * solo, team, firm keep their codes (subscriptions, sign-ups, the Sample seed and Stripe lookup keys use them) and
--     take the band names; one new plan, code 'large', is the above-10 band (its case and storage limits copied from
--     'firm', as QA-871 did for 'internal': no row reads as 0).
--   * Seats follow the bands: team 5 -> 4 and firm 20 -> 10, each by one insert into platform_limit_change (PF-15
--     part 2: the ONLY way a limit changes after a migration; a firm live on the plan keeps its higher value until its
--     first renewal at least 30 days later, SA-3-43). Written only where the value differs (a re-stated limit raises).
--   * The Stripe price ids are cleared: the v1 prices were made for the Sample amounts and a Stripe price cannot change,
--     so an old price is never offered or charged for a band that now costs more; /pricing reads the table's cents until
--     the set-up script makes new prices (a new key version is the tech lead's call, stripe-setup.ts:6-8).
-- Rollback (as the migration's owner): restore names, prices and Stripe ids from 20261114015002 / 20261122030000 and
--   the Stripe set-up's output; DELETE FROM "platform_plan" WHERE "code" = 'large' (no subscription points to it yet);
--   seats go back only by new platform_limit_change rows (change rows are records, never removed).
UPDATE "platform_plan" p
SET "name" = v.name, "monthly_price_cents" = v.monthly, "yearly_price_cents" = v.yearly,
    "included_applications" = v.included, "overage_price_cents" = 2900, "currency" = 'CAD',
    "stripe_monthly_price_id" = NULL, "stripe_yearly_price_id" = NULL
FROM (VALUES ('solo', 'Solo', 14900, 149000, 8),
             ('team', 'Up to 4 users', 27900, 279000, 20),
             ('firm', 'Up to 10 users', 44900, 449000, 40)) AS v(code, name, monthly, yearly, included)   -- CAD cents; yearly Sample
WHERE p."code" = v.code;

INSERT INTO "platform_plan" ("id", "code", "name", "seats_limit", "trial_days", "monthly_price_cents", "yearly_price_cents", "currency", "included_applications", "overage_price_cents", "active")
SELECT gen_random_uuid(), 'large', 'Above 10 users', 25, f."trial_days", 59900, 599000, 'CAD', 80, 2900, true   -- 25 users: Sample edge; yearly Sample
FROM "platform_plan" f WHERE f."code" = 'firm' AND NOT EXISTS (SELECT 1 FROM "platform_plan" WHERE "code" = 'large');

INSERT INTO "platform_plan_limit" ("plan_id", "metric", "limit_value")
SELECT l2."id", l."metric", l."limit_value"
FROM "platform_plan" l2, "platform_plan_limit" l JOIN "platform_plan" f ON f."id" = l."plan_id" AND f."code" = 'firm'
WHERE l2."code" = 'large'
ON CONFLICT ("plan_id", "metric") DO NOTHING;

INSERT INTO "platform_limit_change" ("id", "plan_id", "metric", "new_value", "reason", "approved_by", "approved_at")
SELECT gen_random_uuid(), p."id", 'SEATS', v.seats, 'P-1044: the founder''s user bands (Option B), PRICING-APPLY', 'system:migration-pricing-apply', now()
FROM "platform_plan" p JOIN (VALUES ('team', 4), ('firm', 10)) AS v(code, seats) ON v.code = p."code"
WHERE p."seats_limit" <> v.seats;
