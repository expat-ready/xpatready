-- CS-W2 part cases, second half "3b" (Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 3; case-side
-- contract v0.1 §8 steps 2, 2a and 3, conditions 1 and 3; P-575, P-588 (4), P-600; AG-1-1@ca84eb07, AG-1-45@a4057ff0): the
-- platform firm on Party, PartyProfile and PartyRelationship, and the default, fill and case key on the born-after
-- case_decision and case_milestone. Area file cases.prisma (folder cases__, migration-slots). Functions case_cases_*,
-- SECURITY INVOKER, search_path pinned, pg_temp last.
--   * party.firm_id: the session's firm as default; set in code where a party is made (runtime.ts, the two party.create
--     lines; contract §8 step 3: a party has no case to fill from). Backfilled from the cases its subjects and pins sit on,
--     when they name exactly one firm.
--   * Not required at the database, unlike 3a (a difference from the brief's "validated CHECK", named in the PR): a party
--     has no parent, so a writer that names no firm and runs with no session firm (the suites' restore-style seeds, which
--     insert a party before any case, on a migrated copy) has no firm to give, and a party the backfill finds on cases of
--     two firms (the suites' scratch seeds share one party across both Sample firms) has no one firm. Both stay empty, and
--     their profiles and relationships follow them (empty). The NOT NULL sweep (CS-W4) closes it once those writers set it.
--   * party_profile fills from its party, party_relationship from its from-party (case_cases_party_firm_fill, ALWAYS): an
--     empty firm is filled, a different firm refused (23514). A profile under a party with no firm stays empty (the
--     session's default is cleared: a profile has one parent, so nothing crosses firms). A relationship's two parties must
--     be of one firm, also both empty, on insert and when either end is re-pointed (review I1, break M2): a link from a
--     party with no firm to a party of a firm is refused, never left empty past the keys (which skip an empty firm).
--   * the three columns are added with no default and the session's default is set after the backfill (break M1): a firm
--     set on the migrating session would otherwise be written on every existing row, with no parent to contradict it.
--   * composite keys, ON UPDATE RESTRICT: party_profile -> party; party_relationship's from-party and to-party -> party
--     (so both ends are of one firm); case_decision and case_milestone -> runtime_case. party gains UNIQUE (id, firm_id).
--   * a row's firm never changes once written (3a's case_cases_firm_fixed, ALWAYS) on party, party_profile and
--     party_relationship, also from empty to a firm; CS-W4's sweep that fills today's empty parties sets the guard aside in
--     its own migration (review n3). case_decision and case_milestone already refuse every change.
--   * case_decision, case_milestone: firm_id NOT NULL as before; the default and case_firm_fill from the case (fires before
--     their own case_*_insert checks, by name), so an insert may now leave the firm out.
--   Left for part "keys": case_decision -> filing (filing_id, firm_id).
-- Rollback (in this order): DROP TRIGGER case_cases_firm_fill ON case_decision, case_milestone; DROP TRIGGER
--   case_cases_party_firm_fill ON party_profile, party_relationship; DROP TRIGGER case_cases_firm_fixed ON party,
--   party_profile, party_relationship; DROP FUNCTION case_cases_party_firm_fill(); DROP each *_firm_id_fkey below; ALTER
--   TABLE case_decision, case_milestone ALTER COLUMN firm_id DROP DEFAULT; DROP INDEX party_id_firm_id_key,
--   party_firm_id_idx, party_relationship_firm_id_from_party_id_idx; ALTER TABLE party, party_profile, party_relationship
--   DROP COLUMN firm_id; then delete this folder's row from _prisma_migrations. Nothing is lost: firm_id is derived.

-- AlterTable
ALTER TABLE "case_decision" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- AlterTable
ALTER TABLE "case_milestone" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- AlterTable
ALTER TABLE "party" ADD COLUMN     "firm_id" UUID;

-- AlterTable
ALTER TABLE "party_profile" ADD COLUMN     "firm_id" UUID;

-- AlterTable
ALTER TABLE "party_relationship" ADD COLUMN     "firm_id" UUID;

-- CreateIndex
CREATE INDEX "party_firm_id_idx" ON "party"("firm_id");

-- CreateIndex
CREATE UNIQUE INDEX "party_id_firm_id_key" ON "party"("id", "firm_id");

-- CreateIndex
CREATE INDEX "party_relationship_firm_id_from_party_id_idx" ON "party_relationship"("firm_id", "from_party_id");

-- The backfill and the stop in one statement (one transaction also under psql -f), the three tables locked first (as 3a).
DO $p3b$
DECLARE bad text; empty_parties integer;
BEGIN
  LOCK TABLE party, party_profile, party_relationship IN SHARE ROW EXCLUSIVE MODE;
  -- A party's firm: the one firm of the cases its subjects (participant, stage, filing) and its pins sit on.
  WITH f AS (
    SELECT w.party_id AS p, w.firm_id FROM pack_work_pin w
    UNION SELECT s.party_id, c.firm_id FROM case_participant c JOIN answer_subject s ON s.id = c.subject_id
    UNION SELECT s.party_id, c.firm_id FROM case_stage c JOIN answer_subject s ON s.id = c.application_subject_id
    UNION SELECT s.party_id, c.firm_id FROM filing c JOIN answer_subject s ON s.id = c.subject_id
  ), one AS (
    SELECT p, (array_agg(firm_id))[1] AS firm FROM f WHERE firm_id IS NOT NULL GROUP BY p HAVING count(DISTINCT firm_id) = 1
  )
  UPDATE party SET firm_id = one.firm FROM one WHERE party.id = one.p AND party.firm_id IS NULL;
  UPDATE party_profile c SET firm_id = p.firm_id FROM party p WHERE p.id = c.party_id AND c.firm_id IS NULL AND p.firm_id IS NOT NULL;
  -- A relationship between parties of two firms would make the to-party key fail with Postgres's words: stop with ours.
  SELECT string_agg(x, ', ') INTO bad FROM (
    SELECT 'party_relationship ' || r.id || ' (its two parties are of two firms)' x FROM party_relationship r
      JOIN party a ON a.id = r.from_party_id JOIN party b ON b.id = r.to_party_id
     WHERE a.firm_id IS NOT NULL AND b.firm_id IS NOT NULL AND a.firm_id <> b.firm_id
    LIMIT 20) q;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'CS-W2 cases 3b stopped: % (fix the rows, then: npx prisma migrate resolve --rolled-back 20261203063000_cases__csw2_cases_party_firm_id, and migrate again)', bad
      USING ERRCODE = '23514';
  END IF;
  -- Filled only when both ends share the firm; a relationship with an end of no firm stays empty (the keys skip it).
  UPDATE party_relationship r SET firm_id = a.firm_id FROM party a, party b
   WHERE a.id = r.from_party_id AND b.id = r.to_party_id AND r.firm_id IS NULL AND a.firm_id IS NOT NULL AND b.firm_id = a.firm_id;
  SELECT count(*) INTO empty_parties FROM party WHERE firm_id IS NULL;
  IF empty_parties > 0 THEN
    RAISE NOTICE 'CS-W2 cases 3b: % parties on no case or on cases of two firms keep an empty firm (CS-W4 sweep)', empty_parties;
  END IF;
END $p3b$;

-- The session's firm as default, only now (break M1: not on the rows that were there before this migration).
ALTER TABLE "party" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "party_profile" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "party_relationship" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- The fill from the party (profile: its party; relationship: its from-party), ALWAYS (a replica-mode seed is filled too).
-- A profile under a party with no firm gets no firm (the session's default is cleared; it has one parent). A
-- relationship's two parties must be of one firm (both empty included), on insert and when an end is re-pointed; an
-- update keeps the row's firm equal to its parties' (the keys skip a row with no firm, so this check is the wall there).
CREATE FUNCTION case_cases_party_firm_fill() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
  SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE pf uuid; tf uuid;
BEGIN
  SELECT firm_id INTO pf FROM party WHERE id = (to_jsonb(NEW) ->> TG_ARGV[0])::uuid;
  IF TG_TABLE_NAME = 'party_relationship' THEN
    SELECT firm_id INTO tf FROM party WHERE id = NEW.to_party_id;
    IF pf IS DISTINCT FROM tf THEN
      RAISE EXCEPTION 'case_cases_party_firm_fill: a party_relationship joins two parties of one firm only' USING ERRCODE = '23514';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.firm_id IS DISTINCT FROM pf THEN
        RAISE EXCEPTION 'case_cases_party_firm_fill: a party_relationship row''s firm must be its party''s firm' USING ERRCODE = '23514';
      END IF;
      RETURN NEW;
    END IF;
  END IF;
  IF pf IS NULL THEN NEW.firm_id := NULL; RETURN NEW; END IF;
  IF NEW.firm_id IS NULL THEN NEW.firm_id := pf; RETURN NEW; END IF;
  IF NEW.firm_id IS DISTINCT FROM pf THEN
    RAISE EXCEPTION 'case_cases_party_firm_fill: a % row''s firm must be its party''s firm', TG_TABLE_NAME USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER case_cases_party_firm_fill BEFORE INSERT ON "party_profile" FOR EACH ROW EXECUTE FUNCTION case_cases_party_firm_fill('party_id');
CREATE TRIGGER case_cases_party_firm_fill BEFORE INSERT OR UPDATE OF from_party_id, to_party_id ON "party_relationship" FOR EACH ROW EXECUTE FUNCTION case_cases_party_firm_fill('from_party_id');
ALTER TABLE "party_profile" ENABLE ALWAYS TRIGGER case_cases_party_firm_fill;
ALTER TABLE "party_relationship" ENABLE ALWAYS TRIGGER case_cases_party_firm_fill;

-- A row's firm never changes once written (3a's guard), ALWAYS.
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "party" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "party_profile" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "party_relationship" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
ALTER TABLE "party" ENABLE ALWAYS TRIGGER case_cases_firm_fixed;
ALTER TABLE "party_profile" ENABLE ALWAYS TRIGGER case_cases_firm_fixed;
ALTER TABLE "party_relationship" ENABLE ALWAYS TRIGGER case_cases_firm_fixed;

-- The born-after two: the fill from the case (CS-W1's generic function), ALWAYS; their own insert checks then compare.
CREATE TRIGGER case_cases_firm_fill BEFORE INSERT ON "case_decision" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_cases_firm_fill BEFORE INSERT ON "case_milestone" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
ALTER TABLE "case_decision" ENABLE ALWAYS TRIGGER case_cases_firm_fill;
ALTER TABLE "case_milestone" ENABLE ALWAYS TRIGGER case_cases_firm_fill;

-- AddForeignKey
ALTER TABLE "party_profile" ADD CONSTRAINT "party_profile_party_id_firm_id_fkey" FOREIGN KEY ("party_id", "firm_id") REFERENCES "party"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "party_relationship" ADD CONSTRAINT "party_relationship_from_party_id_firm_id_fkey" FOREIGN KEY ("from_party_id", "firm_id") REFERENCES "party"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "party_relationship" ADD CONSTRAINT "party_relationship_to_party_id_firm_id_fkey" FOREIGN KEY ("to_party_id", "firm_id") REFERENCES "party"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "case_decision" ADD CONSTRAINT "case_decision_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "case_milestone" ADD CONSTRAINT "case_milestone_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
