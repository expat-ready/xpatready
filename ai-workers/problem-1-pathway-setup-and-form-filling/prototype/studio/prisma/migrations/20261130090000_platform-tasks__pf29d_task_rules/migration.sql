-- R1.75 part 2 (PF-29d; #3635's round-6 break report m1-m3): plat_task's rules made as tight as the task service's.
-- Additive (P-600): new checks, one new trigger and grants on the table PF-29a made; no column, row or old rule changes.
-- SQLSTATE 23514 (check_violation) for a broken rule.
ALTER TABLE "plat_task"
  -- m3: the stored title and category are trimmed (the service stores them so), and a title is not only blank-looking
  -- characters (no-break, zero-width, ideographic and Hangul fillers, BOM, blank braille; break p2a m3).
  ADD CONSTRAINT "plat_task_title_trimmed_check" CHECK ("title" = btrim("title") AND char_length(btrim("title", U&' \00A0\200B\3000\FEFF\115F\1160\3164\FFA0\2800')) >= 1),
  ADD CONSTRAINT "plat_task_category_trimmed_check" CHECK ("category" IS NULL OR ("category" = btrim("category") AND char_length(btrim("category", U&' \00A0\200B\3000\FEFF\115F\1160\3164\FFA0\2800')) >= 1)),
  -- m3: a due zone is a region name (Area/City) or UTC, as the service stores them; never a POSIX string, localtime or Factory.
  ADD CONSTRAINT "plat_task_due_zone_name_check" CHECK ("due_zone" IS NULL OR "due_zone" ~ '^([A-Z][A-Za-z]*(/[A-Za-z0-9_+-]+)+|UTC)$'),
  -- m3: who and when are set together and only on a completed task; an assignee and who assigned are set together.
  ADD CONSTRAINT "plat_task_completed_pair_check" CHECK ("status" = 'COMPLETED' OR ("completed_at" IS NULL AND "completed_by" IS NULL)),
  ADD CONSTRAINT "plat_task_assigned_pair_check" CHECK (("assignee_staff_id" IS NULL) = ("assigned_by" IS NULL)),
  ADD CONSTRAINT "plat_task_actor_named_check" CHECK (char_length(btrim("created_by")) >= 1 AND ("completed_by" IS NULL OR char_length(btrim("completed_by")) >= 1) AND ("assigned_by" IS NULL OR char_length(btrim("assigned_by")) >= 1)),
  -- m2: only a closed task is archived.
  ADD CONSTRAINT "plat_task_archived_closed_check" CHECK ("archived_at" IS NULL OR "status" IN ('COMPLETED', 'CANCELLED'));
-- m2: an archive is set once and never taken back, and an archived task does not change again.
CREATE FUNCTION plat_task_archive_once() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."archived_at" IS NOT NULL THEN
    RAISE EXCEPTION 'plat_task: an archived task does not change' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "plat_task_archive_once" BEFORE UPDATE ON "plat_task" FOR EACH ROW EXECUTE FUNCTION plat_task_archive_once();
-- PF-12: trigger functions run as xr_wall_reader, search_path pinned; PF-8b F4 (RDS): CREATE on public only for the hand-over.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION plat_task_archive_once() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION plat_task_archive_once() OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
-- m1: nobody calls the definer functions directly (a temp table's trigger could ask them about another firm's staff); the
-- triggers keep firing (EXECUTE is checked only when a trigger is made), as money_invoice_bill_to_frozen does.
REVOKE ALL ON FUNCTION plat_task_assignee_in_firm(), plat_task_write(), plat_task_archive_once() FROM PUBLIC;
