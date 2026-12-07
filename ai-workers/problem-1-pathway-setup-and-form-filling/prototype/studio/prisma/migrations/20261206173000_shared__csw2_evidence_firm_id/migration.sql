-- CS-W2 part evidence (part 7; Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 7; Lead 40 on #5429,
-- 6 Dec: QA-897, the evidence tables are the runtime lane's; case-side contract v0.1 §8 steps 2 and 2a, conditions 1 and 3;
-- P-575, P-588 (4), P-600; AG-1-1@ca84eb07, AG-1-45@a4057ff0): the platform firm on the five tables of evidence.prisma,
-- as parts filings, review, submission, cases and answers did. Area file evidence.prisma; back-relations on cases.prisma
-- (Case, CaseStage), which Prisma requires. Functions case_evidence_*, SECURITY INVOKER, search_path pinned, pg_temp last.
--   * checklist_line, document_review, read_value, answer_check: the case's firm (CS-W1's case_firm_fill: an empty firm is
--     filled, a different one refused). Every case has its firm (CS-W1 part 2), so the backfill always resolves and
--     CHECK (firm_id IS NOT NULL) is added, validated. Optional in Prisma only because a composite relation over
--     all-required fields would make every create through its parent name the firm (contract §1 rule 2).
--   * case_document (firm_id required since CS-D1 part 1, set in code): the session's firm as default, and
--     case_evidence_document_firm_fill: an empty firm takes its person's (answer_subject) firm; a firm that differs from
--     its person's is refused; a person not found (another firm's, once row-level security is on) is refused. Under a
--     person with no firm (CS-W2 part cases 3b leaves a few) the firm the code gives stands; CS-W4's sweep closes that.
--   * case_document.checklist_line_id is ON DELETE SET NULL, so no composite key (it would null firm_id too; brief):
--     case_evidence_firm_match refuses a document whose line is another firm's (insert, and an update of either column).
--   * The four new columns are added with no default and the session's default is set after the backfill (part cases 3b's
--     break M1): a firm set on the migrating session would otherwise be written on every existing row.
--   * eight composite keys (..._id, firm_id) -> parent (id, firm_id), ON UPDATE RESTRICT: the case on the four tables;
--     checklist_line's stage; document_review's document; read_value's read; answer_check's read value. case_document,
--     document_review and read_value gain UNIQUE (id, firm_id).
--     Left for part "keys" and row CS-W4-kd (the parent's firm can be empty: a person with no firm): checklist_line and
--     case_document -> answer_subject. read_value.document_id and answer_check.document_id/answer_id have no foreign key
--     today (c65's guards tie them to their read); none added.
--   * a row's firm never changes once written (3a's case_cases_firm_fixed, ALWAYS), on all five.
--   * the person (subject_id) on checklist_line, document_review, read_value and answer_check has no key (its firm can be
--     empty): case_evidence_subject_match refuses a person of another firm, or one the caller cannot see (another firm's,
--     behind the walls), on insert and on an update of either column (break r1 M1). case_document's fill also runs on an
--     update of its person (break r1 M3).
--   * c65's three guards pin their search_path (pg_catalog, public, pg_temp last), so a session's temporary table never
--     stands in for read_value, document_review or client_canonical_answer (break r1 M2).
--   * c65_check_guard (a resolved check is never rewritten) and c65_read_value_guard (a value matches its read) let through
--     only the one firm fill from empty (#3811's case_filings_firm_fill_only), which only this migration's backfill can do;
--     everything else is refused as before. checklist_line's stage guard already lets it through (#3811); c65's read
--     guard does not look at firm_id.
-- Walls (row-level security) are not here: CS-W4's sweep forces them on these tables (Lead 40 on #5429).
-- Rollback: rollback.sql in this folder (Prisma reads only migration.sql). Nothing is lost: firm_id is derived.

-- AlterTable (no default yet: set after the backfill)
ALTER TABLE "checklist_line" ADD COLUMN "firm_id" UUID;
ALTER TABLE "document_review" ADD COLUMN "firm_id" UUID;
ALTER TABLE "read_value" ADD COLUMN "firm_id" UUID;
ALTER TABLE "answer_check" ADD COLUMN "firm_id" UUID;

-- CreateIndex
CREATE INDEX "checklist_line_firm_id_case_id_idx" ON "checklist_line"("firm_id", "case_id");
CREATE UNIQUE INDEX "case_document_id_firm_id_key" ON "case_document"("id", "firm_id");
CREATE INDEX "document_review_firm_id_case_id_idx" ON "document_review"("firm_id", "case_id");
CREATE UNIQUE INDEX "document_review_id_firm_id_key" ON "document_review"("id", "firm_id");
CREATE INDEX "read_value_firm_id_case_id_idx" ON "read_value"("firm_id", "case_id");
CREATE UNIQUE INDEX "read_value_id_firm_id_key" ON "read_value"("id", "firm_id");
CREATE INDEX "answer_check_firm_id_case_id_idx" ON "answer_check"("firm_id", "case_id");

-- c65's check guard: the one firm fill from empty is let through (#3811's helper); nothing else changes.
CREATE OR REPLACE FUNCTION "c65_check_guard"() RETURNS trigger LANGUAGE plpgsql
  SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND public.case_filings_firm_fill_only(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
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

-- c65's value guard: the same one fill let through, its search_path pinned (break r1 M2); nothing else changes.
CREATE OR REPLACE FUNCTION "c65_read_value_guard"() RETURNS trigger LANGUAGE plpgsql
  SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND public.case_filings_firm_fill_only(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM "document_review" r WHERE r."id" = NEW."review_id" AND r."case_id" = NEW."case_id" AND r."subject_id" = NEW."subject_id" AND r."document_id" = NEW."document_id" AND r."reader" = NEW."reader") THEN
    RAISE EXCEPTION 'read_value: a value matches its read (case, person, document, reader)';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW."fact" <> OLD."fact" OR NEW."value_json" <> OLD."value_json" OR NEW."review" <> OLD."review" OR NEW."checked" <> OLD."checked") THEN
    RAISE EXCEPTION 'read_value: what was read is never rewritten (a correction has its own columns)';
  END IF;
  RETURN NEW;
END $$;
-- c65's read guard reads no table: its search_path pinned all the same (break r1 M2).
ALTER FUNCTION "c65_review_guard"() SET search_path = pg_catalog, public, pg_temp;

-- The backfill, the stop and the required check in one statement (one transaction also under psql -f), the five tables
-- locked first (as parts 3a, 3b, answers).
DO $p7$
DECLARE bad text; wt text; lifted text[] := '{}'; walls text[] := ARRAY['answer_subject'];
BEGIN
  LOCK TABLE checklist_line, case_document, document_review, read_value, answer_check IN SHARE ROW EXCLUSIVE MODE;
  -- answer_subject is walled (CS-W4: FORCE): the check below reads every firm's people, so FORCE is lifted for it
  -- (PF-8b F7's one shape) unless the role already sees every row.
  IF NOT (SELECT pf8b_role.rolsuper OR pf8b_role.rolbypassrls FROM pg_roles pf8b_role WHERE pf8b_role.rolname = current_user) THEN
    EXECUTE (SELECT 'LOCK TABLE ' || string_agg(format('%I', pf8b_w), ', ') || ' IN ACCESS EXCLUSIVE MODE' FROM unnest(walls) pf8b_w);
    SELECT coalesce(array_agg(pf8b_c.relname::text ORDER BY pf8b_c.relname), '{}') INTO lifted FROM pg_class pf8b_c
      WHERE pf8b_c.relnamespace = 'public'::regnamespace AND pf8b_c.relname = ANY (walls) AND pf8b_c.relforcerowsecurity;
    FOREACH wt IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', wt); END LOOP;
  END IF;
  UPDATE checklist_line c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE document_review c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE read_value c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE answer_check c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  -- A row whose other parent is another firm's would make a key below fail with Postgres's words: stop first with ours,
  -- naming the rows (at most 20). A row with no parent cannot exist (the plain keys).
  SELECT string_agg(x, ', ') INTO bad FROM (
    SELECT 'checklist_line ' || c.id || ' (stage_id names a row of another firm)' x FROM checklist_line c JOIN case_stage p ON p.id = c.stage_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'document_review ' || c.id || ' (document_id names a row of another firm)' FROM document_review c JOIN case_document p ON p.id = c.document_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'read_value ' || c.id || ' (review_id names a row of another firm)' FROM read_value c JOIN document_review p ON p.id = c.review_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'answer_check ' || c.id || ' (read_value_id names a row of another firm)' FROM answer_check c JOIN read_value p ON p.id = c.read_value_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'case_document ' || c.id || ' (checklist_line_id names a row of another firm)' FROM case_document c JOIN checklist_line p ON p.id = c.checklist_line_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'case_document ' || c.id || ' (subject_id names a person of another firm)' FROM case_document c JOIN answer_subject p ON p.id = c.subject_id WHERE p.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT t || ' ' || id || ' (subject_id names a person of another firm)' FROM (
      SELECT 'checklist_line' t, c.id FROM checklist_line c JOIN answer_subject p ON p.id = c.subject_id WHERE p.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id
      UNION ALL SELECT 'document_review', c.id FROM document_review c JOIN answer_subject p ON p.id = c.subject_id WHERE p.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id
      UNION ALL SELECT 'read_value', c.id FROM read_value c JOIN answer_subject p ON p.id = c.subject_id WHERE p.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id
      UNION ALL SELECT 'answer_check', c.id FROM answer_check c JOIN answer_subject p ON p.id = c.subject_id WHERE p.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id) sp
    UNION ALL SELECT t || ' ' || id || ' (no firm on its case)' FROM (
      SELECT 'checklist_line' t, id FROM checklist_line WHERE firm_id IS NULL
      UNION ALL SELECT 'document_review', id FROM document_review WHERE firm_id IS NULL
      UNION ALL SELECT 'read_value', id FROM read_value WHERE firm_id IS NULL
      UNION ALL SELECT 'answer_check', id FROM answer_check WHERE firm_id IS NULL) e
    LIMIT 20) q;
  FOREACH wt IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', wt); END LOOP;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'CS-W2 evidence stopped: % (fix the rows, then: npx prisma migrate resolve --rolled-back 20261206173000_shared__csw2_evidence_firm_id, and migrate again)', bad
      USING ERRCODE = '23514';
  END IF;
  ALTER TABLE "checklist_line" ADD CONSTRAINT "checklist_line_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "document_review" ADD CONSTRAINT "document_review_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "read_value" ADD CONSTRAINT "read_value_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "answer_check" ADD CONSTRAINT "answer_check_firm_id_present" CHECK (firm_id IS NOT NULL);
END $p7$;

-- The session's firm as default, only now (3b's break M1: not on the rows that were there before this migration).
ALTER TABLE "checklist_line" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "case_document" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "document_review" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "read_value" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "answer_check" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- The four case tables: the fill from the case (CS-W1's generic function), ALWAYS.
CREATE TRIGGER case_evidence_firm_fill BEFORE INSERT ON "checklist_line" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_evidence_firm_fill BEFORE INSERT ON "document_review" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_evidence_firm_fill BEFORE INSERT ON "read_value" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_evidence_firm_fill BEFORE INSERT ON "answer_check" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');

-- case_document: its person's firm; a different one refused; a person not found refused; under a person with no firm the
-- given firm stands (the column is required: there is nothing to take).
CREATE FUNCTION case_evidence_document_firm_fill() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
  SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE pf uuid; seen integer;
BEGIN
  SELECT s.firm_id INTO pf FROM public.answer_subject s WHERE s.id = NEW.subject_id;
  GET DIAGNOSTICS seen = ROW_COUNT;
  IF seen = 0 THEN
    RAISE EXCEPTION 'case_evidence_document_firm_fill: a case_document row''s answer_subject row is not found' USING ERRCODE = '23503';
  END IF;
  IF pf IS NULL THEN RETURN NEW; END IF;
  IF NEW.firm_id IS NULL THEN NEW.firm_id := pf; RETURN NEW; END IF;
  IF NEW.firm_id IS DISTINCT FROM pf THEN
    RAISE EXCEPTION 'case_evidence_document_firm_fill: a case_document row''s firm must be its answer_subject row''s firm' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER case_evidence_firm_fill BEFORE INSERT OR UPDATE OF subject_id, firm_id ON "case_document" FOR EACH ROW EXECUTE FUNCTION case_evidence_document_firm_fill();   -- the update: break r1 M3

-- case_document's checklist line (SetNull, no composite key): the line's firm must be the document's.
CREATE FUNCTION case_evidence_firm_match() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
  SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE pf uuid; seen integer;
BEGIN
  IF NEW.checklist_line_id IS NULL THEN RETURN NEW; END IF;
  SELECT l.firm_id INTO pf FROM public.checklist_line l WHERE l.id = NEW.checklist_line_id;
  GET DIAGNOSTICS seen = ROW_COUNT;
  IF seen = 0 OR pf IS DISTINCT FROM NEW.firm_id THEN
    RAISE EXCEPTION 'case_evidence_firm_match: a case_document row''s checklist line must be of its firm' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
-- "case_evidence_z..." so it runs after the fill (BEFORE triggers fire in name order).
CREATE TRIGGER case_evidence_zfirm_match BEFORE INSERT OR UPDATE OF checklist_line_id, firm_id ON "case_document" FOR EACH ROW EXECUTE FUNCTION case_evidence_firm_match();

-- The person on the four case tables (no key: a person's firm can be empty): never another firm's, never one the caller
-- cannot see; under a person with no firm the row's case firm stands (break r1 M1). Runs after the fill (name order).
CREATE FUNCTION case_evidence_subject_match() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
  SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE pf uuid; seen integer;
BEGIN
  SELECT s.firm_id INTO pf FROM public.answer_subject s WHERE s.id = NEW.subject_id;
  GET DIAGNOSTICS seen = ROW_COUNT;
  IF seen = 0 OR (pf IS NOT NULL AND pf IS DISTINCT FROM NEW.firm_id) THEN
    RAISE EXCEPTION 'case_evidence_subject_match: a % row''s person must be of its firm', TG_TABLE_NAME USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER case_evidence_zsubject_match BEFORE INSERT OR UPDATE OF subject_id, firm_id ON "checklist_line" FOR EACH ROW EXECUTE FUNCTION case_evidence_subject_match();
CREATE TRIGGER case_evidence_zsubject_match BEFORE INSERT OR UPDATE OF subject_id, firm_id ON "document_review" FOR EACH ROW EXECUTE FUNCTION case_evidence_subject_match();
CREATE TRIGGER case_evidence_zsubject_match BEFORE INSERT OR UPDATE OF subject_id, firm_id ON "read_value" FOR EACH ROW EXECUTE FUNCTION case_evidence_subject_match();
CREATE TRIGGER case_evidence_zsubject_match BEFORE INSERT OR UPDATE OF subject_id, firm_id ON "answer_check" FOR EACH ROW EXECUTE FUNCTION case_evidence_subject_match();

-- A row's firm never changes once written (3a's guard), ALWAYS.
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "checklist_line" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "case_document" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "document_review" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "read_value" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "answer_check" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();

DO $always$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['checklist_line', 'case_document', 'document_review', 'read_value', 'answer_check'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ALWAYS TRIGGER case_evidence_firm_fill', t);
    EXECUTE format('ALTER TABLE %I ENABLE ALWAYS TRIGGER case_cases_firm_fixed', t);
  END LOOP;
  ALTER TABLE "case_document" ENABLE ALWAYS TRIGGER case_evidence_zfirm_match;
  FOREACH t IN ARRAY ARRAY['checklist_line', 'document_review', 'read_value', 'answer_check'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ALWAYS TRIGGER case_evidence_zsubject_match', t);
  END LOOP;
END $always$;

-- The eight composite keys.
ALTER TABLE "checklist_line" ADD CONSTRAINT "checklist_line_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "checklist_line" ADD CONSTRAINT "checklist_line_stage_id_firm_id_fkey" FOREIGN KEY ("stage_id", "firm_id") REFERENCES "case_stage"("id", "firm_id") ON DELETE NO ACTION ON UPDATE RESTRICT;
ALTER TABLE "document_review" ADD CONSTRAINT "document_review_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "document_review" ADD CONSTRAINT "document_review_document_id_firm_id_fkey" FOREIGN KEY ("document_id", "firm_id") REFERENCES "case_document"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "read_value" ADD CONSTRAINT "read_value_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "read_value" ADD CONSTRAINT "read_value_review_id_firm_id_fkey" FOREIGN KEY ("review_id", "firm_id") REFERENCES "document_review"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "answer_check" ADD CONSTRAINT "answer_check_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "answer_check" ADD CONSTRAINT "answer_check_read_value_id_firm_id_fkey" FOREIGN KEY ("read_value_id", "firm_id") REFERENCES "read_value"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
