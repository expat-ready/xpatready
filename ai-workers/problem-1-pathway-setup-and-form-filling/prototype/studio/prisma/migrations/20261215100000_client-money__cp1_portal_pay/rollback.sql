-- Rollback of 20261215100000_client-money__cp1_portal_pay: the index, the check, then the column (portal pay links stop
-- working; the emailed links are untouched).
DROP INDEX IF EXISTS "money_invoice_portal_pay_token_hash";
ALTER TABLE "money_invoice" DROP CONSTRAINT IF EXISTS "money_invoice_portal_pay_check";
ALTER TABLE "money_invoice" DROP COLUMN IF EXISTS "portal_pay_token_hash";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261215100000_client-money__cp1_portal_pay';
