-- CS-98b part 1 rollback: drops the pass table and the eight corp_job columns (all new, so nothing else changes), and
-- clears the migration's own row. Run in one transaction: psql -1 -f rollback.sql.
BEGIN;
DROP TABLE IF EXISTS "corp_warning_pass";
ALTER TABLE "corp_job" DROP CONSTRAINT IF EXISTS "corp_job_setup_facts";
ALTER TABLE "corp_job" DROP COLUMN IF EXISTS "placed_at", DROP COLUMN IF EXISTS "placed_by", DROP COLUMN IF EXISTS "placed_step", DROP COLUMN IF EXISTS "prevailing_wage_source",
  DROP COLUMN IF EXISTS "stream_reason", DROP COLUMN IF EXISTS "threshold_read", DROP COLUMN IF EXISTS "workforce_low_wage", DROP COLUMN IF EXISTS "workforce_total";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213120000_case-corporate__cs98b_lmia_setup';
COMMIT;
