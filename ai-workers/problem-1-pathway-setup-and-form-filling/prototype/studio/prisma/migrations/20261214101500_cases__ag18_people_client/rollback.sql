-- AG18-PEOPLE point (2) rollback: drops the two case_client columns (their check and indexes go with them); the imported
-- clients stay, without their old numbers. Clears the migration's own row so a later `prisma migrate deploy` applies it
-- again. Run in one transaction: psql -1 -f rollback.sql.
BEGIN;
DROP INDEX IF EXISTS "case_client_import_batch_id_idx";
DROP INDEX IF EXISTS "case_client_firm_id_old_system_number_idx";
ALTER TABLE "case_client" DROP CONSTRAINT IF EXISTS "case_client_old_system_number_ok";
ALTER TABLE "case_client" DROP COLUMN IF EXISTS "import_batch_id", DROP COLUMN IF EXISTS "old_system_number";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261214101500_cases__ag18_people_client';
COMMIT;
