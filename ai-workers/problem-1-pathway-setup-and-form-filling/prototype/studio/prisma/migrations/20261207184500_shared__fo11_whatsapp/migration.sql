-- FO-11 parts (b) and (c) (BACKLOG row FO-11; P-574 (4); AG-16-18; gate note design/tech-gate-whatsapp-2026-12-07.md): a
-- firm's own WhatsApp Business account and its synced templates, in their own area file
-- (prisma/schema/front-office-whatsapp.prisma, P-600).
--   * fo_whatsapp_account: one per firm (unique firm_id), one firm per number (unique phone_number_id: inbound routing); Meta's account and number ids, the number as Meta shows it, the
--     business token and two-step PIN as ONE SecretBoxPort sealed value (PF-24) admitted by a CHECK (sb1.v<n>.… or
--     fake1.v<n>.…, as fo_calendar_connection.token_credential), never plain; data_region "CA" or null; status;
--   * fo_whatsapp_template: one per account, name and language; dropped with its account (CASCADE);
--   * composite (firm_id, …) keys on the template's link, and PF-12's wall on both tables (forced policy, the firm gate first);
--   * platform_sealed_store_counts (PF-8s part 3) gains the new store's branch, by CREATE OR REPLACE inside PF-8b F4's pair.
-- No row is written here. Rollback: rollback.sql beside this file.
-- CreateEnum
CREATE TYPE "FoWhatsAppStatus" AS ENUM ('CONNECTED', 'FAILED');

-- CreateTable
CREATE TABLE "fo_whatsapp_account" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "waba_id" TEXT NOT NULL,
    "phone_number_id" TEXT NOT NULL,
    "display_phone" TEXT NOT NULL,
    "verified_name" TEXT,
    "credential" TEXT NOT NULL,
    "data_region" TEXT,
    "status" "FoWhatsAppStatus" NOT NULL DEFAULT 'CONNECTED',
    "connected_by" UUID NOT NULL,
    "connected_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "templates_synced_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_whatsapp_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fo_whatsapp_template" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "body_params" INTEGER NOT NULL,
    "named_params" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "body" TEXT,
    "synced_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "fo_whatsapp_template_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fo_whatsapp_account_firm_id_key" ON "fo_whatsapp_account"("firm_id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_whatsapp_account_phone_number_id_key" ON "fo_whatsapp_account"("phone_number_id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_whatsapp_account_firm_id_id_key" ON "fo_whatsapp_account"("firm_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_whatsapp_template_firm_id_account_id_name_language_key" ON "fo_whatsapp_template"("firm_id", "account_id", "name", "language");

-- AddForeignKey
ALTER TABLE "fo_whatsapp_account" ADD CONSTRAINT "fo_whatsapp_account_firm_id_fkey" FOREIGN KEY ("firm_id") REFERENCES "platform_firm"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_whatsapp_template" ADD CONSTRAINT "fo_whatsapp_template_firm_id_account_id_fkey" FOREIGN KEY ("firm_id", "account_id") REFERENCES "fo_whatsapp_account"("firm_id", "id") ON DELETE CASCADE ON UPDATE RESTRICT;



-- The rules Prisma cannot say. Meta's ids: digits, 5-32. One-line texts: 1-200 characters, no control character.
ALTER TABLE "fo_whatsapp_account"
  -- AG-16-18: a SecretBoxPort sealed value (ports/secret-box.ts SealedSecret), never a raw token: the real box's exact
  -- form, sb1.v<n>.<iv 12 bytes>.<tag 16 bytes>.<ciphertext> in base64url (secret-box/aes-gcm.ts), or the test box's
  -- fake1.v<n>.<one part> (fakeSecretBox, tests only; PF-8s's report refuses fake1 in production).
  ADD CONSTRAINT "fo_whatsapp_account_credential_check" CHECK (("credential" ~ '^sb1\.v[1-9][0-9]{0,5}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$' OR "credential" ~ '^fake1\.v[1-9][0-9]{0,5}\.[A-Za-z0-9_-]+$') AND length("credential") <= 48000),
  ADD CONSTRAINT "fo_whatsapp_account_ids_check" CHECK ("waba_id" ~ '^[0-9]{5,32}$' AND "phone_number_id" ~ '^[0-9]{5,32}$'),
  ADD CONSTRAINT "fo_whatsapp_account_texts_check" CHECK (char_length("display_phone") BETWEEN 1 AND 200 AND "display_phone" !~ '[[:cntrl:]]'
    AND ("verified_name" IS NULL OR (char_length("verified_name") BETWEEN 1 AND 200 AND "verified_name" !~ '[[:cntrl:]]'))),
  -- Lead 47, 7 Dec (answer 2; R1.1): Canada local storage, or null where Meta does not offer it.
  ADD CONSTRAINT "fo_whatsapp_account_region_check" CHECK ("data_region" IS NULL OR "data_region" = 'CA');
ALTER TABLE "fo_whatsapp_template"
  ADD CONSTRAINT "fo_whatsapp_template_shape_check" CHECK ("name" ~ '^[a-z0-9_]+$' AND char_length("name") <= 512 AND "language" ~ '^[a-z]{2,3}(_[A-Za-z]{2,4})?$'
    AND "status" IN ('APPROVED', 'PENDING', 'REJECTED', 'PAUSED', 'DISABLED', 'IN_APPEAL', 'OTHER')
    AND "category" IN ('MARKETING', 'UTILITY', 'AUTHENTICATION', 'OTHER')
    AND "body_params" BETWEEN 0 AND 100 AND ("body" IS NULL OR char_length("body") <= 4096)
    AND "named_params" IS NOT NULL AND coalesce(array_ndims("named_params"), 1) = 1 AND cardinality("named_params") <= 100
    AND array_to_string("named_params", ',') ~ '^([a-z_][a-z0-9_]*(,[a-z_][a-z0-9_]*)*)?$');

-- PF-12's wall (forced policy on the session's firm, the firm gate first; tests/check_pf12_walls.ts).
ALTER TABLE "fo_whatsapp_account" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "fo_whatsapp_account" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "fo_whatsapp_account" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
ALTER TABLE "fo_whatsapp_template" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "fo_whatsapp_template" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "fo_whatsapp_template" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- PF-8s part 3: the sealed-store count gains fo_whatsapp_account.credential (registered in secret-box/stores.ts STORES).
CREATE OR REPLACE FUNCTION platform_sealed_store_counts(store text) RETURNS TABLE (kind text, n integer, other_ids text[])
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$
#variable_conflict use_column
BEGIN
  IF store = 'msg_mailbox.credential' THEN
    RETURN QUERY
      SELECT x.k, count(*)::integer, CASE WHEN x.k = 'other' THEN (array_agg(x.id ORDER BY x.id))[1:20] END
      FROM (SELECT CASE WHEN m.credential IS NULL OR m.credential = '' THEN 'empty'
                        WHEN m.credential ~ '^sb1\.v([1-9][0-9]{0,5})\.' THEN 'sb1:' || substring(m.credential from '^sb1\.v([1-9][0-9]{0,5})\.')
                        WHEN m.credential ~ '^fake1\.v[1-9][0-9]{0,5}\.' THEN 'fake1' ELSE 'other' END AS k,
                   m.id::text AS id
            FROM msg_mailbox m) x
      GROUP BY x.k;
  ELSIF store = 'fo_calendar_connection.token_credential' THEN
    -- FO-3s1 (main, 20261205060400_shared__fo3s1_calendar): the calendar token store, registered in STORES
    RETURN QUERY
      SELECT x.k, count(*)::integer, CASE WHEN x.k = 'other' THEN (array_agg(x.id ORDER BY x.id))[1:20] END
      FROM (SELECT CASE WHEN m.token_credential IS NULL OR m.token_credential = '' THEN 'empty'
                        WHEN m.token_credential ~ '^sb1\.v([1-9][0-9]{0,5})\.' THEN 'sb1:' || substring(m.token_credential from '^sb1\.v([1-9][0-9]{0,5})\.')
                        WHEN m.token_credential ~ '^fake1\.v[1-9][0-9]{0,5}\.' THEN 'fake1' ELSE 'other' END AS k,
                   m.id::text AS id
            FROM fo_calendar_connection m) x
      GROUP BY x.k;
  ELSIF store = 'fo_whatsapp_account.credential' THEN
    -- FO-11 (this migration): the firm's WhatsApp token store, registered in STORES
    RETURN QUERY
      SELECT x.k, count(*)::integer, CASE WHEN x.k = 'other' THEN (array_agg(x.id ORDER BY x.id))[1:20] END
      FROM (SELECT CASE WHEN m.credential IS NULL OR m.credential = '' THEN 'empty'
                        WHEN m.credential ~ '^sb1\.v([1-9][0-9]{0,5})\.' THEN 'sb1:' || substring(m.credential from '^sb1\.v([1-9][0-9]{0,5})\.')
                        WHEN m.credential ~ '^fake1\.v[1-9][0-9]{0,5}\.' THEN 'fake1' ELSE 'other' END AS k,
                   m.id::text AS id
            FROM fo_whatsapp_account m) x
      GROUP BY x.k;
  ELSE
    RAISE EXCEPTION 'platform_sealed_store_counts: % is not a registered sealed store', store USING ERRCODE = 'invalid_parameter_value';
  END IF;
END
$fn$;
-- PF-8b F4 (main): xr_wall_reader may own a new function only inside this pair (check_pf8b_f4_migrations).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION platform_sealed_store_counts(text) OWNER TO xr_wall_reader;
-- Review round 2, Important 1: one firm per number, asked BEFORE anything is written at Meta (PF-12 hides other firms'
-- rows). Yes or no only, never which firm (as platform_staff_email_taken); the unique index stays the backstop.
CREATE FUNCTION fo_whatsapp_number_taken(phone text, firm uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$ SELECT EXISTS (SELECT 1 FROM fo_whatsapp_account a WHERE a.phone_number_id = $1 AND a.firm_id <> $2) $fn$;
ALTER FUNCTION fo_whatsapp_number_taken(text, uuid) OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
REVOKE ALL ON FUNCTION platform_sealed_store_counts(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION fo_whatsapp_number_taken(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fo_whatsapp_number_taken(text, uuid) TO xr_app, xr_staff_bypass;
