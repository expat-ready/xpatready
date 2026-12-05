-- PF-120 part 1 (map row 120, R1.120; SA-5-48, -49, -50, -4, -21, -22, -24, -25, -61): ExpatReady's own templates, our
-- console's side. Additive: three new tables (plat_template_catalogue, plat_template_draft, plat_template_version_note),
-- two enums, their rule triggers and walls, one new trigger on msg_template (a firm never gets its own copy of an
-- ExpatReady-owned email), and six system/* keys in PF-4s's plat_system_role_permission. No existing table, column,
-- function or row changes.
--
-- A published version stays PF-19a's write-once msg_template_version with no firm (the send path already uses it);
-- its note (author, publisher, time, change note, rollback) is held beside it, insert-only. A draft is a row of its own,
-- closed to every firm's session (SA-5-4), so no send and no firm ever reads one. The catalogue is readable by everyone
-- (a firm reads which ExpatReady templates exist) and written only outside a firm's session.
--
-- Keys (the team's names; holders: the Lead's ruling on Question 2, P-628, reversible; Sample until SA-07 Appendix A):
--   system/template:list, :read, :create, :edit, :publish, :test-send  the Platform Owner and the Content publisher.
-- Publishing or rolling back an ExpatReady-owned email needs the Platform Owner role besides (SA-5-24, SA-5-25): the
-- service checks it, and the note's trigger below refuses such a version from anyone else.
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).
-- CreateEnum
CREATE TYPE "PlatTemplateKind" AS ENUM ('AUTOMATIC', 'LIBRARY', 'EXPATREADY_EMAIL');

-- CreateEnum
CREATE TYPE "PlatTemplatePriority" AS ENUM ('MUST', 'GOOD');

-- CreateTable
CREATE TABLE "plat_template_catalogue" (
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "PlatTemplateKind" NOT NULL,
    "owning_module" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "priority" "PlatTemplatePriority" NOT NULL,
    "priority_feature" TEXT,
    "release" TEXT NOT NULL,
    "channels" "MsgChannel"[],
    "default_purpose" "MsgClass" NOT NULL,
    "firing_class" INTEGER,
    "feature_only" TEXT,
    "fields" JSONB NOT NULL,
    "must_keep" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_by" TEXT NOT NULL,
    "created_by_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plat_template_catalogue_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "plat_template_draft" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "channel" "MsgChannel" NOT NULL,
    "language" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "base_version" INTEGER NOT NULL,
    "author" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plat_template_draft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plat_template_version_note" (
    "version_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "publisher" TEXT NOT NULL,
    "publisher_name" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "rollback_of" INTEGER,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plat_template_version_note_pkey" PRIMARY KEY ("version_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plat_template_draft_key_channel_language_key" ON "plat_template_draft"("key", "channel", "language");

-- AddForeignKey
ALTER TABLE "plat_template_draft" ADD CONSTRAINT "plat_template_draft_key_fkey" FOREIGN KEY ("key") REFERENCES "plat_template_catalogue"("key") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plat_template_version_note" ADD CONSTRAINT "plat_template_version_note_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "msg_template_version"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "plat_template_version_note" ADD CONSTRAINT "plat_template_version_note_key_fkey" FOREIGN KEY ("key") REFERENCES "plat_template_catalogue"("key") ON DELETE RESTRICT ON UPDATE RESTRICT;


-- The facts each row must have (the service names them first, in words; these are the floor).
ALTER TABLE "plat_template_catalogue" ADD CONSTRAINT "plat_template_catalogue_facts_set" CHECK (
  "key" ~ '^[a-z0-9]+([._-][a-z0-9]+)*$' AND char_length("key") <= 120
  AND btrim("name") <> '' AND char_length("name") <= 200 AND btrim("owning_module") <> '' AND char_length("owning_module") <= 100
  AND btrim("recipient") <> '' AND char_length("recipient") <= 200 AND btrim("release") <> '' AND char_length("release") <= 50
  AND "channels" IS NOT NULL AND cardinality("channels") >= 1 AND array_position("channels", NULL) IS NULL
  AND (("kind" = 'AUTOMATIC') = ("firing_class" IS NOT NULL)) AND ("firing_class" IS NULL OR "firing_class" >= 1)
  AND "must_keep" IS NOT NULL AND ("kind" = 'EXPATREADY_EMAIL' OR cardinality("must_keep") = 0)
  AND jsonb_typeof("fields") = 'object'
  AND ("feature_only" IS NULL OR ("feature_only" ~ '^[a-z][a-z0-9_.-]*$' AND char_length("feature_only") <= 100))
  AND ("priority_feature" IS NULL OR ("priority_feature" ~ '^[a-z][a-z0-9_.-]*$' AND char_length("priority_feature") <= 100))
  AND btrim("created_by_name") <> '' AND msg_actor_ok("created_by"));
ALTER TABLE "plat_template_draft" ADD CONSTRAINT "plat_template_draft_facts_set" CHECK (
  "language" ~ '^[a-z]{2}(-[A-Z]{2})?$' AND "base_version" >= 0 AND char_length("body") <= 20000
  AND ("subject" IS NULL OR char_length("subject") <= 1200) AND btrim("author_name") <> '' AND msg_actor_ok("author"));
ALTER TABLE "plat_template_version_note" ADD CONSTRAINT "plat_template_version_note_facts_set" CHECK (
  btrim("note") <> '' AND char_length("note") <= 500 AND ("rollback_of" IS NULL OR "rollback_of" >= 1)
  AND btrim("author_name") <> '' AND btrim("publisher_name") <> '' AND msg_actor_ok("author") AND msg_actor_ok("publisher"));

-- Write-once: a catalogue entry and a version's note are never changed, deleted or truncated (Retire: SA-5-95, later).
CREATE FUNCTION plat_template_kept() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  RAISE EXCEPTION 'plat_template_kept: % is never changed or deleted (% refused)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'insufficient_privilege';
END $fn$;
CREATE TRIGGER "plat_template_catalogue_kept" BEFORE UPDATE OR DELETE ON "plat_template_catalogue" FOR EACH ROW EXECUTE FUNCTION plat_template_kept();
CREATE TRIGGER "plat_template_catalogue_no_truncate" BEFORE TRUNCATE ON "plat_template_catalogue" FOR EACH STATEMENT EXECUTE FUNCTION plat_template_kept();
CREATE TRIGGER "plat_template_version_note_kept" BEFORE UPDATE OR DELETE ON "plat_template_version_note" FOR EACH ROW EXECUTE FUNCTION plat_template_kept();
CREATE TRIGGER "plat_template_version_note_no_truncate" BEFORE TRUNCATE ON "plat_template_version_note" FOR EACH STATEMENT EXECUTE FUNCTION plat_template_kept();

-- SA-5-50: an ExpatReady-owned email is never a firm's to own. A new entry of that kind is refused while any firm has its
-- own template of that key, and a firm's own template of an ExpatReady email's key is refused. Both checks take one lock
-- per key first (review n2, breaker m6), so a catalogue entry and a firm's first template of the same key never both pass:
-- the second waits for the first to commit, then its check (a fresh snapshot per statement) sees it.
CREATE FUNCTION plat_template_catalogue_new() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  NEW.created_at := clock_timestamp();
  PERFORM pg_advisory_xact_lock(hashtext('pf120_template_key'), hashtext(NEW.key));
  IF NEW.kind = 'EXPATREADY_EMAIL' AND EXISTS (SELECT 1 FROM msg_template t WHERE t.key = NEW.key AND t.firm_id IS NOT NULL) THEN
    RAISE EXCEPTION 'plat_template_catalogue: % has a firm''s own template; an ExpatReady-owned email is never a firm''s', NEW.key USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_template_catalogue_new" BEFORE INSERT ON "plat_template_catalogue" FOR EACH ROW EXECUTE FUNCTION plat_template_catalogue_new();
CREATE FUNCTION plat_template_firm_copy() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.firm_id IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('pf120_template_key'), hashtext(NEW.key));
  IF EXISTS (SELECT 1 FROM plat_template_catalogue c WHERE c.key = NEW.key AND c.kind = 'EXPATREADY_EMAIL') THEN
    RAISE EXCEPTION 'msg_template: % is an ExpatReady-owned email; no firm edits, resets or switches it off (SA-5-50)', NEW.key USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "pf120_no_firm_copy" BEFORE INSERT OR UPDATE ON "msg_template" FOR EACH ROW EXECUTE FUNCTION plat_template_firm_copy();

-- A draft is in one of its entry's channels.
CREATE FUNCTION plat_template_draft_ok() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM plat_template_catalogue c WHERE c.key = NEW.key AND NEW.channel = ANY (c.channels)) THEN
    RAISE EXCEPTION 'plat_template_draft: % is not a channel of %', NEW.channel, NEW.key USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_template_draft_ok" BEFORE INSERT OR UPDATE ON "plat_template_draft" FOR EACH ROW EXECUTE FUNCTION plat_template_draft_ok();

-- A note sits beside a platform version (no firm) of its own key; an ExpatReady email's version is published by a staff
-- member holding the Platform Owner role at that moment (SA-5-24, SA-5-25). The time is the database's.
CREATE FUNCTION plat_template_version_note_ok() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_firm uuid; v_key text; e_kind "PlatTemplateKind";
BEGIN
  SELECT v.firm_id, t.key INTO v_firm, v_key FROM msg_template_version v JOIN msg_template t ON t.id = v.template_id WHERE v.id = NEW.version_id;
  IF NOT FOUND OR v_firm IS NOT NULL OR v_key IS DISTINCT FROM NEW.key THEN
    RAISE EXCEPTION 'plat_template_version_note: version % is not a platform version of %', NEW.version_id, NEW.key USING ERRCODE = 'foreign_key_violation';
  END IF;
  SELECT c.kind INTO e_kind FROM plat_template_catalogue c WHERE c.key = NEW.key;
  IF e_kind = 'EXPATREADY_EMAIL' AND NOT EXISTS (
       SELECT 1 FROM plat_system_staff s JOIN plat_system_role_grant g ON g.staff_id = s.id
       WHERE 'staff:' || s.id::text = NEW.publisher AND s.status = 'ACTIVE' AND g.role_code = 'platform-owner' AND g.ended_at IS NULL) THEN
    RAISE EXCEPTION 'plat_template_version_note: a version of an ExpatReady-owned email is published by a Platform Owner (SA-5-24)' USING ERRCODE = 'insufficient_privilege';
  END IF;
  NEW.at := clock_timestamp();
  RETURN NEW;
END $fn$;
CREATE TRIGGER "plat_template_version_note_ok" BEFORE INSERT ON "plat_template_version_note" FOR EACH ROW EXECUTE FUNCTION plat_template_version_note_ok();

-- The rule triggers read across the walls (a firm's msg_template rows, our staff's grants): they run as xr_wall_reader
-- (BYPASSRLS, owns no table), search_path pinned with pg_temp last, as FO-14's.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['plat_template_catalogue_new()', 'plat_template_firm_copy()', 'plat_template_draft_ok()', 'plat_template_version_note_ok()'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
  END LOOP;
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;

-- The app's roles never change or remove an entry or a note (the drafts are changed and removed by a publish).
REVOKE UPDATE, DELETE, TRUNCATE ON "plat_template_catalogue", "plat_template_version_note" FROM xr_data;
REVOKE TRUNCATE ON "plat_template_draft" FROM xr_data;
-- Walls: drafts and notes are closed to every session acting for a firm (SA-5-4: a firm never sees a draft); the catalogue
-- is read by everyone and written only outside a firm's session.
ALTER TABLE "plat_template_catalogue" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_template_catalogue" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_template_read" ON "plat_template_catalogue" FOR SELECT USING (true);
CREATE POLICY "plat_template_no_firm" ON "plat_template_catalogue" FOR INSERT WITH CHECK (platform_session_firm() IS NULL);
ALTER TABLE "plat_template_draft" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_template_draft" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_template_no_firm" ON "plat_template_draft" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
ALTER TABLE "plat_template_version_note" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_template_version_note" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_template_no_firm" ON "plat_template_version_note" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);

-- The six keys, in one DO statement (PF-8b F7's one shape, as PF-115's).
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
  INSERT INTO "plat_system_role_permission" ("role_code", "permission_key")
    SELECT r.code, 'system/template:' || k FROM unnest(ARRAY['platform-owner', 'platform-content-publisher']) r(code), unnest(ARRAY['list', 'read', 'create', 'edit', 'publish', 'test-send']) k;
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
