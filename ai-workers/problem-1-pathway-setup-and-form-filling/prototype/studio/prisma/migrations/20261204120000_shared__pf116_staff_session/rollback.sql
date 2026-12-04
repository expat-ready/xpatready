-- PF-116 part 1 rollback (not a migration). In one transaction, after the code using this table is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261204120000_shared__pf116_staff_session/rollback.sql
-- Every staff session row is dropped with its table (each call's line stays on plat_system_audit). Signed-in staff stay
-- signed in until their token's own hour ends, as before PF-116.
DROP TABLE "plat_system_session";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261204120000_shared__pf116_staff_session';
