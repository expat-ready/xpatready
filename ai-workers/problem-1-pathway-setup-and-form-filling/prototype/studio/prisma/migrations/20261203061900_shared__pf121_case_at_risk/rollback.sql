-- PF-121 part 1 rollback (not a migration: Prisma reads only migration.sql). Run in one transaction:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261203061900_shared__pf121_case_at_risk/rollback.sql
-- Every at-risk mark is lost (their case.at_risk_marked outbox lines stay): export case_at_risk first. A second run
-- changes nothing. The two switches are settings rows (platform_firm_setting), not this migration's: they stay.
DROP TABLE IF EXISTS "case_at_risk";
DROP FUNCTION IF EXISTS case_at_risk_refuse_change(), case_at_risk_check_insert();
DO $$ BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261203061900_shared__pf121_case_at_risk';
  END IF;
END $$;
