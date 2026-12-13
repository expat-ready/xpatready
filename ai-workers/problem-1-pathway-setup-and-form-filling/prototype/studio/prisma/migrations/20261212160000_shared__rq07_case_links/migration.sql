-- RQ-07 part 1 (BACKLOG row RQ-07, R1.3; AG-7-53 rules 1-6, AG-7-1 r9(b), P-492 (2); design/rq-rows-shape-2026-11-24.md §3;
-- schema file prisma/schema/case-links.prisma, owner the runtime lane): a link between two cases of one firm.
-- Additive: one new table with its keys, checks, indexes, two trigger functions and PF-12's wall. No existing table, row
-- or function changes. Named `shared` because case-links.prisma has no Mergify slot yet (migration-slots.py: a new schema
-- file's migrations take the strictest slot until `mergify --write` adds its own).
--   * case_link: firm, from case, to case, kind, status ACTIVE/ENDED, ended at and by, created by and at.
--   * Both cases keyed (case id, firm_id) into runtime_case (P-600's composite firm keys): a link across firms is refused
--     by the database, whatever writes it (AG-7-53 rule 3).
--   * Never deleted (rule 4): the only change is ACTIVE → ENDED once, with ended_at and ended_by (case_link_guard); the
--     app's roles hold no DELETE or TRUNCATE on it, and any other direct DELETE or TRUNCATE is refused; only a case's own removal (fixtures and restores) takes its links, through the
--     foreign key's cascade.
--   * One ACTIVE link per pair of cases and kind, whichever way round; a case is never linked to itself.
-- Rollback: rollback.sql in this folder.

CREATE TABLE "case_link" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "from_case_id" UUID NOT NULL,
    "to_case_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ,
    "ended_by" TEXT,
    CONSTRAINT "case_link_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "case_link_kind_ok" CHECK ("kind" IN ('WORKER_PERMIT', 'REAPPLICATION_OF', 'STREAM_CHANGED', 'RELATED')),
    CONSTRAINT "case_link_status_ok" CHECK (("status" = 'ACTIVE' AND "ended_at" IS NULL AND "ended_by" IS NULL)
      OR ("status" = 'ENDED' AND "ended_at" IS NOT NULL AND "ended_by" IS NOT NULL)),
    CONSTRAINT "case_link_not_self" CHECK ("from_case_id" <> "to_case_id"),
    CONSTRAINT "case_link_by_ok" CHECK ("created_by" ~ '^[A-Za-z0-9:._@-]{1,200}$' AND ("ended_by" IS NULL OR "ended_by" ~ '^[A-Za-z0-9:._@-]{1,200}$'))
);
CREATE INDEX "case_link_firm_id_from_case_id_idx" ON "case_link"("firm_id", "from_case_id");
CREATE INDEX "case_link_firm_id_to_case_id_idx" ON "case_link"("firm_id", "to_case_id");
CREATE UNIQUE INDEX "case_link_one_active" ON "case_link"("firm_id", LEAST("from_case_id", "to_case_id"), GREATEST("from_case_id", "to_case_id"), "kind") WHERE "status" = 'ACTIVE';
ALTER TABLE "case_link" ADD CONSTRAINT "case_link_from_case_id_firm_id_fkey" FOREIGN KEY ("from_case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "case_link" ADD CONSTRAINT "case_link_to_case_id_firm_id_fkey" FOREIGN KEY ("to_case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- A link is written ACTIVE, at the database's clock (break r1 m1); then only ACTIVE → ENDED, once, at the database's
-- clock; nothing else on the row ever changes.
CREATE FUNCTION case_link_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."status" <> 'ACTIVE' THEN
      RAISE EXCEPTION 'case_link: a link is made ACTIVE; it ends later' USING ERRCODE = 'check_violation';
    END IF;
    NEW."created_at" := now();
    RETURN NEW;
  END IF;
  IF OLD."status" <> 'ACTIVE' OR NEW."status" <> 'ENDED'
     OR (NEW."id", NEW."firm_id", NEW."from_case_id", NEW."to_case_id", NEW."kind", NEW."created_by", NEW."created_at")
        IS DISTINCT FROM (OLD."id", OLD."firm_id", OLD."from_case_id", OLD."to_case_id", OLD."kind", OLD."created_by", OLD."created_at") THEN
    RAISE EXCEPTION 'case_link: a link only ends, once (ACTIVE to ENDED); nothing else changes' USING ERRCODE = 'check_violation';
  END IF;
  NEW."ended_at" := now();
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION case_link_guard() FROM PUBLIC;
CREATE TRIGGER "case_link_guard" BEFORE INSERT OR UPDATE ON "case_link" FOR EACH ROW EXECUTE FUNCTION case_link_guard();

-- Never deleted: the app's roles hold no DELETE or TRUNCATE on the table (break r1 M1: a DELETE run from a trigger of the
-- caller's own passed the depth test alone), as PF-15b, PF-21b and PF-10a do for their kept tables. The cascade of a
-- case's own removal runs with the table owner's rights, inside the foreign key's trigger (depth 2), and passes; a DELETE
-- by any other role holding the right is refused at depth 1. TRUNCATE is refused outright.
CREATE FUNCTION case_link_kept() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP = 'TRUNCATE' OR pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'case_link: a link is never deleted; end it instead' USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END $fn$;
REVOKE ALL ON FUNCTION case_link_kept() FROM PUBLIC;
CREATE TRIGGER "case_link_kept" BEFORE DELETE ON "case_link" FOR EACH ROW EXECUTE FUNCTION case_link_kept();
CREATE TRIGGER "case_link_kept_truncate" BEFORE TRUNCATE ON "case_link" FOR EACH STATEMENT EXECUTE FUNCTION case_link_kept();
REVOKE DELETE, TRUNCATE ON "case_link" FROM xr_data;

-- PF-12's wall: a forced policy naming the session's firm and the firm-first gate.
ALTER TABLE "case_link" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "case_link" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "case_link" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "case_link" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');

-- PF-12 (CS-W4): every trigger function on a firm table runs as xr_wall_reader (BYPASSRLS, owns no table), SECURITY DEFINER
-- with search_path pinned, pg_temp last. PF-8b F4 (RDS): xr_wall_reader holds CREATE on public only while it takes them.
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
DO $readers$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['case_link_guard()', 'case_link_kept()'] LOOP
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp', f);
    EXECUTE format('ALTER FUNCTION %s OWNER TO xr_wall_reader', f);
  END LOOP;
END
$readers$;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
