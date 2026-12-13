-- Rollback of 20261213150100_cases__sa1b_keydates_decision: its two triggers and functions, then the index, constraint and
-- column. CS-DL3's functions are never touched. Status expiry steps lose the decision they name: export them first; the
-- migration runs again over them.
DROP TRIGGER IF EXISTS sa1b_status_expiry_decision_insert ON "case_milestone";
DROP TRIGGER IF EXISTS sa1b_status_expiry_decision_update ON "case_milestone";
DROP FUNCTION IF EXISTS case_milestone_decision_check_insert();
DROP FUNCTION IF EXISTS case_milestone_decision_kept();
DROP INDEX IF EXISTS "case_milestone_status_expiry_open_key";
ALTER TABLE "case_milestone" DROP CONSTRAINT IF EXISTS "case_milestone_decision_check";
DROP INDEX IF EXISTS "case_milestone_decision_id_idx";
ALTER TABLE "case_milestone" DROP COLUMN IF EXISTS "decision_id";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213150100_cases__sa1b_keydates_decision';
