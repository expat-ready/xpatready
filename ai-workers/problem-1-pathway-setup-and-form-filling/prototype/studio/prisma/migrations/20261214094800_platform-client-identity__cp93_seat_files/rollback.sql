-- CP9-3 rollback (not a migration). In one transaction, after any code using this table is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261214094800_platform-client-identity__cp93_seat_files/rollback.sql
-- A scoped seat's listed files are dropped with the table (staff list them again once it is back).
DROP TABLE "platform_client_seat_file";
DROP FUNCTION cp93_client_seat_file_ok();
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261214094800_platform-client-identity__cp93_seat_files';
