-- Rollback for 20261206173000_shared__csw2_evidence_firm_id (CS-W2 part evidence). Run as the migration role, then delete
-- this folder's row from _prisma_migrations. Nothing is lost: firm_id is derived (case_document keeps its CS-D1 column).
ALTER TABLE "checklist_line" DROP CONSTRAINT IF EXISTS "checklist_line_case_id_firm_id_fkey";
ALTER TABLE "checklist_line" DROP CONSTRAINT IF EXISTS "checklist_line_stage_id_firm_id_fkey";
ALTER TABLE "document_review" DROP CONSTRAINT IF EXISTS "document_review_case_id_firm_id_fkey";
ALTER TABLE "document_review" DROP CONSTRAINT IF EXISTS "document_review_document_id_firm_id_fkey";
ALTER TABLE "read_value" DROP CONSTRAINT IF EXISTS "read_value_case_id_firm_id_fkey";
ALTER TABLE "read_value" DROP CONSTRAINT IF EXISTS "read_value_review_id_firm_id_fkey";
ALTER TABLE "answer_check" DROP CONSTRAINT IF EXISTS "answer_check_case_id_firm_id_fkey";
ALTER TABLE "answer_check" DROP CONSTRAINT IF EXISTS "answer_check_read_value_id_firm_id_fkey";
DROP TRIGGER IF EXISTS case_evidence_firm_fill ON "checklist_line";
DROP TRIGGER IF EXISTS case_evidence_firm_fill ON "case_document";
DROP TRIGGER IF EXISTS case_evidence_firm_fill ON "document_review";
DROP TRIGGER IF EXISTS case_evidence_firm_fill ON "read_value";
DROP TRIGGER IF EXISTS case_evidence_firm_fill ON "answer_check";
DROP TRIGGER IF EXISTS case_evidence_zfirm_match ON "case_document";
DROP TRIGGER IF EXISTS case_cases_firm_fixed ON "checklist_line";
DROP TRIGGER IF EXISTS case_cases_firm_fixed ON "case_document";
DROP TRIGGER IF EXISTS case_cases_firm_fixed ON "document_review";
DROP TRIGGER IF EXISTS case_cases_firm_fixed ON "read_value";
DROP TRIGGER IF EXISTS case_cases_firm_fixed ON "answer_check";
DROP TRIGGER IF EXISTS case_evidence_zsubject_match ON "checklist_line";
DROP TRIGGER IF EXISTS case_evidence_zsubject_match ON "document_review";
DROP TRIGGER IF EXISTS case_evidence_zsubject_match ON "read_value";
DROP TRIGGER IF EXISTS case_evidence_zsubject_match ON "answer_check";
DROP FUNCTION IF EXISTS case_evidence_subject_match();
DROP FUNCTION IF EXISTS case_evidence_document_firm_fill();
DROP FUNCTION IF EXISTS case_evidence_firm_match();
-- c65_check_guard and c65_read_value_guard: restore their bodies from 20261108090000_c65_document_reads (this migration's
-- copies add only the fill-from-empty line and the pinned search_path); ALTER FUNCTION "c65_review_guard"() RESET search_path.
DROP INDEX IF EXISTS "case_document_id_firm_id_key";
DROP INDEX IF EXISTS "document_review_id_firm_id_key";
DROP INDEX IF EXISTS "read_value_id_firm_id_key";
DROP INDEX IF EXISTS "checklist_line_firm_id_case_id_idx";
DROP INDEX IF EXISTS "document_review_firm_id_case_id_idx";
DROP INDEX IF EXISTS "read_value_firm_id_case_id_idx";
DROP INDEX IF EXISTS "answer_check_firm_id_case_id_idx";
ALTER TABLE "case_document" ALTER COLUMN "firm_id" DROP DEFAULT;
ALTER TABLE "checklist_line" DROP COLUMN IF EXISTS "firm_id";
ALTER TABLE "document_review" DROP COLUMN IF EXISTS "firm_id";
ALTER TABLE "read_value" DROP COLUMN IF EXISTS "firm_id";
ALTER TABLE "answer_check" DROP COLUMN IF EXISTS "firm_id";
