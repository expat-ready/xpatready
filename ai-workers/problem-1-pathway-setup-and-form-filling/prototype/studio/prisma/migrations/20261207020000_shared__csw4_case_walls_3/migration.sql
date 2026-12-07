-- CS-W4 part 3a (R1.3 Walls between firms; bug QA-897; Lead 44, 7 Dec, after #5534): the case side's walls, switched on
-- for the five tables on tests/check_csw4_walls.ts's NEXT list after part 2 (20261207010000_shared__csw4_case_walls_2):
-- party (its last ALLOW reader was only a word match) and CS-W2 evidence's four (checklist_line, document_review,
-- read_value, answer_check; firm tables since 20261206173000_shared__csw2_evidence_firm_id, read by no ALLOW file).
-- Policies and gates only: no table, column, key, index, default or function change, no new role. Every trigger function
-- on these tables already pins its search_path, and each that reads another row refuses when the row reads as none
-- (case_evidence_subject_match, c65_check_guard, c65_read_value_guard, case_firm_fill), so behind the walls another
-- firm's row is refused, never passed; none moves to the wall reader.
-- Still on the gate's allow file (tests/check_pf12_walls.ts FIRM_ID_ELSEWHERE): the five tables the four ALLOW files read
-- (runtime_case, case_client, case_party_index, pack_work_pin, form_instance; part 3b), case_client_counter (firm_key
-- only), the trail and the bus.
-- Down: rollback.sql next to this file.
-- As part 2 (Lead 44 on #5534): before any wall, refuse the migration when any of the five holds a row with no firm,
-- naming each table and its count. Nothing is deleted and no firm is guessed.
DO $nullfirm$
DECLARE t text; n bigint; found text := '';
BEGIN
  FOREACH t IN ARRAY ARRAY['party', 'checklist_line', 'document_review', 'read_value', 'answer_check'] LOOP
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
  FOREACH t IN ARRAY ARRAY['party', 'checklist_line', 'document_review', 'read_value', 'answer_check'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
  END LOOP;
END
$walls$;
