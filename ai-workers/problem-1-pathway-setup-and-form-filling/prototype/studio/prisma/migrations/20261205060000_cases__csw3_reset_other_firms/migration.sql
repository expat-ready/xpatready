-- CS-W3 part 3, review round 1 (breaker Important: the reset is no longer one transaction; Lead 19's ruling (A) on #4950):
-- the demo reset deletes the case side per Sample firm, then empties the workspace in one transaction. When another
-- firm's case sits in the demo workspace (a restore, a copy), the per-firm deletes cannot see it, and the workspace
-- transaction then fails on its pins part way, after the Sample cases are gone. This lookup lets the reset count those
-- cases first and refuse (409) before it deletes anything. One narrow function beside CS-W3 part 1's four
-- (20261121100000_csw3_case_door), with the same schema, owner, search_path and grants.
--   * case_lookup.case_other_firms_in_workspace(ws, firms): the number of runtime_case rows in workspace ws whose firm is
--     not one of firms; nothing but a count. runtime_case.firm_id is NOT NULL (20261126160000_cases__csw1_firm_required),
--     so firm_id <> ALL(firms) counts every other firm's case. An empty or null firms array: every case in ws counts.
--   * Owner xr_case_lookup (NOLOGIN, NOBYPASSRLS, owns no table); it reads past the walls only through the existing
--     policy case_lookup_read ON runtime_case FOR SELECT TO xr_case_lookup (part 1), which covers this read.
--   * One more column grant: SELECT (workspace_id) ON runtime_case (firm_id is already granted).
--   * EXECUTE to xr_data only, never PUBLIC. search_path pinned, pg_temp last.
-- Rollback (rollback.sql): DROP FUNCTION case_lookup.case_other_firms_in_workspace(uuid, uuid[]); REVOKE SELECT
--   (workspace_id) ON runtime_case FROM xr_case_lookup; then delete this folder's row from _prisma_migrations. Nothing
--   is stored here, so nothing is lost.

GRANT SELECT (workspace_id) ON runtime_case TO xr_case_lookup;

-- OR REPLACE: a reset that drops only public (Prisma's shadow database) keeps the case_lookup schema and its functions.
CREATE OR REPLACE FUNCTION case_lookup.case_other_firms_in_workspace(ws uuid, firms uuid[]) RETURNS integer
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, case_lookup, pg_temp
  AS $fn$ SELECT count(*)::integer FROM public.runtime_case c WHERE c.workspace_id = $1 AND c.firm_id <> ALL(coalesce($2, '{}'::uuid[])) $fn$;

ALTER FUNCTION case_lookup.case_other_firms_in_workspace(uuid, uuid[]) OWNER TO xr_case_lookup;
REVOKE ALL ON FUNCTION case_lookup.case_other_firms_in_workspace(uuid, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION case_lookup.case_other_firms_in_workspace(uuid, uuid[]) TO xr_data;
