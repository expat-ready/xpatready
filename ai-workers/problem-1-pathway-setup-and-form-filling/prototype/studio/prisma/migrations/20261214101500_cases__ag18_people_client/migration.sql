-- AG18-PEOPLE point (2) (R1.35; AG-18-85; AG18-D13): a people-import row marked as a client becomes a case client. Two
-- nullable columns on case_client, so no existing row changes; two partial indexes.
--   * old_system_number: the client's number in the firm's old system, kept as "Old system number" (AG18-D13: the client
--     number is never imported, ExpatReady assigns it from the firm's one counter). Only an imported client carries one;
--     unique in the firm, compared in upper case; the index is also for AG18-CASE's later match (AG18-PEOPLE (6)).
--   * import_batch_id: the people-import batch that made this client (PF-10b's plat_import_batch, no foreign key: the
--     engine's tables are the platform's), so the batch's undo removes only the client it made, and keeps one a case uses.
ALTER TABLE "case_client"
  ADD COLUMN "old_system_number" TEXT,
  ADD COLUMN "import_batch_id" UUID;
ALTER TABLE "case_client" ADD CONSTRAINT "case_client_old_system_number_ok" CHECK ("old_system_number" IS NULL OR ("import_batch_id" IS NOT NULL AND char_length("old_system_number") BETWEEN 1 AND 100 AND "old_system_number" = btrim("old_system_number") AND "old_system_number" !~ '[[:cntrl:]]'));
-- Unique in the firm (review r1 I2): two imports at once cannot give two clients one old number (no existing row has one).
CREATE UNIQUE INDEX "case_client_firm_id_old_system_number_key" ON "case_client"("firm_id", upper("old_system_number")) WHERE "old_system_number" IS NOT NULL;
CREATE INDEX "case_client_import_batch_id_idx" ON "case_client"("import_batch_id", "fo_person_id") WHERE "import_batch_id" IS NOT NULL;
