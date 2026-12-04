-- FO-15a rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, after the code that reads
-- or writes these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261204060000_shared__fo15a_assessment_record/rollback.sql
-- The facts, assessments, overrides and reviews are dropped with their tables: keep a copy first if any exist.
DROP TABLE "fo_assessment_review", "fo_assessment_override", "fo_assessment", "fo_assessment_fact";
DROP FUNCTION fo_assessment_stamp(), fo_assessment_kept();
DROP TYPE "FoAssessmentOutcome", "FoAssessmentRunType", "FoAssessmentRole";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261204060000_shared__fo15a_assessment_record';
