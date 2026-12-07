-- PF-11c part 2 (map rows 105 and 22; R1.105; SA-2-21, SA-11 BR-1, BR-8; contracts §7 "Firm exit"): the deletion record.
-- Additive: one new table with PF-12's firm wall, one function and its trigger (the row is never changed or deleted).
-- plat_firm_deletion: one row per firm whose live data the purge step removed (firm, deleted at, the archive keys, the
-- modules purged with their counts, the date the last backup copy expires = deleted at + 35 days). The step writes it in
-- the firm's own scope, in the purge's transaction; a second purge of the same firm finds it and does nothing.
-- Legal reading Unconfirmed: no counsel. Rollback: rollback.sql beside this file.
CREATE TABLE "plat_firm_deletion" (
    "id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "deleted_at" TIMESTAMPTZ NOT NULL,
    "archive_keys" TEXT[] NOT NULL,
    "modules_purged" TEXT[] NOT NULL,
    "purged" JSONB NOT NULL,
    "backup_expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "plat_firm_deletion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "plat_firm_deletion_firm_id_key" ON "plat_firm_deletion"("firm_id");
-- Every key under the firm's own folder of the write-once archive (firms/<firmId>/...), never with a '..' (break m2).
CREATE FUNCTION plat_firm_deletion_keys_ok(keys TEXT[], firm UUID) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT NOT EXISTS (SELECT 1 FROM unnest(keys) k WHERE k IS NULL OR k NOT LIKE 'firms/' || firm::text || '/%' OR position('..' IN k) > 0) $$;
-- At least the closure's archive key; every key the firm's own; backup expiry exactly 35 days on; counts as an object.
ALTER TABLE "plat_firm_deletion" ADD CONSTRAINT "plat_firm_deletion_facts" CHECK (
  cardinality("archive_keys") >= 1
  AND plat_firm_deletion_keys_ok("archive_keys", "firm_id")
  AND array_position("modules_purged", NULL) IS NULL
  AND jsonb_typeof("purged") = 'object'
  AND "backup_expires_at" = "deleted_at" + interval '840 hours');   -- 35 x 24 hours: the same in every session time zone (review I2, break M1)

-- PF-12's wall: forced, the firm's own row only, the firm first.
ALTER TABLE "plat_firm_deletion" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "plat_firm_deletion" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "plat_firm_deletion" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- Written once, and only for a closed firm (break M2): an insert for a firm that is not DELETED is refused, and no
-- change, delete or truncate by any role (SA-2-21: the record is kept). Run as xr_wall_reader (PF-12, break B1's rule),
-- which reads platform_firm across the firm wall; the migration role holds CREATE on public only for the hand-over.
CREATE FUNCTION plat_firm_deletion_final() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Written, not only locked (break r3 M2a; break r4 M1): the firm's row gets a new version in this transaction, so a
    -- concurrent switch back to live waits for it and then, in READ COMMITTED, sees the record and is refused, and in
    -- REPEATABLE READ or SERIALIZABLE fails to serialize (a row only locked FOR SHARE did not stop it); a pending switch
    -- makes this write wait and see its result, so a live firm never ends up with a record.
    UPDATE platform_firm f SET updated_at = f.updated_at WHERE f.id = NEW.firm_id AND f.status = 'DELETED';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'plat_firm_deletion: a deletion record is written only for a closed (DELETED) firm' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'plat_firm_deletion: a deletion record is written once and never changed or deleted' USING ERRCODE = 'check_violation';
END $$;
-- Review r2 M2r: a recorded firm never leaves DELETED (else a firm's session could mark itself DELETED, write a record,
-- and set itself ACTIVE again, leaving a live firm with a final record). A row trigger on platform_firm's status.
CREATE FUNCTION platform_firm_stays_deleted() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Review r3 nit 2: every write path, not UPDATE alone: a recorded firm's row is never deleted, nor (re)inserted live.
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM plat_firm_deletion d WHERE d.firm_id = OLD.id) THEN
      RAISE EXCEPTION 'platform_firm: a firm with a deletion record stays DELETED (its row is kept)' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.status IS DISTINCT FROM 'DELETED' AND EXISTS (SELECT 1 FROM plat_firm_deletion d WHERE d.firm_id = NEW.id) THEN
    RAISE EXCEPTION 'platform_firm: a firm with a deletion record stays DELETED' USING ERRCODE = 'check_violation';
  END IF;
  -- Review r4 nit 2: a recorded firm's row never takes another id (which would free it from its record).
  IF TG_OP = 'UPDATE' AND NEW.id IS DISTINCT FROM OLD.id AND EXISTS (SELECT 1 FROM plat_firm_deletion d WHERE d.firm_id = OLD.id) THEN
    RAISE EXCEPTION 'platform_firm: a firm with a deletion record stays DELETED (its id is kept)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
-- Review r4 I1 / break r4 B1: the firm tables (kept ones aside) that still hold a row of a closed firm, read from the data
-- as xr_wall_reader (BYPASSRLS, SELECT on every table in public): the purge's own roles cannot read every firm table
-- (plat_data_request, plat_support_session). Only for a DELETED firm, and only the session's own firm or none (the sweep);
-- firm_id compared in its own type (its indexes), firm_key as text; a table it still cannot read counts as holding rows,
-- so that one firm stays blocked and no other.
-- Round 6 review I1: the full id of a row's writer when that writer can only be the caller's own transaction or one of
-- its savepoints, all at or after cur: rebuilt forward from cur within one 2^32 cycle. An older writer maps ahead of the
-- next id, which pg_xact_status refuses as "in the future" (read below as not in progress).
CREATE FUNCTION plat_writer_xid(cur XID8, x XID) RETURNS XID8 LANGUAGE sql IMMUTABLE PARALLEL SAFE
  SET search_path = pg_catalog AS $$
  SELECT (cur::text::numeric + mod(x::text::numeric - mod(cur::text::numeric, 4294967296) + 4294967296, 4294967296))::text::xid8
$$;
CREATE FUNCTION plat_firm_rows_left(p_firm UUID, p_kept TEXT[]) RETURNS TEXT[] LANGUAGE plpgsql STABLE AS $fn$
DECLARE r record; fkey text; fxmin xid; cur xid8; st text; tname text; has boolean; out_ text[] := '{}';
BEGIN
  IF p_firm IS NULL OR (platform_session_firm() IS NOT NULL AND platform_session_firm() <> p_firm) THEN
    RAISE EXCEPTION 'plat_firm_rows_left: only the session''s own firm' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT f.key, f.xmin INTO fkey, fxmin FROM platform_firm f WHERE f.id = p_firm AND f.status = 'DELETED';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'plat_firm_rows_left: only a closed (DELETED) firm' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- Round 5 break m1 (Lead 49): DELETED must be committed, not written by the caller's own open transaction (or one of its
  -- savepoints) and rolled back after asking. Such a writer is at or after the caller's own id, so its full id is rebuilt
  -- forward from it (plat_writer_xid); refused while that writer is in progress. A writer older than the caller maps ahead
  -- of the next id (pg_xact_status: "in the future", read as not in progress). Fail-closed edge: an old writer whose
  -- forward id equals another session's id still in flight is refused once (the sweep retries the next day).
  cur := pg_current_xact_id_if_assigned();
  IF cur IS NOT NULL THEN
    BEGIN st := pg_xact_status(plat_writer_xid(cur, fxmin));
    EXCEPTION WHEN invalid_parameter_value THEN st := NULL;
    END;
    IF st = 'in progress' THEN
      RAISE EXCEPTION 'plat_firm_rows_left: the firm''s closed state is not committed yet' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  FOR r IN SELECT ns.nspname AS sch, c.relname AS tbl, bool_or(a.attname = 'firm_id') AS by_id,
      bool_or(a.attname = 'firm_id' AND a.atttypid = 'uuid'::regtype) AS id_uuid, bool_or(a.attname = 'firm_key') AS by_key
    FROM pg_class c JOIN pg_namespace ns ON ns.oid = c.relnamespace JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE ns.nspname NOT IN ('pg_catalog', 'information_schema') AND ns.nspname !~ '^pg_' AND c.relkind IN ('r', 'p')
      AND NOT c.relispartition AND a.attname IN ('firm_id', 'firm_key') AND NOT a.attisdropped AND a.attnum > 0
    GROUP BY 1, 2 ORDER BY 1, 2
  LOOP
    tname := CASE WHEN r.sch = 'public' THEN r.tbl ELSE r.sch || '.' || r.tbl END;
    CONTINUE WHEN tname = ANY (p_kept);
    BEGIN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I.%I WHERE %s)', r.sch, r.tbl, concat_ws(' OR ',
        CASE WHEN r.by_id AND r.id_uuid THEN 'firm_id = $1' WHEN r.by_id THEN 'firm_id = $1::text' END,
        CASE WHEN r.by_key THEN 'firm_key = $2' END)) INTO has USING p_firm, fkey;
    EXCEPTION WHEN insufficient_privilege THEN has := true;
    END;
    IF has THEN out_ := out_ || tname; END IF;
  END LOOP;
  RETURN out_;
END $fn$;
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION plat_firm_rows_left(UUID, TEXT[]) SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION plat_firm_rows_left(UUID, TEXT[]) OWNER TO xr_wall_reader;
REVOKE ALL ON FUNCTION plat_firm_rows_left(UUID, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plat_firm_rows_left(UUID, TEXT[]) TO xr_data;
ALTER FUNCTION platform_firm_stays_deleted() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION platform_firm_stays_deleted() OWNER TO xr_wall_reader;
REVOKE ALL ON FUNCTION platform_firm_stays_deleted() FROM PUBLIC;
ALTER FUNCTION plat_firm_deletion_final() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION plat_firm_deletion_final() OWNER TO xr_wall_reader;
REVOKE ALL ON FUNCTION plat_firm_deletion_final() FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
CREATE TRIGGER "1_plat_firm_deletion_final" BEFORE INSERT OR UPDATE OR DELETE ON "plat_firm_deletion" FOR EACH ROW EXECUTE FUNCTION plat_firm_deletion_final();
CREATE TRIGGER "2_plat_firm_deletion_no_truncate" BEFORE TRUNCATE ON "plat_firm_deletion" FOR EACH STATEMENT EXECUTE FUNCTION plat_firm_deletion_final();
CREATE TRIGGER "pf11c_firm_stays_deleted" BEFORE INSERT OR UPDATE OF "status", "id" OR DELETE ON "platform_firm" FOR EACH ROW EXECUTE FUNCTION platform_firm_stays_deleted();
