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
-- Every key under the firm's own folder of the write-once archive (firms/<firmId>/...).
CREATE FUNCTION plat_firm_deletion_keys_ok(keys TEXT[], firm UUID) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT NOT EXISTS (SELECT 1 FROM unnest(keys) k WHERE k IS NULL OR k NOT LIKE 'firms/' || firm::text || '/%') $$;
-- At least the closure's archive key; every key the firm's own; backup expiry exactly 35 days on; counts as an object.
ALTER TABLE "plat_firm_deletion" ADD CONSTRAINT "plat_firm_deletion_facts" CHECK (
  cardinality("archive_keys") >= 1
  AND plat_firm_deletion_keys_ok("archive_keys", "firm_id")
  AND array_position("modules_purged", NULL) IS NULL
  AND jsonb_typeof("purged") = 'object'
  AND "backup_expires_at" = "deleted_at" + interval '35 days');

-- PF-12's wall: forced, the firm's own row only, the firm first.
ALTER TABLE "plat_firm_deletion" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "plat_firm_deletion" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "plat_firm_deletion" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- Written once: no change, no delete and no truncate, by any role (SA-2-21: the record is kept).
-- PF-12 (break B1's rule): the trigger function runs as xr_wall_reader (owns no table), search_path pinned.
CREATE FUNCTION plat_firm_deletion_final() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'plat_firm_deletion: a deletion record is written once and never changed or deleted';
END $$;
ALTER FUNCTION plat_firm_deletion_final() OWNER TO xr_wall_reader;
CREATE TRIGGER "1_plat_firm_deletion_final" BEFORE UPDATE OR DELETE ON "plat_firm_deletion" FOR EACH ROW EXECUTE FUNCTION plat_firm_deletion_final();
CREATE TRIGGER "2_plat_firm_deletion_no_truncate" BEFORE TRUNCATE ON "plat_firm_deletion" FOR EACH STATEMENT EXECUTE FUNCTION plat_firm_deletion_final();
