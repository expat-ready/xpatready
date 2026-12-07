-- CS-W4 part 3a rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, as the migration role,
-- after the code is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207020000_shared__csw4_case_walls_3/rollback.sql
-- Drops the policies and gates and takes the walls off; the migration changed no function.
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['party', 'checklist_line', 'document_review', 'read_value', 'answer_check'] LOOP
    EXECUTE format('DROP TRIGGER "0_pf12_firm_first" ON %I', t);
    EXECUTE format('DROP POLICY "pf12_firm" ON %I', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$walls$;
DELETE FROM _prisma_migrations WHERE migration_name = '20261207020000_shared__csw4_case_walls_3';
