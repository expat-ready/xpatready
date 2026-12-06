-- CS-106c (R1.106; contract v0.1 §3.2, §5; AG-3-37; BR-12, BR-14): the lead's frozen assessment kept with the client.
-- On `prospect.won` (FO-8's listener, case-clients/prospect-won.ts) the case side keeps the payload's `assessment`
-- (FO-15b's WonAssessment: outcomes, scores, missing fact keys, the front office's overrides; no fact values) on the
-- client it makes. The case's assessment page shows it beside the case's own runs, read-only: a lead override is shown
-- as the lead's and never copied onto a case run (BR-12).
--   * case_client.lead_assessment jsonb, nullable: null when the lead was never assessed, or the client was opened
--     directly (no lead).
--   * Set once: case_client_lead_assessment_once refuses any UPDATE that changes a value already set (to another value
--     or back to null). Null → a value is allowed once (a client made before this column, filled by a later delivery).
--   * A json object or null (case_client_lead_assessment_object).
-- Rollback (rollback.sql): DROP TRIGGER case_client_lead_assessment_once ON case_client; DROP FUNCTION
--   case_client_lead_assessment_once(); ALTER TABLE case_client DROP COLUMN lead_assessment; then delete this folder's
--   row from _prisma_migrations. The front office keeps its own copy (fo_assessment; the stored prospect.won), so the
--   column's values can be filled again from module_event.

ALTER TABLE case_client ADD COLUMN lead_assessment jsonb;
ALTER TABLE case_client ADD CONSTRAINT case_client_lead_assessment_object CHECK (lead_assessment IS NULL OR jsonb_typeof(lead_assessment) = 'object');

CREATE OR REPLACE FUNCTION case_client_lead_assessment_once() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF OLD.lead_assessment IS NOT NULL AND NEW.lead_assessment IS DISTINCT FROM OLD.lead_assessment THEN
    RAISE EXCEPTION 'case_client.lead_assessment is set once: the lead''s result is frozen at the win (CS-106c)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;

CREATE TRIGGER case_client_lead_assessment_once BEFORE UPDATE OF lead_assessment ON case_client
  FOR EACH ROW EXECUTE FUNCTION case_client_lead_assessment_once();
