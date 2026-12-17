-- CP1-PORTAL-SIGN (R1.62, R1.55; CP-1-53, CP1-D4, AG05-D1): a signed-in client's own fresh link to sign the same request
-- and version from their portal, while the emailed link keeps working. Additive: two nullable columns on fo_signer
-- (FO-6's own table), one check and one unique index. No existing column, row, function or trigger changes.
--   * portal_link_sha256: the sha256 (64 lower-case hex, part 1's fo_signing_sha_ok) of the link the portal last issued
--     to this signer's own client; the token itself is never stored. A new issue replaces it (one portal link per signer).
--   * portal_link_issued_at: when it was issued. Both or neither.
--   * Unique per firm, as link_token_sha256 is, so a door lookup by either hash finds at most one signer.
-- Part 1's fo_signing_signer_write freezes "who signs and the link" (link_token_sha256) but not these columns, and already
-- refuses any change to a signer who signed or declined or whose request is final: a portal link is issued only while
-- the signer can still sign. The client's own link opens the same door (front-office/signing/door.ts) by either hash.
-- Rollback: rollback.sql.
ALTER TABLE "fo_signer" ADD COLUMN "portal_link_sha256" TEXT, ADD COLUMN "portal_link_issued_at" TIMESTAMPTZ;
ALTER TABLE "fo_signer" ADD CONSTRAINT "fo_signer_portal_link_check" CHECK (
  ("portal_link_sha256" IS NULL) = ("portal_link_issued_at" IS NULL)
  AND ("portal_link_sha256" IS NULL OR fo_signing_sha_ok("portal_link_sha256"))
  AND ("portal_link_issued_at" IS NULL OR isfinite("portal_link_issued_at")));
CREATE UNIQUE INDEX "fo_signer_firm_id_portal_link_sha256_key" ON "fo_signer"("firm_id", "portal_link_sha256");
