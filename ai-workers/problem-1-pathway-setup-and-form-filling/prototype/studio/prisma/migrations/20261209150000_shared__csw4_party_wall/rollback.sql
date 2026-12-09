-- CS-W4 part party rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, as the migration
-- role, after the code is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261209150000_shared__csw4_party_wall/rollback.sql
-- Drops the policy and the gate and takes the wall off; the migration changed no function.
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['party'] LOOP
    EXECUTE format('DROP TRIGGER "0_pf12_firm_first" ON %I', t);
    EXECUTE format('DROP POLICY "pf12_firm" ON %I', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$walls$;
DELETE FROM _prisma_migrations WHERE migration_name = '20261209150000_shared__csw4_party_wall';
