-- CP1-PORTAL-PAY (R1.62, R1.57; CP-1-60, MS-D6(3), MS-D22(1), AG10-D4): the portal's own pay link beside the emailed one,
-- so a signed-in client's payment to-do opens the same no-login pay page and the emailed link keeps working. Additive:
-- one nullable column on money_invoice (client money's own table), its shape check and one partial unique index. No
-- existing column, row, function or trigger changes (money_invoice_write freezes neither pay-link column).
--   * portal_pay_token_hash: the SHA-256 in hex of the pay token the portal issued last for this invoice, never the token
--     (as pay_link_token_hash, AG-6-14 rule 3). Written only by client money (CardPay.clientLink, the client's own issue);
--     a new portal issue replaces it, a staff pay link (pay_link_token_hash) never touches it, and it never touches that.
--   * Unique per firm when set (a partial index), as pay_link_token_hash: one token opens one invoice.
--   * pay_page_link_hash, pay_page_turn (break M1 on #7188): which live link (its SHA-256) made the invoice's newest hosted
--     card page, and a count of switches between links. Each new page expires every other page of the invoice, and the
--     processor answers a repeated idempotency key with its first page, so a switch of link must take a new key (the turn)
--     or it would answer the page it ended. Written only by CardPay.session; null on an invoice that never had a page.
-- Rollback: rollback.sql.
ALTER TABLE "money_invoice" ADD COLUMN "portal_pay_token_hash" TEXT;
ALTER TABLE "money_invoice" ADD CONSTRAINT "money_invoice_portal_pay_check" CHECK ("portal_pay_token_hash" IS NULL OR "portal_pay_token_hash" ~ '^[0-9a-f]{64}$');
ALTER TABLE "money_invoice" ADD COLUMN "pay_page_link_hash" TEXT, ADD COLUMN "pay_page_turn" INTEGER;
ALTER TABLE "money_invoice" ADD CONSTRAINT "money_invoice_pay_page_check" CHECK (("pay_page_link_hash" IS NULL OR "pay_page_link_hash" ~ '^[0-9a-f]{64}$') AND ("pay_page_turn" IS NULL OR "pay_page_turn" >= 0));
CREATE UNIQUE INDEX "money_invoice_portal_pay_token_hash" ON "money_invoice"("firm_id", "portal_pay_token_hash") WHERE "portal_pay_token_hash" IS NOT NULL;
