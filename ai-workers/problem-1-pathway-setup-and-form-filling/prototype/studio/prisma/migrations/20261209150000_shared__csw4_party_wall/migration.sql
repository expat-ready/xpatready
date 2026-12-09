-- CS-W4 part party (R1.3 Walls between firms; bug QA-933 Major, qa R1.3 on #6042; the founder desk for Lead 72, 8 Dec): the
-- case side's wall on party, the last case table with a firm column and no forced wall (check_csw4_walls NEXT). Before it,
-- firm B could read and delete firm A's party as the app role (the foreign keys stopped the delete only at a case_stage).
-- It follows CS-W3-r1 (20261209120000_shared__csw3r1_party_firm_repair), which gives every person a case links to the
-- one firm of their cases.
-- Policies and gates only: no table, column, key, index, default or function change, no new role. party's one trigger
-- function (case_cases_firm_fixed) already pins its search_path; the functions on other tables that read party
-- (case_answers_firm_fill, case_cases_party_firm_fill) run as the caller and refuse a party that reads as none, so behind
-- the wall another firm's party is refused, never passed; none moves to the wall reader.
-- After this part FIRM_ID_ELSEWHERE (tests/lib/walls-classes.ts) holds only case_client_counter (firm_key only), the trail
-- and the bus.
-- Stamped after main's newest, 20261209120000_shared__csw3r1_party_firm_repair (migration-slots check).
-- Down: rollback.sql next to this file.
-- The guard, before the wall (as parts 2, 3a, 3b and 3c, with CS-W3-r1's census in place of a plain count; Lead 44 on
-- #5534): refuse the migration while any case links to a person with no firm whom the repair should have given a firm
-- (the census's "one firm"), naming the count. Such a person would vanish behind the wall and their case would be
-- refused (409); run SELECT * FROM case_party_firm_census(true) first. Two exceptions, below. Nothing is deleted and no firm is guessed. A party with no firm that
-- no case links to (CS-W2 cases 3b left those too) is not refused: behind the wall it is no firm's, which it already was;
-- the NOTICE counts them. Nor is a person the census leaves on cases of two firms (CS-W3-r1: never guessed, a decision
-- for a person): behind the walls already in place such a person reads as nobody and their cases are refused (409)
-- today, so the wall changes nothing for their cases; the NOTICE names them (CS-W2 cases 3b's seeded shared child,
-- replayed by check_csw2_cases and check_csw2_cases_3b, is one). Refused: any link the repair should have fixed ("one
-- firm"), so the wall never goes up over a person who could have been given their firm. Behind the wall the app role no
-- longer sees or deletes a party with no firm: the demo reset deletes the demo workspace's on its named bypass step
-- (demo.ts wipe, review r1 Important 1, breaker r1 M1).
DO $nofirmlinks$
DECLARE n bigint; outcomes text; loose bigint; left_n bigint;
BEGIN
  SELECT count(*), string_agg(DISTINCT c.outcome, ', ') INTO n, outcomes FROM public.case_party_firm_census() c WHERE c.outcome = 'one firm';
  SELECT count(*) INTO left_n FROM public.case_party_firm_census() c WHERE c.outcome <> 'one firm';
  IF left_n > 0 THEN
    RAISE NOTICE 'csw4_party_wall: % links to people on cases of two firms keep no firm (CS-W3-r1, a decision for a person): SELECT * FROM case_party_firm_census()', left_n;
  END IF;
  IF n > 0 THEN
    RAISE EXCEPTION 'csw4_party_wall: % links from cases to people with no firm (%) would vanish behind the wall; give each its firm first: SELECT * FROM case_party_firm_census(true)', n, outcomes
      USING ERRCODE = '23502';
  END IF;
  SELECT count(*) INTO loose FROM party WHERE firm_id IS NULL;
  IF loose > 0 THEN
    RAISE NOTICE 'csw4_party_wall: % parties with no firm are on no case; behind the wall they are no firm''s', loose;
  END IF;
END
$nofirmlinks$;
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['party'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
  END LOOP;
END
$walls$;
