-- SA4-TAXNUM (BACKLOG row SA4-TAXNUM, R1.21; SA-4-60, -61; schema file prisma/schema/platform-firm-tax.prisma, the platform
-- baton): a firm's sales tax numbers, one row per firm, for every invoice we issue it.
-- Additive: one new table, its checks and PF-12's wall. No existing table, column, row or function changes.
--   * gst_hst_number: the CRA's GST/HST account number, "123456789 RT 0001" (9 digits, RT, 4 digits; compliance-trace
--     SA4-TX1, Official). Checked here too.
--   * qst_number: Quebec's QST number, "1234567890 TQ 0001" (Sample format, compliance-trace SA4-TX2). Checked here too.
--   * not_registered: the firm declares it is not registered; then it holds no number.
--   * firm_id: the firm's own row (key into platform_firm, RESTRICT, as platform_firm_export), filled and held by the
--     session's firm. platform.prisma gains only the Prisma back-relation `tax` (no column).
-- New, empty table: no data statement runs. Rollback: rollback.sql in this folder.
-- Stamp: 20261211120000, after main's newest (20261211053000, SA1-COUNTRY, merged 11 Dec 06:18 UTC; the tech lead's migration order).
CREATE TABLE "platform_firm_tax" (
    "firm_id" UUID NOT NULL,
    "gst_hst_number" TEXT,
    "qst_number" TEXT,
    "not_registered" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_firm_tax_pkey" PRIMARY KEY ("firm_id")
);
ALTER TABLE "platform_firm_tax" ADD CONSTRAINT "platform_firm_tax_firm_id_fkey" FOREIGN KEY ("firm_id") REFERENCES "platform_firm"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "platform_firm_tax" ADD CONSTRAINT "platform_firm_tax_formats" CHECK (
  ("gst_hst_number" IS NULL OR "gst_hst_number" ~ '^[0-9]{9} RT [0-9]{4}$') AND ("qst_number" IS NULL OR "qst_number" ~ '^[0-9]{10} TQ [0-9]{4}$')
  AND (NOT "not_registered" OR ("gst_hst_number" IS NULL AND "qst_number" IS NULL)));

ALTER TABLE "platform_firm_tax" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_firm_tax" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_firm_tax" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
