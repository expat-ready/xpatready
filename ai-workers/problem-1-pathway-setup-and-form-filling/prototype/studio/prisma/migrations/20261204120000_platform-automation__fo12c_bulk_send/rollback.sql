-- Rollback of 20261204120000_platform-automation__fo12c_bulk_send (FO-12c, R1.36): the two new tables and their enums, in
-- reverse order; then delete this folder's row from _prisma_migrations. Nothing else was changed.
DROP TABLE IF EXISTS "auto_bulk_recipient", "auto_bulk_send";
DROP TYPE IF EXISTS "AutoBulkSendState", "AutoBulkEligibility", "AutoBulkState";
