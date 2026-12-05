-- FO-3s1 rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code that reads
-- or writes these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261205020000_shared__fo3s1_calendar/rollback.sql
-- The connections (sealed tokens) and event records are dropped with their tables: the events stay in the people's own
-- calendars; each person reconnects after a re-apply.
DROP TABLE "fo_calendar_event", "fo_calendar_connection";
DROP FUNCTION fo_booking_calendar_ids_ok(text[]), fo_booking_calendar_id_ok(text);
DROP TYPE "FoCalendarEventState", "FoCalendarStatus", "FoCalendarProvider";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261205020000_shared__fo3s1_calendar';
