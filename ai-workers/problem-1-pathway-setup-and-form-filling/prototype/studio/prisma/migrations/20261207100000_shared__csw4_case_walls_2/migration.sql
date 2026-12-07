-- CS-W4 part 2 (R1.3 Walls between firms; BACKLOG row CS-W4-pl; Lead 43, 7 Dec 00:4x IST, on #5094): the case side's walls,
-- switched on for the 19 case tables no file on CS-W3's ALLOW list reads any more (tests/check_csw4_walls.ts's NEXT list
-- after part 1, 20261206094900_shared__csw4_case_walls) and for person-link's own two tables, person_link_session and
-- demo_message, now that person-link.ts runs its code and session paths in the link's firm. Policies, gates and
-- trigger-function owners only, exactly as part 1: no table, column, key, index or default changes, no new role.
-- Stamped after CS-W2 part 7's 20261206173000_shared__csw2_evidence_firm_id (Lead 43: that one goes first), re-dated after
-- main's 20261207020000_library-score-grids__qa906_fact_types (Lead 45 on #5534).
-- Still on the gate's allow file (tests/check_pf12_walls.ts FIRM_ID_ELSEWHERE): the six tables the four ALLOW files read
-- (runtime_case, case_client, case_party_index, party, pack_work_pin, form_instance; a later part), case_client_counter
-- (firm_key only), the trail and the bus.
-- Down: rollback.sql next to this file.
-- Lead 44 on #5534 (breaker m5): a row with no firm would vanish from the app once its table is walled, with no error.
-- So, before any wall: count the rows with firm_id IS NULL in each of the 21 tables and refuse the migration, naming
-- each table and its count, when any is non-zero. Nothing is deleted and no firm is guessed. (tests/check_csw4_walls.ts
-- runs this block on a scratch copy holding one such row.)
DO $nullfirm$
DECLARE t text; n bigint; found text := '';
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'person_link', 'person_link_session', 'demo_message', 'review_finding', 'case_team_member', 'case_decision',
    'case_stage', 'case_note', 'filing', 'filing_applicant', 'assessment', 'filing_change', 'filing_person_record',
    'filing_record_correction', 'case_participant', 'case_task', 'party_relationship', 'case_document',
    'client_canonical_answer', 'client_fact_record', 'client_group_answer'
  ] LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE firm_id IS NULL', t) INTO n;
    IF n > 0 THEN found := found || format('%s%s: %s', CASE WHEN found = '' THEN '' ELSE ', ' END, t, n); END IF;
  END LOOP;
  IF found <> '' THEN
    RAISE EXCEPTION 'csw4_case_walls_2: rows with no firm (firm_id IS NULL) would vanish behind the walls; give each its firm first: %', found
      USING ERRCODE = '23502';
  END IF;
END
$nullfirm$;
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'person_link', 'person_link_session', 'demo_message', 'review_finding', 'case_team_member', 'case_decision',
    'case_stage', 'case_note', 'filing', 'filing_applicant', 'assessment', 'filing_change', 'filing_person_record',
    'filing_record_correction', 'case_participant', 'case_task', 'party_relationship', 'case_document',
    'client_canonical_answer', 'client_fact_record', 'client_group_answer'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
  END LOOP;
END
$walls$;

-- As part 1: the older trigger functions on these tables run as the wall reader (SECURITY DEFINER, search_path pinned,
-- pg_temp last), runnable by no one but their owner and the migration role (a trigger fires without EXECUTE); CS-W2's
-- (search_path already pinned with pg_temp last) are left as written. The reader holds CREATE only while it takes them.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT DISTINCT t.tgfoid::regprocedure FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
           WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace AND c.relforcerowsecurity AND p.proname <> 'platform_firm_first'
             AND NOT coalesce('search_path=pg_catalog, public, pg_temp' = ANY (p.proconfig), false)   -- CS-W2's: left as written
             AND c.relname IN (
               'person_link', 'person_link_session', 'demo_message', 'review_finding', 'case_team_member',
               'case_decision', 'case_stage', 'case_note', 'filing', 'filing_applicant', 'assessment', 'filing_change',
               'filing_person_record', 'filing_record_correction', 'case_participant', 'case_task',
               'party_relationship', 'case_document', 'client_canonical_answer', 'client_fact_record',
               'client_group_answer')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, current_user);
  END LOOP;
END
$readers$;
-- CS-W2's two match checks read another row (the link a link is superseded by, the filing a finding names) behind
-- single-column keys. As the caller, behind the walls, another firm's row reads as none and the check would pass, so
-- they run as the wall reader, as the functions above (search_path already pinned; they build no SQL at run time).
DO $match$
DECLARE f regprocedure;
BEGIN
  FOREACH f IN ARRAY ARRAY['case_links_firm_match()'::regprocedure, 'case_review_firm_match()'::regprocedure] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, current_user);
  END LOOP;
END
$match$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
