-- HUMAN-REVIEW-1 (R1.85; GJ8, QA-1073; Program Charter V2 :27 "Explained result, human review", :430 journey 8): a fourth
-- type on PF-21b part 3's register of requests made to ExpatReady, HUMAN_REVIEW, a person's request for a human review
-- of an automated result. Logging one names what it is about (review_subject_kind: ASSESSMENT_RESULT, an eligibility
-- assessment's result or score, or AI_READ_VALUE, a value an AI assist read or proposed; review_subject_ref, a plain
-- reference of at most 200 characters, no other personal data); completing one records review_outcome (KEPT or CHANGED)
-- beside the actions taken. Same statuses, target (received + 30 days, the code's reminder), daily check and steps as the
-- other three types; never erased (the erasure definers act on DELETION only, unchanged). Legal reading Unconfirmed: no counsel.
-- Additive (P-600, read by the Lead first, P-601): one enum value, two enums, three nullable columns, one check, one
-- row trigger, and three new definers beside the old ones (the 10-argument log, the 7-argument move, the reviews read);
-- the old 8-argument log, 6-argument move and the list are kept as they are, so an earlier image runs on this schema
-- (it can log and work the three old types; the check refuses a Human review it would write without its facts; its
-- console cannot list the register once a Human review exists, as its type list knows three values: review nit 3).
-- The new enum value is never used in this transaction: the check and the definers read the type as text.
-- Rollback: rollback.sql (stops in words if a Human review is logged).
ALTER TYPE "PlatDataRequestType" ADD VALUE IF NOT EXISTS 'HUMAN_REVIEW';
CREATE TYPE "PlatReviewSubjectKind" AS ENUM ('ASSESSMENT_RESULT', 'AI_READ_VALUE');
CREATE TYPE "PlatReviewOutcome" AS ENUM ('KEPT', 'CHANGED');
ALTER TABLE "plat_data_request" ADD COLUMN "review_subject_kind" "PlatReviewSubjectKind";
ALTER TABLE "plat_data_request" ADD COLUMN "review_subject_ref" TEXT;
ALTER TABLE "plat_data_request" ADD COLUMN "review_outcome" "PlatReviewOutcome";
-- A Human review names its kind and reference, the other types neither; its outcome is set exactly when it is COMPLETED,
-- and never on another type.
ALTER TABLE "plat_data_request" ADD CONSTRAINT "plat_data_request_review_set" CHECK (
  (("type"::text = 'HUMAN_REVIEW') = ("review_subject_kind" IS NOT NULL))
  AND (("type"::text = 'HUMAN_REVIEW') = ("review_subject_ref" IS NOT NULL))
  AND ("review_subject_ref" IS NULL OR ("review_subject_ref" ~ '[^[:space:]]' AND "review_subject_ref" !~ '[[:cntrl:]]' AND char_length("review_subject_ref") <= 200))
  AND ("review_outcome" IS NULL OR "type"::text = 'HUMAN_REVIEW')
  AND ("type"::text <> 'HUMAN_REVIEW' OR (("status" = 'COMPLETED') = ("review_outcome" IS NOT NULL))));
-- What a Human review is about is one of its facts: it never changes (plat_data_request_moved keeps the others).
CREATE FUNCTION plat_data_request_review_fixed() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NEW.review_subject_kind IS DISTINCT FROM OLD.review_subject_kind OR NEW.review_subject_ref IS DISTINCT FROM OLD.review_subject_ref THEN
    RAISE EXCEPTION 'plat_data_request_review_fixed: what a human review is about never changes' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_data_request_review_fixed" BEFORE UPDATE ON "plat_data_request" FOR EACH ROW EXECUTE FUNCTION plat_data_request_review_fixed();
-- Logs a request (any of the four types) and its RECEIVED step; returns its id. p_review_kind and p_review_ref only for
-- HUMAN_REVIEW (the check refuses them elsewhere, and refuses a Human review without them).
CREATE FUNCTION plat_data_request_log(p_type text, p_name text, p_email text, p_received date, p_target date, p_firm uuid, p_person uuid, p_by text,
                                      p_review_kind text, p_review_ref text) RETURNS uuid
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE r uuid := gen_random_uuid();
BEGIN
  PERFORM plat_data_request_system_only();
  INSERT INTO plat_data_request (id, type, requester_name, requester_email, received_on, target_date, firm_id, person_id, recorded_by, review_subject_kind, review_subject_ref)
    VALUES (r, p_type::"PlatDataRequestType", p_name, p_email, p_received, p_target, p_firm, p_person, p_by, p_review_kind::"PlatReviewSubjectKind", p_review_ref);
  INSERT INTO plat_data_request_event (id, request_id, kind, to_status, actor) VALUES (gen_random_uuid(), r, 'RECEIVED', 'PENDING', p_by);
  RETURN r;
END $fn$;
-- Moves a request as the 6-argument move does, with the Human review's outcome: 'NOT_FOUND', 'SAME', 'REFUSED',
-- 'NO_OUTCOME' (a Human review completed without KEPT or CHANGED), 'NOT_REVIEW' (an outcome on another type, or on a
-- move that does not complete) or 'MOVED'. The row is locked first.
CREATE FUNCTION plat_data_request_move(p_id uuid, p_to text, p_actions text, p_note text, p_by text, p_today date, p_outcome text) RETURNS text
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE s "PlatDataRequestStatus"; t text;
BEGIN
  PERFORM plat_data_request_system_only();
  SELECT r.status, r.type::text INTO s, t FROM plat_data_request r WHERE r.id = p_id FOR UPDATE;
  IF s IS NULL THEN RETURN 'NOT_FOUND'; END IF;
  IF p_to = 'OVERDUE' THEN RETURN 'REFUSED'; END IF;
  IF s::text = p_to THEN RETURN 'SAME'; END IF;
  IF NOT ((s = 'PENDING' AND p_to IN ('IN_PROGRESS', 'COMPLETED', 'HELD')) OR (s = 'IN_PROGRESS' AND p_to IN ('COMPLETED', 'HELD'))
       OR (s = 'OVERDUE' AND p_to IN ('COMPLETED', 'HELD')) OR (s = 'HELD' AND p_to IN ('IN_PROGRESS', 'COMPLETED'))) THEN
    RETURN 'REFUSED';
  END IF;
  IF p_outcome IS NOT NULL AND (t <> 'HUMAN_REVIEW' OR p_to <> 'COMPLETED') THEN RETURN 'NOT_REVIEW'; END IF;
  IF t = 'HUMAN_REVIEW' AND p_to = 'COMPLETED' AND p_outcome IS NULL THEN RETURN 'NO_OUTCOME'; END IF;
  UPDATE plat_data_request r SET status = p_to::"PlatDataRequestStatus", actions_taken = coalesce(p_actions, r.actions_taken),
    completed_on = CASE WHEN p_to = 'COMPLETED' THEN p_today END, review_outcome = p_outcome::"PlatReviewOutcome" WHERE r.id = p_id;
  INSERT INTO plat_data_request_event (id, request_id, kind, from_status, to_status, note, actor)
    VALUES (gen_random_uuid(), p_id, 'STATUS_CHANGED', s, p_to::"PlatDataRequestStatus", p_note, p_by);
  RETURN 'MOVED';
END $fn$;
-- The Human review facts of the requests named (ids not found, or of another type, are left out).
CREATE FUNCTION plat_data_request_reviews(p_ids uuid[])
  RETURNS TABLE (id uuid, review_subject_kind text, review_subject_ref text, review_outcome text)
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM plat_data_request_system_only();
  RETURN QUERY SELECT r.id, r.review_subject_kind::text, r.review_subject_ref, r.review_outcome::text
    FROM plat_data_request r WHERE r.id = ANY (p_ids) AND r.review_subject_kind IS NOT NULL ORDER BY r.id;
END $fn$;
-- PF-8b F4 (RDS): CREATE on public for xr_wall_reader only for the hand-over (as 20261123200000_pf21b_data_requests).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $own$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['plat_data_request_log(text, text, text, date, date, uuid, uuid, text, text, text)',
                           'plat_data_request_move(uuid, text, text, text, text, date, text)', 'plat_data_request_reviews(uuid[])'] LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO xr_data', f);
  END LOOP;
END
$own$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
