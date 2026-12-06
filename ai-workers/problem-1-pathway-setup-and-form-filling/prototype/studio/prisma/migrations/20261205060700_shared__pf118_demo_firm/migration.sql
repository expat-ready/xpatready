-- PF-118 part 1 (map row 118, R1.118; SA-2-40, SA-9-23): the Demo firm marker. Additive: one new table with PF-12's firm
-- wall, two functions, one trigger on the new table and one on platform_subscription (a new trigger, no column or row
-- changed), and one system/* key in PF-4s's plat_system_role_permission.
--
-- platform_firm_demo: one row while a firm is marked Demo (firm, reason, who, when). Our staff's bypass role writes it;
-- a firm's own session (xr_app, xr_data) only reads its own row (PF-12's policy) and never writes one.
-- Internal ($0) plan, Sample reading (main has no plan coded Internal): a plan whose monthly and yearly prices are both 0 or
-- empty (platform_plan_is_free). The marker is set only while the firm's live subscription (not ENDED) is on such a plan;
-- a marked firm's subscription never moves to, or starts on, a paid plan (every path: PF-16's change, PF-15b's booking and
-- its renewal apply, sign-up), until the marker is cleared.
-- Key (SA-07 v2.17, Appendix A, Firms row "Create firms · sign-up links · edit contact, address, billing email, web
-- address", the row that edits a firm record: Own, Adm): system/firm:edit on the Platform Owner and the Admin.
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).
CREATE TABLE "platform_firm_demo" (
    "firm_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "set_by" TEXT NOT NULL,
    "set_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_firm_demo_pkey" PRIMARY KEY ("firm_id")
);
ALTER TABLE "platform_firm_demo" ADD CONSTRAINT "platform_firm_demo_facts" CHECK (
  btrim("reason") <> '' AND char_length("reason") <= 500 AND "set_by" ~ '^ourstaff:[0-9a-f-]{36}$');

-- PF-12's wall: forced, the firm's own row only, the firm first.
ALTER TABLE "platform_firm_demo" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_firm_demo" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_firm_demo" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
-- Only our staff (the bypass role, on the console's named use) set or clear it; a firm's session reads its own row only.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "platform_firm_demo" FROM xr_data;
GRANT SELECT, INSERT, DELETE ON "platform_firm_demo" TO xr_staff_bypass;

-- Internal ($0), Sample reading: both prices 0 or empty and no Stripe price (break m2: a Stripe price is charged).
CREATE FUNCTION platform_plan_is_free(p_plan uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT coalesce(p.monthly_price_cents, 0) = 0 AND coalesce(p.yearly_price_cents, 0) = 0
     AND p.stripe_monthly_price_id IS NULL AND p.stripe_yearly_price_id IS NULL FROM platform_plan p WHERE p.id = p_plan
$fn$;

-- The marker needs a live subscription on an Internal ($0) plan.
CREATE FUNCTION platform_firm_demo_free_plan() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  -- Break M2: wait for any plan write in flight on the firm's subscriptions, then judge the committed plan.
  PERFORM 1 FROM platform_subscription s WHERE s.firm_id = NEW.firm_id FOR SHARE;
  IF NOT EXISTS (SELECT 1 FROM platform_subscription s WHERE s.firm_id = NEW.firm_id AND s.status <> 'ENDED' AND platform_plan_is_free(s.plan_id)) THEN
    RAISE EXCEPTION 'platform_firm_demo_free_plan: a firm is marked Demo only while it is on an Internal ($0) plan' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "platform_firm_demo_free_plan" BEFORE INSERT ON "platform_firm_demo" FOR EACH ROW EXECUTE FUNCTION platform_firm_demo_free_plan();

-- A marked firm's subscription never moves to, or starts on, a paid plan (every path that writes plan_id).
CREATE FUNCTION platform_subscription_demo_paid() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM platform_firm_demo d WHERE d.firm_id = NEW.firm_id) AND NOT coalesce(platform_plan_is_free(NEW.plan_id), false) THEN
    RAISE EXCEPTION 'platform_subscription_demo_paid: a demo firm cannot move to a paid plan; clear the Demo marker first' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "platform_subscription_demo_paid" BEFORE INSERT OR UPDATE OF "plan_id" ON "platform_subscription" FOR EACH ROW EXECUTE FUNCTION platform_subscription_demo_paid();

-- Break m1: a plan a marked firm is on never becomes paid by editing its prices.
CREATE FUNCTION platform_plan_demo_kept_free() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NOT (coalesce(NEW.monthly_price_cents, 0) = 0 AND coalesce(NEW.yearly_price_cents, 0) = 0 AND NEW.stripe_monthly_price_id IS NULL AND NEW.stripe_yearly_price_id IS NULL)
     AND EXISTS (SELECT 1 FROM platform_subscription s JOIN platform_firm_demo d ON d.firm_id = s.firm_id WHERE s.plan_id = NEW.id AND s.status <> 'ENDED') THEN
    RAISE EXCEPTION 'platform_plan_demo_kept_free: a demo firm is on this plan, so it stays Internal ($0); clear the Demo marker first' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "platform_plan_demo_kept_free" BEFORE UPDATE OF "monthly_price_cents", "yearly_price_cents", "stripe_monthly_price_id", "stripe_yearly_price_id" ON "platform_plan" FOR EACH ROW EXECUTE FUNCTION platform_plan_demo_kept_free();

-- Break B1 (PF-12): the trigger functions run as xr_wall_reader (BYPASSRLS, owns no table), search_path pinned with
-- pg_temp last, so their cross-table rule sees every firm's rows (as FO-14's). The migration role holds CREATE on public
-- only for the hand-over.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['platform_firm_demo_free_plan()', 'platform_subscription_demo_paid()', 'platform_plan_demo_kept_free()'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
  END LOOP;
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;

-- The key, in one DO statement (PF-8b F7's one shape, as PF-115's keys).
DO $$
DECLARE t text; lifted text[] := '{}'; walls text[] := ARRAY['plat_system_role_permission']; gated text[] := '{}';
BEGIN
  IF NOT (SELECT pf8b_role.rolsuper OR pf8b_role.rolbypassrls FROM pg_roles pf8b_role WHERE pf8b_role.rolname = current_user) THEN
    EXECUTE (SELECT 'LOCK TABLE ' || string_agg(format('%I', pf8b_w), ', ') || ' IN ACCESS EXCLUSIVE MODE' FROM unnest(walls) pf8b_w);
    SELECT coalesce(array_agg(pf8b_c.relname::text ORDER BY pf8b_c.relname), '{}') INTO lifted FROM pg_class pf8b_c
      WHERE pf8b_c.relnamespace = 'public'::regnamespace AND pf8b_c.relname = ANY (walls) AND pf8b_c.relforcerowsecurity;
    FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t); END LOOP;
    SELECT coalesce(array_agg(pf8b_g.tgrelid::regclass::text ORDER BY 1), '{}') INTO gated FROM pg_trigger pf8b_g
      WHERE pf8b_g.tgname = '0_pf12_firm_first' AND pf8b_g.tgenabled = 'O' AND pf8b_g.tgrelid::regclass::text = ANY (walls);
    FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I DISABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  END IF;
  INSERT INTO "plat_system_role_permission" ("role_code", "permission_key") VALUES
    ('platform-owner', 'system/firm:edit'), ('platform-admin', 'system/firm:edit');
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
