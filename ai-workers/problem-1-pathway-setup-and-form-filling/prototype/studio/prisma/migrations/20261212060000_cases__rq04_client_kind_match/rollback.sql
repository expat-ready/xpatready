-- RQ-04 rollback (not a migration: Prisma reads only migration.sql). Run in one transaction:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261212060000_cases__rq04_client_kind_match/rollback.sql
-- Only the trigger and its function go; no data is changed.
DROP TRIGGER case_client_kind_match ON "runtime_case";
DROP FUNCTION case_client_kind_match();
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261212060000_cases__rq04_client_kind_match';
