-- FO-11 part (d) rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code that
-- writes or reads WhatsApp messages is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207193500_shared__fo11_inbound/rollback.sql
-- The messages are dropped with their table: keep a copy first if any exist.
DROP TABLE "fo_wa_message";
DROP FUNCTION fo_whatsapp_message_ok(), fo_whatsapp_message_kept();
DROP FUNCTION fo_whatsapp_number_firm(text);
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261207193500_shared__fo11_inbound';
