-- CS-W3-r1 rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, as the migration role,
-- after the code is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261209120000_shared__csw3r1_party_firm_repair/rollback.sql
-- Drops the three functions. The firms the repair gave are kept: each is the one firm the person's cases name (taking it
-- away would refuse those cases again, 409).
DROP FUNCTION case_party_firm_census(boolean);
DROP FUNCTION case_party_firm_counts();
DROP FUNCTION case_party_firm_links();
DELETE FROM _prisma_migrations WHERE migration_name = '20261209120000_shared__csw3r1_party_firm_repair';
