-- CP9-1 (P-954; AG-15-10, AG-15-11, AG-15-12, AG-17-21; schema file prisma/schema/platform-client-identity.prisma, PF-4p's
-- area, platform baton): a company's portal seats, the roster of files the firm put on it, and a file's portal switch.
-- Additive: three enums, three new tables, their keys, checks, triggers and PF-12's wall on each; nothing existing changes.
--   * platform_client_seat: (firm_id, account_id) → the firm's own portal account (composite key, and the trigger names it
--     first: a row trigger runs before the key); the company and the
--     contact are the firm's own, the contact is that company's and names the account's person (trigger cp91_client_seat_ok;
--     a trigger, not a key: fo_company and fo_company_contact are another owner's file, as PF-4p's person rule). Firm,
--     account, company, contact and kind never change; REVOKED is final. One live (not REVOKED) PRIMARY seat per company
--     (partial unique index platform_client_seat_one_primary_key); one live seat per account per company (a REVOKED one
--     frees the account for a new grant). Never deleted: a
--     revoked seat is kept (as its account, AG-15-6). Checked at insert: the account is not REVOKED, the company is not
--     merged away, the contact link is live, a PRIMARY seat names a PRIMARY contact (break F2-F4). These links are
--     checked when the seat is written, not again when the contact or company later changes (break F5, listed).
--   * platform_client_roster_file: (company, case) the firm put on the company's roster; both the firm's own (trigger
--     cp91_client_roster_ok); once per company and case.
--   * platform_client_case_visibility: one row per case, the firm's own (trigger cp91_client_case_ok); employer_items_on
--     defaults off (AG-17-21: the employer does their items in the portal only once staff switch it on).
-- Nothing writes them yet (CP9-2 onwards). New, empty tables: no data statement runs. Rollback: rollback.sql in this folder.
CREATE TYPE "PlatClientSeatKind" AS ENUM ('PRIMARY', 'ADDITIONAL');
CREATE TYPE "PlatClientSeatStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REVOKED');
CREATE TYPE "PlatClientSeatScope" AS ENUM ('ALL_ROSTER', 'LISTED');
CREATE TABLE "platform_client_seat" (
    "id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "fo_company_id" UUID NOT NULL,
    "fo_company_contact_id" UUID NOT NULL,
    "kind" "PlatClientSeatKind" NOT NULL,
    "status" "PlatClientSeatStatus" NOT NULL DEFAULT 'ACTIVE',
    "scope" "PlatClientSeatScope" NOT NULL DEFAULT 'ALL_ROSTER',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_client_seat_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_client_seat_created_by_ok" CHECK ("created_by" ~ '[^[:space:]]')
);
CREATE TABLE "platform_client_roster_file" (
    "id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "fo_company_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_client_roster_file_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_client_roster_file_created_by_ok" CHECK ("created_by" ~ '[^[:space:]]')
);
CREATE TABLE "platform_client_case_visibility" (
    "id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "employer_items_on" BOOLEAN NOT NULL DEFAULT false,
    "updated_by" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_client_case_visibility_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_client_case_visibility_updated_by_ok" CHECK ("updated_by" ~ '[^[:space:]]')
);
CREATE INDEX "platform_client_seat_firm_id_account_id_idx" ON "platform_client_seat"("firm_id", "account_id");
CREATE UNIQUE INDEX "platform_client_seat_firm_id_id_key" ON "platform_client_seat"("firm_id", "id");
-- One live seat per account per company (break F1): a REVOKED seat is kept and frees the account for a new grant.
CREATE UNIQUE INDEX "platform_client_seat_one_live_per_account_key" ON "platform_client_seat"("firm_id", "fo_company_id", "account_id") WHERE "status" <> 'REVOKED';
-- AG-15-10: one live PRIMARY seat per company (SUSPENDED is still live; a REVOKED one frees the place). SQL only: Prisma
-- has no partial index (as fo_company_contact_one_primary_key).
CREATE UNIQUE INDEX "platform_client_seat_one_primary_key" ON "platform_client_seat"("firm_id", "fo_company_id") WHERE "kind" = 'PRIMARY' AND "status" <> 'REVOKED';
CREATE INDEX "platform_client_roster_file_firm_id_case_id_idx" ON "platform_client_roster_file"("firm_id", "case_id");
CREATE UNIQUE INDEX "platform_client_roster_file_firm_id_fo_company_id_case_id_key" ON "platform_client_roster_file"("firm_id", "fo_company_id", "case_id");
CREATE UNIQUE INDEX "platform_client_case_visibility_firm_id_case_id_key" ON "platform_client_case_visibility"("firm_id", "case_id");
ALTER TABLE "platform_client_seat" ADD CONSTRAINT "platform_client_seat_firm_id_account_id_fkey" FOREIGN KEY ("firm_id", "account_id") REFERENCES "platform_client_account"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- A seat: the firm's own company, that company's contact, whose person is the account's; fixed once written; REVOKED final.
CREATE FUNCTION cp91_client_seat_ok() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.firm_id IS DISTINCT FROM OLD.firm_id OR NEW.account_id IS DISTINCT FROM OLD.account_id OR NEW.fo_company_id IS DISTINCT FROM OLD.fo_company_id
       OR NEW.fo_company_contact_id IS DISTINCT FROM OLD.fo_company_contact_id OR NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'platform_client_seat_fixed: a seat''s firm, account, company, contact and kind never change' USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.status = 'REVOKED' AND NEW.status <> 'REVOKED' THEN
      RAISE EXCEPTION 'platform_client_seat_revoked: a revoked seat stays revoked; grant a new one' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM platform_client_account a WHERE a.id = NEW.account_id AND a.firm_id = NEW.firm_id) THEN
    RAISE EXCEPTION 'platform_client_seat_account_fkey: the account is not one of this firm''s portal accounts' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM platform_client_account a WHERE a.id = NEW.account_id AND a.status = 'REVOKED') THEN
    RAISE EXCEPTION 'platform_client_seat_account_revoked: a revoked portal account gets no seat' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM fo_company c WHERE c.id = NEW.fo_company_id AND c.firm_id = NEW.firm_id) THEN
    RAISE EXCEPTION 'platform_client_seat_company_fkey: the company is not one of this firm''s companies' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM fo_company c WHERE c.id = NEW.fo_company_id AND c.merged_into_id IS NOT NULL) THEN
    RAISE EXCEPTION 'platform_client_seat_company_merged: the company was merged into another; seat its survivor' USING ERRCODE = 'check_violation';
  END IF;
  -- The company's live contact link (valid_to empty) for the account's person; a PRIMARY seat only on a PRIMARY contact.
  IF NOT EXISTS (SELECT 1 FROM fo_company_contact k JOIN platform_client_account a ON a.firm_id = k.firm_id AND a.person_id = k.person_id
                 WHERE k.id = NEW.fo_company_contact_id AND k.firm_id = NEW.firm_id AND k.company_id = NEW.fo_company_id AND a.id = NEW.account_id AND k.valid_to IS NULL) THEN
    RAISE EXCEPTION 'platform_client_seat_contact_fkey: the contact is not this company''s live contact for the account''s person' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW.kind = 'PRIMARY' AND NOT EXISTS (SELECT 1 FROM fo_company_contact k WHERE k.id = NEW.fo_company_contact_id AND k.role = 'PRIMARY') THEN
    RAISE EXCEPTION 'platform_client_seat_primary_contact: a PRIMARY seat is the company''s PRIMARY contact''s (AG-15-10)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "cp91_client_seat_ok" BEFORE INSERT OR UPDATE ON "platform_client_seat" FOR EACH ROW EXECUTE FUNCTION cp91_client_seat_ok();
-- A seat is never deleted: a revoked one is kept (as its account, AG-15-6).
CREATE FUNCTION cp91_client_seat_kept() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'platform_client_seat_kept: a seat is never deleted; revoke it instead' USING ERRCODE = 'check_violation';
END $fn$;
CREATE TRIGGER "cp91_client_seat_kept" BEFORE DELETE ON "platform_client_seat" FOR EACH ROW EXECUTE FUNCTION cp91_client_seat_kept();
CREATE TRIGGER "cp91_client_seat_no_truncate" BEFORE TRUNCATE ON "platform_client_seat" FOR EACH STATEMENT EXECUTE FUNCTION cp91_client_seat_kept();

-- A roster file: the firm's own company and the firm's own case; fixed once written (a file leaves the roster by delete).
CREATE FUNCTION cp91_client_roster_ok() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.firm_id IS DISTINCT FROM OLD.firm_id OR NEW.fo_company_id IS DISTINCT FROM OLD.fo_company_id OR NEW.case_id IS DISTINCT FROM OLD.case_id) THEN
    RAISE EXCEPTION 'platform_client_roster_file_fixed: a roster file''s firm, company and case never change' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' AND NOT EXISTS (SELECT 1 FROM fo_company c WHERE c.id = NEW.fo_company_id AND c.firm_id = NEW.firm_id) THEN
    RAISE EXCEPTION 'platform_client_roster_file_company_fkey: the company is not one of this firm''s companies' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF TG_OP = 'INSERT' AND NOT EXISTS (SELECT 1 FROM runtime_case r WHERE r.id = NEW.case_id AND r.firm_id = NEW.firm_id) THEN
    RAISE EXCEPTION 'platform_client_roster_file_case_fkey: the case is not one of this firm''s cases' USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "cp91_client_roster_ok" BEFORE INSERT OR UPDATE ON "platform_client_roster_file" FOR EACH ROW EXECUTE FUNCTION cp91_client_roster_ok();

-- A file's switches: the firm's own case; the case never changes.
CREATE FUNCTION cp91_client_case_ok() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.firm_id IS DISTINCT FROM OLD.firm_id OR NEW.case_id IS DISTINCT FROM OLD.case_id) THEN
    RAISE EXCEPTION 'platform_client_case_visibility_fixed: the switch row''s firm and case never change' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' AND NOT EXISTS (SELECT 1 FROM runtime_case r WHERE r.id = NEW.case_id AND r.firm_id = NEW.firm_id) THEN
    RAISE EXCEPTION 'platform_client_case_visibility_case_fkey: the case is not one of this firm''s cases' USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "cp91_client_case_ok" BEFORE INSERT OR UPDATE ON "platform_client_case_visibility" FOR EACH ROW EXECUTE FUNCTION cp91_client_case_ok();
REVOKE ALL ON FUNCTION cp91_client_seat_ok() FROM PUBLIC;
REVOKE ALL ON FUNCTION cp91_client_seat_kept() FROM PUBLIC;
REVOKE ALL ON FUNCTION cp91_client_roster_ok() FROM PUBLIC;
REVOKE ALL ON FUNCTION cp91_client_case_ok() FROM PUBLIC;

-- PF-12's wall (forced policy naming the session's firm; the firm-first gate).
ALTER TABLE "platform_client_seat" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_client_seat" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
ALTER TABLE "platform_client_roster_file" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_client_roster_file" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
ALTER TABLE "platform_client_case_visibility" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_client_case_visibility" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_client_seat" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_client_roster_file" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_client_case_visibility" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
-- PF-12's rule for a firm table's trigger functions: they run as xr_wall_reader (tests/check_pf12_walls.ts). PF-8b F4
-- (RDS): a non-superuser may hand a function to xr_wall_reader only while it holds CREATE on public.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION cp91_client_seat_ok() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION cp91_client_seat_ok() OWNER TO xr_wall_reader;
ALTER FUNCTION cp91_client_seat_kept() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION cp91_client_seat_kept() OWNER TO xr_wall_reader;
ALTER FUNCTION cp91_client_roster_ok() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION cp91_client_roster_ok() OWNER TO xr_wall_reader;
ALTER FUNCTION cp91_client_case_ok() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION cp91_client_case_ok() OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
