-- CS-W4 part 3a (R1.3 Walls between firms; bug QA-897; Lead 44, 7 Dec, after #5534): the case side's walls, switched on
-- for CS-W2 evidence's four tables (checklist_line, document_review, read_value, answer_check; firm tables since
-- 20261206173000_shared__csw2_evidence_firm_id, read by no ALLOW file), on tests/check_csw4_walls.ts's NEXT list after part 2.
-- party, also on that list, waits on BACKLOG row CS-W3-r1: CS-W2 cases 3b leaves a person on two firms' cases with no
-- firm, and such a row would vanish behind the walls (this guard refuses it; asked on the PR).
-- Policies and gates only: no table, column, key, index, default or function change, no new role. Every trigger function
-- on these tables already pins its search_path, and each that reads another row refuses when the row reads as none
-- (case_evidence_subject_match, c65_check_guard, c65_read_value_guard, case_firm_fill), so behind the walls another
-- firm's row is refused, never passed; none moves to the wall reader.
-- Still on the gate's allow file (tests/check_pf12_walls.ts FIRM_ID_ELSEWHERE): party (CS-W3-r1, above), the four tables
-- the remaining ALLOW files read (runtime_case, case_client, case_party_index, pack_work_pin; part 3b),
-- case_client_counter (firm_key only), the trail and the bus. form_instance was walled by part 3c (#5721).
-- Re-dated after main's newest, 20261207141800_platform-messages__l52m_graph_cursor (migration-slots check, as Lead 45 on
-- #5534); it runs after part 3c (20261207120000_shared__csw4_form_instance_wall) and depends on nothing it changes.
-- Down: rollback.sql next to this file.
-- As part 2 (Lead 44 on #5534): before any wall, refuse the migration when any of the four holds a row with no firm,
-- naming each table and its count. Nothing is deleted and no firm is guessed. (Each already has a CHECK that firm_id is
-- present, from CS-W2 evidence; the guard stays so a later NOT VALID or dropped check cannot hide a row.)
DO $nullfirm$
DECLARE t text; n bigint; found text := '';
BEGIN
  FOREACH t IN ARRAY ARRAY['checklist_line', 'document_review', 'read_value', 'answer_check'] LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE firm_id IS NULL', t) INTO n;
    IF n > 0 THEN found := found || format('%s%s: %s', CASE WHEN found = '' THEN '' ELSE ', ' END, t, n); END IF;
  END LOOP;
  IF found <> '' THEN
    RAISE EXCEPTION 'csw4_case_walls_3: rows with no firm (firm_id IS NULL) would vanish behind the walls; give each its firm first: %', found
      USING ERRCODE = '23502';
  END IF;
END
$nullfirm$;
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['checklist_line', 'document_review', 'read_value', 'answer_check'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
  END LOOP;
END
$walls$;
