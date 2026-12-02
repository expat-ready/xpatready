-- FO-6j (R1.61; BACKLOG row FO-6j; #4556 break M2, M3, m1): the signing link an invoice is paid through, kept on the
-- invoice so a signed link pays one invoice once. Additive: one nullable column on money_invoice (client money's own
-- table) and one partial unique index. No existing column, row, function or trigger changes.
--   * signing_signer_id: the client signer (fo_signer.id) whose signed link took this invoice's pay link; no foreign key
--     across the module wall (as case_id). Written once by client money (CardPay.signedLink: only where it is still
--     null), never by front office; an issued invoice may take it (money_invoice_write does not freeze it).
--   * One invoice per signer at most: a partial unique index, so two clicks or two links can never bind two invoices
--     to one link.
-- Rollback: rollback.sql.
ALTER TABLE "money_invoice" ADD COLUMN "signing_signer_id" UUID;
CREATE UNIQUE INDEX "money_invoice_signing_signer_id" ON "money_invoice"("firm_id", "signing_signer_id") WHERE "signing_signer_id" IS NOT NULL;
