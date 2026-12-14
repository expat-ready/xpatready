-- CS-98r-2 rollback (not a migration). In one transaction, after the code using this column is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261213140100_forms__cs98r2_online_account/rollback.sql
-- An online-only form loses its recorded system; its library audit line still names it.
ALTER TABLE "gov_form_def" DROP CONSTRAINT "gov_form_def_online_account_known";
ALTER TABLE "gov_form_def" DROP COLUMN "online_account";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261213140100_forms__cs98r2_online_account';
