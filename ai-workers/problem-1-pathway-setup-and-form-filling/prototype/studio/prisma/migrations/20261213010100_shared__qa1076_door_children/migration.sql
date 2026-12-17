-- QA1076-DOOR (QA-1076, GJ11; Release 1 item R1.82): the case side's door finds a simulated client's firm from the item,
-- filing or review round named in the path, as it does from a case id, instead of from all the client's cases. A client
-- with cases in two firms was answered 409 CLIENT_IN_TWO_FIRMS on POST /runtime/items/:id/sign-steps/print,
-- POST /runtime/filings/:id/ready and GET /runtime/reviews/:id before the handler's own role refusal (403). Three narrow
-- functions beside CS-W3 part 1's four (20261121100000_csw3_case_door), with the same schema, owner, search_path and
-- grants. Functions, grants and policies only: no table changes.
--   * case_lookup.case_firm_of_item(item_id, actor): the firm of the case of one filing item (filing_item.case_id).
--   * case_lookup.case_firm_of_filing(filing_id, actor): the firm of the case of one filing (filing.case_id).
--   * case_lookup.case_firm_of_review(round_id, actor): the firm of the case of one review round (review_round.case_id).
--   Each returns nothing but a firm id, the case's (runtime_case.firm_id, NOT NULL), never the child row's own firm_id,
--   and only when the client `actor` has a case in that firm (breaker Minor 1 on #6632: a firm where the client has no
--   case is never run as, so another firm's row answers 404 as a made-up id does, never the route's 403). None: null,
--   and the route answers as it does today.
--   * Owner xr_case_lookup (NOLOGIN, NOBYPASSRLS, owns no table); it reads past the walls only through one role-only
--     policy FOR SELECT TO xr_case_lookup USING (true) on each table read (runtime_case's exists, part 1).
--   * Column grants: exactly what the functions read: (id, case_id) on filing_item, filing and review_round.
--   * EXECUTE to xr_data only, never PUBLIC. search_path pinned, pg_temp last.
-- Rollback (rollback.sql): drop the three functions and the three policies, revoke the column grants, then delete this
--   folder's row from _prisma_migrations. Nothing is stored here, so nothing is lost.

GRANT SELECT (id, case_id) ON filing_item TO xr_case_lookup;
GRANT SELECT (id, case_id) ON filing TO xr_case_lookup;
GRANT SELECT (id, case_id) ON review_round TO xr_case_lookup;
CREATE POLICY case_lookup_read ON filing_item FOR SELECT TO xr_case_lookup USING (true);
CREATE POLICY case_lookup_read ON filing FOR SELECT TO xr_case_lookup USING (true);
CREATE POLICY case_lookup_read ON review_round FOR SELECT TO xr_case_lookup USING (true);

-- OR REPLACE: a reset that drops only public (Prisma's shadow database) keeps the case_lookup schema and its functions.
CREATE OR REPLACE FUNCTION case_lookup.case_firm_of_item(item_id uuid, actor text) RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, case_lookup, pg_temp
  AS $fn$ SELECT c.firm_id FROM public.filing_item i JOIN public.runtime_case c ON c.id = i.case_id WHERE i.id = $1
            AND EXISTS (SELECT 1 FROM public.runtime_case o WHERE o.client_actor_id = $2 AND o.firm_id = c.firm_id) $fn$;

CREATE OR REPLACE FUNCTION case_lookup.case_firm_of_filing(filing_id uuid, actor text) RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, case_lookup, pg_temp
  AS $fn$ SELECT c.firm_id FROM public.filing f JOIN public.runtime_case c ON c.id = f.case_id WHERE f.id = $1
            AND EXISTS (SELECT 1 FROM public.runtime_case o WHERE o.client_actor_id = $2 AND o.firm_id = c.firm_id) $fn$;

CREATE OR REPLACE FUNCTION case_lookup.case_firm_of_review(round_id uuid, actor text) RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, case_lookup, pg_temp
  AS $fn$ SELECT c.firm_id FROM public.review_round r JOIN public.runtime_case c ON c.id = r.case_id WHERE r.id = $1
            AND EXISTS (SELECT 1 FROM public.runtime_case o WHERE o.client_actor_id = $2 AND o.firm_id = c.firm_id) $fn$;

DO $own$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['case_lookup.case_firm_of_item(uuid, text)', 'case_lookup.case_firm_of_filing(uuid, text)',
    'case_lookup.case_firm_of_review(uuid, text)'] LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_case_lookup', f);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO xr_data', f);
  END LOOP;
END $own$;
