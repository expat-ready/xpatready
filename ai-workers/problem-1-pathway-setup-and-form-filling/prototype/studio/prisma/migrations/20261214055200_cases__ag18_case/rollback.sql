-- AG18-CASE rollback: drops the four runtime_case columns (their checks and index go with them); new, so nothing else
-- changes. Clears the migration's own row so a later `prisma migrate deploy` applies it again. Run in one transaction:
-- psql -1 -f rollback.sql (the BEGIN/COMMIT below make it one transaction either way).
BEGIN;
DROP INDEX IF EXISTS "runtime_case_firm_id_old_system_number_idx";
ALTER TABLE "runtime_case" DROP CONSTRAINT IF EXISTS "runtime_case_start_stage_ok", DROP CONSTRAINT IF EXISTS "runtime_case_automation_state_ok", DROP CONSTRAINT IF EXISTS "runtime_case_old_system_number_ok";
ALTER TABLE "runtime_case" DROP COLUMN IF EXISTS "submitted_on", DROP COLUMN IF EXISTS "start_stage", DROP COLUMN IF EXISTS "automation_state", DROP COLUMN IF EXISTS "old_system_number";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261214055200_cases__ag18_case';
COMMIT;
