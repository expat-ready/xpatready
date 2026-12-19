-- CS-98d part 2 (R1.98; AG-17-41; Lead 21's answer 3 on CS-98d, 19 Dec): the refusal's root-cause category, a key of the
-- pack's REFUSAL_ROOT_CAUSE answer list (CS-98r), recorded optionally on a refused LMIA file. Additive: one nullable
-- column on corp_job, no backfill, no constraint (the route checks the code against the file's pinned release and accepts
-- it only with a refused decision).
-- AlterTable
ALTER TABLE "corp_job" ADD COLUMN     "refusal_root_cause_ref" TEXT;
