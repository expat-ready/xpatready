-- FO-15a (BACKLOG row FO-15a; R1.106 AS-1 and R1.107 AS-2; AG-3-1, AG-3-2, AG-3-25, AG-3-33, AG-3-34; schema file
-- prisma/schema/front-office-assessment.prisma, owner front office): the lead's facts and frozen assessments. Named
-- `shared` until the area has its own Mergify slot (migration-slots.py: a new schema file's migrations are `shared`).
-- Additive: three enums, four new tables, their indexes and keys, checks, two fo_assessment_ functions, their triggers
-- and PF-12's wall. No existing table, row or function is changed.
--   * Firm-first keys: every person, prospect and assessment reference is (firm_id, id), so a row can never name
--     another firm's person, prospect or assessment.
--   * Insert-only (AG-3-1, BR-10): fo_assessment, fo_assessment_override and fo_assessment_review are never updated,
--     deleted or truncated (a trigger refuses each; the app's data role also loses the grants). A re-run is a new row.
--   * A RERUN carries a reason (AG-3-25's run type); an override's reason is not blank (AG-3-33, BR-12).
--   * The creation time is the database's (AG-3-25: stamped at creation, never backdated).
--   * PF-12's wall: a forced policy naming the session's firm and the firm-first gate; trigger functions run as
--     xr_wall_reader (tests/check_pf12_walls.ts).
-- New, empty tables: no data statement runs. Rollback: rollback.sql in this folder.

-- CreateEnum
CREATE TYPE "FoAssessmentRole" AS ENUM ('PRINCIPAL', 'SPOUSE');

-- CreateEnum
CREATE TYPE "FoAssessmentRunType" AS ENUM ('MANUAL', 'RERUN');

-- CreateEnum
CREATE TYPE "FoAssessmentOutcome" AS ENUM ('LIKELY_ELIGIBLE', 'POSSIBLY_ELIGIBLE', 'NOT_ELIGIBLE');

-- CreateTable
CREATE TABLE "fo_assessment_fact" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "role" "FoAssessmentRole" NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "set_by" TEXT NOT NULL,
    "set_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_assessment_fact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fo_assessment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "prospect_id" UUID,
    "release_id" TEXT NOT NULL,
    "content_hash" VARCHAR(200) NOT NULL,
    "result" JSONB NOT NULL,
    "disclaimer_text" TEXT NOT NULL,
    "disclaimer_locale" TEXT NOT NULL,
    "run_type" "FoAssessmentRunType" NOT NULL,
    "reason" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_assessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fo_assessment_override" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "program" TEXT NOT NULL,
    "from_outcome" "FoAssessmentOutcome" NOT NULL,
    "consultant_label" TEXT NOT NULL,
    "note" TEXT,
    "reason" TEXT NOT NULL,
    "by" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_assessment_override_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fo_assessment_review" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "reviewer" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,

    CONSTRAINT "fo_assessment_review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fo_assessment_fact_firm_id_person_id_role_key_key" ON "fo_assessment_fact"("firm_id", "person_id", "role", "key");

-- CreateIndex
CREATE INDEX "fo_assessment_firm_id_person_id_created_at_idx" ON "fo_assessment"("firm_id", "person_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "fo_assessment_firm_id_prospect_id_idx" ON "fo_assessment"("firm_id", "prospect_id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_assessment_firm_id_id_key" ON "fo_assessment"("firm_id", "id");

-- CreateIndex
CREATE INDEX "fo_assessment_override_firm_id_assessment_id_idx" ON "fo_assessment_override"("firm_id", "assessment_id");

-- CreateIndex
CREATE INDEX "fo_assessment_review_firm_id_assessment_id_idx" ON "fo_assessment_review"("firm_id", "assessment_id");

-- AddForeignKey
ALTER TABLE "fo_assessment_fact" ADD CONSTRAINT "fo_assessment_fact_firm_id_person_id_fkey" FOREIGN KEY ("firm_id", "person_id") REFERENCES "fo_person"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_assessment" ADD CONSTRAINT "fo_assessment_firm_id_person_id_fkey" FOREIGN KEY ("firm_id", "person_id") REFERENCES "fo_person"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_assessment" ADD CONSTRAINT "fo_assessment_firm_id_prospect_id_fkey" FOREIGN KEY ("firm_id", "prospect_id") REFERENCES "fo_prospect"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_assessment_override" ADD CONSTRAINT "fo_assessment_override_firm_id_assessment_id_fkey" FOREIGN KEY ("firm_id", "assessment_id") REFERENCES "fo_assessment"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_assessment_review" ADD CONSTRAINT "fo_assessment_review_firm_id_assessment_id_fkey" FOREIGN KEY ("firm_id", "assessment_id") REFERENCES "fo_assessment"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- Rules Prisma cannot say. "Has words" (W below) means at least one character that is not a space, a control or an invisible
-- Unicode space or format character (tabs, line breaks, no-break and ideographic spaces, zero-width and direction marks,
-- soft hyphen, variation selectors, Hangul fillers, tag characters; review round 2 on FO-15a): btrim()
-- strips only U+0020, so a reason of E'\t\n' or U+00A0 would pass it (breaker F1 on FO-15a).
--   W = '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]'
ALTER TABLE "fo_assessment_fact" ADD CONSTRAINT "fo_assessment_fact_shape" CHECK (
  "key" ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$' AND char_length("key") <= 120 AND octet_length("value"::text) <= 20000
  AND "set_by" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("set_by") <= 200);
ALTER TABLE "fo_assessment" ADD CONSTRAINT "fo_assessment_shape" CHECK (
  "release_id" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("release_id") <= 200 AND "content_hash" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND jsonb_typeof("result") = 'object' AND octet_length("result"::text) <= 1000000
  AND "disclaimer_text" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("disclaimer_text") <= 4000 AND "disclaimer_locale" ~ '^[a-z]{2}(-[A-Z]{2})?$'
  AND ("reason" IS NULL OR ("reason" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("reason") <= 2000))
  AND "created_by" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("created_by") <= 200);
ALTER TABLE "fo_assessment" ADD CONSTRAINT "fo_assessment_rerun_reason" CHECK (
  "run_type" <> 'RERUN' OR coalesce("reason", '') ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]');
ALTER TABLE "fo_assessment_override" ADD CONSTRAINT "fo_assessment_override_reason" CHECK (
  "reason" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("reason") <= 2000);
ALTER TABLE "fo_assessment_override" ADD CONSTRAINT "fo_assessment_override_shape" CHECK (
  "program" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("program") <= 200 AND "consultant_label" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("consultant_label") <= 200
  AND ("note" IS NULL OR char_length("note") <= 4000) AND "by" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("by") <= 200);
ALTER TABLE "fo_assessment_review" ADD CONSTRAINT "fo_assessment_review_shape" CHECK (
  "reviewer" ~ '[^[:space:][:cntrl:]\u00ad\u00a0\u034f\u115f\u1160\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e007f]' AND char_length("reviewer") <= 200 AND ("note" IS NULL OR char_length("note") <= 4000));

-- The time is the database's (a door never backdates a run, an override, a review or an answer; an edited answer gets the
-- time of its edit, breaker F2). Only for the real tables.
CREATE FUNCTION fo_assessment_stamp() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_RELID NOT IN ('public.fo_assessment'::regclass, 'public.fo_assessment_override'::regclass, 'public.fo_assessment_review'::regclass, 'public.fo_assessment_fact'::regclass) THEN
    RAISE EXCEPTION 'fo_assessment_stamp: fo_assessment''s own trigger only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_TABLE_NAME = 'fo_assessment' THEN NEW."created_at" := clock_timestamp();
  ELSIF TG_TABLE_NAME = 'fo_assessment_fact' THEN NEW."set_at" := clock_timestamp();
  ELSE NEW."at" := clock_timestamp(); END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "fo_assessment_stamp" BEFORE INSERT ON "fo_assessment" FOR EACH ROW EXECUTE FUNCTION fo_assessment_stamp();
CREATE TRIGGER "fo_assessment_override_stamp" BEFORE INSERT ON "fo_assessment_override" FOR EACH ROW EXECUTE FUNCTION fo_assessment_stamp();
CREATE TRIGGER "fo_assessment_review_stamp" BEFORE INSERT ON "fo_assessment_review" FOR EACH ROW EXECUTE FUNCTION fo_assessment_stamp();
CREATE TRIGGER "fo_assessment_fact_stamp" BEFORE INSERT OR UPDATE ON "fo_assessment_fact" FOR EACH ROW EXECUTE FUNCTION fo_assessment_stamp();

-- Insert-only (AG-3-1, BR-10): an assessment is a frozen snapshot; its overrides and reviews are attributed records.
CREATE FUNCTION fo_assessment_kept() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION '%: written once, never changed or removed (% refused)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'insufficient_privilege';
END $fn$;
CREATE TRIGGER "fo_assessment_kept" BEFORE UPDATE OR DELETE ON "fo_assessment" FOR EACH ROW EXECUTE FUNCTION fo_assessment_kept();
CREATE TRIGGER "fo_assessment_no_truncate" BEFORE TRUNCATE ON "fo_assessment" FOR EACH STATEMENT EXECUTE FUNCTION fo_assessment_kept();
CREATE TRIGGER "fo_assessment_override_kept" BEFORE UPDATE OR DELETE ON "fo_assessment_override" FOR EACH ROW EXECUTE FUNCTION fo_assessment_kept();
CREATE TRIGGER "fo_assessment_override_no_truncate" BEFORE TRUNCATE ON "fo_assessment_override" FOR EACH STATEMENT EXECUTE FUNCTION fo_assessment_kept();
CREATE TRIGGER "fo_assessment_review_kept" BEFORE UPDATE OR DELETE ON "fo_assessment_review" FOR EACH ROW EXECUTE FUNCTION fo_assessment_kept();
CREATE TRIGGER "fo_assessment_review_no_truncate" BEFORE TRUNCATE ON "fo_assessment_review" FOR EACH STATEMENT EXECUTE FUNCTION fo_assessment_kept();
REVOKE UPDATE, DELETE, TRUNCATE ON "fo_assessment", "fo_assessment_override", "fo_assessment_review" FROM xr_data;

-- PF-12's wall (forced policy naming the session's firm; the firm-first gate before the area's own triggers).
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fo_assessment_fact', 'fo_assessment', 'fo_assessment_override', 'fo_assessment_review'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);   -- two statements: PF-8b F7's reader finds the walls by this text
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(''firm_id'')', t);
  END LOOP;
END
$walls$;

-- The trigger functions run as xr_wall_reader (owns no table), search_path pinned with pg_temp last. The migration role
-- holds CREATE on public only for the hand-over (a no-op pair on a superuser cluster).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['fo_assessment_stamp()', 'fo_assessment_kept()'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    -- No one calls a trigger function directly; a trigger fires it without EXECUTE.
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
  END LOOP;
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
