-- PF-117 part 1 rollback (not a migration). In one transaction, after the code using these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261204123000_shared__pf117_staff_invites/rollback.sql
-- Every invite, stand-in password and staff country is dropped with its table (staff rows stay: PF-4s's).
DROP TABLE "plat_system_staff_invite";
DROP TABLE "plat_system_staff_credential";
DROP TABLE "plat_system_staff_country";
DROP FUNCTION plat_system_staff_named();
DROP FUNCTION plat_system_staff_invite_kept();
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261204123000_shared__pf117_staff_invites';
