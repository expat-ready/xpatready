-- PF-117 part 2 (map row 117, R1.117; SA-2-26, SA-7-22, SA-7-30): a firm's account manager, and the two ways in that a
-- staff deactivation needs. Additive: one new table with PF-12's firm wall, four functions (one trigger function, three
-- narrow definers) and one trigger. No existing table, function or row changes.
--
-- platform_firm_account_manager: at most one row per firm, naming the ExpatReady staff member (PF-4s's plat_system_staff)
--   who is its account manager, who set it and when. Only our staff's bypass role writes it (the console's named uses); a
--   firm's own session never writes it and reads only its own row (PF-12's policy). Whether the account manager is active
--   is read from plat_system_staff at the time (a deactivated one makes the firm show "account manager inactive" to our
--   staff only), so a deactivation never has to change this table (SA-7-30: never blocked).
-- Eligible (SA-2-26, SR-Q3): an active staff member holding the Platform Owner or Admin role, checked on every insert and
--   on every change of staff_id (platform_firm_account_manager_eligible), so a handover to a Support member is refused by
--   the database too.
-- Active (review r1, the Lead's question): ACTIVE and still holding the Platform Owner or Admin role; an account manager who
--   lost the role counts as inactive, as a deactivated one does, everywhere it is read.
-- platform_firm_account_manager_inbox(firm): the firm's account manager's email when they are active, for PF-15's storage
--   alert, which runs in the firm's own session (that session cannot read our staff's table). Only the session's own firm,
--   or no firm (our console, the jobs' platform scope).
-- plat_support_session_end_for_staff(staff, reason): ends every open support session of one staff member (SA-7-22: a
--   deactivation ends any support session they have open). AUD-3b's table has no grant for the app's roles; this definer
--   is the one way to end one, and only outside a firm's session.
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).
CREATE TABLE "platform_firm_account_manager" (
    "firm_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "assigned_by" TEXT NOT NULL,
    "assigned_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_firm_account_manager_pkey" PRIMARY KEY ("firm_id")
);
CREATE INDEX "platform_firm_account_manager_staff_id_idx" ON "platform_firm_account_manager"("staff_id");
ALTER TABLE "platform_firm_account_manager" ADD CONSTRAINT "platform_firm_account_manager_by" CHECK ("assigned_by" ~ '^ourstaff:[0-9a-f-]{36}$');

-- PF-12's wall: forced, the firm's own row only, the firm first.
ALTER TABLE "platform_firm_account_manager" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_firm_account_manager" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_firm_account_manager" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
-- Only our staff (the bypass role, on the console's named uses) set or reassign it; a reactivation (a new hire) releases
-- the firms still on the person (breaker r1 M2).
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "platform_firm_account_manager" FROM xr_data;
GRANT SELECT, INSERT, UPDATE, DELETE ON "platform_firm_account_manager" TO xr_staff_bypass;

-- SA-2-26 (SR-Q3, SA-7-47): an account manager is an active staff member with the Platform Owner or Admin role.
CREATE FUNCTION platform_firm_account_manager_eligible() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM plat_system_staff s JOIN plat_system_role_grant g ON g.staff_id = s.id
                  WHERE s.id = NEW.staff_id AND s.status = 'ACTIVE' AND g.ended_at IS NULL AND g.role_code IN ('platform-owner', 'platform-admin')) THEN
    RAISE EXCEPTION 'platform_firm_account_manager_eligible: an account manager is an active ExpatReady staff member with the Platform Owner or Admin role' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "platform_firm_account_manager_eligible" BEFORE INSERT OR UPDATE OF "staff_id" ON "platform_firm_account_manager" FOR EACH ROW EXECUTE FUNCTION platform_firm_account_manager_eligible();

-- The storage alert's recipient (PF-15), read from the firm's own session: the active account manager's email, or none.
CREATE FUNCTION platform_firm_account_manager_inbox(p_firm uuid) RETURNS TABLE (staff_id uuid, email text, active boolean)
  LANGUAGE plpgsql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF platform_session_firm() IS NOT NULL AND platform_session_firm() <> p_firm THEN
    RAISE EXCEPTION 'platform_firm_account_manager_inbox: only the session''s own firm' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY SELECT a.staff_id, CASE WHEN x.ok THEN s.email END, x.ok
    FROM platform_firm_account_manager a JOIN plat_system_staff s ON s.id = a.staff_id
    CROSS JOIN LATERAL (SELECT s.status = 'ACTIVE' AND EXISTS (SELECT 1 FROM plat_system_role_grant g WHERE g.staff_id = s.id AND g.ended_at IS NULL
      AND g.role_code IN ('platform-owner', 'platform-admin')) AS ok) x
   WHERE a.firm_id = p_firm;
END $fn$;

-- SA-7-22: a deactivation ends any support session the person has open (AUD-3b's trigger keeps "only ends, once").
CREATE FUNCTION plat_support_session_end_for_staff(p_staff uuid, p_reason text) RETURNS TABLE (id uuid, firm_id uuid)
  LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM plat_support_session_system_only();
  -- Review r1 N1: AUD-3b's start takes this lock per person, so a start at the same moment commits first and is ended here.
  PERFORM pg_advisory_xact_lock(hashtext('support-session:' || lower(p_staff::text)));
  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'plat_support_session_end_for_staff: give the end reason' USING ERRCODE = 'check_violation';
  END IF;
  RETURN QUERY UPDATE plat_support_session s SET ended_at = clock_timestamp(), end_reason = left(p_reason, 200)
    WHERE s.staff_id = p_staff AND s.ended_at IS NULL AND s.ends_at > clock_timestamp() RETURNING s.id, s.firm_id;
END $fn$;

-- PF-8b F4 (RDS) and PF-12's guard: the functions run as xr_wall_reader (BYPASSRLS, owns no table), search_path pinned
-- with pg_temp last; the two definers are executable by xr_data's members only.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $own$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['platform_firm_account_manager_eligible()', 'platform_firm_account_manager_inbox(uuid)', 'plat_support_session_end_for_staff(uuid, text)'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
  END LOOP;
  EXECUTE 'GRANT EXECUTE ON FUNCTION platform_firm_account_manager_inbox(uuid) TO xr_data';
  EXECUTE 'GRANT EXECUTE ON FUNCTION plat_support_session_end_for_staff(uuid, text) TO xr_data';
END
$own$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
