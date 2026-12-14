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

# Round 2 (5629124)

**SHA reviewed: 5629124daa63027b511eb89a698c1c2a0ff466f9.** Diff only (REVIEW.md §6, P-277): `git diff f173fd7d32d1bc2d0a1b0d56ea1561d869b8605b..5629124daa -- prototype/studio`, plus the round-1 review, the breaker's report and the PR body's "Round 1 findings". Risky PR (client money, a migration): every Important must be fixed or resolved with a one-line reason (§5).

3 Important, 1 Nit, 1 Pre-existing

## What I ran (committed tree of 5629124, clean checkout; scratch DBs on 127.0.0.1:54329)
* `tests/check_connect_disputes_refunds.ts`: **29 passed, 0 failed, exit 0**.
* `tests/check_pfr2cm_metrics.ts`: **46 passed, 0 failed**. `tests/check_fo7a_money_schema.ts`: **122 passed, 0 failed** (round-1 I2).
* `tests/check_fo7r_statement.ts`: **45 passed, 1 failed** (S8, the 300 ms budget), twice at 5629124. The same test at f173fd7 in a throwaway worktree, run alternately: one failure (page 1 at 362 ms) and one pass. The in-database times at 5629124 (243 ms and 235 ms) are no slower than at f173fd7 (362 ms and 247 ms). The failure is noise at the budget line, not this diff: see P1.
* Journey test (journey-test skill, reviewer role): **not scored, not applicable**, as in round 1. The diff changes no screen or flow a person can walk. The two new statement line words appear only after a signed Connect event, and the demo has no Stripe account.

## Round-1 findings
| Finding | Status |
|---|---|
| Review I1 (the reports said 0 owed on a disputed invoice) | **Fixed in 5629124.** `openSql` (metrics.ts:165-167, 177) holds back `money_invoice_disputed` and drops failed refunds. The statement adds `CARD_DISPUTE` and `REFUND_FAILED` (statement.ts:214-219), and the summary adds them up (summary.ts:51-52, 58). "CDR review I1" sets up one client with an open dispute, a lost dispute, a failed refund and a won dispute. It proves owed = the summary's owed = the statement's closing balance = the ageing report's due = 2,000.00. The arithmetic checks out: REFUND (+r) plus REFUND_FAILED (−r) nets in `refunded`, and CARD_DISPUTE (+hold) comes off `operating`. This fixes the root cause for the totals. The new statement line has its own period defect (R2-I3). |
| Review I2 (firm-first index) | **Fixed in 5629124.** The index is `("firm_id","seq")` in migration.sql:37 and `@@unique([firmId, seq])` in the Prisma schema, with the rollback drop added. FO-7a gives 122/0. |
| Review N1, N2 / breaker m1 | Fixed (the N1 test; `money_payment_disputed` caps at the payment less its counted refunds). |
| Breaker M1 (a dispute before its payment was dropped) | **Fixed in 5629124.** disputes.ts:62-67 reads the intent. It records the payment only through `CardPayments.paid`, the one recorder: our-page metadata, firm match and an idempotent intent key. The lock order is the same as a payment event's (the account lock, then `recordCard`'s locks), and the receipt email goes on `after`. "CDR break M1" proves one payment, Disputed, and no second payment from the late event. |
| Breaker M2 (refund after a chargeback) | **Fixed in 5629124** for the read: refunds.ts:165-167, and the "CDR break M2" test gives 409 OVER_REFUND with 0.00 refundable. The guard can be raced: see R2-I1. |
| Breaker M3 (lost dispute on a partly refunded payment read Refunded) | **Fixed in 5629124.** The hold is capped at the payment less its counted refunds (migration.sql `money_payment_disputed`). "Refunded" needs no hold in both twins: ports/client-money.ts:91 `!f.disputedMinor` and status-sql.ts:37 `f.disputed = 0`, so the order matches word for word (Draft, Written off, Credited, Disputed, Refunded, Paid, Overdue, Part paid, Open). `invoiceStatus` has one caller (facts.ts:49), and it passes both `disputeOpen` and `disputedMinor`. The test proves Open with 1,000.00 due in facts and SQL. |
| Breaker M4 (hand and trust payments on a Disputed invoice) | **Hand payment fixed in 5629124** (money.ts:121, test "CDR break M4"). The trust refusal (money-out.ts:253) is in the code, but no test proves it: R2-I2. Both guards can be raced: R2-I1. |
| Breaker M5 (kept credit left unbacked after a chargeback) | **Resolved, reason accepted.** A chargeback is a bank fact that cannot be refused, and the kept credit may already be spent. So a person decides: the lost or opened line names the amount (`keptCreditMinor`, disputes.ts:87-91), Owners are alerted, and the test proves the line. The question below covers the rest. |

## New findings (all inside the round-2 diff)

### R2-I1 (Important): the new DISPUTED and dispute-hold refusals can be raced, because the dispute writer never takes the invoice's lock
* Bug class: stale read / race (A622).
* Where: three new checks read dispute state under the invoice row lock: `invoices/refunds.ts:165-167` (`leftToRefund` subtracts `money_payment_disputed`), `invoices/money.ts:121` (record refuses Disputed) and `trust/money-out.ts:253` (trust refuses Disputed). The other side does not use that lock. `card/disputes.ts:81` inserts the step holding only the firm's account advisory lock (`card/account.ts:79, 147`). The `money_card_dispute_write` trigger takes no lock on the payment or the invoice, and `money_refund_write`'s database cap still ignores disputes (the PR's known limits). Nothing serialises the two writers.
* What happens: staff refund the card payment (or record a hand or trust payment) while the bank's dispute event is being handled. The refund reads a hold of 0 under the invoice lock, and the hook inserts OPEN or LOST without waiting. Both commit, and the client is paid back twice (breaker M2), or trust pays a disputed invoice (breaker M4). No database check catches it afterwards.
* Fix (root cause): in `CardDisputes.dispute`, before reading `last`, take the invoice's locks the way `recordCard` does (`InvoiceMoney`'s lock: the party's trust lock, then `money_invoice … for update` of `pay.invoiceId`). The order then stays account lock → trust lock → invoice row (FO-7lk). The refund, record and trust paths never take the account lock, so no cycle forms. Either add a test with two transactions (the refund holds the invoice lock, and the dispute event must wait and then see the refund), or name the residual race as a known limit with an X-row. On a risky PR, a one-line reason the tech lead accepts also resolves it.

### R2-I2 (Important): the trust refusal on a Disputed invoice is claimed but not tested
* Bug class: test proves nothing (a claim without a test).
* Where: `trust/money-out.ts:252-253`. The PR body says "the trust path has the same guard … and `check_fo7t_money_out` passes", but that suite has no disputed invoice. Deleting line 253 leaves every suite green. Breaker M4's worst harm was client trust money paying fees, which is exactly this path.
* Fix: add to "CDR break M4" an `applyTrust` on I7 (trust on, a deposit for the client) that expects 409 DISPUTED and an unchanged `money_trust_entry` count. Confirm the test fails with line 253 removed.

### R2-I3 (Important): the statement's CARD_DISPUTE line is today's hold, dated at the newest step, so reprinting a past period changes it
* Bug class: current state dated as history (wrong data per period).
* Where: `reports/statement.ts:216-219`. There is one line per payment. Its amount is `money_payment_disputed(p)` now, and its date is the newest step's `created_at`, and it disappears when the hold is 0. Every other line in the ledger is a fact at its own time: statement.ts:3-5 says "every fact that changes what the client owes …, in time order", and the period's opening and closing come from that (statement.ts:18-20).
* What happens: a dispute opens on 1 Dec and is lost on 15 Jan. A December statement printed (or emailed, FO-7r part 2) in December closes 1,000.00 higher. Reprinted in February, the same December statement closes 1,000.00 lower, because the line has moved to 15 Jan. If instead the dispute is won, the line vanishes: January has no line explaining why the balance the client was sent dropped. Totals over all time (the summary, the I1 test with no period) are right, so the I1 test cannot see this.
* Fix: one CARD_DISPUTE line per step, dated at that step. Its amount is the payment's hold after the step less the hold before it (the same capped rule, using `lag` over the payment's steps by `seq`). A won dispute then shows a minus line, and the sum still equals `money_payment_disputed`. Add an S-case with `from`/`to` around an OPEN step and a later LOST or WON step. Alternatively, resolve it with a one-line reason and a known-limit line plus an X-row ("statement shows disputes as of today").

### R2-N1 (Nit): the statement's and summary's own descriptions do not list the two new line kinds
* Bug class: doc drift.
* Where: `reports/statement.ts:3-13` (the INVOICES line list and "term for term, the facts FACTS_LATERAL reads") and `reports/summary.ts`'s header. Both still describe paid as operating − refunded + trust + applied.
* Fix: add "a card refund that failed (−), what a card dispute holds back (+)" and "− disputed".

### P1 (Pre-existing): FO-7r S8's 300 ms budget fails about half the time on this machine
* Bug class: flaky timing test.
* Where: `tests/check_fo7r_statement.ts:349`. It failed at f173fd7 too (page 1 at 362 ms), so it is not this diff. Log it for a later row (median of more runs, or a margin), not in this PR.

## What I checked in the new code and found right
* `money_payment_disputed`: the newest step per dispute, OPEN or LOST, summed, then `least(…, payment − refunds not failed)` and `greatest(0, …)`. It is STABLE with a fixed search_path, runs with the caller's rights (RLS applies), and the rollback drops it before `money_invoice_disputed`. `money_invoice_disputed` now sums it over the invoice's CARD/OPERATING payments only, the same set the trigger allows.
* `Refunds.leftToRefund`: own = amount − refunded − kept − held. The hold is capped at amount − refunded, so `own` can be negative only through `kept`, and `Math.max(0, own)` was already there.
* `openSql`'s `dp` term calls the function only for invoices that have a dispute row, and the `rf` change matches FACTS_LATERAL's failed-refund rule. The metrics suite is still 46/0.
* The dispute of amount 0 (breaker nit) now records nothing (disputes.ts:59). The N1 short-cut is firm-scoped (disputes.ts:77).
* The web contract and the PDF words carry both new kinds (contract.ts:51, statement-document.ts:27).

## Questions (left-out work, P-582)
* Breaker M5 remainder: credit kept from a payment whose dispute holds money can still be applied to another invoice until a person reverses it. Recommendation: an X-row to refuse applying KEPT credit whose source payment has a hold.
* Applying client credit (`money_credit_entry` APPLIED) to a Disputed invoice is a third way to pay it, and it has no DISPUTED refusal. Recommendation: the same X-row, or X-12.

Verdict: Block 5629124daa63027b511eb89a698c1c2a0ff466f9
Reviewer: Block 5629124daa63027b511eb89a698c1c2a0ff466f9
