-- CS-W4 part 1 rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, as the migration role,
-- after the code is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261206010000_shared__csw4_case_walls/rollback.sql
-- Drops the policies and gates, takes the walls off, and puts each trigger function back as it was before the migration
-- (owner the migration role, its own security and search_path), except one still used by a table walled before CS-W4.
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
    EXECUTE format('DROP TRIGGER "0_pf12_firm_first" ON %I', t);
    EXECUTE format('DROP POLICY "pf12_firm" ON %I', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$walls$;

-- The trigger functions as they were on main before the migration: (function, SECURITY DEFINER?, search_path or '' for none).
DO $readers$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('runtime_snapshot_frozen()', false, ''), ('runtime_copy_no_delete()', false, ''), ('validated_copy_guard()', false, ''),
    ('signed_scan_append_only()', false, ''), ('c76_append_only()', false, ''), ('c82_record_only_corrected()', false, ''),
    ('fee_receipt_file_append_only()', false, ''), ('c83_no_update()', false, ''), ('c83_no_delete()', false, ''),
    ('c83_filing_guard()', false, ''), ('c83_form_guard()', false, ''), ('c83_check_guard()', false, ''),
    ('c83_filing_insert_guard()', false, ''), ('c83_child_insert_guard()', false, ''), ('filing_form_addition_mark_only()', false, ''),
    ('runtime_stage_row_current()', false, ''), ('runtime_stage_row_via_filing()', false, ''),
    ('case_party_index_on_profile()', false, 'pg_catalog, public, pg_temp'), ('case_firm_from_key()', false, 'pg_catalog, public, pg_temp'),
    ('case_firm_fill()', false, 'pg_catalog, public, pg_temp'), ('case_milestone_refuse_change()', false, 'pg_catalog'),
    ('case_milestone_check_insert()', false, 'pg_catalog, public'), ('case_filings_firm_keep()', false, 'pg_catalog, public, pg_temp'),
    ('case_firm_fixed()', false, 'pg_catalog, public, pg_temp'),
    ('case_review_mark_fill()', true, 'pg_catalog, public, pg_temp'), ('case_review_same_case()', false, 'pg_catalog, public, pg_temp'),
    ('case_review_case_fixed()', false, 'pg_catalog, public, pg_temp'), ('case_review_firm_keep()', false, 'pg_catalog, public, pg_temp'),
    ('case_submission_same_case()', false, 'pg_catalog, public, pg_temp'), ('case_submission_case_fixed()', false, 'pg_catalog, public, pg_temp'),
    ('case_submission_firm_keep()', false, 'pg_catalog, public, pg_temp'), ('case_cases_firm_fixed()', false, 'pg_catalog, public, pg_temp'),
    ('case_cases_party_firm_fill()', false, 'pg_catalog, public, pg_temp'), ('case_at_risk_refuse_change()', false, 'pg_catalog'),
    ('case_at_risk_check_insert()', false, 'pg_catalog, public'), ('case_answers_firm_fill()', false, 'pg_catalog, public, pg_temp')
  ) v(fn, definer, path)
  LOOP
    -- Main's grants: PUBLIC runs each, except case_review_mark_fill (owner only).
    IF r.fn <> 'case_review_mark_fill()' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC', r.fn); END IF;
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM %I', r.fn, current_user);
    -- A function also on a table walled before CS-W4 (PF-12's families, webhook_receipt) stays the reader's.
    CONTINUE WHEN EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE t.tgfoid = r.fn::regprocedure AND c.relforcerowsecurity);
    EXECUTE format('ALTER FUNCTION %s OWNER TO %I', r.fn, current_user);
    EXECUTE format('ALTER FUNCTION %s %s', r.fn, CASE WHEN r.definer THEN 'SECURITY DEFINER' ELSE 'SECURITY INVOKER' END);
    IF r.path = '' THEN EXECUTE format('ALTER FUNCTION %s RESET search_path', r.fn);
    ELSE EXECUTE format('ALTER FUNCTION %s SET search_path = %s', r.fn, r.path); END IF;
  END LOOP;
END
$readers$;

-- fo_dup_live_party(): PUBLIC runs it again, as on main.
GRANT EXECUTE ON FUNCTION fo_dup_live_party() TO PUBLIC;
DO $own$ BEGIN EXECUTE format('REVOKE EXECUTE ON FUNCTION fo_dup_live_party() FROM %I', current_user); END $own$;
