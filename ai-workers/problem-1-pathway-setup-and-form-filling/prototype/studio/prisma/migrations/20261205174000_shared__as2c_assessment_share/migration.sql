-- AS-2c (BACKLOG row AS-2c; R1.107 AS-2's client copy; AG-3-27, AG-3-38, AG-3-41; schema file
-- prisma/schema/front-office-assessment.prisma, owner front office): one client copy of one assessment. Named `shared`
-- as FO-15a's (migration-slots.py: the area's migrations are `shared`).
-- Additive: one new table, its indexes and keys, one check, one new stamp function, its triggers and PF-12's wall.
-- No existing table, row or function is changed (fo_assessment_kept() is reused by new triggers, unchanged).
--   * Firm-first key: the assessment is (firm_id, assessment_id), so a copy can never name another firm's run.
--   * Insert-only: a copy once made is a record (the file under its key is never rewritten, FilesPort's rule).
--   * The time is the database's.
--   * PF-12's wall: a forced policy naming the session's firm and the firm-first gate; the trigger function runs as
--     xr_wall_reader.
-- A new, empty table: no data statement runs. Rollback: rollback.sql in this folder.

-- CreateTable
CREATE TABLE "fo_assessment_share" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "file_key" TEXT NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "content_type" TEXT NOT NULL,
    "shared_by" TEXT NOT NULL,
    "shared_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_assessment_share_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fo_assessment_share_firm_id_assessment_id_idx" ON "fo_assessment_share"("firm_id", "assessment_id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_assessment_share_firm_id_file_key_key" ON "fo_assessment_share"("firm_id", "file_key");

-- AddForeignKey
ALTER TABLE "fo_assessment_share" ADD CONSTRAINT "fo_assessment_share_firm_id_assessment_id_fkey" FOREIGN KEY ("firm_id", "assessment_id") REFERENCES "fo_assessment"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Rules Prisma cannot say: the key is this run's own assessment folder (Copilot on #5102, Lead 31); the hash is lower-case hex; the type is one of the two
-- the share writes; who shared it has words (FO-15a's W).
ALTER TABLE "fo_assessment_share" ADD CONSTRAINT "fo_assessment_share_shape" CHECK (
  "file_key" ~ '^assessment/[0-9a-f-]{36}/client-copy-[0-9a-f]{12}\.(pdf|docx)$' AND split_part("file_key", '/', 2) = "assessment_id"::text
  AND "sha256" ~ '^[0-9a-f]{64}$'
  AND "content_type" IN ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  AND "shared_by" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("shared_by") <= 200);

CREATE FUNCTION fo_assessment_share_stamp() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_RELID <> 'public.fo_assessment_share'::regclass THEN
    RAISE EXCEPTION 'fo_assessment_share_stamp: fo_assessment_share''s own trigger only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  NEW."shared_at" := clock_timestamp();
  RETURN NEW;
END $fn$;
CREATE TRIGGER "fo_assessment_share_stamp" BEFORE INSERT ON "fo_assessment_share" FOR EACH ROW EXECUTE FUNCTION fo_assessment_share_stamp();

-- Insert-only, with FO-15a's function (unchanged).
CREATE TRIGGER "fo_assessment_share_kept" BEFORE UPDATE OR DELETE ON "fo_assessment_share" FOR EACH ROW EXECUTE FUNCTION fo_assessment_kept();
CREATE TRIGGER "fo_assessment_share_no_truncate" BEFORE TRUNCATE ON "fo_assessment_share" FOR EACH STATEMENT EXECUTE FUNCTION fo_assessment_kept();
REVOKE UPDATE, DELETE, TRUNCATE ON "fo_assessment_share" FROM xr_data;

-- PF-12's wall.
ALTER TABLE "fo_assessment_share" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fo_assessment_share" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "fo_assessment_share" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "fo_assessment_share" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- The trigger function runs as xr_wall_reader (owns no table), search_path pinned with pg_temp last.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION fo_assessment_share_stamp() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION fo_assessment_share_stamp() OWNER TO xr_wall_reader;
REVOKE ALL ON FUNCTION fo_assessment_share_stamp() FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
