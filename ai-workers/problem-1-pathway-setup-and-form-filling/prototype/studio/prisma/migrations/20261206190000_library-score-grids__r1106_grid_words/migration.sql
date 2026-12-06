-- migration · R1.106 QA-899, QA-901 (qa capability R1.106 on #5479; Lead 43's ruling there, 7 Dec 00:1x IST: Sample
-- wording, labelled "(Sample wording)"). Schema: prisma/schema/library-score-grids.prisma. Additive only: one column on
-- score_factor and one on score_ruleset, both null for every existing row, so no stored grid, hash or release changes
-- (engine/score-grids.ts gridOf writes the keys back only when set). Stamp 20261206190000, after main's newest
-- (20261206094900); area library-score-grids.
--   * score_factor.label: the factor's name in words (1 to 200 characters), shown on its score line, or null.
--   * score_ruleset.fact_words: {fact key: words} for the facts the grid reads, or null. The import checks each key is
--     read by the grid (api/src/library-score-grids.ts gridProblems); the database keeps the shape.
-- The write wall is unchanged: new columns on tables xr_data already cannot write.
-- Rollback (as the migration's owner): ALTER TABLE "score_factor" DROP COLUMN "label"; ALTER TABLE "score_ruleset"
--   DROP COLUMN "fact_words"; DROP FUNCTION score_fact_words_ok(jsonb); delete this folder's row from _prisma_migrations.
--   A grid imported with either set then reads back without them (its hash no longer matches: import it again).

-- AlterTable
ALTER TABLE "score_factor" ADD COLUMN "label" TEXT;
ALTER TABLE "score_factor" ADD CONSTRAINT "score_factor_label_ok" CHECK ("label" IS NULL OR char_length(btrim("label")) BETWEEN 1 AND 200);

-- AlterTable
ALTER TABLE "score_ruleset" ADD COLUMN "fact_words" JSONB;

CREATE FUNCTION score_fact_words_ok(w jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $fn$
DECLARE k text; v jsonb; n int := 0;
BEGIN
  IF w IS NULL THEN RETURN true; END IF;
  IF jsonb_typeof(w) <> 'object' THEN RETURN false; END IF;
  FOR k, v IN SELECT * FROM jsonb_each(w) LOOP
    n := n + 1;
    IF k !~ '^[a-z][a-z0-9_.]{0,119}$' OR jsonb_typeof(v) <> 'string' OR char_length(btrim(v #>> '{}')) NOT BETWEEN 1 AND 500 THEN RETURN false; END IF;
  END LOOP;
  RETURN n BETWEEN 1 AND 200;
EXCEPTION WHEN others THEN RETURN false;
END $fn$;
ALTER TABLE "score_ruleset" ADD CONSTRAINT "score_ruleset_fact_words_ok" CHECK (score_fact_words_ok("fact_words"));
