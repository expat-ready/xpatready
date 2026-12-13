-- AG17-OFFER (BACKLOG row AG17-OFFER, golden journey GJ7; AG-17-81; decisions P-954, P-967; Lead 5's answers on #6760):
-- the job offer an LMIA file generates from a firm template. Schema files prisma/schema/front-office-retainers.prisma (one
-- enum value) and prisma/schema/case-corporate.prisma (one new table), owner the runtime lane with the front-office baton.
-- Additive: one enum value, one new, empty, firm-owned table and one check on fo_retainer that every row already meets
-- (no row can hold the new value yet); no existing column, row or function changes.
--   * "FoRetainerKind" gains JOB_OFFER: a firm template of this kind carries the job placeholders (API check at upload).
--   * corp_job_offer: one generated offer on a file, keyed to its job by (case_id, firm_id) (never another firm's file);
--     the Word file's key and sha256, the PDF's when made (both or neither), the printed values, who and when. Its send
--     sets signature_request_id, sent_by and sent_at once, together; every other column is write-once (trigger).
--   * firm_id fills itself from the session's firm (app.firm_id), NOT NULL (P-588 (4)); PF-12's forced wall, the
--     firm-first gate and CS-98a's corp_firm_fixed() on the new table, as on the other corp_ tables.
-- Rollback: rollback.sql in this folder (an enum value cannot be dropped: it stays, unused).
-- Stamp: 20261213150000, after main's newest (20261213010000, CP1 portal switch), CS-98b's open 20261213120000 and
-- HUMAN-REVIEW-1's open 20261213140000 (#6767; re-stamped from 140000 on the tech lead's word on #6780).

-- AlterEnum
ALTER TYPE "FoRetainerKind" ADD VALUE IF NOT EXISTS 'JOB_OFFER';   -- IF NOT EXISTS: the rollback leaves it, so a re-apply runs (break m5, round 2)

-- CreateTable
CREATE TABLE "corp_job_offer" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "template_version" INTEGER NOT NULL,
    "file_key" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "pdf_key" TEXT,
    "pdf_sha256" TEXT,
    "values" JSONB NOT NULL,
    "signer_person_id" UUID,
    "signature_request_id" UUID,
    "sent_by" TEXT,
    "sent_at" TIMESTAMPTZ,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_job_offer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "corp_job_offer_firm_id_case_id_idx" ON "corp_job_offer"("firm_id", "case_id");
-- One offer per request (break m3, round 2): a request is never shared by two offers.
CREATE UNIQUE INDEX "corp_job_offer_signature_request_id_key" ON "corp_job_offer"("signature_request_id");

-- AddForeignKey
ALTER TABLE "corp_job_offer" ADD CONSTRAINT "corp_job_offer_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "corp_job"("case_id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
-- The template it was made from and the request it was sent as, each in the same firm (break m6 on #6780): never another
-- firm's template, never a request that does not exist. RESTRICT: neither is deleted under an offer.
ALTER TABLE "corp_job_offer" ADD CONSTRAINT "corp_job_offer_firm_id_template_id_fkey" FOREIGN KEY ("firm_id", "template_id") REFERENCES "fo_retainer_template"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "corp_job_offer" ADD CONSTRAINT "corp_job_offer_firm_id_signature_request_id_fkey" FOREIGN KEY ("firm_id", "signature_request_id") REFERENCES "fo_signature_request"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- The rules Prisma cannot say: the hashes' shape, the PDF's key and hash together, the send's three columns together,
-- a version from 1, words not empty.
ALTER TABLE "corp_job_offer" ADD CONSTRAINT "corp_job_offer_facts" CHECK (
  "sha256" ~ '^[0-9a-f]{64}$' AND btrim("file_key") <> '' AND btrim("created_by") <> '' AND "template_version" >= 1
  AND (("pdf_key" IS NULL) = ("pdf_sha256" IS NULL)) AND ("pdf_sha256" IS NULL OR "pdf_sha256" ~ '^[0-9a-f]{64}$')
  AND (("signature_request_id" IS NULL) = ("sent_by" IS NULL) AND ("signature_request_id" IS NULL) = ("sent_at" IS NULL)));

-- Write-once: an update may only set the send's three columns, once (from null); a sent offer never changes and is never
-- deleted, by itself or through its job's cascade (break M2 on #6780); an unsent draft may go. Once its case is gone (the
-- case's own delete, such as the demo reset, cascading through corp_job) the offer goes with it, as case_milestone_refuse_change
-- (review I4, break M1, round 2). signer_person_id is the signatory printed at generate, the one the send goes to (review I5).
CREATE FUNCTION corp_job_offer_write_once() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public."runtime_case" c WHERE c.id = OLD."case_id") THEN RETURN OLD; END IF;
  IF OLD."signature_request_id" IS NOT NULL THEN RAISE EXCEPTION 'corp_job_offer: a sent offer never changes'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF (NEW."id", NEW."case_id", NEW."template_id", NEW."template_version", NEW."file_key", NEW."sha256", NEW."pdf_key", NEW."pdf_sha256", NEW."values", NEW."signer_person_id", NEW."created_by", NEW."created_at")
     IS DISTINCT FROM (OLD."id", OLD."case_id", OLD."template_id", OLD."template_version", OLD."file_key", OLD."sha256", OLD."pdf_key", OLD."pdf_sha256", OLD."values", OLD."signer_person_id", OLD."created_by", OLD."created_at")
  THEN RAISE EXCEPTION 'corp_job_offer: only the send is written after the insert'; END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION corp_job_offer_write_once() FROM PUBLIC;
CREATE TRIGGER "corp_job_offer_write_once" BEFORE UPDATE OR DELETE ON "corp_job_offer" FOR EACH ROW EXECUTE FUNCTION corp_job_offer_write_once();

-- fo_retainer shares the kind type: a retainer is never a JOB_OFFER (a job offer is generated on the file, never drafted
-- from a prospect). Compared as text, so the check never uses the value added in this same transaction.
ALTER TABLE "fo_retainer" ADD CONSTRAINT "fo_retainer_kind_not_job_offer" CHECK ("kind"::text <> 'JOB_OFFER');

-- PF-12's wall and the firm-fixed trigger (CS-98a's corp_firm_fixed), as on the other corp_ tables.
ALTER TABLE "corp_job_offer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "corp_job_offer" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "corp_job_offer" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "corp_job_offer" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
CREATE TRIGGER "corp_firm_fixed" BEFORE UPDATE OF "firm_id" ON "corp_job_offer" FOR EACH ROW EXECUTE FUNCTION corp_firm_fixed();
