-- AG7-IMPORTCASE (BACKLOG row AG7-IMPORTCASE, R1.35; AG-7-63 rules 1, 2, 3, 8, AG-7-117; schema file
-- prisma/schema/cases.prisma, owner the runtime lane): a case made by an import is marked as such, and its imported values
-- wait as proposals until an officer confirms them.
-- Additive: two columns on runtime_case (both with a default or nullable, so no existing row changes), one new table, its
-- keys, checks and walls, two new trigger functions.
--   * runtime_case.origin: DIRECT (opened in the app; every existing case) or IMPORT. runtime_case.import_batch_id: the
--     import batch of an IMPORT case, set if and only if origin is IMPORT; keyed (firm_id, import_batch_id) into
--     plat_import_batch (firm_id, id), so a case can never name another firm's batch. The key is SQL only: Prisma would
--     need a back-relation in platform-import.prisma, another area's file. Neither column ever changes (case_origin_fixed).
--   * case_imported_value: one imported value per case, person and fact, a proposal (PROPOSED) until an officer confirms
--     it (CONFIRMED: who, when, and the answer the confirm wrote). Only that one move is allowed (case_imported_value_guard);
--     the value, its source and who imported it never change. Firm-owned: keyed (case_id, firm_id) into runtime_case,
--     PF-12's wall, firm fixed.
-- New table empty; the new columns' default fills existing rows (DIRECT, no batch). Rollback: rollback.sql in this folder.

ALTER TABLE "runtime_case" ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'DIRECT', ADD COLUMN "import_batch_id" UUID;
ALTER TABLE "runtime_case" ADD CONSTRAINT "runtime_case_origin_ok" CHECK ("origin" IN ('DIRECT', 'IMPORT') AND (("origin" = 'IMPORT') = ("import_batch_id" IS NOT NULL)));
ALTER TABLE "runtime_case" ADD CONSTRAINT "runtime_case_import_batch_fkey" FOREIGN KEY ("firm_id", "import_batch_id") REFERENCES "plat_import_batch"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "runtime_case_import_batch_id_idx" ON "runtime_case"("import_batch_id") WHERE "import_batch_id" IS NOT NULL;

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
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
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
