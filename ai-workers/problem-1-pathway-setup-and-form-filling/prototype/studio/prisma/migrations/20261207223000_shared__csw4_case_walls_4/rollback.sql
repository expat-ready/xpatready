-- CS-W4 part 3b rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, as the migration role,
-- after the code is rolled back (form-library.ts, where-used.ts, structure.ts and lifecycle.ts read the case tables directly again):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207223000_shared__csw4_case_walls_4/rollback.sql
-- Drops the count function, the policies and the gates, takes the walls off, and puts the six trigger functions back as
-- they were on main before it (owner the migration role, SECURITY INVOKER, PUBLIC runs them; no search_path, except
-- case_note_follow_case's pg_catalog, public).
DROP FUNCTION config_case_counts(uuid[]);
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['runtime_case', 'case_client', 'case_party_index', 'pack_work_pin'] LOOP
    EXECUTE format('DROP TRIGGER "0_pf12_firm_first" ON %I', t);
    EXECUTE format('DROP POLICY "pf12_firm" ON %I', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$walls$;
DO $readers$
DECLARE f regprocedure;
BEGIN
  FOREACH f IN ARRAY ARRAY['runtime_case_number_fixed()'::regprocedure, 'runtime_pin_chain()'::regprocedure, 'runtime_pin_frozen()'::regprocedure,
                           'runtime_pin_no_delete()'::regprocedure, 'case_client_lead_assessment_once()'::regprocedure, 'case_note_follow_case()'::regprocedure] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY INVOKER RESET search_path', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO %I', f, current_user);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC', f);
  END LOOP;
END
$readers$;
ALTER FUNCTION case_note_follow_case() SET search_path = pg_catalog, public;
DELETE FROM _prisma_migrations WHERE migration_name = '20261207223000_shared__csw4_case_walls_4';
