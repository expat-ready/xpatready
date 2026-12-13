-- SA1B-KEYDATES (GJ14; SA-1B-104, SA-1B-157, SA-1B-233; fresh review I1 on #6741): a status expiry step names the approved
-- decision whose letter gave the date, so a family case (one filing and one decision per person) keeps one status date per
-- person, never one per case. Owner: the runtime lane. Additive: one nullable column on case_milestone (CS-DL3's table).
--   * decision_id is set exactly when milestone_key is 'status_expiry' (no other step names a decision). No foreign key:
--     one into case_decision would change how case_decision refuses a TRUNCATE (CS-C1 DW7, its trigger's own words, as
--     case_at_risk_mark keeps no key into case_milestone). The insert trigger checks the decision instead, and both rows
--     are insert-only and go only with their case (the case's ON DELETE CASCADE).
--   * the insert trigger (CS-DL3's case_milestone_check_insert, replaced) also checks that the decision is an APPROVED
--     DECISION of the same case and firm.
--   * the cancel trigger (CS-DL3's case_milestone_refuse_change, replaced) also keeps decision_id unchanged on a cancel.
--   * one open status expiry per decision (a partial unique index); one per filing is the service's rule under the case
--     row's lock (features/case-status-expiry.ts), as a decision's filing is not on this table.
-- Existing rows: none carries status_expiry before this row (only this route writes it), so every row passes the check.
-- Rollback: rollback.sql in this folder (restores CS-DL3's two functions word for word, drops the index, constraints and
-- column, then this folder's _prisma_migrations row). Status expiry steps recorded since keep their line, losing the
-- decision they name: export them first.

-- AlterTable
ALTER TABLE "case_milestone" ADD COLUMN "decision_id" UUID;

-- CreateIndex
CREATE INDEX "case_milestone_decision_id_idx" ON "case_milestone"("decision_id");

-- ------------------------------------------------------------------------------------------- what Prisma cannot say
ALTER TABLE "case_milestone"
  ADD CONSTRAINT "case_milestone_decision_check" CHECK (("milestone_key" = 'status_expiry') = ("decision_id" IS NOT NULL));

CREATE UNIQUE INDEX "case_milestone_status_expiry_open_key" ON "case_milestone"("decision_id") WHERE "cancelled_at" IS NULL AND "decision_id" IS NOT NULL;

CREATE OR REPLACE FUNCTION case_milestone_refuse_change() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public."runtime_case" c WHERE c.id = OLD.case_id) THEN RETURN OLD; END IF;
  IF TG_OP = 'UPDATE' AND OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL
     AND NEW.id = OLD.id AND NEW.firm_id = OLD.firm_id AND NEW.case_id = OLD.case_id AND NEW.milestone_key = OLD.milestone_key
     AND NEW.occurred_on = OLD.occurred_on AND NEW.due_on IS NOT DISTINCT FROM OLD.due_on
     AND NEW.reference IS NOT DISTINCT FROM OLD.reference AND NEW.note IS NOT DISTINCT FROM OLD.note
     AND NEW.recorded_by = OLD.recorded_by AND NEW.recorded_at = OLD.recorded_at
     AND NEW.idempotency_key IS NOT DISTINCT FROM OLD.idempotency_key AND NEW.idempotency_fingerprint IS NOT DISTINCT FROM OLD.idempotency_fingerprint
     AND NEW.decision_id IS NOT DISTINCT FROM OLD.decision_id THEN
    NEW.cancelled_at := now();   -- the database's time, never the writer's
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'case_milestone: % is refused; a recorded step never changes (a wrong one is cancelled and recorded again)', lower(TG_OP)
    USING ERRCODE = 'restrict_violation';
END $$;

CREATE OR REPLACE FUNCTION case_milestone_check_insert() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "runtime_case" c JOIN "platform_firm" f ON f.key = c.firm_key WHERE c.id = NEW.case_id AND f.id = NEW.firm_id) THEN
    RAISE EXCEPTION 'case_milestone: firm % is not the firm of case %', NEW.firm_id, NEW.case_id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.cancelled_at IS NOT NULL OR NEW.cancelled_by IS NOT NULL OR NEW.cancel_reason IS NOT NULL THEN
    RAISE EXCEPTION 'case_milestone: a new step is never already cancelled' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.decision_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "case_decision" d WHERE d.id = NEW.decision_id AND d.case_id = NEW.case_id
       AND d.firm_id = NEW.firm_id AND d.kind = 'DECISION' AND d.outcome = 'APPROVED') THEN
    RAISE EXCEPTION 'case_milestone: decision % is not an approved decision of case %', NEW.decision_id, NEW.case_id USING ERRCODE = 'check_violation';
  END IF;
  NEW.recorded_at := now();   -- the database's time, never the writer's
  RETURN NEW;
END $$;
