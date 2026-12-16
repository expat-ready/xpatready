-- FO-11 (b) rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code that reads
-- or writes these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207184500_shared__fo11_whatsapp/rollback.sql
-- The firms' WhatsApp connections (sealed tokens) and synced templates are dropped with their tables; each firm's Owner
-- connects again after a re-apply (the account and templates stay the firm's at Meta). The sealed-store count keeps its
-- fo_whatsapp_account branch, which then raises "relation does not exist" if called for it; STORES is rolled back with the code.
DROP FUNCTION fo_whatsapp_number_taken(text, uuid);
DROP TABLE "fo_whatsapp_template", "fo_whatsapp_account";
DROP TYPE "FoWhatsAppStatus";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261207184500_shared__fo11_whatsapp';
