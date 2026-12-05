-- PF-4pa part 1 (R1.62, map row 62; AG-15-3; schema file prisma/schema/platform-client-identity.prisma, owner Lead B
-- (platform), built by the runtime lane): the local adapter's client passwords. Additive: one new, empty table; nothing
-- existing changes, no data statement runs.
--   * platform_client_credential: one row per client account (firm_id, account_id) → platform_client_account; a scrypt
--     hash, its salt and its parameters (base64 / text), never the password. Written only by ClientCredentialPort's local
--     adapter (api/src/platform/client-identity/credential.ts); in the cloud the client pool keeps the password.
--   * PF-12's wall (forced policy naming the session's firm; the firm-first gate), as the area's other two tables.
-- Rollback: rollback.sql in this folder.
CREATE TABLE "platform_client_credential" (
    "account_id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "hash" TEXT NOT NULL,
    "salt" TEXT NOT NULL,
    "params" TEXT NOT NULL,
    "set_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_client_credential_pkey" PRIMARY KEY ("account_id"),
    -- base64 only, and the settings in one known form: a password can never be stored here by mistake as text.
    CONSTRAINT "platform_client_credential_hash_ok" CHECK ("hash" ~ '^[A-Za-z0-9+/]{43,}={0,2}$' AND "salt" ~ '^[A-Za-z0-9+/]{22}={0,2}$' AND "params" ~ '^scrypt:N=[0-9]+,r=[0-9]+,p=[0-9]+,len=[0-9]+$')
);
CREATE UNIQUE INDEX "platform_client_credential_firm_id_account_id_key" ON "platform_client_credential"("firm_id", "account_id");
ALTER TABLE "platform_client_credential" ADD CONSTRAINT "platform_client_credential_firm_id_account_id_fkey" FOREIGN KEY ("firm_id", "account_id") REFERENCES "platform_client_account"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
-- PF-12's wall (forced policy naming the session's firm; the firm-first gate).
ALTER TABLE "platform_client_credential" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_client_credential" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_client_credential" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
