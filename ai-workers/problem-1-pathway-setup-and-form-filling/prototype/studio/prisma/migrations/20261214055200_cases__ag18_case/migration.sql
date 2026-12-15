-- AG18-CASE (R1.35; AG-18-23, AG-18-95, AG-18-102; Lead 14's answer on the row's two questions): what an imported case
-- carries beside AG7-IMPORTCASE's origin and batch. Additive: four columns on runtime_case, each nullable or with a default,
-- so no existing row changes; one index. Lead 14 (2): the Not started field is AG18-CASE's (AG7-IMPORTCASE has none).
--   * old_system_number: the case's number in the firm's old system (AG-18-102 rules 1-3: kept as text, never the case
--     number), searchable within the firm (the index on firm and upper case). Only an imported case carries one.
--   * automation_state: ACTIVE (every existing case and every case opened in the app) or NOT_STARTED (an imported case,
--     AG-18-23 rule 13; AG18-QUIET reads it at the real send and builds Start).
--   * start_stage and submitted_on: where an imported open case starts (AG-18-95, AG-7-63 rule 8): SUBMITTED when the
--     file carries a submission date (kept as submitted_on), else FIRST_DELIVERY; only on an imported case.
ALTER TABLE "runtime_case"
  ADD COLUMN "old_system_number" TEXT,
  ADD COLUMN "automation_state" TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "start_stage" TEXT,
  ADD COLUMN "submitted_on" DATE;
ALTER TABLE "runtime_case" ADD CONSTRAINT "runtime_case_old_system_number_ok" CHECK ("old_system_number" IS NULL OR ("origin" = 'IMPORT' AND char_length("old_system_number") BETWEEN 1 AND 100 AND "old_system_number" = btrim("old_system_number") AND "old_system_number" !~ '[[:cntrl:]]'));
ALTER TABLE "runtime_case" ADD CONSTRAINT "runtime_case_automation_state_ok" CHECK ("automation_state" = 'ACTIVE' OR ("automation_state" = 'NOT_STARTED' AND "origin" = 'IMPORT'));   -- breaker r1 m4: Not started is an imported case's
ALTER TABLE "runtime_case" ADD CONSTRAINT "runtime_case_start_stage_ok" CHECK (("start_stage" IS NULL OR ("origin" = 'IMPORT' AND "start_stage" IN ('FIRST_DELIVERY', 'SUBMITTED'))) AND (("submitted_on" IS NOT NULL) = ("start_stage" IS NOT DISTINCT FROM 'SUBMITTED')));
CREATE INDEX "runtime_case_firm_id_old_system_number_idx" ON "runtime_case"("firm_id", upper("old_system_number")) WHERE "old_system_number" IS NOT NULL;
