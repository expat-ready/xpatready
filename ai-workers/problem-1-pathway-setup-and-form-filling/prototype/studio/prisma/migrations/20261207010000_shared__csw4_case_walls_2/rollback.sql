-- CS-W4 part 2 rollback (not a migration: Prisma reads only migration.sql). Run in one transaction, as the migration role,
-- after the code is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207010000_shared__csw4_case_walls_2/rollback.sql
-- Drops the policies and gates, takes the walls off, and puts each trigger function the migration changed back as it was
-- on main before it (owner the migration role, its own security and search_path, PUBLIC runs it), except one still used
-- by a table walled before part 2. Functions the migration left alone (CS-W2's, already the reader's) are not listed;
-- CS-W2's two match checks, which it moved to the reader, are put back last.
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'person_link', 'person_link_session', 'demo_message', 'review_finding', 'case_team_member', 'case_decision',
    'case_stage', 'case_note', 'filing', 'filing_applicant', 'assessment', 'filing_change', 'filing_person_record',
    'filing_record_correction', 'case_participant', 'case_task', 'party_relationship', 'case_document',
    'client_canonical_answer', 'client_fact_record', 'client_group_answer'
  ] LOOP
    EXECUTE format('DROP TRIGGER "0_pf12_firm_first" ON %I', t);
    EXECUTE format('DROP POLICY "pf12_firm" ON %I', t);
    EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END
$walls$;

-- The trigger functions as they were on main before the migration (read from a copy at 20261206094900, 7 Dec):
-- (function, search_path or '' for none); none was SECURITY DEFINER.
DO $readers$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('runtime_answer_append_only()', ''), ('runtime_answer_party()', ''), ('case_participant_role_known()', ''),
    ('assessment_frozen()', ''), ('c82_append_only()', ''), ('c613_no_update()', ''), ('c613_no_delete()', ''),
    ('c616_private_stays()', ''), ('runtime_case_stage_forward()', ''), ('runtime_case_stage_current()', ''),
    ('runtime_case_has_principal()', ''),
    ('case_decision_refuse_change()', 'pg_catalog'), ('case_decision_check_insert()', 'pg_catalog, public'),
    ('case_note_refuse_change()', 'pg_catalog'), ('case_note_check_insert()', 'pg_catalog, public')
  ) v(fn, path)
  LOOP
    -- A function also on a table walled before part 2 stays the reader's.
    CONTINUE WHEN EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE t.tgfoid = r.fn::regprocedure AND c.relforcerowsecurity);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC', r.fn);
    EXECUTE format('ALTER FUNCTION %s OWNER TO %I', r.fn, current_user);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', r.fn, 'xr_wall_reader');
    EXECUTE format('ALTER FUNCTION %s SECURITY INVOKER', r.fn);
    IF r.path = '' THEN EXECUTE format('ALTER FUNCTION %s RESET search_path', r.fn);
    ELSE EXECUTE format('ALTER FUNCTION %s SET search_path = %s', r.fn, r.path); END IF;
  END LOOP;
END
$readers$;

-- The two match checks: as the caller again, search_path as written (pg_catalog, public, pg_temp), PUBLIC runs them.
DO $match$
DECLARE f regprocedure;
BEGIN
  FOREACH f IN ARRAY ARRAY['case_links_firm_match()'::regprocedure, 'case_review_firm_match()'::regprocedure] LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO %I', f, current_user);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I', f, 'xr_wall_reader');
    EXECUTE format('ALTER FUNCTION %s SECURITY INVOKER', f);
  END LOOP;
END
$match$;

-- Breaker m3 (#5534): forget the migration, so a later deploy applies the walls again rather than skip them silently.
DELETE FROM _prisma_migrations WHERE migration_name = '20261207010000_shared__csw4_case_walls_2';
