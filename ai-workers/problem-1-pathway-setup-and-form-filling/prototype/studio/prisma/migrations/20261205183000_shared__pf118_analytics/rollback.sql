-- PF-118 part 2 rollback (not a migration). In one transaction, after the code using it is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261205183000_shared__pf118_analytics/rollback.sql
-- The snapshot, its runs and the usage events go with their tables. The Internal (Sample) plan is removed only while no
-- subscription uses it (else the delete is refused by its foreign key: move those firms first; part 1's Demo markers
-- need it, so clear them first). Once PF-15's limit change has a row for the Internal plan (platform_limit_change, kept
-- for ever, ON DELETE RESTRICT), the plan cannot be removed: the whole rollback is refused, nothing dropped; leave the
-- plan and run the three DROP TABLE lines alone (breaker round 2, R2-2).
DROP TABLE "platform_feature_usage";
DROP TABLE "plat_system_analytics_run";
DROP TABLE "plat_system_analytics_snapshot";
DELETE FROM "platform_plan" WHERE "code" = 'internal';   -- its platform_plan_limit rows go with it (ON DELETE CASCADE)
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261205183000_shared__pf118_analytics';
