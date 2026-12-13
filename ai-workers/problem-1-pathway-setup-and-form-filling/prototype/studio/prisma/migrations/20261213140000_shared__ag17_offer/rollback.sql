-- AG17-OFFER rollback: drops corp_job_offer and its write-once function (new, so nothing else changes) and clears the
-- migration's own row so a later `prisma migrate deploy` applies it again. PostgreSQL cannot drop an enum value:
-- JOB_OFFER stays in "FoRetainerKind", unused once no template names it (delete those templates first, by hand, if any).
-- Run in one transaction: psql -1 -f rollback.sql.
BEGIN;
ALTER TABLE "fo_retainer" DROP CONSTRAINT IF EXISTS "fo_retainer_kind_not_job_offer";
DROP TABLE IF EXISTS "corp_job_offer";
DROP FUNCTION IF EXISTS corp_job_offer_write_once();
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213140000_shared__ag17_offer';
COMMIT;
