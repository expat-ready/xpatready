-- Rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code that writes
-- sourceRef on a withdrawal is rolled back (the evidence it held goes with the column):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261208170000_shared__consent_withdrawal_source_ref/rollback.sql
ALTER TABLE "msg_consent_withdrawal" DROP COLUMN "source_ref";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261208170000_shared__consent_withdrawal_source_ref';
