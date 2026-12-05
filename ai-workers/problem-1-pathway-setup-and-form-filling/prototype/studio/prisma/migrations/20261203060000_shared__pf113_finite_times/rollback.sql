-- Rollback of 20261203060000_shared__pf113_finite_times (PF-113 part 1b, R1.113): the two finite-date checks, then this
-- folder's row in _prisma_migrations, when the table exists. Nothing else was changed. A second run changes nothing.
-- psql -v ON_ERROR_STOP=1 -1 -f rollback.sql
ALTER TABLE IF EXISTS "plat_maintenance_event" DROP CONSTRAINT IF EXISTS "plat_maintenance_event_times_finite";
ALTER TABLE IF EXISTS "plat_maintenance" DROP CONSTRAINT IF EXISTS "plat_maintenance_times_finite";
DO $$ BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    DELETE FROM "_prisma_migrations" WHERE migration_name = '20261203060000_shared__pf113_finite_times';
  END IF;
END $$;
