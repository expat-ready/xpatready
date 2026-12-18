-- migration · PRICING-APPLY part 1 of 2 (P-1044, founder 17 Dec, Option B; schema: prisma/schema/platform.prisma,
-- model PlatformPlan). Additive only: two nullable columns, no default, no constraint, no data. The figures come in the
-- next folder, a data-only migration (PRICING-APPLY part 2), so this one stays on the additive allowlist.
--   * included_applications: the plan's prepared-application allowance a month (AIW-D111, AIW-D115, AIW-D199); null =
--     not set (no "What's included" line), never read as 0 or Unlimited.
--   * overage_price_cents: the price of one prepared application above the allowance, in the plan's currency, cents;
--     null = not set. Shown on /pricing only; nothing charges it here (a charge only ever uses a Stripe price id).
-- Rollback (as the migration's owner): ALTER TABLE "platform_plan" DROP COLUMN "overage_price_cents", DROP COLUMN
--   "included_applications"; delete this folder's row from _prisma_migrations (part 2's row first).
ALTER TABLE "platform_plan" ADD COLUMN "included_applications" INTEGER;
ALTER TABLE "platform_plan" ADD COLUMN "overage_price_cents" INTEGER;
