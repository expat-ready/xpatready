-- PF-120 part 1 rollback (not a migration). In one transaction, after the code using these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261205213010_shared__pf120_templates/rollback.sql
-- The catalogue, every draft and every version's note go with their tables; the published versions stay in
-- msg_template_version (PF-19a's, write-once) and the send path keeps using the newest.
DROP TRIGGER "pf120_no_firm_copy" ON "msg_template";
DROP TABLE "plat_template_version_note";
DROP TABLE "plat_template_draft";
DROP TABLE "plat_template_catalogue";
DROP FUNCTION plat_template_kept();
DROP FUNCTION plat_template_catalogue_new();
DROP FUNCTION plat_template_firm_copy();
DROP FUNCTION plat_template_draft_ok();
DROP FUNCTION plat_template_version_note_ok();
DROP TYPE "PlatTemplateKind";
DROP TYPE "PlatTemplatePriority";
DO $$
DECLARE t text; lifted text[] := '{}'; walls text[] := ARRAY['plat_system_role_permission']; gated text[] := '{}';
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
  DELETE FROM "plat_system_role_permission" WHERE "permission_key" LIKE 'system/template:%';
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261205213010_shared__pf120_templates';
