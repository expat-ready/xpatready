-- CP9-1 rollback (not a migration). In one transaction, after any code using these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261208160000_platform-client-identity__cp91_seats/rollback.sql
-- Seats, roster files and the file switches are dropped with their tables (nothing writes them in this row).
DROP TABLE "platform_client_case_visibility";
DROP TABLE "platform_client_roster_file";
DROP TABLE "platform_client_seat";
DROP FUNCTION cp91_client_seat_ok();
DROP FUNCTION cp91_client_seat_kept();
DROP FUNCTION cp91_client_roster_ok();
DROP FUNCTION cp91_client_case_ok();
DROP TYPE "PlatClientSeatScope";
DROP TYPE "PlatClientSeatStatus";
DROP TYPE "PlatClientSeatKind";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261208160000_platform-client-identity__cp91_seats';
