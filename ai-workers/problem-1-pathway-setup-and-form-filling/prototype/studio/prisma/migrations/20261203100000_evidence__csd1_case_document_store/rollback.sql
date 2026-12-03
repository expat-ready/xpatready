-- Rollback of 20261203100000_evidence__csd1_case_document_store (run by hand; Prisma reads only migration.sql).
-- Only safe before any row is stored with storage_key alone (path null): move those files back first, or they are lost
-- to the old reader.
DROP INDEX IF EXISTS "case_document_firm_id_idx";
ALTER TABLE "case_document" DROP CONSTRAINT IF EXISTS "case_document_file_check";
ALTER TABLE "case_document" DROP CONSTRAINT IF EXISTS "case_document_storage_key_check";
ALTER TABLE "case_document" ALTER COLUMN "path" SET NOT NULL;
ALTER TABLE "case_document" DROP COLUMN "storage_key";
ALTER TABLE "case_document" DROP COLUMN "firm_id";
DELETE FROM _prisma_migrations WHERE migration_name = '20261203100000_evidence__csd1_case_document_store';
