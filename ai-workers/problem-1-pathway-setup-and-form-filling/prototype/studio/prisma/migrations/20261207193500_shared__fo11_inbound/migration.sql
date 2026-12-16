-- FO-11 part (d) (BACKLOG row FO-11; P-574 (4); L-11i; schema file prisma/schema/front-office-whatsapp.prisma, owner front
-- office): the WhatsApp messages people send to a firm's own WhatsApp Business number. Additive: one table, its indexes,
-- one check, two fo_wa_ functions, their triggers and PF-12's wall. No existing table, row or function is changed.
--   * One row per Meta message id in a firm (unique firm_id, wamid): a redelivered webhook lands once.
--   * person_id is null (no one, or more than one person, has the number: never a guess) or an fo_person of the row's own
--     firm that is not merged away, checked by a trigger (not a foreign key: fo_person is another area's table, and an
--     SQL-only key would be dropped by `prisma migrate diff`); created_at is the database's.
--   * Insert-only (a trigger refuses update, delete and truncate; the app's data role loses those grants), with the one
--     narrow exception every front-office message table has: the person's claimed erasure turns body into 'Erased.'
--     (fo_compliance_erasure_names asks the claim, its time and the firm); from_e164 stays, as msg_outbox keeps the address
--     a message went to. An unmatched row (no person) is opened the same way by the claimed erasure of a person of the
--     firm who has that number now (breaker M1 on d93f32f4): the eraser clears it before it clears the person's phone.
--   * PF-12's wall: a forced policy naming the session's firm and the firm-first gate; trigger functions run as
--     xr_wall_reader (tests/check_pf12_walls.ts).
-- New, empty table: no data statement runs. Rollback: rollback.sql in this folder.

-- CreateTable
CREATE TABLE "fo_wa_message" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "person_id" UUID,
    "wamid" TEXT NOT NULL,
    "phone_number_id" TEXT NOT NULL,
    "from_e164" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "body" TEXT,
    "sent_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_wa_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fo_wa_message_firm_id_person_id_sent_at_idx" ON "fo_wa_message"("firm_id", "person_id", "sent_at" DESC);

-- CreateIndex
CREATE INDEX "fo_wa_message_firm_id_from_e164_idx" ON "fo_wa_message"("firm_id", "from_e164");

-- CreateIndex
CREATE UNIQUE INDEX "fo_wa_message_firm_id_wamid_key" ON "fo_wa_message"("firm_id", "wamid");

-- Rules Prisma cannot say. Meta's ids are printable ASCII without spaces; a received text is kept up to 65536 characters
-- (a bound, not Meta's send limit: a person's message is never refused for its length, breaker M2 on d93f32f4).
ALTER TABLE "fo_wa_message" ADD CONSTRAINT "fo_wa_message_shape" CHECK (
  "wamid" ~ '^[\x21-\x7e]{1,200}$' AND "phone_number_id" ~ '^[0-9]{1,30}$' AND "from_e164" ~ '^\+[1-9][0-9]{6,14}$'
  AND "kind" ~ '^[a-z_]{1,30}$' AND ("body" IS NULL OR char_length("body") BETWEEN 1 AND 65536));

-- The person, when named, is the firm's own fo_person, not merged away; the time is the database's. Only for the real
-- table, in the session's own firm.
CREATE FUNCTION fo_whatsapp_message_ok() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_RELID <> 'public.fo_wa_message'::regclass THEN
    RAISE EXCEPTION 'fo_whatsapp_message_ok: fo_wa_message''s own trigger only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF platform_session_firm() IS NOT NULL AND NEW."firm_id" IS DISTINCT FROM platform_session_firm() THEN
    RAISE EXCEPTION 'fo_whatsapp_message_ok: only the session''s own firm' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW."person_id" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "fo_person" p WHERE p."firm_id" = NEW."firm_id" AND p."id" = NEW."person_id" AND p."merged_into_id" IS NULL FOR KEY SHARE) THEN
    RAISE EXCEPTION 'fo_wa_message: the person is not one of the firm''s people' USING ERRCODE = 'foreign_key_violation';
  END IF;
  NEW."created_at" := clock_timestamp();
  RETURN NEW;
END $fn$;
CREATE TRIGGER "fo_wa_message_person" BEFORE INSERT ON "fo_wa_message" FOR EACH ROW EXECUTE FUNCTION fo_whatsapp_message_ok();

-- Insert-only, but for the claimed erasure's one change: body becomes 'Erased.', nothing else (a matched row: its person's
-- claim; an unmatched row: the claim of a person of the firm with that number).
CREATE FUNCTION fo_whatsapp_message_kept() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW."body" = 'Erased.' AND (
         (OLD."person_id" IS NOT NULL AND fo_compliance_erasure_names(OLD."firm_id", OLD."person_id"))
         OR (OLD."person_id" IS NULL AND EXISTS (SELECT 1 FROM "fo_person" p WHERE p."firm_id" = OLD."firm_id" AND p."phone_e164" = OLD."from_e164"
                                                  AND fo_compliance_erasure_names(OLD."firm_id", p."id"))))
       AND (NEW."id", NEW."firm_id", NEW."person_id", NEW."wamid", NEW."phone_number_id", NEW."from_e164", NEW."kind", NEW."sent_at", NEW."created_at")
           IS NOT DISTINCT FROM (OLD."id", OLD."firm_id", OLD."person_id", OLD."wamid", OLD."phone_number_id", OLD."from_e164", OLD."kind", OLD."sent_at", OLD."created_at") THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'fo_wa_message: written once, never changed or removed (% refused)', TG_OP USING ERRCODE = 'insufficient_privilege';
END $fn$;
CREATE TRIGGER "fo_wa_message_kept" BEFORE UPDATE OR DELETE ON "fo_wa_message" FOR EACH ROW EXECUTE FUNCTION fo_whatsapp_message_kept();
CREATE TRIGGER "fo_wa_message_no_truncate" BEFORE TRUNCATE ON "fo_wa_message" FOR EACH STATEMENT EXECUTE FUNCTION fo_whatsapp_message_kept();
REVOKE UPDATE, DELETE, TRUNCATE ON "fo_wa_message" FROM xr_data;
GRANT UPDATE ("body") ON "fo_wa_message" TO xr_data;   -- the erasure exception's one column; the trigger above refuses every other update

-- PF-12's wall (forced policy naming the session's firm; the firm-first gate before the area's own triggers).
ALTER TABLE "fo_wa_message" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "fo_wa_message" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "fo_wa_message" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- The trigger functions run as xr_wall_reader (BYPASSRLS, owns no table), search_path pinned with pg_temp last.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['fo_whatsapp_message_ok()', 'fo_whatsapp_message_kept()'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
  END LOOP;
END
$readers$;
-- Lead 56 (Q1 on #5715): the webhook finds a WhatsApp number's firm in L-11a's fo_whatsapp_account (phone_number_id is
-- unique across firms): a narrow definer lookup, the firm id only, null when no firm has connected the number (PF-12b's
-- door pattern: owned by xr_wall_reader, search_path pinned, EXECUTE for xr_app and the bypass role only, as fo_whatsapp_number_taken).
CREATE FUNCTION fo_whatsapp_number_firm(phone text) RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$ SELECT a.firm_id FROM fo_whatsapp_account a WHERE a.phone_number_id = $1 $fn$;
ALTER FUNCTION fo_whatsapp_number_firm(text) OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
REVOKE ALL ON FUNCTION fo_whatsapp_number_firm(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fo_whatsapp_number_firm(text) TO xr_app, xr_staff_bypass;
