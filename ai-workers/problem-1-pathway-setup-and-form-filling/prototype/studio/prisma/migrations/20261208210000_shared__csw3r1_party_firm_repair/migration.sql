-- CS-W3-r1 (R1.3 Walls between firms; BACKLOG CS-W3-r1, Lead 35 on #5286; bug QA-925 via qa R1.3 #6042): the census and
-- the repair of people with no firm that a case links to, before party is walled (the next CS-W4 part).
-- Why: CS-W2 cases 3b and part answers left party, party_profile, answer_subject and the three client answer tables
-- with no firm where the backfill found no single firm (a person on two firms' cases) or ran before the case had one.
-- Behind the walls such a person reads as nobody, so every route that reaches the case answers 409 (Runtime.whole,
-- CS-W4 part 1's W3), and once party is walled the row would vanish for every firm.
--   * case_party_firm_census(repair boolean DEFAULT false): one row per link from a case-side row that names a firm
--     (case_participant, case_stage's application subject, filing, checklist_line, case_document, person_link by their
--     person; pack_work_pin by its party) to a person whose party or answer_subject has no firm. Columns: party_id,
--     subject_id (null for a pin), case_id (null for a case_document), firm_id (the linking row's), via (the table),
--     outcome ("one firm" = the repair gives it that firm; "cases of N firms: left" = never guessed, as 3b). The firms
--     counted for a person (case_party_firm_counts, review r1 Important 1, breaker m1/m4): the linking rows' firms, the
--     party's own firm and its other person records' firms when they have one, and the firm each party it is related to
--     has or would be given. So a party of firm B with a no-firm person record on a firm A case is two firms, left (the
--     key answer_subject -> party would refuse A and stop the whole repair), and a repair never makes a relationship
--     join two firms.
--     With repair = true it first gives each party linked to exactly one firm that firm, with its profile, its people
--     (answer_subject) and their client answers (client_canonical_answer, client_fact_record, client_group_answer), and
--     each relationship whose two ends are then of that firm; then it returns the census again (what is left).
--   * Owner only: EXECUTE revoked from PUBLIC (the app role never calls it). SECURITY INVOKER, search_path pinned with
--     pg_temp last. It reads every firm's rows: for a role that is not superuser and has no BYPASSRLS it lifts FORCE on
--     the walled tables it reads for the length of its transaction and puts it back (PF-8b F7's one shape, as CS-W2
--     evidence's migration did). The repair sets aside case_cases_firm_fixed (ALWAYS) on the seven tables it fills, for
--     the same transaction only, as 3b's note asked of "CS-W4's sweep" (review n3), and puts each back ENABLE ALWAYS;
--     it fills with app.firm_id set to the firm it writes (platform_firm_first's rule for such a role). The freeze guards
--     on the client answer tables already let a fill from empty through (#3811's case_filings_firm_fill_only).
--     It also sets aside the case party index's triggers on client_canonical_answer and party_profile (breaker M1: their
--     refresh calls case_party_index_firm_of, which xr_studio may not execute, so a non-superuser owner failed on the
--     first person with a name answer). A firm fill changes no indexed value (the index's firm is the case's, from
--     runtime_case), so nothing is missed; each trigger is put back to the enable state it had.
--     Every change is in the caller's transaction: an error rolls the whole repair back, the guards and FORCE included.
--     Left for the rest of the caller's transaction (review n2, breaker n1): SET CONSTRAINTS ALL IMMEDIATE, and
--     app.firm_id set to empty. In the migration nothing follows; by hand, run it alone or at the end of a transaction.
--     Locks (breaker m3): for a non-superuser owner even the census (repair = false) lifts FORCE, which is DDL, so it holds
--     ACCESS EXCLUSIVE on the walled tables until the caller's transaction ends (the app waits): an owner command, run
--     before the first customer, in a short transaction; it cannot run on a read-only replica.
--   * Nothing is deleted. A person on no case, or on cases of two firms, keeps no firm (named by the census).
-- This migration runs the repair once, so every database (CI, the demo, staging) is repaired when it is deployed, and
-- raises a NOTICE naming what is left. The command by hand (the owner's connection, before the first customer):
--     SELECT * FROM case_party_firm_census();          -- the census, changes nothing
--     SELECT * FROM case_party_firm_census(true);      -- repair, then what is left (0 rows when done)
-- Test: tests/check_csw3r1_party_repair.ts. Down: rollback.sql next to this file (a repaired firm is kept: it is the one
-- firm the person's cases name).

-- The links, read as the caller (case_party_firm_census lifts FORCE first for a role that needs it; called alone by such a
-- role it would miss the rows the walls hide, so it is the census's helper only, owner only).
CREATE FUNCTION case_party_firm_links()
  RETURNS TABLE (party_id uuid, subject_id uuid, case_id uuid, firm_id uuid, via text)
  LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
  WITH l AS (
    SELECT x.subject_id AS s, x.case_id AS c, x.firm_id AS f, 'case_participant' AS via FROM public.case_participant x
    UNION ALL SELECT x.application_subject_id, x.case_id, x.firm_id, 'case_stage' FROM public.case_stage x WHERE x.application_subject_id IS NOT NULL
    UNION ALL SELECT x.subject_id, x.case_id, x.firm_id, 'filing' FROM public.filing x
    UNION ALL SELECT x.subject_id, x.case_id, x.firm_id, 'checklist_line' FROM public.checklist_line x
    UNION ALL SELECT x.subject_id, NULL::uuid, x.firm_id, 'case_document' FROM public.case_document x
    UNION ALL SELECT x.subject_id, x.case_id, x.firm_id, 'person_link' FROM public.person_link x
  )
  SELECT s.party_id, s.id, l.c, l.f, l.via FROM l JOIN public.answer_subject s ON s.id = l.s JOIN public.party p ON p.id = s.party_id
   WHERE l.f IS NOT NULL AND (s.firm_id IS NULL OR p.firm_id IS NULL)
  UNION ALL
  SELECT w.party_id, NULL::uuid, w.case_id, w.firm_id, 'pack_work_pin' FROM public.pack_work_pin w JOIN public.party p ON p.id = w.party_id
   WHERE w.firm_id IS NOT NULL AND p.firm_id IS NULL
$fn$;
REVOKE ALL ON FUNCTION case_party_firm_links() FROM PUBLIC;

-- Per linked party: how many firms its person is of, and the firm when it is one (review r1 Important 1, breaker m1, m4).
-- Counted: the linking rows' firms, the party's own firm, its person records' firms, and for each relationship the other
-- end's firm (its own, else the one firm its links name). Same caller rule as the links: the census's helper only.
CREATE FUNCTION case_party_firm_counts()
  RETURNS TABLE (party_id uuid, firms bigint, firm_id uuid)
  LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
  WITH l AS (SELECT * FROM public.case_party_firm_links()),
  own AS (
    SELECT l.party_id AS p, l.firm_id AS f FROM l
    UNION SELECT x.id, x.firm_id FROM public.party x WHERE x.firm_id IS NOT NULL AND x.id IN (SELECT l.party_id FROM l)
    UNION SELECT x.party_id, x.firm_id FROM public.answer_subject x WHERE x.firm_id IS NOT NULL AND x.party_id IN (SELECT l.party_id FROM l)
  ),
  one AS (SELECT own.p, min(own.f::text)::uuid AS f FROM own GROUP BY own.p HAVING count(DISTINCT own.f) = 1),
  ends AS (
    SELECT r.from_party_id AS p, r.to_party_id AS q FROM public.party_relationship r
    UNION SELECT r.to_party_id, r.from_party_id FROM public.party_relationship r
  ),
  rel AS (
    SELECT e.p, coalesce(x.firm_id, o.f) AS f FROM ends e JOIN public.party x ON x.id = e.q LEFT JOIN one o ON o.p = e.q
     WHERE e.p IN (SELECT l.party_id FROM l) AND coalesce(x.firm_id, o.f) IS NOT NULL
  ),
  allf AS (SELECT own.p, own.f FROM own UNION SELECT rel.p, rel.f FROM rel)
  SELECT allf.p, count(DISTINCT allf.f), CASE WHEN count(DISTINCT allf.f) = 1 THEN min(allf.f::text)::uuid END FROM allf GROUP BY allf.p
$fn$;
REVOKE ALL ON FUNCTION case_party_firm_counts() FROM PUBLIC;

CREATE FUNCTION case_party_firm_census(repair boolean DEFAULT false)
  RETURNS TABLE (party_id uuid, subject_id uuid, case_id uuid, firm_id uuid, via text, outcome text)
  LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
#variable_conflict use_column
DECLARE
  walls text[] := ARRAY['party', 'party_profile', 'party_relationship', 'answer_subject', 'client_canonical_answer',
    'client_fact_record', 'client_group_answer', 'case_participant', 'case_stage', 'filing', 'checklist_line',
    'case_document', 'person_link', 'pack_work_pin'];
  fills text[] := ARRAY['party', 'party_profile', 'party_relationship', 'answer_subject', 'client_canonical_answer',
    'client_fact_record', 'client_group_answer'];
  -- The case party index's triggers on the tables it fills (breaker M1), with the enable state each had.
  idx text[][] := ARRAY[['client_canonical_answer', 'case_party_index_answer'], ['client_canonical_answer', 'case_party_index_answer_gone'],
    ['party_profile', 'case_party_index_profile']];
  idx_state text[] := '{}'; i integer;
  lifted text[] := '{}'; t text; r record; f uuid;
BEGIN
  IF NOT (SELECT x.rolsuper OR x.rolbypassrls FROM pg_roles x WHERE x.rolname = current_user) THEN
    SELECT coalesce(array_agg(c.relname::text ORDER BY c.relname), '{}') INTO lifted FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relname = ANY (walls) AND c.relforcerowsecurity;
    FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE public.%I NO FORCE ROW LEVEL SECURITY', t); END LOOP;
  END IF;
  IF repair THEN
    FOREACH t IN ARRAY fills LOOP EXECUTE format('ALTER TABLE public.%I DISABLE TRIGGER case_cases_firm_fixed', t); END LOOP;
    FOR i IN 1 .. array_length(idx, 1) LOOP
      idx_state := idx_state || coalesce((SELECT g.tgenabled::text FROM pg_trigger g WHERE g.tgrelid = format('public.%I', idx[i][1])::regclass
                                           AND g.tgname = idx[i][2]), '-');
      IF idx_state[i] <> '-' THEN EXECUTE format('ALTER TABLE public.%I DISABLE TRIGGER %I', idx[i][1], idx[i][2]); END IF;
    END LOOP;
    FOR r IN SELECT c.party_id AS p, c.firm_id AS firm FROM public.case_party_firm_counts() c WHERE c.firms = 1 LOOP
      f := r.firm;
      PERFORM set_config('app.firm_id', f::text, true);
      UPDATE public.party x SET firm_id = f WHERE x.id = r.p AND x.firm_id IS NULL;
      UPDATE public.party_profile x SET firm_id = f WHERE x.party_id = r.p AND x.firm_id IS NULL;
      UPDATE public.answer_subject x SET firm_id = f WHERE x.party_id = r.p AND x.firm_id IS NULL;
      UPDATE public.client_canonical_answer x SET firm_id = f FROM public.answer_subject s WHERE s.party_id = r.p AND x.subject_id = s.id AND x.firm_id IS NULL;
      UPDATE public.client_fact_record x SET firm_id = f FROM public.answer_subject s WHERE s.party_id = r.p AND x.subject_id = s.id AND x.firm_id IS NULL;
      UPDATE public.client_group_answer x SET firm_id = f FROM public.answer_subject s WHERE s.party_id = r.p AND x.subject_id = s.id AND x.firm_id IS NULL;
    END LOOP;
    -- A relationship takes the firm once both its ends are of it (case_cases_party_firm_fill's rule on update).
    FOR r IN SELECT x.id, a.firm_id AS firm FROM public.party_relationship x JOIN public.party a ON a.id = x.from_party_id JOIN public.party b ON b.id = x.to_party_id
              WHERE x.firm_id IS NULL AND a.firm_id IS NOT NULL AND b.firm_id = a.firm_id LOOP
      PERFORM set_config('app.firm_id', r.firm::text, true);
      UPDATE public.party_relationship x SET firm_id = r.firm WHERE x.id = r.id;
    END LOOP;
    PERFORM set_config('app.firm_id', '', true);
    -- The deferred keys are checked now (an ALTER TABLE refuses a table with pending trigger events).
    SET CONSTRAINTS ALL IMMEDIATE;
    FOREACH t IN ARRAY fills LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ALWAYS TRIGGER case_cases_firm_fixed', t); END LOOP;
    FOR i IN 1 .. array_length(idx, 1) LOOP
      IF idx_state[i] <> '-' THEN
        EXECUTE format('ALTER TABLE public.%I %s TRIGGER %I', idx[i][1],
          CASE idx_state[i] WHEN 'O' THEN 'ENABLE' WHEN 'A' THEN 'ENABLE ALWAYS' WHEN 'R' THEN 'ENABLE REPLICA' ELSE 'DISABLE' END, idx[i][2]);
      END IF;
    END LOOP;
  END IF;
  RETURN QUERY
    SELECT l.party_id, l.subject_id, l.case_id, l.firm_id, l.via,
           CASE WHEN n.firms = 1 THEN 'one firm' ELSE 'cases of ' || n.firms || ' firms: left' END
      FROM public.case_party_firm_links() l
      JOIN (SELECT k.party_id, k.firms FROM public.case_party_firm_counts() k) n USING (party_id)
     ORDER BY 1, 5, 3;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $fn$;
REVOKE ALL ON FUNCTION case_party_firm_census(boolean) FROM PUBLIC;

-- The repair, once, on whatever this database holds; what is left is named (the migration does not stop on it: a
-- person on two firms' cases is a decision for a person, never guessed here).
DO $r1$
DECLARE left_n integer; names text;
BEGIN
  SELECT count(*), string_agg(DISTINCT c.party_id::text, ', ') INTO left_n, names FROM public.case_party_firm_census(true) c;
  IF left_n > 0 THEN
    RAISE NOTICE 'CS-W3-r1: % links to people on cases of two firms keep no firm (parties %): SELECT * FROM case_party_firm_census()', left_n, names;
  END IF;
END $r1$;
