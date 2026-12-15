-- STAGING-SAMPLE-DOMAIN rollback (not a migration). In one transaction, after the code using it is rolled back, and only
-- when `select count(*) from plat_setting_version where changed_by like 'system:%'` is 0 (versions are never deleted, so
-- a system: version written meanwhile makes this check fail: then keep the migration):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261215171500_shared__setting_version_system_who/rollback.sql
ALTER TABLE "plat_setting_version" DROP CONSTRAINT "plat_setting_version_facts_set",
  ADD CONSTRAINT "plat_setting_version_facts_set" CHECK (
  "key" ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$' AND char_length("key") <= 100
  AND "version" >= 1 AND ("revert_of" IS NULL OR ("revert_of" >= 1 AND "revert_of" < "version"))
  AND btrim("reason") <> '' AND char_length("reason") <= 500
  AND btrim("changed_by_name") <> '' AND char_length("changed_by_name") <= 200
  AND "changed_by" ~ '^(staff|seed):[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$');
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261215171500_shared__setting_version_system_who';
