-- PF-117 part 1 (map row 117, R1.117; SA-7-4, SA-7-5, SA-7-6, SA-7-15, SA-7-23): invites for ExpatReady's own staff,
-- the local stand-in's sign-in methods and each staff member's countries. Additive: three new tables, their checks, one
-- trigger function and the no-firm policy. No existing table, function or row changes.
--
-- plat_system_staff_invite: one row per link. Only the SHA-256 of the link's token is kept (64 lower-case hex
--   characters), never the token. At most one open invite per person (not used, voided or cancelled). Rows are kept
--   (the audit trail reads them); the app's roles may not delete one.
-- plat_system_staff_credential: the local stand-in's password (scrypt hash, salt, parameters) and when the second step was
--   set up. Never the password.
-- plat_system_staff_country: the countries a staff member works on (ISO 3166-1 alpha-2, upper case).
-- Each names a staff member of PF-4s (checked at insert by plat_system_staff_named, never a relation: platform-system.prisma
-- is not changed). Global only: no firm_id, and each table is closed to every session that acts for a firm (FORCE row-level
-- security, one policy platform_session_firm() IS NULL, as PF-4s's tables).
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using these tables is rolled back).
CREATE TABLE "plat_system_staff_invite" (
    "id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "sent_by" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "sent_at" TIMESTAMPTZ NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "password_set_at" TIMESTAMPTZ,
    "used_at" TIMESTAMPTZ,
    "voided_at" TIMESTAMPTZ,
    "cancelled_at" TIMESTAMPTZ,

    CONSTRAINT "plat_system_staff_invite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "plat_system_staff_invite_token_hash_key" ON "plat_system_staff_invite"("token_hash");
CREATE INDEX "plat_system_staff_invite_staff_id_sent_at_idx" ON "plat_system_staff_invite"("staff_id", "sent_at");

CREATE TABLE "plat_system_staff_credential" (
    "staff_id" UUID NOT NULL,
    "hash" TEXT NOT NULL,
    "salt" TEXT NOT NULL,
    "params" TEXT NOT NULL,
    "set_at" TIMESTAMPTZ NOT NULL,
    "second_step_set_at" TIMESTAMPTZ,

    CONSTRAINT "plat_system_staff_credential_pkey" PRIMARY KEY ("staff_id")
);

CREATE TABLE "plat_system_staff_country" (
    "staff_id" UUID NOT NULL,
    "country_code" TEXT NOT NULL,

    CONSTRAINT "plat_system_staff_country_pkey" PRIMARY KEY ("staff_id","country_code")
);

-- The database's own rules (Prisma cannot say them).
ALTER TABLE "plat_system_staff_invite" ADD CONSTRAINT "plat_system_staff_invite_facts" CHECK (
  "token_hash" ~ '^[0-9a-f]{64}$' AND "kind" IN ('INVITE', 'RESEND', 'REACTIVATE') AND "expires_at" > "sent_at"
  AND ("password_set_at" IS NULL OR "password_set_at" >= "sent_at") AND ("used_at" IS NULL OR "used_at" >= "sent_at")
  AND num_nonnulls("used_at", "voided_at", "cancelled_at") <= 1);
-- One open invite per person: a Resend voids the earlier one in the same transaction.
CREATE UNIQUE INDEX "plat_system_staff_invite_open_once" ON "plat_system_staff_invite"("staff_id") WHERE "used_at" IS NULL AND "voided_at" IS NULL AND "cancelled_at" IS NULL;
ALTER TABLE "plat_system_staff_credential" ADD CONSTRAINT "plat_system_staff_credential_facts" CHECK (
  btrim("hash") <> '' AND btrim("salt") <> '' AND "params" ~ '^scrypt:N=[0-9]+,r=[0-9]+,p=[0-9]+,len=[0-9]+$'
  AND ("second_step_set_at" IS NULL OR "second_step_set_at" >= "set_at"));
ALTER TABLE "plat_system_staff_country" ADD CONSTRAINT "plat_system_staff_country_code" CHECK ("country_code" ~ '^[A-Z]{2}$');

-- Each row names one of our own staff (PF-4s's plat_system_staff; staff are never deleted, so the name stays good).
CREATE FUNCTION plat_system_staff_named() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM plat_system_staff s WHERE s.id = NEW.staff_id) THEN
    RAISE EXCEPTION 'plat_system_staff_named: % names no ExpatReady staff member', TG_TABLE_NAME USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_system_staff_invite_named" BEFORE INSERT OR UPDATE OF "staff_id" ON "plat_system_staff_invite" FOR EACH ROW EXECUTE FUNCTION plat_system_staff_named();
CREATE TRIGGER "plat_system_staff_credential_named" BEFORE INSERT OR UPDATE OF "staff_id" ON "plat_system_staff_credential" FOR EACH ROW EXECUTE FUNCTION plat_system_staff_named();
CREATE TRIGGER "plat_system_staff_country_named" BEFORE INSERT OR UPDATE OF "staff_id" ON "plat_system_staff_country" FOR EACH ROW EXECUTE FUNCTION plat_system_staff_named();

-- An invite row is kept (what was sent, and when, stays readable): the app's roles never delete one.
REVOKE DELETE, TRUNCATE ON "plat_system_staff_invite" FROM xr_data;
-- Breaker m5: an invite's facts never change, and a moment once set (password set, used, voided, cancelled) is never
-- cleared or moved (the password's time only while the link is still open), so no session (the app's role included) brings a used or expired link back.
CREATE FUNCTION plat_system_staff_invite_kept() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NEW.id <> OLD.id OR NEW.staff_id <> OLD.staff_id OR NEW.token_hash <> OLD.token_hash OR NEW.sent_by <> OLD.sent_by OR NEW.kind <> OLD.kind
     OR NEW.sent_at <> OLD.sent_at OR NEW.expires_at <> OLD.expires_at
     -- Review r2 I1: while the link is open the password may be set again (its time moves on); it is never cleared, and
     -- never moves once the link is used, replaced or cancelled.
     OR (OLD.password_set_at IS NOT NULL AND NEW.password_set_at IS NULL)
     OR (OLD.password_set_at IS NOT NULL AND NEW.password_set_at IS DISTINCT FROM OLD.password_set_at
         AND (OLD.used_at IS NOT NULL OR OLD.voided_at IS NOT NULL OR OLD.cancelled_at IS NOT NULL))
     OR (OLD.used_at IS NOT NULL AND NEW.used_at IS DISTINCT FROM OLD.used_at)
     OR (OLD.voided_at IS NOT NULL AND NEW.voided_at IS DISTINCT FROM OLD.voided_at)
     OR (OLD.cancelled_at IS NOT NULL AND NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at) THEN
    RAISE EXCEPTION 'plat_system_staff_invite_kept: an invite''s facts and its set moments never change' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_system_staff_invite_kept" BEFORE UPDATE ON "plat_system_staff_invite" FOR EACH ROW EXECUTE FUNCTION plat_system_staff_invite_kept();

-- Closed to every session that acts for a firm (SA-7-1).
ALTER TABLE "plat_system_staff_invite" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_system_staff_invite" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_system_no_firm" ON "plat_system_staff_invite" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
ALTER TABLE "plat_system_staff_credential" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_system_staff_credential" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_system_no_firm" ON "plat_system_staff_credential" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
ALTER TABLE "plat_system_staff_country" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_system_staff_country" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_system_no_firm" ON "plat_system_staff_country" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
