-- migration · AS-1x (R1.106; Lead 18's answer Q1 on #4946, 4 Dec: the grid language Express Entry needs, before AS-1c's
-- data). Schema: prisma/schema/library-score-grids.prisma. Additive only: two columns on score_factor and one on
-- score_ruleset; every existing row keeps its meaning (combine 'ONE_OF', no cap group), so no stored grid, hash or
-- release changes. Stamp 20261204140000, after main's newest (20261204060000, P-600; area library-score-grids, SPD-2).
--   * score_factor.combine: 'ONE_OF' (the one band the facts match, as before) or 'SUM' (every matching band adds its
--     points, capped at the factor's maximum).
--   * score_factor.cap_group: the key of a cap group of its ruleset, or null.
--   * score_ruleset.cap_groups: the groups [{key, maximum, with_spouse_maximum?, source_ref}], or null. Cited or Sample,
--     checked by the import (api/src/library-score-grids.ts gridProblems), as every other row of the file.
-- The database keeps them cited and whole (review round 1 Important 1, breaker minor 8): score_cap_groups_ok checks
-- cap_groups (null, or a non-empty array of {key, maximum >= 0, with_spouse_maximum >= 0 or absent, source_ref cited by
-- score_source_ref_ok or "Sample"}); a trigger refuses a factor whose cap_group its ruleset does not list.
-- The write wall is unchanged: new columns on tables xr_data already cannot write.
-- Rollback (as the migration's owner): ALTER TABLE "score_factor" DROP COLUMN "combine", DROP COLUMN "cap_group";
--   ALTER TABLE "score_ruleset" DROP COLUMN "cap_groups"; DROP TRIGGER score_factor_cap_group_known ON "score_factor";
--   DROP FUNCTION score_factor_cap_group_known(); DROP FUNCTION score_cap_groups_ok(jsonb); delete this folder's row from _prisma_migrations. Refuse the
--   rollback while a stored factor has combine 'SUM' or a cap group (its grid would change meaning).

-- AlterTable
ALTER TABLE "score_factor" ADD COLUMN "combine" TEXT NOT NULL DEFAULT 'ONE_OF',
ADD COLUMN "cap_group" TEXT;
ALTER TABLE "score_factor" ADD CONSTRAINT "score_factor_combine_ok" CHECK ("combine" IN ('ONE_OF', 'SUM'));

-- AlterTable
ALTER TABLE "score_ruleset" ADD COLUMN "cap_groups" JSONB;

-- The cap groups' own check (review round 1 Important 1).
CREATE FUNCTION score_cap_groups_ok(groups jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $fn$
DECLARE g jsonb;
BEGIN
  IF groups IS NULL THEN RETURN true; END IF;
  IF jsonb_typeof(groups) <> 'array' OR jsonb_array_length(groups) = 0 THEN RETURN false; END IF;
  FOR g IN SELECT * FROM jsonb_array_elements(groups) LOOP
    IF jsonb_typeof(g) <> 'object' OR coalesce(g->>'key', '') !~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$' THEN RETURN false; END IF;
    IF jsonb_typeof(g->'maximum') <> 'number' OR (g->>'maximum')::numeric < 0 OR (g->>'maximum')::numeric <> trunc((g->>'maximum')::numeric) THEN RETURN false; END IF;
    IF g ? 'with_spouse_maximum' AND (jsonb_typeof(g->'with_spouse_maximum') <> 'number' OR (g->>'with_spouse_maximum')::numeric < 0 OR (g->>'with_spouse_maximum')::numeric <> trunc((g->>'with_spouse_maximum')::numeric)) THEN RETURN false; END IF;
    IF NOT coalesce(g->'source_ref' = '"Sample"'::jsonb OR score_source_ref_ok(g->'source_ref', false), false) THEN RETURN false; END IF;   -- no source_ref: false, never NULL
  END LOOP;
  RETURN true;
EXCEPTION WHEN others THEN RETURN false;
END $fn$;
ALTER TABLE "score_ruleset" ADD CONSTRAINT "score_ruleset_cap_groups_ok" CHECK (score_cap_groups_ok("cap_groups"));

-- A factor names only a cap group its ruleset lists (a check cannot read another row: a trigger).
CREATE FUNCTION score_factor_cap_group_known() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.cap_group IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM score_ruleset r, jsonb_array_elements(coalesce(r.cap_groups, '[]'::jsonb)) g
    WHERE r.id = NEW.ruleset_id AND g->>'key' = NEW.cap_group) THEN
    RAISE EXCEPTION 'score_factor_cap_group_known: cap group % is not listed by its ruleset', NEW.cap_group USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER score_factor_cap_group_known BEFORE INSERT OR UPDATE OF cap_group, ruleset_id ON "score_factor" FOR EACH ROW EXECUTE FUNCTION score_factor_cap_group_known();
