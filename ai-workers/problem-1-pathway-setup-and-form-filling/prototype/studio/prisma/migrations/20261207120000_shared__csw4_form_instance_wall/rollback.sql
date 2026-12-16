-- CS-W4 part 3c rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, as the migration role,
-- after the code is rolled back (health.ts reads form_instance directly again):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207120000_shared__csw4_form_instance_wall/rollback.sql
-- Drops the three functions (the probe, the restart recovery and the no-firm mark), the policy and the gate, takes the wall off, and puts the two trigger functions back as they were on
-- main before it (owner the migration role, SECURITY INVOKER, no search_path, PUBLIC runs them).
DROP FUNCTION fill_queue_probe();
DROP FUNCTION fill_queue_restart();
DROP FUNCTION fill_copy_no_case_firm(uuid);
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['form_instance'] LOOP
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
  FOREACH f IN ARRAY ARRAY['runtime_form_instance_guard()'::regprocedure, 'runtime_form_instance_insert()'::regprocedure] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY INVOKER RESET search_path', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO %I', f, current_user);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC', f);
  END LOOP;
END
$readers$;
DELETE FROM _prisma_migrations WHERE migration_name = '20261207120000_shared__csw4_form_instance_wall';
