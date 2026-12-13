-- Rollback of 20261213050000_cases__sa1b_keydates_decision: CS-DL3's two functions as 20261120170000_csdl3_case_milestone
-- made them, then the index, constraints and column. Status expiry steps lose the decision they name: export them first.
CREATE OR REPLACE FUNCTION case_milestone_refuse_change() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public."runtime_case" c WHERE c.id = OLD.case_id) THEN RETURN OLD; END IF;
  IF TG_OP = 'UPDATE' AND OLD.cancelled_at IS NULL AND NEW.cancelled_at IS NOT NULL
     AND NEW.id = OLD.id AND NEW.firm_id = OLD.firm_id AND NEW.case_id = OLD.case_id AND NEW.milestone_key = OLD.milestone_key
     AND NEW.occurred_on = OLD.occurred_on AND NEW.due_on IS NOT DISTINCT FROM OLD.due_on
     AND NEW.reference IS NOT DISTINCT FROM OLD.reference AND NEW.note IS NOT DISTINCT FROM OLD.note
     AND NEW.recorded_by = OLD.recorded_by AND NEW.recorded_at = OLD.recorded_at
     AND NEW.idempotency_key IS NOT DISTINCT FROM OLD.idempotency_key AND NEW.idempotency_fingerprint IS NOT DISTINCT FROM OLD.idempotency_fingerprint THEN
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
  NEW.recorded_at := now();   -- the database's time, never the writer's
  RETURN NEW;
END $$;
DROP INDEX IF EXISTS "case_milestone_status_expiry_open_key";
ALTER TABLE "case_milestone" DROP CONSTRAINT IF EXISTS "case_milestone_decision_check";
ALTER TABLE "case_milestone" DROP CONSTRAINT IF EXISTS "case_milestone_decision_id_fkey";
DROP INDEX IF EXISTS "case_milestone_decision_id_idx";
ALTER TABLE "case_milestone" DROP COLUMN IF EXISTS "decision_id";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213050000_cases__sa1b_keydates_decision';
