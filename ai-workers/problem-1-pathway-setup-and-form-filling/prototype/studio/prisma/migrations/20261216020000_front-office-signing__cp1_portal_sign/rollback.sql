-- Rollback of 20261216020000_front-office-signing__cp1_portal_sign (CP1-PORTAL-SIGN): the index, the check, then the two columns.
DROP INDEX IF EXISTS "fo_signer_firm_id_portal_link_sha256_key";
ALTER TABLE "fo_signer" DROP CONSTRAINT IF EXISTS "fo_signer_portal_link_check";
ALTER TABLE "fo_signer" DROP COLUMN IF EXISTS "portal_link_issued_at", DROP COLUMN IF EXISTS "portal_link_sha256";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261216020000_front-office-signing__cp1_portal_sign';
