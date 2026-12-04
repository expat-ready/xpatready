-- FO-7m (R1.58; BACKLOG row FO-7m; AG-6-74; P-600, P-603, P-900; Code SOR/2022-128 s. 32 as FO-7t cites it, whether it
-- requires a monthly reconciliation: Unconfirmed: no counsel): the monthly trust check. Owner: client money.
-- Area: shared (client-money-checks.prisma is a new schema file with no Mergify slot yet: migration-slots.py names it shared).
-- Add-only: one new table, money_monthly_check, and its functions and triggers; no existing table, row or function changes.
--   * Per currency, a person types the bank's trust balance and the statement date; the parts are the database's, counted
--     at as_of, the end of the statement date in the firm's zone (Lead 61's ruling 7, given by the service):
--       case balances   = every trust entry of the currency created before as_of (every case's and pre-case balance;
--                         a reversal's shortfall is already inside it, so no line is added for it);
--       waiting to move = the open To move items at that date, as money_to_move counts them now: trust → operating added,
--                         operating → trust subtracted; a move counts when its batch's transfer_date is on or before the
--                         statement date, an undo likewise (a batch with no transfer date: by its recorded_at < as_of);
--       fees not covered = money_monthly_fees, 0 in R1 (no card into trust, P-567 (3); no fee source exists yet);
--       in transit      = typed (AG-6-74 rule 7), 0 or more.
--     expected = case balances + waiting − fees − in transit; difference = typed − expected (AG-6-74 rule 3). What a
--     caller sends for a computed part is replaced (as FO-7a does with seq).
--   * A non-zero difference needs a short note (rule 4); nothing else is blocked (AG-6 Rule 7). saved_at is the database's.
--   * Insert-only (money_insert_only): UPDATE, DELETE and TRUNCATE are refused.
--   * PF-12's wall: forced policy naming the session's firm and the firm-first gate; the insert trigger runs as xr_wall_reader.
-- Rollback: DROP TABLE "money_monthly_check"; DROP FUNCTION money_monthly_check_write(), money_monthly_parts(uuid,
--   "MoneyCurrency", date, timestamptz), money_monthly_fees(uuid, "MoneyCurrency", timestamptz), money_monthly_moved(uuid,
--   uuid, "MoneyMoveDirection", date, timestamptz), money_monthly_owed(uuid, uuid, date, timestamptz),
--   money_monthly_as_of(date, text); DELETE FROM _prisma_migrations WHERE migration_name = '20261204180000_shared__fo7m_monthly_check'.

-- CreateTable
CREATE TABLE "money_monthly_check" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL,
    "currency" "MoneyCurrency" NOT NULL,
    "statement_date" DATE NOT NULL,
    "as_of" TIMESTAMPTZ NOT NULL,
    "bank_balance_minor" INTEGER NOT NULL,
    "case_balances_minor" INTEGER NOT NULL DEFAULT 0,
    "waiting_to_move_minor" INTEGER NOT NULL DEFAULT 0,
    "fees_not_covered_minor" INTEGER NOT NULL DEFAULT 0,
    "in_transit_minor" INTEGER NOT NULL DEFAULT 0,
    "expected_minor" INTEGER NOT NULL DEFAULT 0,
    "difference_minor" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "saved_by" TEXT NOT NULL,
    "saved_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "money_monthly_check_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "money_monthly_check_sums_check" CHECK ("expected_minor" = "case_balances_minor" + "waiting_to_move_minor" - "fees_not_covered_minor" - "in_transit_minor" AND "difference_minor" = "bank_balance_minor" - "expected_minor"),
    CONSTRAINT "money_monthly_check_amounts_check" CHECK ("in_transit_minor" >= 0 AND "fees_not_covered_minor" >= 0),
    CONSTRAINT "money_monthly_check_note_check" CHECK ("difference_minor" = 0 OR "note" IS NOT NULL),
    CONSTRAINT "money_monthly_check_text_check" CHECK (money_text_ok("saved_by", 200) AND ("note" IS NULL OR money_text_ok("note", 500)))
);

-- CreateIndex
CREATE INDEX "money_monthly_check_firm_id_currency_statement_date_saved_a_idx" ON "money_monthly_check"("firm_id", "currency", "statement_date", "saved_at");

-- CreateIndex
CREATE UNIQUE INDEX "money_monthly_check_firm_id_id_key" ON "money_monthly_check"("firm_id", "id");

-- ------------------------------------------------------------------------------------------- what Prisma cannot say
-- The cut-off of a statement date in a zone: the first instant of the next day there (entries count when created before it).
CREATE OR REPLACE FUNCTION money_monthly_as_of(d date, zone text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT ((d + 1)::timestamp AT TIME ZONE zone) $$;

-- money_moved_live at a date: the moves of one source entry in one direction whose batch counts by the statement date
-- and is not undone by it (a batch with no transfer date counts by its recorded time).
CREATE OR REPLACE FUNCTION money_monthly_moved(f uuid, src uuid, dir "MoneyMoveDirection", d date, a timestamptz) RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT coalesce(sum(l.amount_minor), 0) FROM "money_move_line" l JOIN "money_move_batch" b ON b.firm_id = l.firm_id AND b.id = l.batch_id
       WHERE l.firm_id = f AND l.source_entry_id = src AND l.direction = dir
         AND CASE WHEN b.transfer_date IS NULL THEN b.recorded_at < a ELSE b.transfer_date <= d END
         AND NOT EXISTS (SELECT 1 FROM "money_move_batch" u WHERE u.firm_id = l.firm_id AND u.undoes_batch_id = l.batch_id
                           AND CASE WHEN u.transfer_date IS NULL THEN u.recorded_at < a ELSE u.transfer_date <= d END) $$;

-- money_owed_live at a date: what credit notes made before as_of owe back to trust from one withdrawal, capped as now.
CREATE OR REPLACE FUNCTION money_monthly_owed(f uuid, w uuid, d date, a timestamptz) RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT least((SELECT coalesce(sum(c.overpaid_minor), 0) FROM "money_credit_note" c WHERE c.firm_id = f AND c.overpaid_entry_id = w
                     AND c.overpaid_choice = 'OVERPAID_TO_TRUST' AND c.created_at < a),
                  money_monthly_moved(f, w, 'TRUST_TO_OPERATING', d, a) + money_monthly_moved(f, w, 'OPERATING_TO_TRUST', d, a)) $$;

-- Fees not yet covered (open CARD_FEE_ON_TRUST items, AG-6-74 rule 3): none can exist in R1 (no card into trust, P-567 (3)),
-- so 0; the row that brings card into trust replaces this one function.
CREATE OR REPLACE FUNCTION money_monthly_fees(f uuid, cur "MoneyCurrency", a timestamptz) RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS
  $$ SELECT 0::bigint $$;

-- The computed parts at a date: the one reading used by the save trigger and by the route's read. With a = now() it
-- agrees with money_to_move (the same three item sources, the same open amount: eligible − returned − moved, if > 0).
CREATE OR REPLACE FUNCTION money_monthly_parts(f uuid, cur "MoneyCurrency", d date, a timestamptz)
  RETURNS TABLE (case_balances_minor bigint, waiting_to_move_minor bigint, fees_not_covered_minor bigint)
  LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $$
  WITH w AS (
    SELECT e.id, e.amount_minor, money_monthly_owed(f, e.id, d, a) AS owed FROM "money_trust_entry" e
     WHERE e.firm_id = f AND e.currency = cur AND e.kind = 'WITHDRAWAL_TO_INVOICE' AND e.created_at < a
  ), items AS (
    SELECT 'TRUST_TO_OPERATING'::"MoneyMoveDirection" AS dir,
           -w.amount_minor + w.owed
           - (SELECT coalesce(sum(c.amount_minor), 0) FROM "money_trust_entry" c WHERE c.firm_id = f AND c.corrects_entry_id = w.id AND c.created_at < a)
           - money_monthly_moved(f, w.id, 'TRUST_TO_OPERATING', d, a) AS open_minor
      FROM w
    UNION ALL
    SELECT 'TRUST_TO_OPERATING', -e.amount_minor - money_monthly_moved(f, e.id, 'TRUST_TO_OPERATING', d, a)
      FROM "money_trust_entry" e
     WHERE e.firm_id = f AND e.currency = cur AND e.kind = 'CORRECTION' AND e.correction_kind = 'WRONG_ACCOUNT' AND e.created_at < a
       AND EXISTS (SELECT 1 FROM "money_trust_entry" dep JOIN "money_payment" p ON p.firm_id = dep.firm_id AND p.id = dep.payment_id
                    WHERE dep.firm_id = e.firm_id AND dep.id = e.corrects_entry_id AND p.cleared AND coalesce(p.cleared_at, p.created_at) < a
                      AND NOT EXISTS (SELECT 1 FROM "money_trust_entry" r WHERE r.firm_id = dep.firm_id AND r.corrects_entry_id = dep.id
                                        AND r.correction_kind = 'RETURNED' AND r.created_at < a))
    UNION ALL
    SELECT 'OPERATING_TO_TRUST', w.owed - money_monthly_moved(f, w.id, 'OPERATING_TO_TRUST', d, a) FROM w WHERE w.owed > 0
  )
  SELECT (SELECT coalesce(sum(e.amount_minor), 0) FROM "money_trust_entry" e WHERE e.firm_id = f AND e.currency = cur AND e.created_at < a)::bigint,
         (SELECT coalesce(sum(CASE WHEN dir = 'TRUST_TO_OPERATING' THEN open_minor ELSE -open_minor END), 0) FROM items WHERE open_minor > 0)::bigint,
         money_monthly_fees(f, cur, a)
$$;

-- A new check: the firm has money settings; as_of is the end of the statement date in some zone (UTC−12 to UTC+14) and
-- has passed (the day has ended, so its stored cut-off is true); the parts, expected, difference and saved_at are the database's; a difference needs a note.
CREATE OR REPLACE FUNCTION money_monthly_check_write() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE p record; utc_end timestamptz;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "money_payment_settings" s WHERE s.firm_id = NEW.firm_id) THEN
    RAISE EXCEPTION 'money_monthly_check: firm % has no money settings', NEW.firm_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  utc_end := (NEW.statement_date + 1)::timestamp AT TIME ZONE 'UTC';
  IF NEW.as_of IS NULL OR NEW.as_of < utc_end - interval '14 hours' OR NEW.as_of > utc_end + interval '12 hours' THEN
    RAISE EXCEPTION 'money_monthly_check: the cut-off % is not the end of %', NEW.as_of, NEW.statement_date USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.as_of > now() THEN
    RAISE EXCEPTION 'money_monthly_check: the statement date % has not ended', NEW.statement_date USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO p FROM money_monthly_parts(NEW.firm_id, NEW.currency, NEW.statement_date, NEW.as_of);
  NEW.case_balances_minor := p.case_balances_minor;
  NEW.waiting_to_move_minor := p.waiting_to_move_minor;
  NEW.fees_not_covered_minor := p.fees_not_covered_minor;
  NEW.expected_minor := p.case_balances_minor + p.waiting_to_move_minor - p.fees_not_covered_minor - NEW.in_transit_minor;
  NEW.difference_minor := NEW.bank_balance_minor::bigint - NEW.expected_minor;
  NEW.note := nullif(btrim(NEW.note), '');
  IF NEW.difference_minor <> 0 AND NEW.note IS NULL THEN
    RAISE EXCEPTION 'money_monthly_check: a difference of % needs a short note', NEW.difference_minor USING ERRCODE = 'check_violation';
  END IF;
  NEW.saved_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER "money_monthly_check_write" BEFORE INSERT ON "money_monthly_check" FOR EACH ROW EXECUTE FUNCTION money_monthly_check_write();
CREATE TRIGGER "money_monthly_check_insert_only" BEFORE UPDATE OR DELETE ON "money_monthly_check" FOR EACH ROW EXECUTE FUNCTION money_insert_only();
CREATE TRIGGER "money_monthly_check_no_truncate" BEFORE TRUNCATE ON "money_monthly_check" FOR EACH STATEMENT EXECUTE FUNCTION money_insert_only();

-- PF-12's wall (forced policy naming the session's firm; the firm-first gate before the area's own trigger); the
-- trigger function runs as xr_wall_reader (tests/check_pf12_walls.ts). The parts helpers keep their caller's rights.
ALTER TABLE "money_monthly_check" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "money_monthly_check" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "money_monthly_check" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION money_monthly_check_write() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION money_monthly_check_write() OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
