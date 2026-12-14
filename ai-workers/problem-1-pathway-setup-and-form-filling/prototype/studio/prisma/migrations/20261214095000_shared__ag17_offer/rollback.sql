-- AG17-OFFER rollback: drops corp_job_offer and its write-once function (new, so nothing else changes) and clears the
-- migration's own row so a later `prisma migrate deploy` applies it again (its enum step is IF NOT EXISTS). PostgreSQL cannot drop an enum value:
-- JOB_OFFER stays in "FoRetainerKind", unused: the JOB_OFFER templates are deleted here (review N1 on #6780), after the
-- offers that name them.
-- Run in one transaction: psql -1 -f rollback.sql.
BEGIN;
ALTER TABLE "fo_retainer" DROP CONSTRAINT IF EXISTS "fo_retainer_kind_not_job_offer";
DROP TABLE IF EXISTS "corp_job_offer";
DELETE FROM "fo_retainer_template" WHERE "kind"::text = 'JOB_OFFER';
DROP FUNCTION IF EXISTS corp_job_offer_write_once();
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261214095000_shared__ag17_offer';
COMMIT;
