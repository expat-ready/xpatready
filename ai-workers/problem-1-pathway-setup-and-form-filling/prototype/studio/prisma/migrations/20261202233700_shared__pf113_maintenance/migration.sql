-- PF-113 part 1 (R1.113, map row 113; SA-12-20, SA-12-22, SA-12-25; P-842): platform-wide maintenance mode's home.
-- Additive: two new tables (plat_maintenance with its one row, off; plat_maintenance_event, insert-only), their rule
-- triggers, four plat_maintenance_* definers, and one data row in PF-4s's plat_system_role_permission: the team's key
-- system/maintenance-mode:toggle on the Platform Owner only (Sample: neither SA-06 v3.15 nor SA-07 v2.17 Appendix A names
-- a holder for it). No existing table, row or function changes. Area: shared (it writes platform-maintenance's tables and
-- platform-system's role keys).
-- One platform-wide state (SA-12-20: per-firm maintenance is parked; the bypass token, SA-12-21, is parked too): on or
-- off, the English and the French message, an estimated end; who, when, the reason. Turning it on needs both messages
-- (Sample: at most 500 characters each); each change is one insert-only event with its reason. Our own tables: forced, no
-- policy, no grants for xr_data; reached only through the definers. As every system definer (plat_switch_*), the changing
-- ones refuse a firm's session; a session with no firm is the system plane, whose app code writes the audit line and the
-- notices (a direct call outside the app leaves neither: breaker m6, the shared shape of plat_*_system_only). plat_maintenance_current() is the one any session may
-- call (the guard reads it on every firm's and client's request; it answers the state and the two messages only, never
-- who or why); the other three refuse a firm's session (plat_maintenance_system_only). Legal reading Unconfirmed: no counsel.
-- Rollback: rollback.sql beside this file.
CREATE TABLE "plat_maintenance" (
    "id" SMALLINT NOT NULL DEFAULT 1,
    "is_on" BOOLEAN NOT NULL DEFAULT false,
    "message_en" TEXT,
    "message_fr" TEXT,
    "estimated_end" TIMESTAMPTZ,
    "reason" TEXT,
    "changed_by" TEXT,
    "changed_at" TIMESTAMPTZ,
    CONSTRAINT "plat_maintenance_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "plat_maintenance_event" (
    "id" UUID NOT NULL,
    "seq" BIGSERIAL NOT NULL,
    "is_on" BOOLEAN NOT NULL,
    "message_en" TEXT,
    "message_fr" TEXT,
    "estimated_end" TIMESTAMPTZ,
    "reason" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "plat_maintenance_event_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "plat_maintenance_event_seq_key" ON "plat_maintenance_event"("seq");
-- The one row (id 1); while on, both messages are set (non-blank, at most 500 characters each).
ALTER TABLE "plat_maintenance" ADD CONSTRAINT "plat_maintenance_facts_set" CHECK ("id" = 1
  AND ("message_en" IS NULL OR (btrim("message_en") <> '' AND char_length("message_en") <= 500))
  AND ("message_fr" IS NULL OR (btrim("message_fr") <> '' AND char_length("message_fr") <= 500))
  AND (NOT "is_on" OR ("message_en" IS NOT NULL AND "message_fr" IS NOT NULL))
  AND ("reason" IS NULL OR (btrim("reason") <> '' AND char_length("reason") <= 500))
  AND ("changed_by" IS NULL) = ("changed_at" IS NULL)
  AND ("changed_by" IS NULL OR "changed_by" ~ '^(staff|seed|system):[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$'));
ALTER TABLE "plat_maintenance_event" ADD CONSTRAINT "plat_maintenance_event_facts_set" CHECK (btrim("reason") <> '' AND char_length("reason") <= 500
  AND ("message_en" IS NULL OR (btrim("message_en") <> '' AND char_length("message_en") <= 500))
  AND ("message_fr" IS NULL OR (btrim("message_fr") <> '' AND char_length("message_fr") <= 500))
  AND (NOT "is_on" OR ("message_en" IS NOT NULL AND "message_fr" IS NOT NULL))
  AND "actor" ~ '^(staff|seed|system):[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$');
-- The one row, off. Seeded before the walls go up.
INSERT INTO "plat_maintenance" ("id") VALUES (1);
-- The row is never deleted and changes only its state; its events are insert-only.
CREATE FUNCTION plat_maintenance_kept() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'plat_maintenance' AND NEW.id = OLD.id THEN
    NEW.changed_at := clock_timestamp();
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'plat_maintenance_kept: the maintenance state and every change are kept (% on % refused)', TG_OP, TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $fn$;
CREATE TRIGGER "plat_maintenance_kept" BEFORE INSERT OR UPDATE OR DELETE ON "plat_maintenance" FOR EACH ROW EXECUTE FUNCTION plat_maintenance_kept();
CREATE TRIGGER "plat_maintenance_no_truncate" BEFORE TRUNCATE ON "plat_maintenance" FOR EACH STATEMENT EXECUTE FUNCTION plat_maintenance_kept();
CREATE TRIGGER "plat_maintenance_event_kept" BEFORE UPDATE OR DELETE ON "plat_maintenance_event" FOR EACH ROW EXECUTE FUNCTION plat_maintenance_kept();
CREATE TRIGGER "plat_maintenance_event_no_truncate" BEFORE TRUNCATE ON "plat_maintenance_event" FOR EACH STATEMENT EXECUTE FUNCTION plat_maintenance_kept();
REVOKE ALL ON "plat_maintenance", "plat_maintenance_event" FROM xr_data;
ALTER TABLE "plat_maintenance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_maintenance" FORCE ROW LEVEL SECURITY;
ALTER TABLE "plat_maintenance_event" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_maintenance_event" FORCE ROW LEVEL SECURITY;
-- The definers. Changes and the full state: system plane only (each refused inside a firm's session).
CREATE FUNCTION plat_maintenance_system_only() RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF platform_session_firm() IS NOT NULL THEN
    RAISE EXCEPTION 'plat_maintenance: only ExpatReady''s own staff read the whole maintenance state or change it' USING ERRCODE = 'insufficient_privilege';
  END IF;
END $fn$;
-- What the guard needs, from any session: on or off, the two messages, the estimated end. Never who or why. A lock wait
-- longer than 900 ms is given up (an error, so the app keeps the last value read and the connection goes back to its pool:
-- breaker M1, round 1: a held lock had pooled connections pile up until the console stopped answering).
CREATE FUNCTION plat_maintenance_current() RETURNS TABLE (is_on boolean, message_en text, message_fr text, estimated_end timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp SET lock_timeout = '900ms' AS $fn$
  SELECT m.is_on, m.message_en, m.message_fr, m.estimated_end FROM plat_maintenance m WHERE m.id = 1;
$fn$;
CREATE FUNCTION plat_maintenance_state() RETURNS TABLE (is_on boolean, message_en text, message_fr text, estimated_end timestamptz, reason text, changed_by text, changed_at timestamptz)
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM plat_maintenance_system_only();
  RETURN QUERY SELECT m.is_on, m.message_en, m.message_fr, m.estimated_end, m.reason, m.changed_by, m.changed_at FROM plat_maintenance m WHERE m.id = 1;
END $fn$;
CREATE FUNCTION plat_maintenance_history(p_limit integer) RETURNS TABLE (seq bigint, is_on boolean, message_en text, message_fr text, estimated_end timestamptz, reason text, actor text, at timestamptz)
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  PERFORM plat_maintenance_system_only();
  RETURN QUERY SELECT e.seq, e.is_on, e.message_en, e.message_fr, e.estimated_end, e.reason, e.actor, e.at FROM plat_maintenance_event e
    ORDER BY e.seq DESC LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
END $fn$;
-- One change with its reason: 'SAME' (nothing differs; nothing written) or 'SET', with the state before it. The row is
-- locked first, so two changes never interleave. Turning off clears the estimated end and keeps the last messages.
CREATE FUNCTION plat_maintenance_set(p_on boolean, p_en text, p_fr text, p_end timestamptz, p_reason text, p_by text)
  RETURNS TABLE (result text, prior jsonb)
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE cur plat_maintenance%ROWTYPE; was jsonb; en text; fr text; ends timestamptz;
BEGIN
  PERFORM plat_maintenance_system_only();
  SELECT * INTO cur FROM plat_maintenance m WHERE m.id = 1 FOR UPDATE;
  was := jsonb_build_object('on', cur.is_on, 'messageEn', cur.message_en, 'messageFr', cur.message_fr, 'estimatedEnd', cur.estimated_end);
  IF p_on THEN en := p_en; fr := p_fr; ends := p_end; ELSE en := cur.message_en; fr := cur.message_fr; ends := NULL; END IF;
  IF cur.is_on = p_on AND (NOT p_on OR (cur.message_en IS NOT DISTINCT FROM en AND cur.message_fr IS NOT DISTINCT FROM fr AND cur.estimated_end IS NOT DISTINCT FROM ends)) THEN
    RETURN QUERY SELECT 'SAME'::text, was;
    RETURN;
  END IF;
  UPDATE plat_maintenance m SET is_on = p_on, message_en = en, message_fr = fr, estimated_end = ends, reason = p_reason, changed_by = p_by WHERE m.id = 1;
  INSERT INTO plat_maintenance_event (id, is_on, message_en, message_fr, estimated_end, reason, actor) VALUES (gen_random_uuid(), p_on, en, fr, ends, p_reason, p_by);
  RETURN QUERY SELECT 'SET'::text, was;
END $fn$;
-- PF-8b F4 (RDS): CREATE on public for xr_wall_reader only for the hand-over (as 20261124080000_pf21d_switch).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $own$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['plat_maintenance_system_only()', 'plat_maintenance_current()', 'plat_maintenance_state()', 'plat_maintenance_history(integer)',
    'plat_maintenance_set(boolean, text, text, timestamptz, text, text)'] LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO xr_data', f);
  END LOOP;
END
$own$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
-- The key: the team's system/maintenance-mode:toggle on the Platform Owner only (Sample; see the head of this file).
-- The seed runs in one DO statement (PF-8b F7, #3068), F7's one shape as AUD-3's key seed (20261124170000_aud3_audit_log_keys):
-- a runner that is neither superuser nor BYPASSRLS lifts FORCE on the walled table inside this statement and puts it back.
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
  INSERT INTO "plat_system_role_permission" ("role_code", "permission_key") VALUES ('platform-owner', 'system/maintenance-mode:toggle');
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
