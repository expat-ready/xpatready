-- CS-D1 part 1 (Release 1 rows R1.64, R1.66; BACKLOG CS-D1; brief design/briefs/CS-D1.md part 1; AG-9-16@32dbcf66,
-- AG-9-17@d5ea489d; P-600): a case document's file moves to FilesPort, under its case's firm.
--   * firm_id (uuid, required): the platform firm of the document's case, backfilled through the person's case
--     (case_document.subject_id -> case_participant.firm_id, which CS-W2 part cases made required). A row whose person is
--     on no case, or on cases of two firms, stops the migration with its id listed (at most 20). New rows set it in code
--     from the case reached for the actor (CS-W2 part 7 later adds the default, the fill and the keys).
--   * storage_key (text, null): the FilesPort key, in FileKey's shape (ports/files.ts: lower-case segments, at most 300).
--     It cannot be backfilled by SQL (the bytes move): tools/csd1-move-documents.ts copies each old file and sets it.
--   * path becomes nullable and stays until the move tool reports zero left; a row keeps a key or a path (a CHECK).
-- Stamped after main's newest (20261202120000_platform-client-identity__pf4pa_client_credential). No function is added.
-- Rollback: rollback.sql in this folder (Prisma reads only migration.sql).

ALTER TABLE "case_document" ADD COLUMN "firm_id" UUID;
ALTER TABLE "case_document" ADD COLUMN "storage_key" TEXT;
ALTER TABLE "case_document" ALTER COLUMN "path" DROP NOT NULL;

-- The backfill, the stop and the required column in one statement, so one transaction also under psql -f.
DO $csd1$
DECLARE bad text;
BEGIN
  LOCK TABLE case_document, case_participant IN SHARE ROW EXCLUSIVE MODE;
  UPDATE case_document d SET firm_id = f.firm_id
    FROM (SELECT subject_id, min(firm_id::text)::uuid AS firm_id FROM case_participant WHERE firm_id IS NOT NULL
          GROUP BY subject_id HAVING count(DISTINCT firm_id) = 1) f
   WHERE f.subject_id = d.subject_id AND d.firm_id IS NULL;
  SELECT string_agg(x, ', ') INTO bad FROM (
    SELECT 'case_document ' || d.id || CASE WHEN (SELECT count(DISTINCT p.firm_id) FROM case_participant p WHERE p.subject_id = d.subject_id) > 1
      THEN ' (its person is on cases of two firms)' ELSE ' (its person is on no case)' END x
    FROM case_document d WHERE d.firm_id IS NULL ORDER BY d.id LIMIT 20) q;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'CS-D1 part 1 stopped: % (fix the rows, then: npx prisma migrate resolve --rolled-back 20261203060000_evidence__csd1_case_document_store, and migrate again)', bad
      USING ERRCODE = '23514';
  END IF;
  ALTER TABLE "case_document" ALTER COLUMN "firm_id" SET NOT NULL;
END $csd1$;

ALTER TABLE "case_document" ADD CONSTRAINT "case_document_storage_key_check"
  CHECK ("storage_key" IS NULL OR (char_length("storage_key") <= 300 AND "storage_key" ~ '^[a-z0-9][a-z0-9._-]*(/[a-z0-9][a-z0-9._-]*)*$'
         AND "storage_key" !~ '(^|/)\.\.?(/|$)'));
ALTER TABLE "case_document" ADD CONSTRAINT "case_document_file_check" CHECK ("storage_key" IS NOT NULL OR "path" IS NOT NULL);

-- CreateIndex
CREATE INDEX "case_document_firm_id_idx" ON "case_document"("firm_id");
