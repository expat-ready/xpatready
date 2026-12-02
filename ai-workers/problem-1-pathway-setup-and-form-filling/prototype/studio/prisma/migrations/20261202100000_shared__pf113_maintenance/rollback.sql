-- Rollback of 20261202100000_shared__pf113_maintenance (PF-113 part 1, R1.113): the key system/maintenance-mode:toggle off
-- every role (F7's shape: the walled table's FORCE lifted inside the one statement for a runner without BYPASSRLS), the five
-- plat_maintenance_* functions, the trigger function and both tables; then this folder's row in _prisma_migrations, when the table exists.
-- Nothing else was changed.
DO $$
DECLARE t text; lifted text[] := '{}'; walls text[] := ARRAY['plat_system_role_permission'];
BEGIN
  IF NOT (SELECT r.rolsuper OR r.rolbypassrls FROM pg_roles r WHERE r.rolname = current_user) THEN
    LOCK TABLE plat_system_role_permission IN ACCESS EXCLUSIVE MODE;
    SELECT coalesce(array_agg(c.relname::text), '{}') INTO lifted FROM pg_class c
      WHERE c.relnamespace = 'public'::regnamespace AND c.relname = ANY (walls) AND c.relforcerowsecurity;
    FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t); END LOOP;
  END IF;
  DELETE FROM plat_system_role_permission WHERE permission_key = 'system/maintenance-mode:toggle';
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
DROP FUNCTION IF EXISTS plat_maintenance_set(boolean, text, text, timestamptz, text, text), plat_maintenance_history(integer), plat_maintenance_state(), plat_maintenance_current(), plat_maintenance_system_only();
DROP TABLE IF EXISTS "plat_maintenance_event", "plat_maintenance";
DROP FUNCTION IF EXISTS plat_maintenance_kept();
DO $$ BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    DELETE FROM "_prisma_migrations" WHERE migration_name = '20261202100000_shared__pf113_maintenance';
  END IF;
END $$;
