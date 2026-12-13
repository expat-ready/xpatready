-- CP1-PASSWORD rollback (not a migration). In one transaction, after the code using this table is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261212150000_platform-client-identity__cp1_password_reset/rollback.sql
-- The forgot-password links are dropped with the table: a client asks for a new one.
DROP TABLE "platform_client_password_reset";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261212150000_platform-client-identity__cp1_password_reset';
