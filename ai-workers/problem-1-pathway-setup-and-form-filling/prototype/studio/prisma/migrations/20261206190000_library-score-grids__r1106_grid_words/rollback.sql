-- R1.106 grid words rollback (not a migration). In one transaction, after the code using it is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261206190000_library-score-grids__r1106_grid_words/rollback.sql
-- A grid imported with a factor label or fact_words then reads back without them: import its file again.
ALTER TABLE "score_factor" DROP CONSTRAINT "score_factor_label_ok", DROP COLUMN "label";
ALTER TABLE "score_ruleset" DROP CONSTRAINT "score_ruleset_fact_words_ok", DROP COLUMN "fact_words";
DROP FUNCTION score_fact_words_ok(jsonb);
DROP FUNCTION score_words_ok(text, int);
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261206190000_library-score-grids__r1106_grid_words';
