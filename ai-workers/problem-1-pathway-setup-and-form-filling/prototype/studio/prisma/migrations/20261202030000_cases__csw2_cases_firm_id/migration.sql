-- CS-W2 part cases, first half "3a" (Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 3; case-side
-- contract v0.1 §8 steps 2 and 2a, conditions 1 and 3; P-575, P-588 (4), P-600; AG-1-1@ca84eb07, AG-1-45@a4057ff0): the
-- platform firm on the four case-children of cases.prisma that CS-W1 did not take, as parts filings (#3811), review (#3831)
-- and submission (#3840) did. Area file cases.prisma (folder cases__, migration-slots); back-relations on filings.prisma.
-- Left for part 3b (its own PR): Party, PartyProfile, PartyRelationship (Party's firm set in code, runtime.ts) and the
-- default, fill and keys on the born-after case_decision and case_milestone. Functions case_cases_*, SECURITY INVOKER,
-- search_path pinned, pg_temp last.
--   * firm_id on case_team_member, pack_work_pin, case_participant, case_task: the session's firm as default; filled on
--     insert from the case by CS-W1's case_firm_fill (ALWAYS, so a replica-mode seed is filled too); a different firm
--     refused (23514). Indexes (firm_id, case_id).
--   * Required at the database: CS-W1 part 2 (on main) makes every case's firm NOT NULL, so the backfill always resolves
--     and the migration then adds CHECK (firm_id IS NOT NULL), validated. The column stays optional in Prisma only because
--     Prisma requires a relation over all-required fields to be required, which would make every create through `case`
--     also name `caseFirm` (code is not rewritten to fit, contract §1 rule 2); Prisma does not read CHECK constraints, so
--     `migrate diff` stays empty. With no empty firm possible, no keep, follow or same-case trigger is needed (earlier
--     parts needed them because a null firm skips a composite key).
--   * seven composite keys (..._id, firm_id) -> parent (id, firm_id), ON UPDATE RESTRICT: the case on all four; case_task's
--     filing, item and stage (case_stage gains UNIQUE (id, firm_id) for it). Left for part "keys":
--     case_participant -> answer_subject (subject_id; answers part).
--   * the guard (case_cases_firm_fixed, ALWAYS): a row's firm never changes (a change of case and firm together would
--     otherwise move a row to another firm's case past the keys).
--   * pack_work_pin's update guard (runtime_pin_frozen) lets through only the one firm fill from empty
--     (#3811's public.case_filings_firm_fill_only), which only this migration's backfill can do; any other update is
--     refused as before. case_task's stage guard already lets it through (#3811).
-- Rollback (in this order): DROP TRIGGER case_cases_firm_fixed and case_cases_firm_fill ON the four tables; DROP FUNCTION
--   case_cases_firm_fixed(); restore runtime_pin_frozen from 20261023233000_runtime_r1_fix; DROP each *_firm_id_fkey and
--   *_firm_id_present below; DROP INDEX case_stage_id_firm_id_key and the four (firm_id, case_id) indexes; ALTER TABLE the
--   four DROP COLUMN firm_id; then delete this folder's row from _prisma_migrations. Nothing is lost: firm_id is derived.

-- AlterTable
ALTER TABLE "case_participant" ADD COLUMN     "firm_id" UUID DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- AlterTable
ALTER TABLE "case_task" ADD COLUMN     "firm_id" UUID DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- AlterTable
ALTER TABLE "case_team_member" ADD COLUMN     "firm_id" UUID DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- AlterTable
ALTER TABLE "pack_work_pin" ADD COLUMN     "firm_id" UUID DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- CreateIndex
CREATE INDEX "case_participant_firm_id_case_id_idx" ON "case_participant"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "case_task_firm_id_case_id_idx" ON "case_task"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "case_team_member_firm_id_case_id_idx" ON "case_team_member"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "pack_work_pin_firm_id_case_id_idx" ON "pack_work_pin"("firm_id", "case_id");

-- CreateIndex
CREATE UNIQUE INDEX "case_stage_id_firm_id_key" ON "case_stage"("id", "firm_id");

-- pack_work_pin's guard: the one firm fill from empty is let through (#3811's helper); nothing else changes a pin.
CREATE OR REPLACE FUNCTION runtime_pin_frozen() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF public.case_filings_firm_fill_only(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'runtime_pin_frozen: a case''s pin to its release never changes';
END $fn$;

-- The backfill, the stop and the required check in one statement, so one transaction also under psql -f (which runs a
-- file statement by statement; prisma migrate deploy sends the whole file in one transaction): the four tables are locked
-- first, so no write slips in between (as CS-W1 part 2).
DO $p3$
DECLARE bad text;
BEGIN
  LOCK TABLE case_team_member, pack_work_pin, case_participant, case_task IN SHARE ROW EXCLUSIVE MODE;
  UPDATE case_team_member c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE pack_work_pin c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE case_participant c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE case_task c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  -- A task whose filing, item or stage is another firm's (or missing: a forced restore) would make a key below fail with
  -- Postgres's words; stop first with ours, naming the rows. A row with no case cannot exist (its plain key).
  SELECT string_agg(x, ', ') INTO bad FROM (
    SELECT 'case_task ' || c.id || ' (filing_id names a row of another firm)' x FROM case_task c JOIN filing p ON p.id = c.filing_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'case_task ' || c.id || ' (item_id names a row of another firm)' FROM case_task c JOIN filing_item p ON p.id = c.item_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'case_task ' || c.id || ' (stage_id names a row of another firm)' FROM case_task c JOIN case_stage p ON p.id = c.stage_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'case_task ' || c.id || ' (no such stage)' FROM case_task c WHERE NOT EXISTS (SELECT 1 FROM case_stage p WHERE p.id = c.stage_id)
    UNION ALL SELECT 'case_task ' || c.id || ' (no such filing)' FROM case_task c WHERE c.filing_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM filing p WHERE p.id = c.filing_id)
    UNION ALL SELECT 'case_task ' || c.id || ' (no such item)' FROM case_task c WHERE c.item_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM filing_item p WHERE p.id = c.item_id)
    UNION ALL SELECT t || ' ' || id || ' (no firm on its case)' FROM (
      SELECT 'case_team_member' t, id FROM case_team_member WHERE firm_id IS NULL
      UNION ALL SELECT 'pack_work_pin', id FROM pack_work_pin WHERE firm_id IS NULL
      UNION ALL SELECT 'case_participant', id FROM case_participant WHERE firm_id IS NULL
      UNION ALL SELECT 'case_task', id FROM case_task WHERE firm_id IS NULL) e
    LIMIT 20) q;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'CS-W2 cases stopped: % (fix the rows, then: npx prisma migrate resolve --rolled-back 20261202030000_cases__csw2_cases_firm_id, and migrate again)', bad
      USING ERRCODE = '23514';
  END IF;
  SET CONSTRAINTS ALL IMMEDIATE;   -- the backfill's deferred participant checks run now; ALTER TABLE refuses pending trigger events
  ALTER TABLE "case_team_member" ADD CONSTRAINT "case_team_member_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "pack_work_pin" ADD CONSTRAINT "pack_work_pin_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "case_participant" ADD CONSTRAINT "case_participant_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "case_task" ADD CONSTRAINT "case_task_firm_id_present" CHECK (firm_id IS NOT NULL);
END $p3$;

-- The fill on insert (CS-W1's generic function), ALWAYS: a replica-mode writer (the suites' restore-style seeds) is filled too.
CREATE TRIGGER case_cases_firm_fill BEFORE INSERT ON "case_team_member" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_cases_firm_fill BEFORE INSERT ON "pack_work_pin" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_cases_firm_fill BEFORE INSERT ON "case_participant" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_cases_firm_fill BEFORE INSERT ON "case_task" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
ALTER TABLE "case_team_member" ENABLE ALWAYS TRIGGER case_cases_firm_fill;
ALTER TABLE "pack_work_pin" ENABLE ALWAYS TRIGGER case_cases_firm_fill;
ALTER TABLE "case_participant" ENABLE ALWAYS TRIGGER case_cases_firm_fill;
ALTER TABLE "case_task" ENABLE ALWAYS TRIGGER case_cases_firm_fill;

-- A row's firm never changes (ALWAYS, as CS-W1 part 2's case_firm_fixed; that one also reads firm_key, which these lack).
CREATE FUNCTION case_cases_firm_fixed() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
  SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NEW.firm_id IS DISTINCT FROM OLD.firm_id THEN
    RAISE EXCEPTION 'case_cases_firm_fixed: a % row keeps its firm', TG_TABLE_NAME USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "case_team_member" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "pack_work_pin" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "case_participant" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "case_task" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
ALTER TABLE "case_team_member" ENABLE ALWAYS TRIGGER case_cases_firm_fixed;
ALTER TABLE "pack_work_pin" ENABLE ALWAYS TRIGGER case_cases_firm_fixed;
ALTER TABLE "case_participant" ENABLE ALWAYS TRIGGER case_cases_firm_fixed;
ALTER TABLE "case_task" ENABLE ALWAYS TRIGGER case_cases_firm_fixed;

-- AddForeignKey
ALTER TABLE "case_team_member" ADD CONSTRAINT "case_team_member_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pack_work_pin" ADD CONSTRAINT "pack_work_pin_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "case_participant" ADD CONSTRAINT "case_participant_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "case_task" ADD CONSTRAINT "case_task_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "case_task" ADD CONSTRAINT "case_task_filing_id_firm_id_fkey" FOREIGN KEY ("filing_id", "firm_id") REFERENCES "filing"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "case_task" ADD CONSTRAINT "case_task_item_id_firm_id_fkey" FOREIGN KEY ("item_id", "firm_id") REFERENCES "filing_item"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "case_task" ADD CONSTRAINT "case_task_stage_id_firm_id_fkey" FOREIGN KEY ("stage_id", "firm_id") REFERENCES "case_stage"("id", "firm_id") ON DELETE NO ACTION ON UPDATE RESTRICT;
