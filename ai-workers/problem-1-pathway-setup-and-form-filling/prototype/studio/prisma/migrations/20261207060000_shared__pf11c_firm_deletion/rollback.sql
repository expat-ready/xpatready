-- Rollback of 20261207060000_shared__pf11c_firm_deletion (after the code that writes it is rolled back). The records go with
-- the table: copy them out first if any firm was purged.
BEGIN;
DROP TRIGGER "pf11c_firm_stays_deleted" ON "platform_firm";
DROP FUNCTION platform_firm_stays_deleted();
DROP FUNCTION plat_firm_rows_left(UUID, TEXT[]);
DROP FUNCTION plat_writer_xid(XID8, XID);
DROP TABLE "plat_firm_deletion";
DROP FUNCTION plat_firm_deletion_final();
DROP FUNCTION plat_firm_deletion_keys_ok(TEXT[], UUID);
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261207060000_shared__pf11c_firm_deletion';
COMMIT;
