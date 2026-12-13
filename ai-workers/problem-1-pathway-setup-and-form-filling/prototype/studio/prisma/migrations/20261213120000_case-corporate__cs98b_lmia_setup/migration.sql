-- CS-98b part 1 (R1.98; AG-17-8, -9, -10, -11, -55, BR-6, BR-16): the LMIA file's set-up columns on corp_job and the
-- warning passes. Additive: eight nullable columns and one new table (firm-owned and walled as CS-98a's seven).
-- AlterTable
ALTER TABLE "corp_job" ADD COLUMN     "placed_at" TIMESTAMPTZ,
ADD COLUMN     "placed_by" TEXT,
ADD COLUMN     "placed_step" "corp_step",
ADD COLUMN     "prevailing_wage_source" TEXT,
ADD COLUMN     "stream_reason" TEXT,
ADD COLUMN     "threshold_read" JSONB,
ADD COLUMN     "workforce_low_wage" INTEGER,
ADD COLUMN     "workforce_total" INTEGER;

-- CreateTable
CREATE TABLE "corp_warning_pass" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "reason" TEXT,
    "passed_by" TEXT NOT NULL,
    "passed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_warning_pass_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "corp_warning_pass_firm_id_case_id_code_fingerprint_key" ON "corp_warning_pass"("firm_id", "case_id", "code", "fingerprint");

-- AddForeignKey
ALTER TABLE "corp_warning_pass" ADD CONSTRAINT "corp_warning_pass_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "corp_job"("case_id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;


-- The rules Prisma cannot say: whole figures, the low-wage workers within the workforce, the override's three columns
-- together, no empty words; a pass's level is one of the four; a CRITICAL is never passed without a reason (BR-6).
ALTER TABLE "corp_job" ADD CONSTRAINT "corp_job_setup_facts" CHECK (
  ("workforce_total" IS NULL OR "workforce_total" >= 0) AND ("workforce_low_wage" IS NULL OR ("workforce_low_wage" >= 0 AND "workforce_total" IS NOT NULL AND "workforce_low_wage" <= "workforce_total"))
  AND ("stream_reason" IS NULL OR btrim("stream_reason") <> '') AND ("prevailing_wage_source" IS NULL OR btrim("prevailing_wage_source") <> '')
  AND (("placed_step" IS NULL) = ("placed_by" IS NULL) AND ("placed_step" IS NULL) = ("placed_at" IS NULL)));
ALTER TABLE "corp_warning_pass" ADD CONSTRAINT "corp_warning_pass_facts" CHECK (
  "level" IN ('CRITICAL', 'MAJOR', 'MINOR', 'INFO') AND btrim("code") <> '' AND btrim("fingerprint") <> '' AND btrim("passed_by") <> ''
  AND ("level" <> 'CRITICAL' OR ("reason" IS NOT NULL AND btrim("reason") <> '')));

-- PF-12's wall and the firm-fixed trigger (CS-98a's corp_firm_fixed), as on the other corp_ tables.
ALTER TABLE "corp_warning_pass" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "corp_warning_pass" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "corp_warning_pass" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "corp_warning_pass" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
CREATE TRIGGER "corp_firm_fixed" BEFORE UPDATE OF "firm_id" ON "corp_warning_pass" FOR EACH ROW EXECUTE FUNCTION corp_firm_fixed();
