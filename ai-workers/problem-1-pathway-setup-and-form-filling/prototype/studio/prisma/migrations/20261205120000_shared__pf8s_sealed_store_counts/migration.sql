-- PF-8s part 3 (R1.15; SA-8-3, AG-16-18): the sealed-store count that S7 runs on AWS. The 5 Dec CloudShell run's S7 was
-- blind: the one-off task reads as the database's owner, which on Amazon RDS is neither superuser nor BYPASSRLS, and
-- PF-12's FORCE row-level security shows the owner no firm's rows; it may not become xr_staff_bypass (never used for this,
-- Lead 28). So one narrow, read-only count: for a registered store, the number of values by format only (empty, sb1 by
-- key version, fake1, other) and, for "other" rows only, up to 20 row ids. Never a value, never a row of another column.
-- Owned by xr_wall_reader (BYPASSRLS, nobody may become it: PF-12), SECURITY DEFINER, search_path pinned with pg_temp
-- last, STABLE; EXECUTE for the migration role only (the owner the one-off task runs as), not xr_app or PUBLIC. A store it
-- does not know raises, never a silent zero; FO-3s1's calendar token (already on main) has its branch here; a later store
-- (PF-19mc, FO-3v) adds its branch by CREATE OR REPLACE in its own migration (tests/check_pf8s_sealed_stores.ts calls it for every STORES entry). Nothing is written.
-- Rollback: rollback.sql (DROP FUNCTION platform_sealed_store_counts(text)).
CREATE FUNCTION platform_sealed_store_counts(store text) RETURNS TABLE (kind text, n integer, other_ids text[])
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$
#variable_conflict use_column
BEGIN
  IF store = 'msg_mailbox.credential' THEN
    RETURN QUERY
      SELECT x.k, count(*)::integer, CASE WHEN x.k = 'other' THEN (array_agg(x.id ORDER BY x.id))[1:20] END
      FROM (SELECT CASE WHEN m.credential IS NULL OR m.credential = '' THEN 'empty'
                        WHEN m.credential ~ '^sb1\.v([1-9][0-9]{0,5})\.' THEN 'sb1:' || substring(m.credential from '^sb1\.v([1-9][0-9]{0,5})\.')
                        WHEN m.credential ~ '^fake1\.v[1-9][0-9]{0,5}\.' THEN 'fake1' ELSE 'other' END AS k,
                   m.id::text AS id
            FROM msg_mailbox m) x
      GROUP BY x.k;
  ELSIF store = 'fo_calendar_connection.token_credential' THEN
    -- FO-3s1 (main, 20261205060400_shared__fo3s1_calendar): the calendar token store, registered in STORES
    RETURN QUERY
      SELECT x.k, count(*)::integer, CASE WHEN x.k = 'other' THEN (array_agg(x.id ORDER BY x.id))[1:20] END
      FROM (SELECT CASE WHEN m.token_credential IS NULL OR m.token_credential = '' THEN 'empty'
                        WHEN m.token_credential ~ '^sb1\.v([1-9][0-9]{0,5})\.' THEN 'sb1:' || substring(m.token_credential from '^sb1\.v([1-9][0-9]{0,5})\.')
                        WHEN m.token_credential ~ '^fake1\.v[1-9][0-9]{0,5}\.' THEN 'fake1' ELSE 'other' END AS k,
                   m.id::text AS id
            FROM fo_calendar_connection m) x
      GROUP BY x.k;
  ELSE
    RAISE EXCEPTION 'platform_sealed_store_counts: % is not a registered sealed store', store USING ERRCODE = 'invalid_parameter_value';
  END IF;
END
$fn$;
-- PF-8b F4 (main): xr_wall_reader may own a new function only inside this pair (check_pf8b_f4_migrations).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION platform_sealed_store_counts(text) OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
REVOKE ALL ON FUNCTION platform_sealed_store_counts(text) FROM PUBLIC;
DO $$ BEGIN EXECUTE format('GRANT EXECUTE ON FUNCTION platform_sealed_store_counts(text) TO %I', current_user); END $$;
