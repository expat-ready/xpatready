-- migration · R1.106 QA-899, QA-901 (qa capability R1.106 on #5479; Lead 43's ruling there, 7 Dec 00:1x IST: Sample
-- wording, labelled "(Sample wording)"). Schema: prisma/schema/library-score-grids.prisma. Additive only: one column on
-- score_factor and one on score_ruleset, both null for every existing row, so no stored grid, hash or release changes
-- (engine/score-grids.ts gridOf writes the keys back only when set). Stamp 20261206190000, after main's newest
-- (20261206094900); area library-score-grids.
--   * score_factor.label: the factor's name in words (1 to 200 characters), shown on its score line, or null.
--   * score_ruleset.fact_words: {fact key: words} for the facts the grid reads, or null. The import checks each key is
--     read by the grid (api/src/library-score-grids.ts gridProblems); the database keeps the shape and refuses words that
--     are only blank or invisible characters (score_words_ok; which facts a grid reads is the import's check: the
--     tables are written only through the second person's approval, on the bypass use).
-- The write wall is unchanged: new columns on tables xr_data already cannot write.
-- Rollback (as the migration's owner): ALTER TABLE "score_factor" DROP COLUMN "label"; ALTER TABLE "score_ruleset"
--   DROP COLUMN "fact_words"; DROP FUNCTION score_fact_words_ok(jsonb), score_words_ok(text, int); delete this folder's row from _prisma_migrations.
--   A grid imported with either set then reads back without them (its hash no longer matches: import it again).

-- AlterTable
ALTER TABLE "score_factor" ADD COLUMN "label" TEXT;
-- Breaker minor 4, review r2 #7: words, never only blank, invisible or lone combining characters (spaces, no-break and
-- zero-width spaces, joiners, U+0300-U+036F, U+061C; breaker r2-3: U+20D0-U+20FF, U+FFFC, tags U+E0000-U+E007F), as the import's HIDDEN refuses them.
CREATE FUNCTION score_words_ok(w text, max_len int) RETURNS boolean LANGUAGE sql IMMUTABLE AS $fn$
  SELECT w IS NOT NULL AND char_length(w) BETWEEN 1 AND max_len
    AND regexp_replace(w, '[[:space:][:cntrl:]\u00A0\u00AD\u0300-\u036F\u061C\u034F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u2000-\u200F\u2028-\u202F\u205F-\u206F\u20D0-\u20FF\u2800\u3000\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFFC\U000E0000-\U000E007F]', '', 'g') <> ''
$fn$;
ALTER TABLE "score_factor" ADD CONSTRAINT "score_factor_label_ok" CHECK ("label" IS NULL OR score_words_ok("label", 200));

-- AlterTable
ALTER TABLE "score_ruleset" ADD COLUMN "fact_words" JSONB;

CREATE FUNCTION score_fact_words_ok(w jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $fn$
DECLARE k text; v jsonb; n int := 0;
BEGIN
  IF w IS NULL THEN RETURN true; END IF;
  IF jsonb_typeof(w) <> 'object' THEN RETURN false; END IF;
  FOR k, v IN SELECT * FROM jsonb_each(w) LOOP
    n := n + 1;
    IF k !~ '^[a-z][a-z0-9_.]{0,119}$' OR jsonb_typeof(v) <> 'string' OR NOT score_words_ok(v #>> '{}', 500) THEN RETURN false; END IF;
  END LOOP;
  RETURN n BETWEEN 1 AND 200;
EXCEPTION WHEN others THEN RETURN false;
END $fn$;
ALTER TABLE "score_ruleset" ADD CONSTRAINT "score_ruleset_fact_words_ok" CHECK (score_fact_words_ok("fact_words"));
