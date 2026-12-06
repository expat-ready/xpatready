-- CS-W4 part 1 (R1.3 Walls between firms; contract v0.1 §8 step 7; MVP checklist C2; Lead 32, 6 Dec, on #5094's challenge):
-- the case side's walls, switched on for 23 of the case tables CS-W3 already wraps. Policies, gates and trigger-function owners
-- only: no table, column, key, index or default changes, no new role.
--
-- Which tables: a case-side table with firm_id whose every query in api/src is in a file on CS-W3's PROVEN or SETS_FIRM
-- list (tests/check_csw3_firm_scope.ts), i.e. no file still on its ALLOW list queries it by model or raw SQL, and the only
-- relation reads (include, select) from ALLOW files are two named ones inside runs that set their firm: the CS-X1 export job
-- and sample-validated under sample-case (tests/check_csw4_walls.ts re-checks both on every run). The other case-side tables stay on tests/check_pf12_walls.ts FIRM_ID_ELSEWHERE (the gate's
-- allow file), each with its row, until CS-W3 moves their last ALLOW file; case_client_counter (firm_key only, no firm_id)
-- stays there too.
-- Walls: PF-12's (20261116013000_pf12_firm_walls): ENABLE + FORCE row-level security, one policy, firm_id =
-- platform_session_firm() for reads and writes, so no firm reads and writes nothing; the "0_pf12_firm_first" gate as the
-- first trigger (a row naming another firm is refused before any other trigger sees it, breaker R2-1); the older trigger
-- functions on these tables (the integrity guards from before CS-W2, no search_path of their own) run as xr_wall_reader
-- (SECURITY DEFINER, search_path pinned, pg_temp last), so the rules they check across tables hold as before. CS-W2's
-- functions (search_path already pinned with pg_temp last) are left as they are (Lead 34 on #5286): its firm-fill functions
-- run as the caller, so with the wall on a caller never takes another firm's parent (check_csw2_answers DW4.4,
-- check_csw2_cases_3b DW3.4, check_css1_index DW5), and case_review_mark_fill stays its owner's definer (it alone writes
-- case_review_fill_mark, which only that owner may touch). check_pf12_walls keeps each on its named allow-list. Columns already default to the session's firm (CS-W2), so the gate sees the firm.
-- Not here, though no ALLOW file reads them: person_link_session and demo_message. person-link.ts (PROVEN) sends the
-- link's code and reads the demo inbox on paths that run with no firm set: with these two walled, check_csw3_firm_scope's
-- DW2, DW9 and W1 fail ("Send me a code" 404, the link session 401). They wait on the allow file for that fix.
-- Down: rollback.sql next to this file.
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'answer_snapshot', 'answer_subject', 'assessment_override', 'assessment_review', 'case_at_risk', 'case_milestone',
    'entered_section', 'fee_receipt_file', 'filing_form_addition', 'filing_item', 'filing_record',
    'filing_review', 'firm_case_counter', 'party_profile', 'readiness_pass', 'review_check',
    'review_round', 'review_round_filing', 'review_round_form', 'sign_step', 'signed_scan', 'submission_group',
    'validated_copy'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
  END LOOP;
END
$walls$;

-- A new owner needs CREATE on the function's schema (a superuser migration role skips that check; RDS's does not):
-- the reader holds it only while it takes its functions here, as FO-15b and AS-2c do (check_pf8b_f5_pg18_grants).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT DISTINCT t.tgfoid::regprocedure FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
           WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace AND c.relforcerowsecurity AND p.proname <> 'platform_firm_first'
             AND NOT coalesce('search_path=pg_catalog, public, pg_temp' = ANY (p.proconfig), false)   -- CS-W2's: left as written
             AND c.relname IN ('answer_snapshot', 'answer_subject', 'assessment_override', 'assessment_review', 'case_at_risk', 'case_milestone',
               'entered_section', 'fee_receipt_file', 'filing_form_addition', 'filing_item', 'filing_record',
               'filing_review', 'firm_case_counter', 'party_profile', 'readiness_pass', 'review_check',
               'review_round', 'review_round_filing', 'review_round_form', 'sign_step', 'signed_scan', 'submission_group',
               'validated_copy')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    -- Breaker M1: run as the reader, a trigger function attached to a firm's own temporary table would read past the
    -- walls (case_firm_fill reads the table its arguments name). A trigger fires without EXECUTE; only CREATE TRIGGER needs
    -- it, so no one but the owner and the migration role may run these.
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, current_user);
  END LOOP;
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;

-- Breaker run 2 M2 (before this migration, but it reads past these walls): fo_dup_live_party() (FO-9b) runs as the reader
-- and builds its query from TG_TABLE_NAME with pg_temp on its search_path, so a firm's own temporary table named like a
-- walled table makes it read that table's row by id, and its cast error shows a chosen column. No one but its owner and
-- the migration role may run it (a trigger fires without EXECUTE). tests/check_csw4_walls.ts checks that no reader-owned
-- function that builds SQL at run time is runnable by the app.
REVOKE EXECUTE ON FUNCTION fo_dup_live_party() FROM PUBLIC;
DO $own$ BEGIN EXECUTE format('GRANT EXECUTE ON FUNCTION fo_dup_live_party() TO %I', current_user); END $own$;
