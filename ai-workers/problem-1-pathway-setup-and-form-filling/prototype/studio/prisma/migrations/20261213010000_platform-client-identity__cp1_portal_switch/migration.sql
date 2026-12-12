-- CP1-PORTAL-SWITCH (R1.62, GJ10; CP-1-30, CP-1-35, AG15-D9; schema file prisma/schema/platform-client-identity.prisma,
-- the platform area's, built by the runtime lane): the file's portal switch. Additive: one new nullable column on CP9-1's
-- platform_client_case_visibility; nothing existing changes, no data statement runs.
--   * portal_on: null (and no row) = the case follows the firm's default (the setting portal.portal_on_default, changed
--     under agent/portal:configure-policy); true or false = staff set it on this case under agent/portal:configure-visibility.
--     Written only by api/src/platform/client-identity/portal-switch.ts. The row's wall, firm-first gate and case trigger
--     (CP9-1) already cover the new column.
-- Rollback: rollback.sql in this folder.
ALTER TABLE "platform_client_case_visibility" ADD COLUMN "portal_on" BOOLEAN;
