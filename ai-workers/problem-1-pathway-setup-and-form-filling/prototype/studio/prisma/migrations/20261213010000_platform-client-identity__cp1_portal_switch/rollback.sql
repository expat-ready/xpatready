-- CP1-PORTAL-SWITCH rollback (not a migration). In one transaction, after the code using this column is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261213010000_platform-client-identity__cp1_portal_switch/rollback.sql
-- Each case's own switch is lost; every case reads as off again (CP9-1's "no row reads as every switch off"). The firm's
-- stored default (platform_firm_setting key portal.portal_on_default) and its definition row stay: nothing reads them once
-- the code is rolled back, and a roll forward reads that default again for cases with no value (break F3).
ALTER TABLE "platform_client_case_visibility" DROP COLUMN "portal_on";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261213010000_platform-client-identity__cp1_portal_switch';
