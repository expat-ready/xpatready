-- CS-W3 part 3 reset lookup rollback (not a migration). In one transaction, after the code using it is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261205060000_cases__csw3_reset_other_firms/rollback.sql
-- Nothing is stored here, so nothing is lost.
DROP FUNCTION case_lookup.case_other_firms_in_workspace(uuid, uuid[]);
REVOKE SELECT (workspace_id) ON runtime_case FROM xr_case_lookup;
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261205060000_cases__csw3_reset_other_firms';
