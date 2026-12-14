-- Rollback of CONNECT-DISPUTES-REFUNDS: money_invoice_due back to FO-7ts's (20261119080000_fo7ts_ledgers), then the add-only parts.
-- Not a migration. In one transaction, after any code using these tables is rolled back:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/migrations/20261214180000_client-money__connect_disputes_refunds/rollback.sql
CREATE OR REPLACE FUNCTION money_invoice_due(f uuid, inv uuid) RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT money_invoice_total(f, inv)
       - (SELECT coalesce(sum(c.amount_minor), 0) FROM "money_credit_note" c WHERE c.firm_id = f AND c.invoice_id = inv)
       - (SELECT coalesce(sum(w.amount_minor), 0) FROM "money_write_off" w WHERE w.firm_id = f AND w.invoice_id = inv)
       - greatest(money_trust_paid(f, inv) - (SELECT coalesce(sum(c.overpaid_minor), 0) FROM "money_credit_note" c WHERE c.firm_id = f AND c.invoice_id = inv AND c.overpaid_choice = 'OVERPAID_REFUND'), 0)
       - (SELECT coalesce(sum(p.amount_minor), 0) - coalesce((SELECT sum(r.amount_minor) FROM "money_refund" r JOIN "money_payment" q ON q.firm_id = r.firm_id AND q.id = r.payment_id
            WHERE r.firm_id = f AND q.invoice_id = inv AND q.received_into = 'OPERATING'), 0)
            FROM "money_payment" p WHERE p.firm_id = f AND p.invoice_id = inv AND p.received_into = 'OPERATING')
       + (SELECT coalesce(sum(a.amount_minor), 0) + coalesce((SELECT sum(r.amount_minor) FROM "money_credit_entry" r JOIN "money_credit_entry" x ON x.firm_id = r.firm_id AND x.id = r.reverses_entry_id
            WHERE r.firm_id = f AND x.invoice_id = inv AND x.kind = 'APPLIED'), 0)
            FROM "money_credit_entry" a WHERE a.firm_id = f AND a.invoice_id = inv AND a.kind = 'APPLIED') $$;
DROP FUNCTION money_invoice_dispute_open(uuid, uuid);
DROP FUNCTION money_invoice_disputed(uuid, uuid);
DROP FUNCTION money_payment_disputed(uuid, uuid);
DROP TABLE "money_refund_failure";
DROP TABLE "money_card_dispute";
DROP FUNCTION money_card_dispute_write();
DROP FUNCTION money_refund_failure_write();
DROP INDEX "money_refund_firm_id_id_key";
DROP TYPE "MoneyCardDisputeState";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261214180000_client-money__connect_disputes_refunds';
