-- FO-11 part (d) rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code that
-- writes or reads WhatsApp messages is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207120000_front-office-whatsapp__fo11_inbound/rollback.sql
-- The messages are dropped with their table: keep a copy first if any exist.
DROP TABLE "fo_wa_message";
DROP FUNCTION fo_wa_message_ok(), fo_wa_message_kept();
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261207120000_front-office-whatsapp__fo11_inbound';
