-- migration · AS-1x (R1.106; Lead 18's answer Q1 on #4946, 4 Dec: the grid language Express Entry needs, before AS-1c's
-- data). Schema: prisma/schema/library-score-grids.prisma. Additive only: two columns on score_factor and one on
-- score_ruleset; every existing row keeps its meaning (combine 'ONE_OF', no cap group), so no stored grid, hash or
-- release changes. Stamp 20261204140000, after main's newest (20261204060000, P-600; area library-score-grids, SPD-2).
--   * score_factor.combine: 'ONE_OF' (the one band the facts match, as before) or 'SUM' (every matching band adds its
--     points, capped at the factor's maximum).
--   * score_factor.cap_group: the key of a cap group of its ruleset, or null.
--   * score_ruleset.cap_groups: the groups [{key, maximum, with_spouse_maximum?, source_ref}], or null. Cited or Sample,
--     checked by the import (api/src/library-score-grids.ts gridProblems), as every other row of the file.
-- The write wall is unchanged: new columns on tables xr_data already cannot write.
-- Rollback (as the migration's owner): ALTER TABLE "score_factor" DROP COLUMN "combine", DROP COLUMN "cap_group";
--   ALTER TABLE "score_ruleset" DROP COLUMN "cap_groups"; delete this folder's row from _prisma_migrations. Refuse the
--   rollback while a stored factor has combine 'SUM' or a cap group (its grid would change meaning).

-- AlterTable
ALTER TABLE "score_factor" ADD COLUMN "combine" TEXT NOT NULL DEFAULT 'ONE_OF',
ADD COLUMN "cap_group" TEXT;
ALTER TABLE "score_factor" ADD CONSTRAINT "score_factor_combine_ok" CHECK ("combine" IN ('ONE_OF', 'SUM'));

-- AlterTable
ALTER TABLE "score_ruleset" ADD COLUMN "cap_groups" JSONB;
