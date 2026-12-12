-- RQ-04 (BACKLOG RQ-04; design/rq-rows-shape-2026-11-24.md §3 "RQ-04"; AG-7-5 r1 and §7: the client type comes from the
-- program's Pathway; P-493 (3): one client, one client type per case; P-952 (7): this kind check is the case rule's only
-- refusal in Release 1). The database half of the API's refusal in Runtime.createCase: a case on a Corporate
-- combination (case_client_kind_of = 'COMPANY') whose client is a PERSON is refused, on a direct insert as well.
--   * case_client_kind_match: BEFORE INSERT, and UPDATE OF client_id or combination_id ("Start next stage" moves a case to
--     the next stage's combination), on runtime_case. It fires after case_client_for_case (BEFORE triggers fire in name
--     order: "for" < "kind"), so a case written with no client gets its own client of the right kind first and passes.
--   * Not refused here: a COMPANY client on an Individual combination. FO-98c (#5761, P-916 "employer and contacts carry
--     onto the case") opens a won company's case on its worker's Individual program, with a contact as principal
--     applicant; the reverse stays allowed (the tech lead's ruling on #6563, 12 Dec: FO-98c is the newer decision).
--   * First, every existing case is checked: one that would be refused stops the migration in words, nothing changed.
-- Rollback: rollback.sql in this folder (drops the trigger and its function; nothing else changes, no data is lost).

DO $chk$
DECLARE bad integer; one text; t text; lifted text[] := '{}'; walls text[] := ARRAY['runtime_case', 'case_client']; gated text[] := '{}';
BEGIN
  -- PF-8b F7 (fresh review Important 1): a runner that is neither superuser nor BYPASSRLS owns these walled tables but,
  -- under FORCE ROW LEVEL SECURITY (CS-W4 part 3b), would read none of their rows and pass the check over cases that break
  -- the rule; it lifts FORCE inside this statement (ACCESS EXCLUSIVE first) and puts it back below, as
  -- 20261116030000_fo7mv_move_list does. tests/check_pf8b_f7_data_walls.ts fails when a data statement runs without this.
  IF NOT (SELECT pf8b_role.rolsuper OR pf8b_role.rolbypassrls FROM pg_roles pf8b_role WHERE pf8b_role.rolname = current_user) THEN
    EXECUTE (SELECT 'LOCK TABLE ' || string_agg(format('%I', pf8b_w), ', ') || ' IN ACCESS EXCLUSIVE MODE' FROM unnest(walls) pf8b_w);
    SELECT coalesce(array_agg(pf8b_c.relname::text ORDER BY pf8b_c.relname), '{}') INTO lifted FROM pg_class pf8b_c
      WHERE pf8b_c.relnamespace = 'public'::regnamespace AND pf8b_c.relname = ANY (walls) AND pf8b_c.relforcerowsecurity;
    FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t); END LOOP;
    SELECT coalesce(array_agg(pf8b_g.tgrelid::regclass::text ORDER BY 1), '{}') INTO gated FROM pg_trigger pf8b_g
      WHERE pf8b_g.tgname = '0_pf12_firm_first' AND pf8b_g.tgenabled = 'O' AND pf8b_g.tgrelid::regclass::text = ANY (walls);
    FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I DISABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  END IF;
  SELECT count(*), min(c.case_number) INTO bad, one
    FROM runtime_case c JOIN case_client k ON k.id = c.client_id
   WHERE k.display_kind = 'PERSON' AND case_client_kind_of(c.combination_id) = 'COMPANY';
  IF bad > 0 THEN
    RAISE EXCEPTION 'rq04_client_kind_match: % case(s) have a person as client on a Corporate combination (first: %). Give each the employer''s client, or move it to an Individual combination, then run the migration again. Nothing was changed.', bad, one
      USING ERRCODE = '23514';
  END IF;
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;   -- PF-8b F7: the walls back
END $chk$;

CREATE FUNCTION case_client_kind_match() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
  SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE have text; need text;
BEGIN
  SELECT display_kind INTO have FROM case_client WHERE id = NEW.client_id AND workspace_id = NEW.workspace_id AND firm_key = NEW.firm_key;
  -- No such client, another firm's client or one behind another firm's wall: the case's own foreign keys and walls answer
  -- it, in their words (they are checked after this BEFORE trigger, so it must not answer first).
  IF have IS NULL THEN RETURN NEW; END IF;
  need := case_client_kind_of(NEW.combination_id);
  IF have = 'PERSON' AND need = 'COMPANY' THEN
    RAISE EXCEPTION 'case_client_kind_match: this client is a person; this application is for an employer (a Corporate pathway). Open it for the employer''s client.'
      USING ERRCODE = '23514', HINT = 'RQ-04, AG-7-5 r1: a case''s client kind matches its pathway.';
  END IF;
  RETURN NEW;
END $fn$;

CREATE TRIGGER case_client_kind_match BEFORE INSERT OR UPDATE OF client_id, combination_id ON "runtime_case"
  FOR EACH ROW EXECUTE FUNCTION case_client_kind_match();
