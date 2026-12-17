-- CONNECT-DISPUTES-REFUNDS (vendor audit item 3; FO-7c, R1.57; AG-6-1 rule 7, AG-6-23; P-567 (3)): a chargeback or a failed
-- card refund never leaves an invoice reading as paid. Add-only: two insert-only tables, one enum, their functions and
-- triggers, one unique index, and money_invoice_due counting both. Nothing existing is removed.
--   * money_card_dispute: one row per step of a processor dispute on one card payment received into operating (OPEN,
--     WON, LOST), written by the Connect hook from the processor's own read of the dispute (never the event's body). The
--     dispute's state is its newest step (seq). An OPEN or LOST step holds its amount back from what the payment pays:
--     OPEN reads "Disputed" and the amount is outstanding again; LOST is the reversal (the money went back to the card
--     holder's bank); WON gives it back ("Paid" again).
--   * money_refund_failure: a card refund (route CARD) the processor could not complete (refund.failed, or refund.updated
--     with status failed or canceled): once per refund. A failed refund no longer counts as refunded, so its amount is on
--     the invoice again, owed back to the client (paid over).
--   * money_invoice_due: as FO-7ts's, less what disputes hold back, and refunds that failed not counted.
-- Not changed here (conservative, named in the PR): money_refund_write's cap and money_credit_kept_holds still count a
-- failed refund, so they refuse more, never less; card refunds are FO-7c part 3 (not built), so none exists yet.
-- Readings: chargebacks and failed refunds in the books: Unconfirmed: no accountant.
-- Rollback: rollback.sql next to this file.
CREATE TYPE "MoneyCardDisputeState" AS ENUM ('OPEN', 'WON', 'LOST');

CREATE UNIQUE INDEX "money_refund_firm_id_id_key" ON "money_refund"("firm_id", "id");

CREATE TABLE "money_card_dispute" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "seq" BIGSERIAL NOT NULL,
    "firm_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "stripe_dispute_id" TEXT NOT NULL,
    "state" "MoneyCardDisputeState" NOT NULL,
    "amount_minor" INTEGER NOT NULL,
    "currency" "MoneyCurrency" NOT NULL,
    "event_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "money_card_dispute_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "money_card_dispute_amount_check" CHECK ("amount_minor" > 0),
    CONSTRAINT "money_card_dispute_ids_check" CHECK ("stripe_dispute_id" ~ '^(dp|du)_[A-Za-z0-9]{1,64}$' AND "event_id" ~ '^evt_[A-Za-z0-9_]{1,250}$')
);
CREATE UNIQUE INDEX "money_card_dispute_firm_id_seq_key" ON "money_card_dispute"("firm_id", "seq");
CREATE UNIQUE INDEX "money_card_dispute_firm_id_event_id_stripe_dispute_id_key" ON "money_card_dispute"("firm_id", "event_id", "stripe_dispute_id");
CREATE INDEX "money_card_dispute_firm_id_payment_id_idx" ON "money_card_dispute"("firm_id", "payment_id");
CREATE INDEX "money_card_dispute_firm_id_stripe_dispute_id_idx" ON "money_card_dispute"("firm_id", "stripe_dispute_id");
ALTER TABLE "money_card_dispute" ADD CONSTRAINT "money_card_dispute_firm_id_payment_id_fkey" FOREIGN KEY ("firm_id", "payment_id") REFERENCES "money_payment"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE TABLE "money_refund_failure" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "refund_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "money_refund_failure_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "money_refund_failure_reason_check" CHECK ("reason" ~ '^[a-z0-9_]{1,60}$'),
    CONSTRAINT "money_refund_failure_event_check" CHECK ("event_id" ~ '^evt_[A-Za-z0-9_]{1,250}$')
);
CREATE UNIQUE INDEX "money_refund_failure_firm_id_refund_id_key" ON "money_refund_failure"("firm_id", "refund_id");
ALTER TABLE "money_refund_failure" ADD CONSTRAINT "money_refund_failure_firm_id_refund_id_fkey" FOREIGN KEY ("firm_id", "refund_id") REFERENCES "money_refund"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- A dispute step names a card payment received into operating, in its currency, for at most the payment; the time and
-- the order are the database's.
CREATE FUNCTION money_card_dispute_write() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p record;
BEGIN
  SELECT x.method, x.received_into, x.currency, x.amount_minor INTO p FROM "money_payment" x WHERE x.firm_id = NEW.firm_id AND x.id = NEW.payment_id;
  IF NOT FOUND THEN PERFORM money_missing('money_card_dispute', 'payment', NEW.payment_id); END IF;
  IF p.method <> 'CARD' OR p.received_into <> 'OPERATING' THEN
    RAISE EXCEPTION 'money_card_dispute: only a card payment received into operating is disputed through the processor' USING ERRCODE = 'check_violation';
  END IF;
  IF p.currency <> NEW.currency THEN
    RAISE EXCEPTION 'money_card_dispute: a dispute is in its payment''s currency (%), not %', p.currency, NEW.currency USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.amount_minor > p.amount_minor THEN
    RAISE EXCEPTION 'money_card_dispute: % is more than the payment %', NEW.amount_minor, p.amount_minor USING ERRCODE = 'check_violation';
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER money_card_dispute_write BEFORE INSERT ON "money_card_dispute" FOR EACH ROW EXECUTE FUNCTION money_card_dispute_write();

-- A failure names a card refund (route CARD), once.
CREATE FUNCTION money_refund_failure_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "money_refund" r WHERE r.firm_id = NEW.firm_id AND r.id = NEW.refund_id AND r.route = 'CARD') THEN
    RAISE EXCEPTION 'money_refund_failure: only a card refund fails at the processor' USING ERRCODE = 'check_violation';
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER money_refund_failure_write BEFORE INSERT ON "money_refund_failure" FOR EACH ROW EXECUTE FUNCTION money_refund_failure_write();

CREATE TRIGGER money_card_dispute_insert_only BEFORE UPDATE OR DELETE ON "money_card_dispute" FOR EACH ROW EXECUTE FUNCTION money_insert_only();
CREATE TRIGGER money_card_dispute_no_truncate BEFORE TRUNCATE ON "money_card_dispute" FOR EACH STATEMENT EXECUTE FUNCTION money_insert_only();
CREATE TRIGGER money_refund_failure_insert_only BEFORE UPDATE OR DELETE ON "money_refund_failure" FOR EACH ROW EXECUTE FUNCTION money_insert_only();
CREATE TRIGGER money_refund_failure_no_truncate BEFORE TRUNCATE ON "money_refund_failure" FOR EACH STATEMENT EXECUTE FUNCTION money_insert_only();

-- What disputes hold back from one card payment now: each dispute's newest step, OPEN or LOST, summed, and never more
-- than the payment less its refunds that did not fail (break M3 and m1: a dispute on a partly refunded payment, or two
-- disputes on one payment, never hold back more than the payment still pays). Caller's rights.
CREATE FUNCTION money_payment_disputed(f uuid, pay uuid) RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT greatest(0, least(
       (SELECT coalesce(sum(d.amount_minor), 0) FROM (
          SELECT DISTINCT ON (x.stripe_dispute_id) x.state, x.amount_minor FROM "money_card_dispute" x
           WHERE x.firm_id = f AND x.payment_id = pay ORDER BY x.stripe_dispute_id, x.seq DESC) d WHERE d.state IN ('OPEN', 'LOST')),
       (SELECT p.amount_minor - coalesce((SELECT sum(r.amount_minor) FROM "money_refund" r WHERE r.firm_id = p.firm_id AND r.payment_id = p.id
            AND NOT EXISTS (SELECT 1 FROM "money_refund_failure" x WHERE x.firm_id = r.firm_id AND x.refund_id = r.id)), 0)
          FROM "money_payment" p WHERE p.firm_id = f AND p.id = pay)))::bigint $$;
-- What disputes hold back from an invoice's card payments now.
CREATE FUNCTION money_invoice_disputed(f uuid, inv uuid) RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT coalesce(sum(money_payment_disputed(f, p.id)), 0)::bigint FROM "money_payment" p
      WHERE p.firm_id = f AND p.invoice_id = inv AND p.method = 'CARD' AND p.received_into = 'OPERATING' $$;
-- Whether a dispute on the invoice's card payments is open now (the status word "Disputed").
CREATE FUNCTION money_invoice_dispute_open(f uuid, inv uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT EXISTS (SELECT 1 FROM (
       SELECT DISTINCT ON (x.stripe_dispute_id) x.state FROM "money_card_dispute" x JOIN "money_payment" p ON p.firm_id = x.firm_id AND p.id = x.payment_id
        WHERE x.firm_id = f AND p.invoice_id = inv ORDER BY x.stripe_dispute_id, x.seq DESC) d WHERE d.state = 'OPEN') $$;

-- FO-7ts's money_invoice_due, with disputes held back and failed refunds not counted (the rest word for word).
CREATE OR REPLACE FUNCTION money_invoice_due(f uuid, inv uuid) RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT money_invoice_total(f, inv)
       - (SELECT coalesce(sum(c.amount_minor), 0) FROM "money_credit_note" c WHERE c.firm_id = f AND c.invoice_id = inv)
       - (SELECT coalesce(sum(w.amount_minor), 0) FROM "money_write_off" w WHERE w.firm_id = f AND w.invoice_id = inv)
       - greatest(money_trust_paid(f, inv) - (SELECT coalesce(sum(c.overpaid_minor), 0) FROM "money_credit_note" c WHERE c.firm_id = f AND c.invoice_id = inv AND c.overpaid_choice = 'OVERPAID_REFUND'), 0)
       - (SELECT coalesce(sum(p.amount_minor), 0) - coalesce((SELECT sum(r.amount_minor) FROM "money_refund" r JOIN "money_payment" q ON q.firm_id = r.firm_id AND q.id = r.payment_id
            WHERE r.firm_id = f AND q.invoice_id = inv AND q.received_into = 'OPERATING'
              AND NOT EXISTS (SELECT 1 FROM "money_refund_failure" x WHERE x.firm_id = r.firm_id AND x.refund_id = r.id)), 0)
            FROM "money_payment" p WHERE p.firm_id = f AND p.invoice_id = inv AND p.received_into = 'OPERATING')
       + money_invoice_disputed(f, inv)
       + (SELECT coalesce(sum(a.amount_minor), 0) + coalesce((SELECT sum(r.amount_minor) FROM "money_credit_entry" r JOIN "money_credit_entry" x ON x.firm_id = r.firm_id AND x.id = r.reverses_entry_id
            WHERE r.firm_id = f AND x.invoice_id = inv AND x.kind = 'APPLIED'), 0)
            FROM "money_credit_entry" a WHERE a.firm_id = f AND a.invoice_id = inv AND a.kind = 'APPLIED') $$;

-- PF-12's wall on both (forced policy naming the session's firm; the firm-first gate before the area's own triggers);
-- every trigger function runs as xr_wall_reader (tests/check_pf12_walls.ts).
ALTER TABLE "money_card_dispute" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "money_card_dispute" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "money_card_dispute" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
ALTER TABLE "money_refund_failure" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "money_refund_failure" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "money_refund_failure" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION money_card_dispute_write() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION money_card_dispute_write() OWNER TO xr_wall_reader;
ALTER FUNCTION money_refund_failure_write() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION money_refund_failure_write() OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
