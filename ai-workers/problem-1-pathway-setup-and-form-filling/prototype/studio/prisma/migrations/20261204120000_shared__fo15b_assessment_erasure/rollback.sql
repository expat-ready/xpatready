-- FO-15b rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261204120000_shared__fo15b_assessment_erasure/rollback.sql
-- Puts back FO-15a's plain refusal: rows already erased stay erased.
REVOKE UPDATE ("result", "reason") ON "fo_assessment" FROM xr_data;
REVOKE UPDATE ("note", "reason") ON "fo_assessment_override" FROM xr_data;
REVOKE UPDATE ("note") ON "fo_assessment_review" FROM xr_data;
CREATE OR REPLACE FUNCTION fo_assessment_kept() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION '%: written once, never changed or removed (% refused)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'insufficient_privilege';
END $fn$;
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION fo_assessment_kept() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION fo_assessment_kept() OWNER TO xr_wall_reader;
REVOKE ALL ON FUNCTION fo_assessment_kept() FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261204120000_shared__fo15b_assessment_erasure';
