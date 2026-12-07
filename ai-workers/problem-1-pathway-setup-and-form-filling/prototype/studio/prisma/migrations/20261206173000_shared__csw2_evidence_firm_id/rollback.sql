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
-- c65's guards as 20261108090000_c65_document_reads wrote them (review r1 N2): no fill exemption, no pinned search_path.
CREATE OR REPLACE FUNCTION "c65_check_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."state" = 'resolved' THEN
    RAISE EXCEPTION 'answer_check: a resolved check is never reopened or rewritten';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW."case_id" <> OLD."case_id" OR NEW."subject_id" <> OLD."subject_id" OR NEW."fact" <> OLD."fact" OR NEW."read_value_id" <> OLD."read_value_id" OR NEW."document_id" <> OLD."document_id" OR NEW."answer_id" <> OLD."answer_id" OR NEW."typed_value_json" <> OLD."typed_value_json" OR NEW."document_value_json" <> OLD."document_value_json") THEN
    RAISE EXCEPTION 'answer_check: a check keeps what it compared';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "read_value" v WHERE v."id" = NEW."read_value_id" AND v."case_id" = NEW."case_id" AND v."subject_id" = NEW."subject_id" AND v."document_id" = NEW."document_id" AND v."fact" = NEW."fact") THEN
    RAISE EXCEPTION 'answer_check: a check matches the read value it came from (case, person, document, fact)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "client_canonical_answer" a WHERE a."id" = NEW."answer_id" AND a."subject_id" = NEW."subject_id" AND a."canonical_field_key" = NEW."fact") THEN
    RAISE EXCEPTION 'answer_check: a check names the person''s answer to the same fact';
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION "c65_read_value_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "document_review" r WHERE r."id" = NEW."review_id" AND r."case_id" = NEW."case_id" AND r."subject_id" = NEW."subject_id" AND r."document_id" = NEW."document_id" AND r."reader" = NEW."reader") THEN
    RAISE EXCEPTION 'read_value: a value matches its read (case, person, document, reader)';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW."fact" <> OLD."fact" OR NEW."value_json" <> OLD."value_json" OR NEW."review" <> OLD."review" OR NEW."checked" <> OLD."checked") THEN
    RAISE EXCEPTION 'read_value: what was read is never rewritten (a correction has its own columns)';
  END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION "c65_review_guard"() RESET search_path;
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
