-- FO-3s1 (BACKLOG row FO-3s1; R1.43 two-way calendar sync; AG-4-40, AG-4-41, AG-4-42, AG-4-43, AG-4-56, AG-16-16,
-- AG-16-18, AG04-D12): calendar connections and the events written to them, in their own area file
-- (prisma/schema/front-office-calendar.prisma, P-600).
--   * fo_calendar_connection: one per person (unique firm_id, staff_id), the provider's tokens as ONE SecretBoxPort sealed
--     value (PF-24) admitted by a CHECK (sb1.v<n>.… or fake1.v<n>.…, as msg_mailbox.credential), never plain; granted
--     scopes, the ticked busy calendars, the booking calendar, status, health times;
--   * fo_calendar_event: one per booking and host (unique firm_id, booking_id, host_staff_id); the provider's event id
--     once WRITTEN, never two bookings' (unique connection_id, external_event_id), the SEQUENCE last written,
--     attempts. Its (firm_id, connection_id, host_staff_id) key points at the host's own connection, so an event is never written to another person's calendar or another firm's;
--   * composite (firm_id, …) keys on every link, and PF-12's wall on both tables (forced policy, the firm gate first).
-- No row is written here. Rollback: rollback.sql beside this file.
-- CreateEnum
CREATE TYPE "FoCalendarProvider" AS ENUM ('GOOGLE', 'MICROSOFT');


-- CreateEnum
CREATE TYPE "FoCalendarStatus" AS ENUM ('CONNECTED', 'DEGRADED', 'FAILED');

-- CreateEnum
CREATE TYPE "FoCalendarEventState" AS ENUM ('PENDING', 'WRITTEN', 'FAILED');

-- CreateTable
CREATE TABLE "fo_calendar_connection" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "provider" "FoCalendarProvider" NOT NULL,
    "token_credential" TEXT NOT NULL,
    "granted_scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "busy_calendar_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "booking_calendar_id" TEXT,
    "status" "FoCalendarStatus" NOT NULL DEFAULT 'CONNECTED',
    "last_checked_at" TIMESTAMPTZ,
    "broken_notified_at" TIMESTAMPTZ,
    "connected_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_calendar_connection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fo_calendar_event" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "host_staff_id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,
    "external_event_id" TEXT,
    "sequence" INTEGER NOT NULL DEFAULT 0,
    "state" "FoCalendarEventState" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fo_calendar_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fo_calendar_connection_firm_id_staff_id_key" ON "fo_calendar_connection"("firm_id", "staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_calendar_connection_firm_id_id_staff_id_key" ON "fo_calendar_connection"("firm_id", "id", "staff_id");

-- CreateIndex
CREATE INDEX "fo_calendar_event_firm_id_connection_id_idx" ON "fo_calendar_event"("firm_id", "connection_id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_calendar_event_firm_id_booking_id_host_staff_id_key" ON "fo_calendar_event"("firm_id", "booking_id", "host_staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "fo_calendar_event_connection_id_external_event_id_key" ON "fo_calendar_event"("connection_id", "external_event_id");

-- AddForeignKey
ALTER TABLE "fo_calendar_connection" ADD CONSTRAINT "fo_calendar_connection_firm_id_staff_id_fkey" FOREIGN KEY ("firm_id", "staff_id") REFERENCES "platform_staff"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_calendar_event" ADD CONSTRAINT "fo_calendar_event_firm_id_booking_id_fkey" FOREIGN KEY ("firm_id", "booking_id") REFERENCES "fo_booking"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_calendar_event" ADD CONSTRAINT "fo_calendar_event_firm_id_host_staff_id_fkey" FOREIGN KEY ("firm_id", "host_staff_id") REFERENCES "platform_staff"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fo_calendar_event" ADD CONSTRAINT "fo_calendar_event_firm_id_connection_id_host_staff_id_fkey" FOREIGN KEY ("firm_id", "connection_id", "host_staff_id") REFERENCES "fo_calendar_connection"("firm_id", "id", "staff_id") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- The rules Prisma cannot say. Ids and scopes a provider gives: printable ASCII, no white space, 1-1,024 characters;
-- lists of at most 100, never NULL, no NULL or repeated item. Byte ranges, so the collation cannot widen them.
CREATE FUNCTION fo_booking_calendar_id_ok(v text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT v IS NOT NULL AND octet_length(v) BETWEEN 1 AND 1024 AND v ~ '^[!-~]+$' COLLATE "C"
$$;
CREATE FUNCTION fo_booking_calendar_ids_ok(vs text[]) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $$
  SELECT vs IS NOT NULL AND coalesce(array_ndims(vs), 1) = 1 AND cardinality(vs) <= 100
    AND (SELECT bool_and(public.fo_booking_calendar_id_ok(x)) AND count(DISTINCT x) = count(*) FROM unnest(vs) AS u(x)) IS NOT FALSE
$$;
ALTER TABLE "fo_calendar_connection"
  -- AG-16-18: a SecretBoxPort sealed value (ports/secret-box.ts SealedSecret), never a raw token: the real box's exact
  -- form, sb1.v<n>.<iv 12 bytes>.<tag 16 bytes>.<ciphertext> in base64url (secret-box/aes-gcm.ts), or the test box's
  -- fake1.v<n>.<one part> (fakeSecretBox, tests only; PF-8s's report refuses fake1 in production).
  ADD CONSTRAINT "fo_calendar_connection_token_check" CHECK (("token_credential" ~ '^sb1\.v[1-9][0-9]{0,5}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$' OR "token_credential" ~ '^fake1\.v[1-9][0-9]{0,5}\.[A-Za-z0-9_-]+$') AND length("token_credential") <= 48000),
  ADD CONSTRAINT "fo_calendar_connection_lists_check" CHECK (fo_booking_calendar_ids_ok("granted_scopes") AND fo_booking_calendar_ids_ok("busy_calendar_ids")),
  ADD CONSTRAINT "fo_calendar_connection_booking_calendar_check" CHECK ("booking_calendar_id" IS NULL OR fo_booking_calendar_id_ok("booking_calendar_id"));
ALTER TABLE "fo_calendar_event"
  ADD CONSTRAINT "fo_calendar_event_external_id_check" CHECK ("external_event_id" IS NULL OR fo_booking_calendar_id_ok("external_event_id")),
  -- WRITTEN means the provider gave its id.
  ADD CONSTRAINT "fo_calendar_event_written_check" CHECK ("state" <> 'WRITTEN' OR "external_event_id" IS NOT NULL),
  ADD CONSTRAINT "fo_calendar_event_counts_check" CHECK ("sequence" >= 0 AND "attempts" BETWEEN 0 AND 1000);

-- PF-12's wall (forced policy on the session's firm, the firm gate first; tests/check_pf12_walls.ts).
ALTER TABLE "fo_calendar_connection" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "fo_calendar_connection" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "fo_calendar_connection" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
ALTER TABLE "fo_calendar_event" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "fo_calendar_event" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "fo_calendar_event" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
