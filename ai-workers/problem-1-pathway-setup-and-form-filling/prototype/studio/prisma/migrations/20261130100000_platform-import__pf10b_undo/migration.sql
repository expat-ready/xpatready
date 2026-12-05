-- PF-10b part 2 (R1.35; map row 35; AG-18-39, -40, -41): an import's undo keeps one row per record it touched.
-- A batch's undo is a job (UNDOING → UNDONE, the states PF-10a already has). For each RUN row that created or merged a
-- record it writes one UNDO row, keyed (batch, UNDO, row number) like the run's, so a stopped undo job resumes without
-- touching a record twice: CREATE = the record the batch created was removed; MERGE = the merged record's before-image
-- was restored; SKIP = the record was kept, its reason naming why (worked on since the import, AG-18-41: the importer
-- reads these exclusions); ERROR = it could not be undone (a reason). UNDO rows name their record, carry no before-image,
-- are written only while the batch is UNDOING and are never updated or removed (PF-10a's row triggers).
-- Additive: one enum value; the row-shape check and the row trigger read the phase as text, so the new value is never
-- used in the transaction that adds it. No data statement; no FORCE lift (no key changes).

ALTER TYPE "PlatImportRowPhase" ADD VALUE IF NOT EXISTS 'UNDO';

-- An UNDO row always names the record it is about (removed, restored, kept or failed), and holds no before-image.
ALTER TABLE "plat_import_row" ADD CONSTRAINT "plat_import_row_undo_shape" CHECK (
  "phase"::text <> 'UNDO' OR ("record_kind" IS NOT NULL AND "record_id" IS NOT NULL AND "before_image" IS NULL));

-- The ERROR rule of the outcome check forbids a record on an ERROR row; an UNDO ERROR must name the record it failed on,
-- so that rule now holds for the DRY_RUN and RUN phases only.
ALTER TABLE "plat_import_row" DROP CONSTRAINT "plat_import_row_outcome_shape";
ALTER TABLE "plat_import_row" ADD CONSTRAINT "plat_import_row_outcome_shape" CHECK (
  "row_number" >= 1
  AND ("outcome" <> 'ERROR' OR (CASE WHEN jsonb_typeof("reasons") = 'array' THEN jsonb_array_length("reasons") >= 1 ELSE false END))
  AND (("before_image" IS NOT NULL) = ("phase"::text = 'RUN' AND "outcome" = 'MERGE'))
  AND ("before_image" IS NULL OR jsonb_typeof("before_image") = 'object')
  AND (("record_kind" IS NULL) = ("record_id" IS NULL))
  AND ("record_kind" IS NULL OR "outcome" <> 'ERROR' OR "phase"::text = 'UNDO')
  AND ("phase"::text <> 'RUN' OR "outcome" NOT IN ('CREATE', 'MERGE') OR "record_kind" IS NOT NULL)
  AND ("record_kind" IS NULL OR "record_kind" ~ '^[A-Za-z][A-Za-z0-9_.-]{0,63}$'));

-- A row follows its batch's state (PF-10a, break R2-F2), now with the undo: an UNDO row is written only while the batch
-- is UNDOING and never removed. Everything else as PF-10a wrote it.
CREATE OR REPLACE FUNCTION pf_import_row_open() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE r record; st text;
BEGIN
  IF TG_RELID IS DISTINCT FROM 'public.plat_import_row'::regclass THEN
    RAISE EXCEPTION 'pf_import_row_open: plat_import_row''s own trigger only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_OP = 'INSERT' THEN r := NEW; ELSE r := OLD; END IF;
  IF platform_session_firm() IS NOT NULL AND r."firm_id" IS DISTINCT FROM platform_session_firm() THEN
    RAISE EXCEPTION 'pf_import_row_open: only the session''s own firm''s rows' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT b."state"::text INTO st FROM "plat_import_batch" b WHERE b."firm_id" = r."firm_id" AND b."id" = r."batch_id" FOR SHARE;
  IF TG_OP = 'INSERT' AND st IS NULL THEN RETURN NEW; END IF;   -- no such batch of this firm: the (firm_id, batch_id) key refuses it
  IF r."phase"::text = 'DRY_RUN' AND st IN ('DRAFT', 'DRY_RUN_READY') THEN
    IF TG_OP = 'INSERT' THEN RETURN NEW; ELSE RETURN OLD; END IF;
  END IF;
  IF r."phase"::text = 'RUN' AND TG_OP = 'INSERT' AND st = 'RUNNING' THEN RETURN NEW; END IF;
  IF r."phase"::text = 'UNDO' AND TG_OP = 'INSERT' AND st = 'UNDOING' THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'plat_import_row: kept for undo and the batch list (% of a % row refused while the batch is %)', TG_OP, r."phase", st USING ERRCODE = 'insufficient_privilege';
END $fn$;
-- CREATE OR REPLACE keeps the owner but resets SECURITY DEFINER and the pinned search_path: set them again as PF-10a did
-- (PF-12's wall: a firm table's trigger function runs as xr_wall_reader; tests/check_pf12_walls.ts), with PF-8b F4's
-- hand-over pair for RDS (tests/check_pf8b_f4_migrations.ts).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
BEGIN
  EXECUTE 'ALTER FUNCTION pf_import_row_open() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp';
  EXECUTE 'ALTER FUNCTION pf_import_row_open() OWNER TO xr_wall_reader';
  -- No one calls a trigger function directly; a trigger fires it without EXECUTE (PF-10a, break R2-F1).
  EXECUTE 'REVOKE ALL ON FUNCTION pf_import_row_open() FROM PUBLIC';
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;

-- Rollback (in this order; fresh review I2): (1) the batches first: no batch may be UNDOING or UNDONE and no UNDO row may
-- remain (`select count(*) from plat_import_row where phase::text = 'UNDO'` must be 0; UNDO rows are kept history, so a
-- rollback with any is refused by hand, never by deleting them); (2) DROP CONSTRAINT "plat_import_row_undo_shape";
-- (3) DROP CONSTRAINT "plat_import_row_outcome_shape" and ADD it again as PF-10a's migration wrote it (ERROR names no
-- record; before_image only on a RUN MERGE, read without ::text); (4) CREATE OR REPLACE pf_import_row_open() as PF-10a
-- wrote it, then the block above again (SECURITY DEFINER, pinned search_path, owner xr_wall_reader, REVOKE ALL FROM
-- PUBLIC, inside GRANT/REVOKE CREATE ON SCHEMA public TO xr_wall_reader), or check_pf12_walls fails; (5) the enum value
-- UNDO stays: PostgreSQL cannot drop an enum value, and an unused value is harmless (the Prisma enum keeps it).
