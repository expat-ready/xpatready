-- SALES-ROLE (founder P-1049, go 17 Dec 09:18 IST; SA-06 v3.20 SA6-D12: the platform may add starter roles, "e.g. add
-- 'Sales / Intake'"; the Owner role untouched): the seventh starter role's name. Its keys are the next migration's
-- (20261217100100_platform__sales_intake_keys): PostgreSQL refuses a new enum value in the transaction that adds it, so
-- the value and the rows that use it are two migrations. Additive: no row, column or other value changes.
-- Rollback: an enum value cannot be dropped; once the next migration is rolled back and no grant or invitation names
--   SALES_INTAKE, the value stays unused (as FO-3a's purposes, 20261116090000). Delete this folder's row from
--   _prisma_migrations to re-run it (ADD VALUE IF NOT EXISTS is harmless twice).
ALTER TYPE "PlatformRole" ADD VALUE IF NOT EXISTS 'SALES_INTAKE';
