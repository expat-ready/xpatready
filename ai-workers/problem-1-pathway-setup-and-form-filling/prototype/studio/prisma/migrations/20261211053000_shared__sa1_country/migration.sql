-- SA1-COUNTRY (R1.84, R1.19; CR-571): the countries ExpatReady serves. Additive: one new table (plat_country), its rule
-- triggers, the Canada record, and two system/* keys in PF-4s's plat_system_role_permission. No existing table, function
-- or row changes.
--
-- One record per country: ISO 3166-1 code (the key, never changed), name, ISO 4217 currency, one IANA time zone, its
-- languages (English required), status DRAFT → ACTIVE (Suspended: a later row, SA1-D1). The API activates a country
-- only when a pack release is published (api/src/platform/countries/service.ts); sign-up and our console's private
-- sign-up links open only for an Active country. No firm_id: the record is ExpatReady's own. Walled as PF-114's
-- plat_banner (review I1): every session reads it; only a session that acts for no firm adds or changes one (FORCE row-level
-- security). The app's roles never delete or truncate it.
--
-- Canada (CA, CAD, America/Toronto, English and French) is created here ACTIVE, activated by this seed: sign-up has been
-- open in Canada since PF-5, so a Draft Canada would close sign-up on every running copy (see the PR's Question 1). A
-- country added later starts DRAFT (the column's default).
-- Keys (Sample until SA-07 Appendix A names them):
--   system/country:manage   the Platform Owner only (activate);
--   system/country:view     every staff role (the six of SA7-D8).
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).
CREATE TABLE "plat_country" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "time_zone" TEXT NOT NULL,
    "languages" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "activated_at" TIMESTAMPTZ,
    "activated_by" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "plat_country_pkey" PRIMARY KEY ("code")
);
ALTER TABLE "plat_country" ADD CONSTRAINT "plat_country_facts_set" CHECK (
  "code" ~ '^[A-Z]{2}$' AND "currency" ~ '^[A-Z]{3}$'
  AND btrim("name") <> '' AND char_length("name") <= 100 AND "name" !~ '[[:cntrl:]\u200e\u200f\u202a-\u202e\u2066-\u2069]'
  AND "languages" IS NOT NULL AND array_ndims("languages") = 1 AND cardinality("languages") BETWEEN 1 AND 20 AND 'en' = ANY ("languages")
  AND "status" IN ('DRAFT', 'ACTIVE')
  AND (("status" = 'ACTIVE') = ("activated_at" IS NOT NULL AND "activated_by" IS NOT NULL))
  AND ("activated_by" IS NULL OR "activated_by" ~ '^(staff|seed):[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$'));

-- The rules a CHECK cannot say: the code is permanent; the time zone is one the database knows (picked from the list,
-- never typed); each language a two-letter code; updated_at is the database's own time.
CREATE FUNCTION plat_country_rules() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.code IS DISTINCT FROM OLD.code THEN
    RAISE EXCEPTION 'plat_country_rules: a country''s code never changes (% stays %)', OLD.code, OLD.code USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names z WHERE z.name = NEW.time_zone) OR NEW.time_zone !~ '^[A-Za-z]+/[A-Za-z0-9_+/-]+$' THEN
    RAISE EXCEPTION 'plat_country_rules: % is not an IANA time zone', NEW.time_zone USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(NEW.languages) l WHERE l IS NULL OR l !~ '^[a-z]{2}$')
     OR (SELECT count(DISTINCT l) FROM unnest(NEW.languages) l) <> cardinality(NEW.languages) THEN
    RAISE EXCEPTION 'plat_country_rules: each language is a two-letter ISO 639-1 code, once' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.activated_at > clock_timestamp() + interval '1 minute' THEN
    RAISE EXCEPTION 'plat_country_rules: a country is not activated in the future' USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := clock_timestamp();
  IF TG_OP = 'INSERT' THEN NEW.created_at := NEW.updated_at; ELSE NEW.created_at := OLD.created_at; END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_country_rules" BEFORE INSERT OR UPDATE ON "plat_country" FOR EACH ROW EXECUTE FUNCTION plat_country_rules();

-- Kept: a country is never deleted or truncated, by anyone.
CREATE FUNCTION plat_country_kept() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  RAISE EXCEPTION 'plat_country_kept: a country is never deleted (% refused)', TG_OP USING ERRCODE = 'insufficient_privilege';
END $fn$;
CREATE TRIGGER "plat_country_kept" BEFORE DELETE ON "plat_country" FOR EACH ROW EXECUTE FUNCTION plat_country_kept();
CREATE TRIGGER "plat_country_no_truncate" BEFORE TRUNCATE ON "plat_country" FOR EACH STATEMENT EXECUTE FUNCTION plat_country_kept();
REVOKE DELETE, TRUNCATE ON "plat_country" FROM xr_data;

-- Canada, open for sign-up as it has been since PF-5 (Question 1 of the PR), before the wall goes up.
INSERT INTO "plat_country" ("code", "name", "currency", "time_zone", "languages", "status", "activated_at", "activated_by") VALUES
  ('CA', 'Canada', 'CAD', 'America/Toronto', ARRAY['en', 'fr'], 'ACTIVE', CURRENT_TIMESTAMP, 'seed:sa1_country');

-- The wall (review I1), as PF-114's plat_banner: every session reads; only a session acting for no firm adds or changes.
ALTER TABLE "plat_country" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_country" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_country_read" ON "plat_country" FOR SELECT USING (true);
CREATE POLICY "plat_country_add_no_firm" ON "plat_country" FOR INSERT WITH CHECK (platform_session_firm() IS NULL);
CREATE POLICY "plat_country_change_no_firm" ON "plat_country" FOR UPDATE USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);

-- The two keys, in one DO statement (PF-8b F7's one shape, as PF-115's keys): a runner that is neither superuser nor
-- BYPASSRLS lifts FORCE on the walled table inside this statement and puts it back at its end.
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
    ('platform-owner', 'system/country:manage'),
    ('platform-owner', 'system/country:view'), ('platform-admin', 'system/country:view'),
    ('platform-support', 'system/country:view'), ('platform-billing-ops', 'system/country:view'),
    ('platform-content-publisher', 'system/country:view'), ('platform-auditor', 'system/country:view');
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
