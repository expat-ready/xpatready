-- Rollback of 20261202093000_client-money__fo6j_signing_link: the index, then the column (the bindings are lost with it).
DROP INDEX IF EXISTS "money_invoice_signing_signer_id";
ALTER TABLE "money_invoice" DROP COLUMN IF EXISTS "signing_signer_id";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261202093000_client-money__fo6j_signing_link';
