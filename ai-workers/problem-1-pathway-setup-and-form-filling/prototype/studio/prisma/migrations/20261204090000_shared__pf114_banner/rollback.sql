-- PF-114 part 1 rollback (not a migration). In one transaction, after the code using these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261204090000_shared__pf114_banner/rollback.sql
-- Every banner and every dismissal is dropped with its table (their publish, edit and end lines stay on plat_system_audit).
DROP TABLE "plat_banner_dismissal";
DROP TABLE "plat_banner";
DROP FUNCTION plat_banner_kept();
DROP FUNCTION plat_banner_new();
DROP FUNCTION plat_banner_dismissal_check();
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261204090000_shared__pf114_banner';
