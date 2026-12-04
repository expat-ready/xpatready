-- PF-119 part 1 (map row 119, R1.119; SA-8-26, SA-08 §3.2, SA8-D15): the Integrations status page's store and its key.
-- Additive: one new table (plat_system_integration, one row per outside service, overwritten by each check), its policy,
-- and one system/* key in PF-4s's plat_system_role_permission. No existing table, function or row changes.
--
-- Global only: no firm_id, closed to every session that acts for a firm (FORCE row-level security, policy
-- plat_system_no_firm, as PF-4s's tables). The app's roles (xr_data) read and write it (the check job upserts its rows);
-- nobody deletes a row (a service the app stops reaching is a release, which rolls this back).
--
-- Key (SA8-D15: "The Integrations status page is read-only for the Owner, Admin and Support"; SA-07 v2.17 Appendix A,
-- Platform row "Integrations status page — view, read-only (SA8-D15)": Own, Adm, Sup): system/integrations:view.
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).

CREATE TABLE "plat_system_integration" (
    "service" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "facts" JSONB NOT NULL,
    "checked_at" TIMESTAMPTZ NOT NULL,
    "last_success_at" TIMESTAMPTZ,
    "last_error_at" TIMESTAMPTZ,
    "last_error" TEXT,

    CONSTRAINT "plat_system_integration_pkey" PRIMARY KEY ("service")
);
ALTER TABLE "plat_system_integration" ADD CONSTRAINT "plat_system_integration_facts_set" CHECK (
  "service" ~ '^[a-z][a-z0-9-]{1,39}$'
  AND "state" IN ('WORKING', 'NOT_WORKING', 'STAND_IN', 'NOT_SET_UP')
  AND jsonb_typeof("facts") = 'object'
  AND ("last_error" IS NULL OR char_length("last_error") <= 500)
  AND (("last_error" IS NULL) = ("last_error_at" IS NULL)));

ALTER TABLE "plat_system_integration" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_system_no_firm" ON "plat_system_integration" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
REVOKE DELETE, TRUNCATE ON "plat_system_integration" FROM xr_data;

-- The key, in one DO statement (PF-8b F7's one shape, as PF-115's keys).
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
  INSERT INTO "plat_system_role_permission" ("role_code", "permission_key") VALUES
    ('platform-owner', 'system/integrations:view'), ('platform-admin', 'system/integrations:view'), ('platform-support', 'system/integrations:view');
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
