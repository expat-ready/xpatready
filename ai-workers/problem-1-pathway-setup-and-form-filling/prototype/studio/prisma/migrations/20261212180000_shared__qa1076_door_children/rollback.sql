-- QA1076-DOOR rollback (not a migration). In one transaction, after the code using it is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261212180000_shared__qa1076_door_children/rollback.sql
-- Nothing is stored here, so nothing is lost.
DROP FUNCTION case_lookup.case_firm_of_item(uuid, text);
DROP FUNCTION case_lookup.case_firm_of_filing(uuid, text);
DROP FUNCTION case_lookup.case_firm_of_review(uuid, text);
DROP POLICY case_lookup_read ON filing_item;
DROP POLICY case_lookup_read ON filing;
DROP POLICY case_lookup_read ON review_round;
REVOKE SELECT (id, case_id) ON filing_item FROM xr_case_lookup;
REVOKE SELECT (id, case_id) ON filing FROM xr_case_lookup;
REVOKE SELECT (id, case_id) ON review_round FROM xr_case_lookup;
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261212180000_shared__qa1076_door_children';
