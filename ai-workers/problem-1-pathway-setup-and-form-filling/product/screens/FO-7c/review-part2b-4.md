# FO-7c2b part 1 review, diff after Approve (REVIEW.md §6): card payment recorded from the processor's event

0 Important, 2 Nit, 1 Pre-existing

* **Range reviewed (diff only):** `git diff c4e021efc..04a7f29b7 -- …/prototype/studio`. The fresh reviewer approved the whole head at `c4e021efc6df0a069b9746498a79485b1bbc9e9a` (`review-part2b-3-fresh.md`). This is the review of the push that came after that Approve. It covers three code commits: `a560b9d2b` (CI sweeps: a fixed reason code, two literal audit entities), `cf6e3bb7a` (the firm's day), and `04a7f29b7` (Copilot's four findings). Nothing outside this diff is raised.
* **Risky PR** (money, a public hook route): REVIEW.md §5 applies.
* **Earlier findings:** fresh-review Nit 1 (the receipt said "by CARD") is fixed in `documents.ts:40`. Fresh-review Nit 2 (a late decline shown on a paid invoice) is fixed in `failures.ts:12-13`, using the first fix that review proposed. Both fixes go to the root cause.

## What I ran (Postgres on 127.0.0.1:54329; no app port used, never :4400)
| Check | Result |
|---|---|
| `tests/check_fo7c2b_card_event.ts` | 53 passed, 0 failed |
| `tests/check_pf23m_log_calls.ts` (the log-call sweep behind `a560b9d2b`) | 15 passed, 0 failed |
| `tests/check_case_feed.ts` (reads each audit write's entity as a literal) | 42/42 passed |

## What holds (checked in the diff)
* **Money is booked into operating only, and once per payment attempt.** `recordCard` still hard-codes `OPERATING` (`money.ts:166`). It checks for an earlier payment on the same attempt twice: before the invoice lock and again under it (`money.ts:168-183`). The new code only adds a `code` to each refusal and computes `today` differently. The run's DW10 lines (no card money in trust) still pass.
* **The firm's zone is read inside the payment's transaction, and the lock order is unchanged.** `readFirmCalendar(tx, firmId)` (`money.ts:144`) reads `platform_firm_setting` through `firmScope`, using the same `tx`. It takes no row lock. It runs before `lock()`, so the order stays: payment account lock, then trust lock, then invoice row. `ClockPort.now()` returns a `Date`, so `localDate(zone, now)` gets the type it expects. `book` already receives `at: now` (the moment) and `receivedOn: today` (the firm's day) separately, so the stored `receivedAt` moment does not change.
* **`sendCardReceipt` still never throws.** The new callback is `async (tx) => …` and awaits its read inside the same interactive transaction. Any error still falls to `catch { return "NOT_SENT" }` (`money.ts:173-176`).
* **Copilot 1: `fromOurPage` now also requires `invoice_id` to be a uuid** (`payments.ts:44`). The pay page always sets both ids (`pay.ts:187`), and the poll already asked for both (`poll.ts:57`), so the hook and the poll now agree. Another firm's uuid is still written down for a refund (DW4); the test's fail line checks this.
* **Copilot 2: a decline in another currency writes nothing** (`payments.ts:90`). No money moved, so there is nothing to refund. The pass line checks the USD decline; the fail line checks that the same decline in CAD is still written down.
* **Copilot 3: both callers pass the invoice's own `dueMinor`** (`pay.ts:157`, `drafts.ts:205`). The new `dueMinor` argument is required, so the compiler forces every caller to supply it. The decline's audit line is still kept; it is only not shown.
* **The literal audit entities.** The two `audit.record` calls write the same summary and detail as before, plus `code` (`payments.ts:121-122`). The once-per-attempt check still runs first. The log line now carries only `{ firmId, intentId, code }`, never the reason's words (PF-23m DW1, the rule that log lines carry no free text).
* **Each new test has a pass line and a fail line.** For Copilot 1, 2, 3 and 4 and for the firm's day, the pass line would fail if its fix were reverted. I checked this by reading each line against the old code: under the old `dayOf(now)`, `on` would be `2026-12-04`.
* **Rule 12 (every file in the diff belongs to the row):** the diff holds the row's code, its test, its PR body and the earlier review record. **Rule 80 (no new account, key or purchase):** none is added.

## Findings

**1. Nit: three settings are read on every card event when only the zone is used** (`api/src/client-money/invoices/money.ts:144` and `:174`). Bug class: over-fetch. `readFirmCalendar` makes three queries (zone, hours, closed days), and they also run for a replayed event before the replay check. The cost is small and the result is correct. Fix: `readSetting<string>(tx, firmId, TIME_ZONE.key)`, as `working-days.ts:164` does, or move the read after the `had()` replay check.

**2. Nit: one reason code is never used, and no test checks the stored code** (`api/src/client-money/invoices/money.ts:152`). Bug class: dead value, claim not tested. `"not_from_page"` is in `NOT_RECORDED_CODES`, but no path returns it: `paid()` returns its own string before calling `notRecorded`. The new `detail.code` on `payment.card_not_recorded` (`payments.ts:119`) is asserted by no line. The log sweep is checked by CI, so that part is covered. Fix: drop `"not_from_page"`. Add `detail->>'code' = 'other_firm'` to the existing round 1 "I1 fail" count, and `= 'no_invoice'` to the Copilot 1 fail count.

**3. Pre-existing: the rest of `InvoiceMoney` still uses the UTC day** (`api/src/client-money/invoices/money.ts:61`, `:98`, `:181`, `:207`, `:357`, all `dayOf(this.clock.now())`). Bug class: UTC day used as the firm's day. The issue date (`:61`, `:73`), a payment recorded by hand (`:98`), credit notes and reads still use the UTC date. Only the card path now uses the firm's day. So an invoice issued at 21:00 Toronto time gets the next UTC day as its date. A card paid on it at 22:30 the same evening is received on the firm's day, which is the day before the invoice's date. Money is not affected (`receivedAt` is the real moment). This diff did not cause the problem; it fixes one path only. It is logged for a later row: move every `today` in `InvoiceMoney` to `localDate(firm zone, now)`.

## Journey test (reviewer role)
I did not run it this round. This is a diff-only review of a push after Approve. The diff changes no screen, route or page wording, apart from one word in the receipt ("card"), which `check_fo7c2b_card_event.ts` checks. The last reviewer journey score for FO-7c stands: **6.5/10** (`journey-test-reviewer-2026-11-25.md`). Part 1 has no screen of its own.

## Questions (left-out work, P-582)
* The Pre-existing finding (the firm's day across all of `InvoiceMoney`) needs an X-row or a register row from the Lead.
* A decline after a partial payment is still shown while something is due. That is the intended behaviour; I am noting it for the record, not as a finding.

**Verdict: Approve** (no open Important; risky-PR rule met).

Reviewer: Approve 04a7f29b70b4acec961966fe406bec2ed836c29b
