-- PF-4pa part 1 rollback (not a migration). In one transaction, after the code using this table is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261202120000_platform-client-identity__pf4pa_client_credential/rollback.sql
-- The local passwords are dropped with the table: every activated local client then needs a new invitation (Resend).
DROP TABLE "platform_client_credential";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261202120000_platform-client-identity__pf4pa_client_credential';
