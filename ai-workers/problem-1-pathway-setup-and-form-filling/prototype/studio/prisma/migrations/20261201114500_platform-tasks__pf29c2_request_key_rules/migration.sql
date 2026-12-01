-- R1.75 part 2c (PF-29c; STANDARDS §4 "[M] Idempotent creates"; #4421's carried items): plat_task gets the request key a
-- repeated POST /api/platform/tasks is matched by, and two rules the task service already keeps.
-- Additive (P-600): two NULL columns on PF-29a's table (existing tasks keep NULL), one partial unique index, four checks,
-- one trigger; no row or old rule changes. SQLSTATE 23514 (check_violation) for a broken rule.
--   * one task per (firm, request key); the key and its SHA-256 come together, the key 1-255 visible ASCII characters,
--     the hash 64 lowercase hex (as plat_complaint, PF-21i), and they never change once the task is made;
--   * NOT VALID (part 2c review r1 I2): rows already saved are not scanned (part 1 trimmed with String.trim, which keeps
--     Hangul fillers and blank braille), so no saved row can stop this migration; every new or changed row is checked;
--   * a title or category has no blank-looking padding (no-break, ideographic and Hangul fillers, blank braille, tab and
--     line ends), and holds a letter or digit: something remains once ASCII punctuation, spaces, blank-looking and
--     hidden characters and the emoji blocks are taken out. This backstop does not use the database's locale (Mac, CI and
--     cloud copies differ), so it is coarser than the service's \p{L}\p{N} test, which stays the rule.
-- Rollback (in this order): DROP TRIGGER "plat_task_request_kept" ON "plat_task"; DROP FUNCTION plat_task_request_kept();
--   DROP INDEX "plat_task_firm_request_key"; ALTER TABLE "plat_task" DROP CONSTRAINT "plat_task_request_shape_check",
--   DROP CONSTRAINT "plat_task_title_unpadded_check", DROP CONSTRAINT "plat_task_category_unpadded_check",
--   DROP CONSTRAINT "plat_task_words_check", DROP COLUMN "request_hash", DROP COLUMN "request_key"; delete this folder's
--   row from _prisma_migrations.

-- AlterTable
ALTER TABLE "plat_task" ADD COLUMN "request_key" TEXT, ADD COLUMN "request_hash" TEXT;

ALTER TABLE "plat_task"
  ADD CONSTRAINT "plat_task_request_shape_check" CHECK (
    ("request_key" IS NULL AND "request_hash" IS NULL)
    OR ("request_key" IS NOT NULL AND "request_hash" IS NOT NULL AND "request_key" ~ '^[!-~]{1,255}$' AND "request_hash" ~ '^[0-9a-f]{64}$')),
  ADD CONSTRAINT "plat_task_title_unpadded_check" CHECK ("title" = btrim("title", U&' \00A0\3000\115F\1160\3164\FFA0\2800\0009\000A\000D')) NOT VALID,
  ADD CONSTRAINT "plat_task_category_unpadded_check" CHECK ("category" IS NULL OR "category" = btrim("category", U&' \00A0\3000\115F\1160\3164\FFA0\2800\0009\000A\000D')) NOT VALID,
  ADD CONSTRAINT "plat_task_words_check" CHECK (
    char_length(regexp_replace("title", '[\u0001-\u002F\u003A-\u0040\u005B-\u0060\u007B-\u00A0\u00AD\u2000-\u206F\u3000-\u303F\uFEFF\u115F\u1160\u3164\uFFA0\u2800\uFE00-\uFE0F\u2190-\u2BFF\U0001F000-\U0001FAFF\U000E0000-\U000E007F]', '', 'g')) >= 1
    AND ("category" IS NULL OR char_length(regexp_replace("category", '[\u0001-\u002F\u003A-\u0040\u005B-\u0060\u007B-\u00A0\u00AD\u2000-\u206F\u3000-\u303F\uFEFF\u115F\u1160\u3164\uFFA0\u2800\uFE00-\uFE0F\u2190-\u2BFF\U0001F000-\U0001FAFF\U000E0000-\U000E007F]', '', 'g')) >= 1)) NOT VALID;

-- One task per firm and request key; tasks made without a key are outside the index.
CREATE UNIQUE INDEX "plat_task_firm_request_key" ON "plat_task" ("firm_id", "request_key") WHERE "request_key" IS NOT NULL;

-- The key and its hash never change once the task is made (a repeat must always find the task it made).
CREATE FUNCTION plat_task_request_kept() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."request_key" IS DISTINCT FROM OLD."request_key" OR NEW."request_hash" IS DISTINCT FROM OLD."request_hash" THEN
    RAISE EXCEPTION 'plat_task: the request key and its hash are set when the task is made and never change' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "plat_task_request_kept" BEFORE UPDATE ON "plat_task" FOR EACH ROW EXECUTE FUNCTION plat_task_request_kept();
-- PF-12: trigger functions run as xr_wall_reader, search_path pinned; PF-8b F4 (RDS): CREATE on public only for the hand-over.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION plat_task_request_kept() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION plat_task_request_kept() OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
-- #3635 round-6 m1: nobody calls the definer function directly; the trigger keeps firing.
REVOKE ALL ON FUNCTION plat_task_request_kept() FROM PUBLIC;
