-- AS-2c rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code that reads
-- or writes this table is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261205070000_shared__as2c_assessment_share/rollback.sql
-- The rows are dropped with the table (the files stay under the firm's assessment/ keys): keep a copy first if any exist.
DROP TABLE "fo_assessment_share";
DROP FUNCTION fo_assessment_share_stamp();
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261205070000_shared__as2c_assessment_share';
