# Review: CONNECT-DISPUTES-REFUNDS (branch claude/runtime-disputes), round 1

**SHA reviewed: f173fd7d32d1bc2d0a1b0d56ea1561d869b8605b** (full review, `git diff origin/main...f173fd7d3`). Risky PR: client money (Stripe Connect webhook) and a migration (REVIEW.md §5).

2 Important, 2 Nit, 0 Pre-existing

## What I ran (all on the committed tree of f173fd7; mutations in a throwaway worktree, nothing in the checkout changed)
* `tests/check_connect_disputes_refunds.ts`: **22 passed, 0 failed**.
* Mutation from the PR (the hook ignores dispute and refund events in `card/account.ts`): **7 passed, 15 failed**, confirmed.
* My own mutation (drop `- n(f.disputed)` from `invoices/facts.ts` paid): **19 passed, 3 failed** (dispute pass, lost pass, order), so the facts arithmetic is held by the test.
* Existing suites near the change: `check_pf12_walls` 111/0, `check_fo7q_reads` 56/0, `check_fo7c_card_payments` 57/0, `check_fo7c2b_card_event` 53/0, `check_pf18a_notifications` 72/0, `check_pfr2cm_metrics` 46/0, `check_fo7r_statement` 46/0.
* **`check_fo7a_money_schema`: 120 passed, 2 failed** (I2 below).
* Journey test (journey-test skill, reviewer role): **not scored, not applicable**. No screen or flow changed that a person can walk. The only visible change is the "Disputed" status word and filter choice, and that state needs a signed Connect event (no Stripe account on the demo). No score is given rather than an invented one.

Note for the tech lead: while this review ran (from 01:42 UTC), someone else was writing uncommitted edits into this same checkout (migration, schema, `disputes.ts`, `facts.ts`, `refunds.ts`, `money.ts` and others, plus an untracked `CONNECT-DISPUTES-REFUNDS-break.md`). I left them untouched. This review covers f173fd7 only. Any push after it gets a round-2 diff-only review.

## Findings

### I1 (Important): the reports and the client statement still count a disputed or charged-back payment as paid, so they now disagree with the invoice
* Bug class: twin drift (one money figure, several readers).
* Where: `api/src/client-money/reports/metrics.ts:153` (overdue ageing `openSql`: due = total − credited − (op − rf + trust + applied)). `api/src/client-money/reports/summary.ts:60` (the party money summary's `open_left` and `owed`). `api/src/client-money/reports/statement.ts:113` (the statement's lines: no dispute line). None of them reads `money_card_dispute`.
* What happens: after `charge.dispute.created` or a lost dispute, the invoice (facts.ts, status-sql.ts, `money_invoice_due`) reads 1,000.00 outstanding. The party's money summary, the client statement and the overdue-ageing report still read 0 owed and the full amount paid. These readers are held equal to FACTS_LATERAL and DUE_SQL by their own tests (metrics.ts:132 "DW4 holds it equal to DUE_SQL per invoice", summary.ts:9-11 and statement.ts:9 "FACTS_LATERAL's terms"). Those tests pass only because none of them has a disputed invoice. Disputes can happen on main as soon as card payments are live: card payments are recorded today (FO-7c part 2b). That is unlike failed refunds, which cannot happen until FO-7c part 3.
* The PR's known limits cover failed refunds in the reports and the MS-D24 "Disputed" count. They do not cover the owed and paid figures, and "Every other invoice reads exactly as before" does not mention that these readers now disagree with the invoice.
* Fix: either (a) hold disputes back in all three readers (an `ds` CTE in `openSql` from the newest step per dispute in OPEN or LOST, the same term in `summarySql`, and a DISPUTE or REVERSAL line in the statement ledger), and add a disputed invoice to DW4 and S4 so the twins are proved equal; or (b) resolve with a one-line reason from the tech lead, naming the X-row that brings the reports into line. The PR is risky, so one of the two is needed before Approve (§5).

### I2 (Important): the migration adds a money_ index without firm_id first, and FO-7a's schema check fails
* Bug class: broken house rule (firm-first index, PF-12 walls).
* Where: `prisma/migrations/20261214070000_client-money__connect_disputes_refunds/migration.sql:37` (`CREATE UNIQUE INDEX "money_card_dispute_seq_key" ON "money_card_dispute"("seq")`) and `prisma/schema/client-money.prisma` (`MoneyCardDispute.seq … @unique`).
* Evidence: `tests/check_fo7a_money_schema.ts` at f173fd7 gives **120 passed, 2 failed**: `FAIL FO-7a pass: firm_id is first in every index of every money_ table … — "money_card_dispute_seq_key"`. Its negative case fails as a result. The rule's only exception is the Stripe account id index (client-money.prisma "the one money_ index without firm_id first").
* Fix: `@@unique([firmId, seq])` / `("firm_id", "seq")`, and the matching rollback. Ordering stays correct: `money_invoice_disputed` and `money_invoice_dispute_open` already filter by firm, and `seq` is still a single BIGSERIAL. Then run `check_fo7a_money_schema` in the PR's suite lines.

### N1 (Nit): a dispute won before it was ever seen open writes an audit line on every event about it
* Bug class: not idempotent on state.
* Where: `api/src/client-money/card/disputes.ts:78-81`. This branch writes no `money_card_dispute` row. A second event about the same dispute under another id (`.closed`, then a later `.updated` reading won) finds no `last` and writes a second `payment.card_dispute_won` line. The PR says it is idempotent on state.
* Fix: return early if a `payment.card_dispute_won` line with this `disputeId` exists, or write a WON step for it (it holds nothing back).

### N2 (Nit): disputes are summed per dispute, not capped per payment
* Bug class: unbounded sum.
* Where: `migration.sql`, `money_invoice_disputed` (and the `money_card_dispute_write` trigger, which caps each step at the payment but not the sum of open disputes on one payment). If one payment ever has two open dispute objects (for example an inquiry and a chargeback recorded under separate ids), the hold is twice the payment and due rises above what the client actually got back.
* Fix: `least(sum, payment amount)` per payment inside `money_invoice_disputed`.

## What I checked and found right
* Money arithmetic: facts.ts paid = operating − refunded (failed ones left out) − disputed + trust + applied. FACTS_LATERAL/PAID_SQL and `money_invoice_due` use the same terms, and the test proves all three agree on Disputed and on Lost (`sqlStatus` with `money_invoice_due`). A dispute on a payment already refunded (offline or by card) gives due above the total. This is arithmetically right: the client then has more back than they paid.
* Idempotency and ordering: `webhook_receipt` is stored once under the firm lock, in the same transaction as the step. A step is written only when the state or amount differs from the newest one, and state is always read from the rail, so out-of-order events converge (the order test proves it). Refund failures are once per refund by unique index and by a check in code.
* The event body is never trusted: only the object id is taken, and its shape is checked against `dp_/du_/re_`. Figures and status come from `disputes.retrieve` / `refunds.retrieve` on the connected account, and the "body says won for 0.01" test proves it.
* Firm walls: RLS is forced with `pf12_firm` and `0_pf12_firm_first` on both tables. Both trigger functions are SECURITY DEFINER, owned by `xr_wall_reader`, with a fixed search_path, the same pattern as other money migrations. `check_pf12_walls` passes. Every query in `disputes.ts` goes through `firmScope`. The cross-firm test (firm B's dispute on firm A's account) writes nothing.
* Insert-only: both tables have update, delete and truncate triggers (`money_insert_only`), and the test proves it.
* Prisma schema matches the migration, apart from I2.
* Status words: the "Disputed" order is the same in `invoiceStatus` and `statusSql`. `OWING` leaves out Disputed, so no Record payment, pay link or Send is offered. `notPayable` refuses with code DISPUTED. The web contract carries the tone and hint. The Record type maps compile.
* Each Done-when line has a named passing test and a failing case: created → Disputed and outstanding; lost → reversal; won → Paid; refund failed → undone and alert; same event twice; unknown type ignored; the mutation fails the test. I could not check that the breaker report is "attached on the PR" from here.

## Questions (left-out work, P-582)
* While a dispute is OPEN, the offline refund route (`invoices/refunds.ts`) still lets staff refund the disputed card payment, so the client could get the money back twice. Recommendation: an X-row to refuse a refund while the payment's dispute is open.
* Inquiries (`warning_needs_response`, `warning_under_review`) map to OPEN and read "the amount is outstanding again", although Stripe has not taken the funds back at that stage. This is conservative and fine for now; the tech lead should confirm the wording.
* An open dispute takes precedence over "Credited" and "Written off" in the status order. A fully credited invoice with an open dispute reads Disputed, so the `Credited` guard in `invoices/money.ts:119` (record payment) no longer refuses it. This is rare; it belongs with X-12 (disputed-invoice screens).

Verdict: Changes f173fd7d32d1bc2d0a1b0d56ea1561d869b8605b
Reviewer: Changes f173fd7d32d1bc2d0a1b0d56ea1561d869b8605b
