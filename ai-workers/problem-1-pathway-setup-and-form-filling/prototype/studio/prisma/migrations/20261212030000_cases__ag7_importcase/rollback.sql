-- AG7-IMPORTCASE rollback: drops the imported values table (its policy, triggers, keys and checks go with it), the two
-- runtime_case triggers and their functions, and the two runtime_case columns (their check and index go with them); new,
-- so nothing else changes. Clears the migration's own row so a later `prisma migrate deploy` applies it again. Run in one
-- transaction: psql -1 -f rollback.sql (the BEGIN/COMMIT below make it one transaction either way).
BEGIN;
DROP TABLE IF EXISTS "case_imported_value";
DROP FUNCTION IF EXISTS case_imported_value_guard();
DROP TRIGGER IF EXISTS "case_origin_fixed" ON "runtime_case";
DROP TRIGGER IF EXISTS "case_import_batch_of_firm" ON "runtime_case";
DROP FUNCTION IF EXISTS case_origin_fixed();
DROP FUNCTION IF EXISTS case_import_batch_of_firm();
ALTER TABLE "runtime_case" DROP CONSTRAINT IF EXISTS "runtime_case_origin_ok";
DROP INDEX IF EXISTS "runtime_case_import_batch_id_idx";
ALTER TABLE "runtime_case" DROP COLUMN IF EXISTS "import_batch_id", DROP COLUMN IF EXISTS "origin";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261212030000_cases__ag7_importcase';
COMMIT;
