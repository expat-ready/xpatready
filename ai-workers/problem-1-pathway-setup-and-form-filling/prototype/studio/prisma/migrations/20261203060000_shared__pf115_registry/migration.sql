-- PF-115 part 1 (map row 115, R1.115; SA-12-17, SA-12-19, SA-12-27, SA-12-28, SA-7-10): ExpatReady's platform settings
-- registry for the security settings. Additive: one new table (plat_setting_version), its rule triggers and one policy,
-- the two go-live versions and two system/* keys in PF-4s's plat_system_role_permission. No existing table, function or
-- row changes.
--
-- A setting is a key; each change is a new version (key, version, value, who, when, reason); the newest version is the
-- value; versions are numbered 1, 2, 3 … per key and never changed or deleted (SA-12-17). Global only: no firm_id, and the
-- table is closed to every session that acts for a firm (FORCE row-level security, one policy platform_session_firm() IS
-- NULL, as PF-4s's tables): a firm's request reads and writes nothing here. The app's roles (xr_data) only read and insert.
--
-- Go-live versions (SA-12-28), seeded before the walls go up:
--   staff.approved_email_domains  ["expatready.com"]  Sample until the founder names the company's own domains.
--   staff.auto_logout             idle 60, absolute 720 minutes, ENFORCED (PF-116's policy; limits Sample, as PF-116).
-- Keys (SA-12-27: "Any other staff role can at most view them"; Sample until SA-07 Appendix A names them):
--   system/platform-config:manage   the Platform Owner only;
--   system/platform-config:view     every staff role (the six of SA7-D8).
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).
CREATE TABLE "plat_setting_version" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "value" JSONB NOT NULL,
    "changed_by" TEXT NOT NULL,
    "changed_by_name" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "revert_of" INTEGER,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "plat_setting_version_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "plat_setting_version_key_version_key" ON "plat_setting_version"("key", "version");
ALTER TABLE "plat_setting_version" ADD CONSTRAINT "plat_setting_version_facts_set" CHECK (
  "key" ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$' AND char_length("key") <= 100
  AND "version" >= 1 AND ("revert_of" IS NULL OR ("revert_of" >= 1 AND "revert_of" < "version"))
  AND btrim("reason") <> '' AND char_length("reason") <= 500
  AND btrim("changed_by_name") <> '' AND char_length("changed_by_name") <= 200
  AND "changed_by" ~ '^(staff|seed):[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$');
-- The registry's keys and each one's outer shape (breaker m4): the service's zod schema checks the whole value; the database
-- refuses only an unknown key or a value of the wrong kind (not a list, an empty list, an object missing a field). A write
-- that skips the service can still store a value the schema refuses: get() then throws for that key (never a silent
-- default) and the list shows it valid: false (breaker R2-m1).
ALTER TABLE "plat_setting_version" ADD CONSTRAINT "plat_setting_version_known_key" CHECK (
  ("key" = 'staff.approved_email_domains' AND jsonb_typeof("value") = 'array' AND jsonb_array_length("value") >= 1)
  OR ("key" = 'staff.auto_logout' AND jsonb_typeof("value") = 'object' AND "value" ?& ARRAY['idleMinutes', 'absoluteMinutes', 'mode']));

-- Write-once: a version is never changed, deleted or truncated, by anyone (SA-12-17).
CREATE FUNCTION plat_setting_version_kept() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  RAISE EXCEPTION 'plat_setting_version_kept: a platform setting''s version is never changed or deleted (% refused)', TG_OP USING ERRCODE = 'insufficient_privilege';
END $fn$;
CREATE TRIGGER "plat_setting_version_kept" BEFORE UPDATE OR DELETE ON "plat_setting_version" FOR EACH ROW EXECUTE FUNCTION plat_setting_version_kept();
CREATE TRIGGER "plat_setting_version_no_truncate" BEFORE TRUNCATE ON "plat_setting_version" FOR EACH STATEMENT EXECUTE FUNCTION plat_setting_version_kept();

-- Versions follow each other: a new version of a key is exactly one more than its newest (1 for a new key), so no
-- number is skipped or taken twice (two concurrent writers: the unique index refuses the second).
CREATE FUNCTION plat_setting_version_next() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE newest integer;
BEGIN
  SELECT max(v.version) INTO newest FROM plat_setting_version v WHERE v.key = NEW.key;
  IF NEW.version <> coalesce(newest, 0) + 1 THEN
    RAISE EXCEPTION 'plat_setting_version_next: version % of % is not the next one (newest is %)', NEW.version, NEW.key, coalesce(newest, 0) USING ERRCODE = 'check_violation';
  END IF;
  -- The database's own time, and only the go-live version is a seed's (breaker m4).
  NEW.at := clock_timestamp();
  IF NEW.changed_by LIKE 'seed:%' AND NEW.version <> 1 THEN
    RAISE EXCEPTION 'plat_setting_version_next: only a go-live version (1) is written by a seed' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.revert_of IS NOT NULL AND NOT EXISTS (SELECT 1 FROM plat_setting_version v WHERE v.key = NEW.key AND v.version = NEW.revert_of) THEN
    RAISE EXCEPTION 'plat_setting_version_next: % has no version % to revert to', NEW.key, NEW.revert_of USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_setting_version_next" BEFORE INSERT ON "plat_setting_version" FOR EACH ROW EXECUTE FUNCTION plat_setting_version_next();

-- The go-live versions (SA-12-28), before the walls go up.
INSERT INTO "plat_setting_version" ("id", "key", "version", "value", "changed_by", "changed_by_name", "reason") VALUES
  (gen_random_uuid(), 'staff.approved_email_domains', 1, '["expatready.com"]', 'seed:pf115', 'ExpatReady (go-live value)',
   'Go-live value (SA-12-28). Sample: the company''s own domains are not named yet.'),
  (gen_random_uuid(), 'staff.auto_logout', 1, '{"idleMinutes": 60, "absoluteMinutes": 720, "mode": "ENFORCED"}', 'seed:pf115', 'ExpatReady (go-live value)',
   'Go-live value (SA-12-28): 60 minutes idle, 12 hours absolute, enforced.');

-- The app's roles read and add versions, never change or remove one.
REVOKE UPDATE, DELETE, TRUNCATE ON "plat_setting_version" FROM xr_data;
-- Closed to every session that acts for a firm (SA-12-17: global only; no firm route or key reaches the registry).
ALTER TABLE "plat_setting_version" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_setting_version" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_setting_no_firm" ON "plat_setting_version" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);

-- The two keys, in one DO statement (PF-8b F7's one shape, as PF-17's support keys): a runner that is neither superuser
-- nor BYPASSRLS lifts FORCE on the walled table inside this statement and puts it back at its end.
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
    ('platform-owner', 'system/platform-config:manage'),
    ('platform-owner', 'system/platform-config:view'), ('platform-admin', 'system/platform-config:view'),
    ('platform-support', 'system/platform-config:view'), ('platform-billing-ops', 'system/platform-config:view'),
    ('platform-content-publisher', 'system/platform-config:view'), ('platform-auditor', 'system/platform-config:view');
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
