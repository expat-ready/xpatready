-- QA-906 fact types rollback (not a migration). In one transaction, after the code using it is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261207020000_library-score-grids__qa906_fact_types/rollback.sql
-- A grid imported with fact_types then reads back without them: import its file again.
ALTER TABLE "score_ruleset" DROP CONSTRAINT "score_ruleset_fact_types_ok", DROP COLUMN "fact_types";
DROP FUNCTION score_fact_types_ok(jsonb);
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261207020000_library-score-grids__qa906_fact_types';
