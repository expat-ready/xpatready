-- CP1-PORTAL-PAY (R1.62, R1.57; CP-1-60, MS-D6(3), MS-D22(1), AG10-D4): the portal's own pay link beside the emailed one,
-- so a signed-in client's payment to-do opens the same no-login pay page and the emailed link keeps working. Additive:
-- one nullable column on money_invoice (client money's own table), its shape check and one partial unique index. No
-- existing column, row, function or trigger changes (money_invoice_write freezes neither pay-link column).
--   * portal_pay_token_hash: the SHA-256 in hex of the pay token the portal issued last for this invoice, never the token
--     (as pay_link_token_hash, AG-6-14 rule 3). Written only by client money (CardPay.clientLink, the client's own issue);
--     a new portal issue replaces it, a staff pay link (pay_link_token_hash) never touches it, and it never touches that.
--   * Unique per firm when set (a partial index), as pay_link_token_hash: one token opens one invoice.
-- Rollback: rollback.sql.
ALTER TABLE "money_invoice" ADD COLUMN "portal_pay_token_hash" TEXT;
ALTER TABLE "money_invoice" ADD CONSTRAINT "money_invoice_portal_pay_check" CHECK ("portal_pay_token_hash" IS NULL OR "portal_pay_token_hash" ~ '^[0-9a-f]{64}$');
CREATE UNIQUE INDEX "money_invoice_portal_pay_token_hash" ON "money_invoice"("firm_id", "portal_pay_token_hash") WHERE "portal_pay_token_hash" IS NOT NULL;
