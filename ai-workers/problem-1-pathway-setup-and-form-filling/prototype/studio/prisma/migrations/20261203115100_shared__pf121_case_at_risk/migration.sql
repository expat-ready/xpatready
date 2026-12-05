-- PF-121 part 1 (R1.121, map row 121; AG-16-32, AG-16-37; P-842): the at-risk mark of a case. Owner: the runtime lane.
-- Area: shared (case-at-risk.prisma is a new schema file with no Mergify slot yet: migration-slots.py names it shared).
-- One new table, case_at_risk: one row per government deadline (case_milestone) that passed while the firm's At-risk
-- marks switch was on (the sweep, api/src/case-deadlines/at-risk.ts). Additive: no existing table, row or function changes.
--   * one mark per deadline, ever (unique milestone_id), so a second sweep adds none;
--   * a new mark names its case's own firm, the step is that case's and its due date is the step's; marked_at is the
--     database's time;
--   * insert-only: UPDATE and TRUNCATE are refused, and a DELETE too unless the case row is already gone (the case's
--     ON DELETE CASCADE, as the demo reset deletes cases). Switching the marks off keeps every mark (AG-16-37).
--   * No row-level security: like every case_* table the firm wall is the firm id checked in code on every read and by
--     the insert trigger (walled with the case side, CS-W4; tests/check_pf12_walls.ts names it).
-- Rollback: rollback.sql in this folder (drops the table and its two functions, then this folder's _prisma_migrations row).

-- CreateTable
CREATE TABLE "case_at_risk" (
    "id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "milestone_id" UUID NOT NULL,
    "due_on" DATE NOT NULL,
    "marked_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_at_risk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "case_at_risk_milestone_id_key" ON "case_at_risk"("milestone_id");

-- CreateIndex
CREATE INDEX "case_at_risk_firm_id_case_id_idx" ON "case_at_risk"("firm_id", "case_id");

-- AddForeignKey (to the case only: a foreign key into case_milestone would change CS-DL3's own refusal of a TRUNCATE
-- of its table; the step is checked by the insert trigger, and a step is never deleted but with its case, whose
-- delete takes its marks)
ALTER TABLE "case_at_risk" ADD CONSTRAINT "case_at_risk_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "runtime_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ------------------------------------------------------------------------------------------- what Prisma cannot say
CREATE FUNCTION case_at_risk_refuse_change() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public."runtime_case" c WHERE c.id = OLD.case_id) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'case_at_risk: % is refused; an at-risk mark is kept', lower(TG_OP) USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER case_at_risk_no_update BEFORE UPDATE ON "case_at_risk" FOR EACH ROW EXECUTE FUNCTION case_at_risk_refuse_change();
CREATE TRIGGER case_at_risk_no_delete BEFORE DELETE ON "case_at_risk" FOR EACH ROW EXECUTE FUNCTION case_at_risk_refuse_change();
CREATE TRIGGER case_at_risk_no_truncate BEFORE TRUNCATE ON "case_at_risk" FOR EACH STATEMENT EXECUTE FUNCTION case_at_risk_refuse_change();

CREATE FUNCTION case_at_risk_check_insert() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "runtime_case" c JOIN "platform_firm" f ON f.key = c.firm_key WHERE c.id = NEW.case_id AND f.id = NEW.firm_id) THEN
    RAISE EXCEPTION 'case_at_risk: firm % is not the firm of case %', NEW.firm_id, NEW.case_id USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "case_milestone" m WHERE m.id = NEW.milestone_id AND m.case_id = NEW.case_id AND m.due_on = NEW.due_on) THEN
    RAISE EXCEPTION 'case_at_risk: step % is not a step of case % with due date %', NEW.milestone_id, NEW.case_id, NEW.due_on USING ERRCODE = 'check_violation';
  END IF;
  NEW.marked_at := now();   -- the database's time, never the writer's
  RETURN NEW;
END $$;
CREATE TRIGGER case_at_risk_insert BEFORE INSERT ON "case_at_risk" FOR EACH ROW EXECUTE FUNCTION case_at_risk_check_insert();
