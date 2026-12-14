-- Rollback of 20261214210000_shared__sa1b_validity (SA1B-VALIDITY), in one transaction: drops the two checks and the
-- two columns this migration added, and deletes this folder's row from _prisma_migrations. A reference day or a target
-- filing date set since is lost with its column (the audit lines and library changes that set them stay); nothing else
-- was changed, so nothing is restored. A release snapshot that carries `expiry_reference` keeps it (snapshots are
-- frozen); the code before this row ignores the key.
BEGIN;
ALTER TABLE "document_type" DROP CONSTRAINT IF EXISTS "document_type_expiry_reference_cited_check";
ALTER TABLE "document_type" DROP CONSTRAINT IF EXISTS "document_type_expiry_reference_check";
ALTER TABLE "document_type" DROP COLUMN IF EXISTS "expiry_reference";
ALTER TABLE "filing" DROP COLUMN IF EXISTS "target_filing_on";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261214210000_shared__sa1b_validity';
COMMIT;
