-- CP1-PASSWORD (GJ10; CR-644; schema file prisma/schema/platform-client-identity.prisma, owner Lead B (platform), built by
-- the runtime lane): a client's forgot-password links. Additive: one new, empty table; nothing existing changes, no data
-- statement runs.
--   * platform_client_password_reset: (firm_id, account_id) → platform_client_account; the token's SHA-256 only (64
--     lower-case hex), its expiry (30 minutes, Sample), used once; a use voids the account's other live links (a newer request leaves them live: emails can land out of order). Written only by
--     api/src/platform/client-identity/password.ts.
--   * PF-12's wall (forced policy naming the session's firm; the firm-first gate), as the area's other tables.
-- Rollback: rollback.sql in this folder.
CREATE TABLE "platform_client_password_reset" (
    "id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "voided_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_client_password_reset_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_client_password_reset_hash_ok" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "platform_client_password_reset_expiry_ok" CHECK ("expires_at" > "created_at")
);
CREATE UNIQUE INDEX "platform_client_password_reset_token_hash_key" ON "platform_client_password_reset"("token_hash");
CREATE INDEX "platform_client_password_reset_firm_id_account_id_idx" ON "platform_client_password_reset"("firm_id", "account_id");
ALTER TABLE "platform_client_password_reset" ADD CONSTRAINT "platform_client_password_reset_firm_id_account_id_fkey" FOREIGN KEY ("firm_id", "account_id") REFERENCES "platform_client_account"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
-- PF-12's wall (forced policy naming the session's firm; the firm-first gate).
ALTER TABLE "platform_client_password_reset" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_client_password_reset" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_client_password_reset" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
