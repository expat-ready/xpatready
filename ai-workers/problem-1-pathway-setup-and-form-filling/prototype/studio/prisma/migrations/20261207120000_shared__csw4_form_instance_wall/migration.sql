-- CS-W4 part 3c (R1.3 Walls between firms; bug QA-897; Lead 49 on #5606, option 1): form_instance, the last CS-W2 answers
-- table without a wall. Its one reader with no firm set was health.ts's fill probe (QUEUED or RUNNING copies across every
-- firm, /api/health). Behind the wall that count would read 0, so the probe now asks fill_queue_probe(): a narrow definer
-- function, owned by the wall reader, that returns only the count and the oldest created_at, never a row (the own-firm
-- doors' shape, PF-12b part 2; no bypass use, so no audit line per health probe). EXECUTE: xr_app only.
-- Policies, gates, two trigger functions' owner and the one new function: no table, column, key, index or default change.
-- Stamped after part 2 (20261207100000_shared__csw4_case_walls_2) and part 3a (20261207110000_shared__csw4_case_walls_3).
-- Down: rollback.sql next to this file.
-- As parts 2 and 3a (Lead 44 on #5534): before the wall, refuse when form_instance holds a row with no firm, naming it
-- and its count. Nothing is deleted and no firm is guessed.
DO $nullfirm$
DECLARE t text; n bigint; found text := '';
BEGIN
  FOREACH t IN ARRAY ARRAY['form_instance'] LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE firm_id IS NULL', t) INTO n;
    IF n > 0 THEN found := found || format('%s%s: %s', CASE WHEN found = '' THEN '' ELSE ', ' END, t, n); END IF;
  END LOOP;
  IF found <> '' THEN
    RAISE EXCEPTION 'csw4_form_instance_wall: rows with no firm (firm_id IS NULL) would vanish behind the walls; give each its firm first: %', found
      USING ERRCODE = '23502';
  END IF;
END
$nullfirm$;
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['form_instance'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
  END LOOP;
END
$walls$;

-- As parts 1 and 2: the two older trigger functions on form_instance (search_path not pinned) run as the wall reader
-- (SECURITY DEFINER, search_path pinned, pg_temp last), runnable by no one but their owner and the migration role (a
-- trigger fires without EXECUTE). Neither reads another row. case_firm_fill and case_cases_firm_fixed (CS-W2's, pinned)
-- are left as written; runtime_copy_no_delete is already the reader's. The reader holds CREATE only while it takes them.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f regprocedure;
BEGIN
  FOREACH f IN ARRAY ARRAY['runtime_form_instance_guard()'::regprocedure, 'runtime_form_instance_insert()'::regprocedure] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, current_user);
  END LOOP;
END
$readers$;

-- The fill probe: every firm's waiting copies, as two numbers. It reads form_instance past the wall as its owner (the
-- reader, BYPASSRLS) and returns no column of any row; it builds no SQL at run time.
CREATE FUNCTION fill_queue_probe() RETURNS TABLE (waiting bigint, oldest timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$ SELECT count(*), min(created_at) FROM public.form_instance WHERE status IN ('QUEUED', 'RUNNING') $fn$;
ALTER FUNCTION fill_queue_probe() OWNER TO xr_wall_reader;
REVOKE EXECUTE ON FUNCTION fill_queue_probe() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fill_queue_probe() TO xr_app;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
