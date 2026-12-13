-- SA1B-KEYDATES (GJ14; SA-1B-104, SA-1B-157, SA-1B-233; fresh review I1 on #6741): a status expiry step names the approved
-- decision whose letter gave the date, so a family case (one filing and one decision per person) keeps one status date per
-- person, never one per case. Owner: the runtime lane. Additive: one nullable column on case_milestone (CS-DL3's table).
--   * only a status expiry names a decision (a check); a new status expiry must name one (the insert trigger below, so
--     that rows kept through a rollback, which lost their decision, never stop this migration running again). No foreign key:
--     one into case_decision would change how case_decision refuses a TRUNCATE (CS-C1 DW7, its trigger's own words, as
--     case_at_risk_mark keeps no key into case_milestone). The insert trigger checks the decision instead, and both rows
--     are insert-only and go only with their case (the case's ON DELETE CASCADE).
--   * a new insert trigger checks that the decision is an APPROVED DECISION of the same case and firm; a new update trigger
--     keeps decision_id unchanged on a cancel. CS-DL3's own functions are left as they are (fresh review R2-1: replacing
--     them would strip CS-W4's SECURITY DEFINER, owner and search_path); the two new ones take the same walls (PF-12).
--   * one open status expiry per decision (a partial unique index); one per filing is the service's rule under the case
--     row's lock (features/case-status-expiry.ts), as a decision's filing is not on this table.
-- Existing rows: none carries status_expiry before this row (only this route writes it), so every row passes the check.
-- Rollback: rollback.sql in this folder (drops the two triggers and functions, the index, constraint and column, then this
-- folder's _prisma_migrations row; CS-DL3's functions are never touched). Status expiry steps recorded since keep their
-- line, losing the decision they name: export them first. This migration runs again over them (the check allows them).

-- AlterTable
ALTER TABLE "case_milestone" ADD COLUMN "decision_id" UUID;

-- CreateIndex
CREATE INDEX "case_milestone_decision_id_idx" ON "case_milestone"("decision_id");

-- ------------------------------------------------------------------------------------------- what Prisma cannot say
ALTER TABLE "case_milestone"
  ADD CONSTRAINT "case_milestone_decision_check" CHECK ("decision_id" IS NULL OR "milestone_key" = 'status_expiry');

CREATE UNIQUE INDEX "case_milestone_status_expiry_open_key" ON "case_milestone"("decision_id") WHERE "cancelled_at" IS NULL AND "decision_id" IS NOT NULL;

CREATE FUNCTION case_milestone_decision_check_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.milestone_key = 'status_expiry' AND NEW.decision_id IS NULL THEN
    RAISE EXCEPTION 'case_milestone: a status expiry names the decision whose letter gave it' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.decision_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "case_decision" d WHERE d.id = NEW.decision_id AND d.case_id = NEW.case_id
       AND d.firm_id = NEW.firm_id AND d.kind = 'DECISION' AND d.outcome = 'APPROVED') THEN
    RAISE EXCEPTION 'case_milestone: decision % is not an approved decision of case %', NEW.decision_id, NEW.case_id USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION case_milestone_decision_kept() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.decision_id IS DISTINCT FROM OLD.decision_id THEN
    RAISE EXCEPTION 'case_milestone: update is refused; a recorded step never changes (a wrong one is cancelled and recorded again)'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;

-- Trigger names outside 'case_milestone%': CS-DL3's M1 lists that table's own triggers (as CS-W2's case_cases_firm_fill).
CREATE TRIGGER sa1b_status_expiry_decision_insert BEFORE INSERT ON "case_milestone" FOR EACH ROW EXECUTE FUNCTION case_milestone_decision_check_insert();
CREATE TRIGGER sa1b_status_expiry_decision_update BEFORE UPDATE ON "case_milestone" FOR EACH ROW EXECUTE FUNCTION case_milestone_decision_kept();

-- PF-12 (CS-W4): every trigger function on a firm table runs as xr_wall_reader (BYPASSRLS, owns no table), SECURITY DEFINER
-- with search_path pinned, pg_temp last. PF-8b F4 (RDS): xr_wall_reader holds CREATE on public only while it takes them.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['case_milestone_decision_check_insert()', 'case_milestone_decision_kept()'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, current_user);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
  END LOOP;
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
