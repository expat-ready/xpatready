-- L-52m Graph cursor rollback (not a migration). In one transaction, after the code using it is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207070000_platform-messages__l52m_graph_cursor/rollback.sql
-- A live Microsoft mailbox's Graph cursor is cleared (its next sync starts again from a fresh probe); a disconnected row
-- never changes (msg_mailbox_write), so the old check comes back NOT VALID: every new write is checked, those rows stay.
-- No Gmail row changes.
UPDATE "msg_mailbox" SET "sync_cursor" = NULL WHERE "sync_cursor" LIKE 'graph:%' AND "status" <> 'DISCONNECTED';
ALTER TABLE "msg_mailbox" DROP CONSTRAINT "msg_mailbox_cursor_check";
ALTER TABLE "msg_mailbox" ADD CONSTRAINT "msg_mailbox_cursor_check" CHECK ("sync_cursor" IS NULL OR "sync_cursor" ~ '^[0-9]{1,30}(:[0-9]{1,30})?$') NOT VALID;
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261207070000_platform-messages__l52m_graph_cursor';
