-- IJ-4 (P-841 ruling 4; design/front-door-concept-2026-11-25.md §5): the Studio (the configuration) moves to our own
-- staff's sign-in (PF-4s). Three content roles join SA7-D8's six, each holding the new system/content:* keys that the
-- Studio door (api/src/features/studio-staff-door.ts) turns into the Studio's duties:
--   system/content:author   author   (edit a combination's configuration, submit it)
--   system/content:review   review   (read and review the configuration)
--   system/content:sme      sme      (the immigration SME's sign-off)
--   system/content:approve  approve  (approve a release)
-- Which role holds which key mirrors the three simulated configuration people the roles replace (core.ts ACTORS:
-- author [author, review], content reviewer [review, sme], approver [review, approve]); Sample, no SA-07 Appendix A row.
-- No other role gets these keys (a Platform Owner or Support member reads nothing in the Studio).
-- Rollback: delete these keys' rows and the three roles (no grant may hold them), drop plat_system_role_code_set, then put
-- back plat_system_role_code_six.
ALTER TABLE "plat_system_role" DROP CONSTRAINT "plat_system_role_code_six";
ALTER TABLE "plat_system_role" ADD CONSTRAINT "plat_system_role_code_set" CHECK ("code" IN ('platform-owner', 'platform-admin', 'platform-support', 'platform-billing-ops', 'platform-content-publisher', 'platform-auditor', 'platform-content-author', 'platform-content-reviewer', 'platform-content-approver'));

-- The seed, in PF-8b F7's one shape (as 20261122060000_pf4s_system_identity).
DO $$
DECLARE t text; lifted text[] := '{}'; walls text[] := ARRAY['plat_system_role', 'plat_system_role_permission']; gated text[] := '{}';
BEGIN
  IF NOT (SELECT pf8b_role.rolsuper OR pf8b_role.rolbypassrls FROM pg_roles pf8b_role WHERE pf8b_role.rolname = current_user) THEN
    EXECUTE (SELECT 'LOCK TABLE ' || string_agg(format('%I', pf8b_w), ', ') || ' IN ACCESS EXCLUSIVE MODE' FROM unnest(walls) pf8b_w);
    SELECT coalesce(array_agg(pf8b_c.relname::text ORDER BY pf8b_c.relname), '{}') INTO lifted FROM pg_class pf8b_c
      WHERE pf8b_c.relnamespace = 'public'::regnamespace AND pf8b_c.relname = ANY (walls) AND pf8b_c.relforcerowsecurity;
    FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t); END LOOP;
    SELECT coalesce(array_agg(pf8b_g.tgrelid::regclass::text ORDER BY 1), '{}') INTO gated FROM pg_trigger pf8b_g
      WHERE pf8b_g.tgname = '0_pf12_firm_first' AND pf8b_g.tgenabled = 'O' AND pf8b_g.tgrelid::regclass::text = ANY (walls);
    FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I DISABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  END IF;
  INSERT INTO "plat_system_role" ("code", "display_name") VALUES
    ('platform-content-author', 'Content author'), ('platform-content-reviewer', 'Content reviewer'), ('platform-content-approver', 'Content approver');
  INSERT INTO "plat_system_role_permission" ("role_code", "permission_key") VALUES
    ('platform-content-author', 'system/content:author'), ('platform-content-author', 'system/content:review'),
    ('platform-content-reviewer', 'system/content:review'), ('platform-content-reviewer', 'system/content:sme'),
    ('platform-content-approver', 'system/content:review'), ('platform-content-approver', 'system/content:approve');
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;   -- PF-8b F7: the walls back
END $$;
