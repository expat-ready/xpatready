-- CS-W4 part 3b (R1.3 Walls between firms; bug QA-897; Lead 56, 8 Dec): the case side's walls, switched on for the four
-- tables the last CS-W3 ALLOW files read: runtime_case, case_client, case_party_index and pack_work_pin. After this part
-- CS-W3's ALLOW list is empty:
--   search/party-search runs only in a staff request (the find door and the conflict check, both behind the staff guard,
--     which sets the request's firm), and reads with c.firm_id = the caller's firm: it moves to PROVEN (check_csw3 DW11).
--   form-library (an earlier edition's "kept by") and where-used (open cases per combination and release) are
--     configuration screens: configuration people have no firm, and the counts span every firm. Behind the walls they
--     would read 0, so both now ask config_case_counts(): a narrow definer function owned by the wall reader that
--     returns only counts per (combination, release, open or not), never a case row or a case id (part 3c's
--     fill_queue_probe shape, Lead 49 on #5606). EXECUTE: xr_app only.
--   Two more configuration readers no census list held (a Prisma _count of Combination.cases, which neither CS-W3's
--     census nor CS-W4's list matched): structure.ts ("Used by": open cases per combination) and lifecycle.ts (a node's
--     and a combination's uses, and the combination delete guard's "has cases"). They ask the same function; behind the
--     walls a _count would read 0 and offer Delete on a combination with cases (check_csw4_walls now names such a read).
-- party stays open: BACKLOG row CS-W3-r1 (CS-W2 cases 3b leaves a person on two firms' cases with no firm).
-- Policies, gates, five trigger functions' owner and one new function: no table, column, key, index or default change, no
-- new role. Stamped after main's newest, 20261207184500_shared__fo11_whatsapp (migration-slots check).
-- Down: rollback.sql next to this file.
-- As parts 2, 3a and 3c (Lead 44 on #5534): before any wall, refuse the migration when any of the four holds a row with no
-- firm, naming each table and its count. Nothing is deleted and no firm is guessed. (case_client's firm_id has no NOT
-- NULL and no check: this guard is what stops a client with no firm vanishing.)
DO $nullfirm$
DECLARE t text; n bigint; found text := '';
BEGIN
  FOREACH t IN ARRAY ARRAY['runtime_case', 'case_client', 'case_party_index', 'pack_work_pin'] LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE firm_id IS NULL', t) INTO n;
    IF n > 0 THEN found := found || format('%s%s: %s', CASE WHEN found = '' THEN '' ELSE ', ' END, t, n); END IF;
  END LOOP;
  IF found <> '' THEN
    RAISE EXCEPTION 'csw4_case_walls_4: rows with no firm (firm_id IS NULL) would vanish behind the walls; give each its firm first: %', found
      USING ERRCODE = '23502';
  END IF;
END
$nullfirm$;
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['runtime_case', 'case_client', 'case_party_index', 'pack_work_pin'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
  END LOOP;
END
$walls$;

-- As parts 1, 2 and 3c: the trigger functions on these tables whose search_path is not pinned (or pinned without pg_temp)
-- run as the wall reader (SECURITY DEFINER, search_path pinned, pg_temp last), runnable by no one but their owner and the
-- migration role (a trigger fires without EXECUTE). runtime_pin_chain and runtime_pin_no_delete read the pin's case and
-- the case's earlier pins: as the reader they see them whatever firm the session is in, so a check never passes because a
-- row read as none. runtime_case_number_fixed, runtime_pin_frozen and case_client_lead_assessment_once read no other row;
-- case_note_follow_case deletes the notes of a deleted case or client (all of that case's firm, case_note_check_insert).
-- The other trigger functions on the four tables already pin search_path with pg_temp last and are left as written.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f regprocedure;
BEGIN
  FOREACH f IN ARRAY ARRAY['runtime_case_number_fixed()'::regprocedure, 'runtime_pin_chain()'::regprocedure, 'runtime_pin_frozen()'::regprocedure,
                           'runtime_pin_no_delete()'::regprocedure, 'case_client_lead_assessment_once()'::regprocedure, 'case_note_follow_case()'::regprocedure] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, current_user);
  END LOOP;
END
$readers$;

-- The configuration screens' case counts: on these combinations, every firm's cases, counted per current combination,
-- the release of the case's newest pin on it (NULL: no pin yet) and whether the case is OPEN. It reads runtime_case and
-- pack_work_pin past the walls as its owner (the reader, BYPASSRLS) and returns only the two configuration ids, a flag and
-- a count, never a case's id or any other column; it builds no SQL at run time. With a firm set (a firm's session, not a
-- configuration person) it counts only that firm's cases, as the walls would: never another firm's numbers (breaker m1).
CREATE FUNCTION config_case_counts(combinations uuid[]) RETURNS TABLE (combination_id uuid, config_release_id uuid, open boolean, cases bigint)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$
    SELECT k.combination_id, n.config_release_id, k.status = 'OPEN', count(*)
      FROM public.runtime_case k
      LEFT JOIN LATERAL (SELECT p.config_release_id FROM public.pack_work_pin p
                          WHERE p.case_id = k.id AND p.combination_id = k.combination_id ORDER BY p.revision DESC LIMIT 1) n ON true
     WHERE k.combination_id = ANY ($1) AND (public.platform_session_firm() IS NULL OR k.firm_id = public.platform_session_firm())
     GROUP BY k.combination_id, n.config_release_id, k.status = 'OPEN';
  $fn$;
ALTER FUNCTION config_case_counts(uuid[]) OWNER TO xr_wall_reader;
REVOKE EXECUTE ON FUNCTION config_case_counts(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION config_case_counts(uuid[]) TO xr_app;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
