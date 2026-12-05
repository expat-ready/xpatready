-- FO-15b (R1.106; the tech lead's answer 1 to FO-15a's questions, 4 Dec: "erasure clears assessment facts and replaces the
-- result under the job's narrow exception, as FO-14 did"): the one exception to FO-15a's insert-only rule on the
-- assessment tables. Only while that person's erasure is really running (fo_compliance_erasure_names, PF-21d 2b-2: the
-- claimed request's id and claim time, the session's own firm, the person or a record merged into them):
--   * fo_assessment: `result` becomes '{"erased": true}' and a re-run's `reason` 'Erased.' (a first run's stays null);
--   * fo_assessment_override: `note` null and `reason` 'Erased.';
--   * fo_assessment_review: `note` null;
-- every other column unchanged. Deletes and truncates stay refused. The answers (fo_assessment_fact) were never
-- insert-only: the eraser deletes them. Rollback: rollback.sql in this folder.
CREATE OR REPLACE FUNCTION fo_assessment_kept() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Nested by table: PL/pgSQL resolves NEW's fields for a whole expression, so each branch names only its own table's.
    IF TG_TABLE_NAME = 'fo_assessment' THEN
      IF NEW."result" = '{"erased": true}'::jsonb AND NEW."reason" IS NOT DISTINCT FROM (CASE WHEN OLD."reason" IS NULL THEN NULL ELSE 'Erased.' END)
         AND (NEW."id", NEW."firm_id", NEW."person_id", NEW."prospect_id", NEW."release_id", NEW."content_hash", NEW."disclaimer_text", NEW."disclaimer_locale", NEW."run_type", NEW."created_by", NEW."created_at")
             IS NOT DISTINCT FROM (OLD."id", OLD."firm_id", OLD."person_id", OLD."prospect_id", OLD."release_id", OLD."content_hash", OLD."disclaimer_text", OLD."disclaimer_locale", OLD."run_type", OLD."created_by", OLD."created_at")
         AND fo_compliance_erasure_names(OLD."firm_id", OLD."person_id") THEN
        RETURN NEW;
      END IF;
    ELSIF TG_TABLE_NAME = 'fo_assessment_override' THEN
      IF NEW."note" IS NULL AND NEW."reason" = 'Erased.'
         AND (NEW."id", NEW."firm_id", NEW."assessment_id", NEW."program", NEW."from_outcome", NEW."consultant_label", NEW."by", NEW."at")
             IS NOT DISTINCT FROM (OLD."id", OLD."firm_id", OLD."assessment_id", OLD."program", OLD."from_outcome", OLD."consultant_label", OLD."by", OLD."at")
         AND fo_compliance_erasure_names(OLD."firm_id", (SELECT a."person_id" FROM "fo_assessment" a WHERE a."firm_id" = OLD."firm_id" AND a."id" = OLD."assessment_id")) THEN
        RETURN NEW;
      END IF;
    ELSIF TG_TABLE_NAME = 'fo_assessment_review' THEN
      IF NEW."note" IS NULL
         AND (NEW."id", NEW."firm_id", NEW."assessment_id", NEW."reviewer", NEW."at") IS NOT DISTINCT FROM (OLD."id", OLD."firm_id", OLD."assessment_id", OLD."reviewer", OLD."at")
         AND fo_compliance_erasure_names(OLD."firm_id", (SELECT a."person_id" FROM "fo_assessment" a WHERE a."firm_id" = OLD."firm_id" AND a."id" = OLD."assessment_id")) THEN
        RETURN NEW;
      END IF;
    END IF;
  END IF;
  RAISE EXCEPTION '%: written once, never changed or removed (% refused)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'insufficient_privilege';
END $fn$;

-- The exception's columns only; the trigger above refuses every other update.
GRANT UPDATE ("result", "reason") ON "fo_assessment" TO xr_data;
GRANT UPDATE ("note", "reason") ON "fo_assessment_override" TO xr_data;
GRANT UPDATE ("note") ON "fo_assessment_review" TO xr_data;

-- CREATE OR REPLACE resets SECURITY DEFINER and search_path: set again, owned by xr_wall_reader (PF-12), as FO-15a did.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION fo_assessment_kept() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION fo_assessment_kept() OWNER TO xr_wall_reader;
REVOKE ALL ON FUNCTION fo_assessment_kept() FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
