-- SA1B-VALIDITY (SA-1B-22, SA-1B-155, SA-1B-156; CR-580): document validity against the filing date and the stay.
-- Additive, both nullable: an existing type reads null and keeps today's rule (CS-D7); an existing filing has no target
-- filing date and is checked against today. Like the other type defaults, only a draft may carry a reference day without
-- its official citation (AGENTS rule 4, P-170).
ALTER TABLE "document_type" ADD COLUMN "expiry_reference" TEXT;
ALTER TABLE "document_type"
  ADD CONSTRAINT "document_type_expiry_reference_check" CHECK ("expiry_reference" IS NULL OR "expiry_reference" IN ('SUBMISSION', 'END_OF_STAY')),
  ADD CONSTRAINT "document_type_expiry_reference_cited_check" CHECK (
    "status" = 'DRAFT'
    OR "expiry_reference" IS NULL
    OR (length(regexp_replace(coalesce("defaults_source_quote", ''), '[[:space:]]', '', 'g')) >= 3 AND length(regexp_replace(coalesce("defaults_source_file", ''), '[[:space:]]', '', 'g')) >= 3)
  );

ALTER TABLE "filing" ADD COLUMN "target_filing_on" DATE;
