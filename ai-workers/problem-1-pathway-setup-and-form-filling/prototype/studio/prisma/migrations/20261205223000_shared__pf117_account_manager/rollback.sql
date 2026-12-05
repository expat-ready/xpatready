-- PF-117 part 2 rollback (not a migration). In one transaction, after the code using it is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261205223000_shared__pf117_account_manager/rollback.sql
-- Every account manager is dropped with its table (each firm's audit trail keeps who was set, reassigned or fell back).
DROP TABLE "platform_firm_account_manager";
DROP FUNCTION platform_firm_account_manager_eligible();
DROP FUNCTION platform_firm_account_manager_inbox(uuid);
DROP FUNCTION plat_support_session_end_for_staff(uuid, text);
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261205223000_shared__pf117_account_manager';
