-- STAGING-SAMPLE-DOMAIN (Lead 4, 15 Dec): the platform settings registry (PF-115, plat_setting_version) also takes a
-- `system:<task>` word in its "who" column, as the other platform tables already do (pf21b legal holds and data requests,
-- pf21d switches, pf113 maintenance, pf25 web address). First user: tools/staging-content-staff.ts, which on staging only
-- (PLATFORM_ENVIRONMENT=test) appends the Sample staff domain as a new version signed system:staging-content-staff,
-- because staging's console has no staff sign-in and so no Platform Owner can add it.
-- The one check plat_setting_version_facts_set is replaced with one whose "who" pattern adds `system` to its list of word
-- kinds; every other part of it is word for word as 20261203083300_shared__pf115_registry made it, and every stored value
-- already passes it. Nothing else changes: the write-once triggers (plat_setting_version_kept: no UPDATE, DELETE or
-- TRUNCATE), the version order and "only version 1 is a seed's" (plat_setting_version_next), the known keys, the row
-- policy and the grants stay exactly as they are. No row changes.
-- Rollback: rollback.sql beside this file (only once no version holds a system: word).
ALTER TABLE "plat_setting_version" DROP CONSTRAINT "plat_setting_version_facts_set",
  ADD CONSTRAINT "plat_setting_version_facts_set" CHECK (
  "key" ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$' AND char_length("key") <= 100
  AND "version" >= 1 AND ("revert_of" IS NULL OR ("revert_of" >= 1 AND "revert_of" < "version"))
  AND btrim("reason") <> '' AND char_length("reason") <= 500
  AND btrim("changed_by_name") <> '' AND char_length("changed_by_name") <= 200
  AND "changed_by" ~ '^(staff|seed|system):[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$');
