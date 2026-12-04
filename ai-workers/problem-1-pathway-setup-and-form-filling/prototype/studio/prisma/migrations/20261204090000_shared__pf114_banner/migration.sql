-- PF-114 part 1 (map row 114, R1.114; SA-12-23, SA-12-25): the platform banner. Additive: two new tables (plat_banner,
-- plat_banner_dismissal), their rule triggers and policies. No existing table, function or row changes; no key is seeded
-- (the banner's routes use system/platform-config:manage and :view, seeded by PF-115 part 1, 20261203083300).
--
-- plat_banner: one platform banner, English and French, its window [start_at, end_at), severity info or warning,
-- dismissible or not; no link column (SA-12-23 "No link"). One banner at a time: two banners' windows never overlap, held
-- here too (plat_banner_one_at_a_time, an exclusion on the window), so two writers cannot both win; End now sets end_at to
-- the present, or to start_at for one that had not started (an empty window, which overlaps nothing). A banner is never
-- deleted (the history); an edit or End now changes it, one version more each time. Every session may read it (a firm's
-- frame shows it); only a session that acts for no firm (our staff's) writes it.
-- plat_banner_dismissal: one firm staff member's dismissal of one banner, kept on the server (it holds on every device);
-- walled per firm as every firm_id table (pf12_firm); the staff member is of that firm; never changed.
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).
CREATE TABLE "plat_banner" (
    "id" UUID NOT NULL,
    "message_en" TEXT NOT NULL,
    "message_fr" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'info',
    "dismissible" BOOLEAN NOT NULL DEFAULT true,
    "start_at" TIMESTAMPTZ NOT NULL,
    "end_at" TIMESTAMPTZ NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_by" TEXT NOT NULL,
    "created_by_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ,
    "ended_by_name" TEXT,
    CONSTRAINT "plat_banner_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "plat_banner_dismissal" (
    "id" UUID NOT NULL,
    "banner_id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "plat_banner_dismissal_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "plat_banner_end_at_idx" ON "plat_banner"("end_at");
CREATE UNIQUE INDEX "plat_banner_dismissal_banner_id_staff_id_key" ON "plat_banner_dismissal"("banner_id", "staff_id");
ALTER TABLE "plat_banner_dismissal" ADD CONSTRAINT "plat_banner_dismissal_banner_id_fkey" FOREIGN KEY ("banner_id") REFERENCES "plat_banner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The facts (the service says each in words first; these hold for any writer). 300: Sample, as the service's MESSAGE_MAX.
ALTER TABLE "plat_banner" ADD CONSTRAINT "plat_banner_facts_set" CHECK (
  "severity" IN ('info', 'warning')
  AND btrim("message_en") <> '' AND char_length("message_en") <= 300
  AND btrim("message_fr") <> '' AND char_length("message_fr") <= 300
  AND isfinite("start_at") AND isfinite("end_at") AND "end_at" >= "start_at"
  AND ("ended_at" IS NULL OR isfinite("ended_at"))
  AND "version" >= 1
  AND btrim("created_by_name") <> '' AND char_length("created_by_name") <= 200
  AND "created_by" ~ '^staff:[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$'
  AND (("ended_at" IS NULL) = ("ended_by_name" IS NULL)));
-- One banner at a time (SA-12-23; SA-12 §3.8, Q17 closed): no two windows overlap. An empty window (an ended banner that
-- never started) overlaps nothing.
ALTER TABLE "plat_banner" ADD CONSTRAINT "plat_banner_one_at_a_time" EXCLUDE USING gist (tstzrange("start_at", "end_at") WITH &&);

-- A banner is never deleted (the history), by anyone; who published it and when never change; each change is one version more.
CREATE FUNCTION plat_banner_kept() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP IN ('DELETE', 'TRUNCATE') THEN
    RAISE EXCEPTION 'plat_banner_kept: a platform banner is never deleted (% refused)', TG_OP USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.id <> OLD.id OR NEW.created_by <> OLD.created_by OR NEW.created_by_name <> OLD.created_by_name OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'plat_banner_kept: who published a banner, and when, never change' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.version <> OLD.version + 1 THEN
    RAISE EXCEPTION 'plat_banner_kept: a change is version % (got %)', OLD.version + 1, NEW.version USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.ended_at IS NOT NULL THEN
    RAISE EXCEPTION 'plat_banner_kept: an ended banner is never changed' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_banner_kept" BEFORE UPDATE OR DELETE ON "plat_banner" FOR EACH ROW EXECUTE FUNCTION plat_banner_kept();
CREATE TRIGGER "plat_banner_no_truncate" BEFORE TRUNCATE ON "plat_banner" FOR EACH STATEMENT EXECUTE FUNCTION plat_banner_kept();
CREATE FUNCTION plat_banner_new() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NEW.version <> 1 OR NEW.ended_at IS NOT NULL THEN
    RAISE EXCEPTION 'plat_banner_new: a new banner is version 1 and not ended' USING ERRCODE = 'check_violation';
  END IF;
  NEW.created_at := clock_timestamp();
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_banner_new" BEFORE INSERT ON "plat_banner" FOR EACH ROW EXECUTE FUNCTION plat_banner_new();

-- A dismissal is of a staff member of its own firm, and is never changed.
CREATE FUNCTION plat_banner_dismissal_check() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'plat_banner_dismissal_check: a dismissal is never changed (% refused)', TG_OP USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM platform_staff s WHERE s.id = NEW.staff_id AND s.firm_id = NEW.firm_id) THEN
    RAISE EXCEPTION 'plat_banner_dismissal_check: the staff member is not of this firm' USING ERRCODE = 'check_violation';
  END IF;
  NEW.at := clock_timestamp();
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_banner_dismissal_check" BEFORE INSERT OR UPDATE ON "plat_banner_dismissal" FOR EACH ROW EXECUTE FUNCTION plat_banner_dismissal_check();

-- The app's roles: the banner is read and written, never deleted; a dismissal is read and added, never changed or removed.
REVOKE DELETE, TRUNCATE ON "plat_banner" FROM xr_data;
REVOKE UPDATE, DELETE, TRUNCATE ON "plat_banner_dismissal" FROM xr_data;
-- The banner: every session reads it; only a session that acts for no firm (our staff's) adds or changes one.
ALTER TABLE "plat_banner" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_banner" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_banner_read" ON "plat_banner" FOR SELECT USING (true);
CREATE POLICY "plat_banner_add_no_firm" ON "plat_banner" FOR INSERT WITH CHECK (platform_session_firm() IS NULL);
CREATE POLICY "plat_banner_change_no_firm" ON "plat_banner" FOR UPDATE USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
-- The dismissal: walled per firm (PF-12's one shape).
ALTER TABLE "plat_banner_dismissal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_banner_dismissal" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "plat_banner_dismissal" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "plat_banner_dismissal" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- PF-12's rule for a firm table's trigger functions: they run as xr_wall_reader (BYPASSRLS, owns no table), search_path
-- pinned with pg_temp last, so the staff member's firm is read whatever the session's firm. The migration role holds
-- CREATE on public only for the hand-over (a no-op pair on a superuser cluster).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION plat_banner_dismissal_check() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION plat_banner_dismissal_check() OWNER TO xr_wall_reader;
REVOKE ALL ON FUNCTION plat_banner_dismissal_check() FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
