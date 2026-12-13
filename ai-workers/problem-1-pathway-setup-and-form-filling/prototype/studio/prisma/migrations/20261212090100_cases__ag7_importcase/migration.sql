-- AG7-IMPORTCASE (BACKLOG row AG7-IMPORTCASE, R1.35; AG-7-63 rules 1, 2, 3, 8, AG-7-117; schema file
-- prisma/schema/cases.prisma, owner the runtime lane): a case made by an import is marked as such, and its imported values
-- wait as proposals until an officer confirms them.
-- Additive: two columns on runtime_case (both with a default or nullable, so no existing row changes), one new table, its
-- keys, checks and walls, three new trigger functions.
--   * runtime_case.origin: DIRECT (opened in the app; every existing case) or IMPORT. runtime_case.import_batch_id: the
--     import batch of an IMPORT case, set if and only if origin is IMPORT; a batch of the case's own firm (trigger
--     case_import_batch_of_firm, at insert: a foreign key here would need a Prisma back-relation in
--     platform-import.prisma, another area's file, and an SQL-only key is schema drift). Neither column ever changes
--     (case_origin_fixed), so the check at insert holds for the case's life.
--   * case_imported_value: one imported value per case, person and fact, a proposal (PROPOSED) until an officer confirms
--     it (CONFIRMED: who, when, and the answer the confirm wrote). Only that one move is allowed (case_imported_value_guard);
--     the value, its source and who imported it never change. Firm-owned: keyed (case_id, firm_id) into runtime_case,
--     PF-12's wall, firm fixed.
-- New table empty; the new columns' default fills existing rows (DIRECT, no batch). Rollback: rollback.sql in this folder.

ALTER TABLE "runtime_case" ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'DIRECT', ADD COLUMN "import_batch_id" UUID;
ALTER TABLE "runtime_case" ADD CONSTRAINT "runtime_case_origin_ok" CHECK ("origin" IN ('DIRECT', 'IMPORT') AND (("origin" = 'IMPORT') = ("import_batch_id" IS NOT NULL)));
CREATE INDEX "runtime_case_import_batch_id_idx" ON "runtime_case"("import_batch_id");

-- An IMPORT case names a batch of its own firm. Runs after case_firm_from_key (trigger names run in order), so firm_id is
-- filled. SECURITY DEFINER with a pinned search_path, so the check sees the batch whatever the session's firm, and reads
-- one row by its key.
CREATE FUNCTION case_import_batch_of_firm() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NEW."import_batch_id" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "plat_import_batch" b WHERE b."id" = NEW."import_batch_id" AND b."firm_id" = NEW."firm_id") THEN
    RAISE EXCEPTION 'runtime_case: an imported case names an import batch of its own firm' USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION case_import_batch_of_firm() FROM PUBLIC;
CREATE TRIGGER "case_import_batch_of_firm" BEFORE INSERT ON "runtime_case" FOR EACH ROW EXECUTE FUNCTION case_import_batch_of_firm();

CREATE FUNCTION case_origin_fixed() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NEW."origin" IS DISTINCT FROM OLD."origin" OR NEW."import_batch_id" IS DISTINCT FROM OLD."import_batch_id" THEN
    RAISE EXCEPTION 'runtime_case: a case''s origin and import batch never change' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION case_origin_fixed() FROM PUBLIC;
CREATE TRIGGER "case_origin_fixed" BEFORE UPDATE OF "origin", "import_batch_id" ON "runtime_case" FOR EACH ROW EXECUTE FUNCTION case_origin_fixed();

CREATE TABLE "case_imported_value" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "fact" TEXT NOT NULL,
    "value_json" JSONB NOT NULL,
    "source_name" TEXT NOT NULL,
    "imported_by" TEXT NOT NULL,
    "imported_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "state" TEXT NOT NULL DEFAULT 'PROPOSED',
    "confirmed_by" TEXT,
    "confirmed_at" TIMESTAMPTZ,
    "answer_id" UUID,
    CONSTRAINT "case_imported_value_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "case_imported_value_state_ok" CHECK (("state" = 'PROPOSED' AND "confirmed_by" IS NULL AND "confirmed_at" IS NULL AND "answer_id" IS NULL)
      OR ("state" = 'CONFIRMED' AND "confirmed_by" IS NOT NULL AND "confirmed_at" IS NOT NULL AND "answer_id" IS NOT NULL)),
    CONSTRAINT "case_imported_value_words_ok" CHECK (length(btrim("fact")) > 0 AND length(btrim("source_name")) BETWEEN 1 AND 200 AND length(btrim("imported_by")) > 0)
);
CREATE UNIQUE INDEX "case_imported_value_case_id_subject_id_fact_key" ON "case_imported_value"("case_id", "subject_id", "fact");
CREATE INDEX "case_imported_value_firm_id_case_id_idx" ON "case_imported_value"("firm_id", "case_id");
ALTER TABLE "case_imported_value" ADD CONSTRAINT "case_imported_value_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- Only PROPOSED → CONFIRMED, once; nothing else on the row ever changes.
CREATE FUNCTION case_imported_value_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF OLD."state" <> 'PROPOSED' OR NEW."state" <> 'CONFIRMED'
     OR (NEW."id", NEW."workspace_id", NEW."firm_id", NEW."case_id", NEW."subject_id", NEW."fact", NEW."value_json", NEW."source_name", NEW."imported_by", NEW."imported_at")
        IS DISTINCT FROM (OLD."id", OLD."workspace_id", OLD."firm_id", OLD."case_id", OLD."subject_id", OLD."fact", OLD."value_json", OLD."source_name", OLD."imported_by", OLD."imported_at") THEN
    RAISE EXCEPTION 'case_imported_value: an imported value is only confirmed, once; nothing else changes' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION case_imported_value_guard() FROM PUBLIC;
CREATE TRIGGER "case_imported_value_guard" BEFORE UPDATE ON "case_imported_value" FOR EACH ROW EXECUTE FUNCTION case_imported_value_guard();

-- PF-12's wall: a forced policy naming the session's firm and the firm-first gate.
ALTER TABLE "case_imported_value" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "case_imported_value" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "case_imported_value" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "case_imported_value" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- PF-12 (CS-W4): every trigger function on a firm table runs as xr_wall_reader (BYPASSRLS, owns no table), SECURITY DEFINER
-- with search_path pinned, pg_temp last. PF-8b F4 (RDS): xr_wall_reader holds CREATE on public only while it takes them.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['case_import_batch_of_firm()', 'case_origin_fixed()', 'case_imported_value_guard()'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
  END LOOP;
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
