-- RQ-07 part 1 rollback: drops the case_link table (its policy, triggers, keys, checks and indexes go with it) and its two
-- trigger functions; new, so nothing else changes. Clears the migration's own row so a later `prisma migrate deploy`
-- applies it again. Run in one transaction: psql -1 -f rollback.sql (the BEGIN/COMMIT below make it one transaction either way).
BEGIN;
DROP TABLE IF EXISTS "case_link";
DROP FUNCTION IF EXISTS case_link_guard();
DROP FUNCTION IF EXISTS case_link_kept();
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261212160000_shared__rq07_case_links';
COMMIT;
