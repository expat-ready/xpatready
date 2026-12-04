# FO-7c2b part 1 review, round 1 (reviewer, fresh context): a card payment recorded from the processor's event

2 Important, 2 Nit, 0 Pre-existing

* **Head reviewed:** `cdaf9b448066971f386e728bdad3e3f3917a2e69` on `claude/eloquent-curie-bdmjo5`, base `331ca3733` (`git diff 331ca3733..cdaf9b448`; `origin/main` has since moved to `6cee989ee`, so a two-dot diff against it wrongly shows PF-4bs part 2b's files as removed: they are not in this PR).
* **Bar:** row FO-7c2b Part 1 (`design/backlog-drafts-S1-2026-12-02.md`), `shape-r1.57.md` row 2 and Q2/Q3 (Lead 4 on #3633), Lead 5 on #3633 (money above due is extra), P-567 (3) (card money never into trust). Risky PR (money, a public hook route, a new bypass use): REVIEW.md §5 applies.
* **Run here** (Postgres :54329, scratch DBs; no app copy needed, no :4400):

| Check | Result |
|---|---|
| `tests/check_fo7c2b_card_event.ts` | 26/0 |
| `tests/check_fo7b_invoices.ts` (the `book` extraction) | 108/0 |
| `tests/check_fo7c_card_payments.ts` | 43/0 |
| Probe (scratch copy of the new test, one added call: the firm's own sale's `payment_intent.succeeded` through the hook) | hook 200, outcome `not recorded: the payment names another firm (or none)`, **1 `payment.card_not_recorded` line: "... taken on this firm's account but not recorded ... Refund it from the payment account."**; the DW7 "nothing written down" check then FAILS (Important 1) |

## What holds (checked)
* **`book` extraction does not change `record`** (`invoices/money.ts:223-251`): same statements in the same order (payment, trust deposit and application, receipt, facts, audit line, `payment.succeeded`, `invoice.paid`); the only differences are `firmId` (the lowered `firmScope(ctx.firmId)`) where `ctx.firmId` was, and `stripePaymentIntentId: null` written explicitly (the column's default). FO-7b's 108 checks pass.
* **One payment per intent:** `recordCard` reads the intent id before the lock and again after `lock()` (trust lock, then invoice `FOR UPDATE`, held to commit); under READ COMMITTED the second transaction's re-read sees the first's committed row, and `stripe_payment_intent_id` unique per firm (plus `card:<pi>` idempotency key) backstops it. Event, retry, second event and poll are each tested sequentially (DW6, DW7).
* **Lock order:** hook = per-firm account advisory lock, then trust lock, then invoice row; poll = trust lock, then invoice row; staff `record` = trust lock, then invoice row. Only `card/account.ts` takes the account lock (`account.ts:68`, used at :76 and :136) and neither of those paths takes a trust lock first, so no inversion.
* **Failure inside the hook's transaction:** a throw rolls back the receipt with it (`account.ts:135-145`), so Stripe's retry handles it; `notRecorded` is a handled outcome (receipt kept, one `payment.card_not_recorded` line, deduped per intent at `payments.ts:86`). `recordCard` catches only `HttpException` from `lock()` (app-level, the transaction stays usable), never a database error.
* **Walls:** the firm comes from the account (narrow lookup), work runs in `withFirm`, the metadata's firm must equal it (DW4, including the firm's own invoice id: mutation M1 caught), another firm's invoice id is never written on this firm's trail (`payments.ts:61`).
* **Bypass use** `job:client-money.card-poll` (`poll.bypass.ts`): reads `firmId` and `stripeAccountId` only, `touchEachFirm` per firm, then each account in `withFirm`; the walls check is narrowed by file name and asserts `poll.ts` is the only `card/` user.
* **No card data:** `declineWords` cuts 8+ digit runs and month/year; the code is `^[a-z0-9_]{1,60}$` or null; `payment.failed`'s payload has no words. Receipt email goes after commit, inside the firm's scope, never throws.
* **Never into trust:** `recordCard` hard-codes `OPERATING`; a deposit invoice is not booked (written down once across two polls).

## Findings

**1. Important: a firm's own sale on its connected account is written down as "taken ... not recorded ... Refund it"** (`api/src/client-money/card/payments.ts:59`). Bug class: missing "is it ours" filter (wrong instruction on money). The account is made with `stripe_dashboard: { type: "full" }` (`stripe-rail.ts`, `accounts.create`), so the firm takes its own payments on it, and the connected-accounts hook receives their `payment_intent.succeeded` / `checkout.session.completed`. `paid()` treats an intent with no `firm_id` metadata as "names another firm (or none)" and writes `payment.card_not_recorded` telling staff to refund money that is the firm's own legitimate sale. The poll already applies the right rule (`poll.ts:57`: "the firm's other charges on its own account are not ours to record"), and the test asserts "nothing written down" for exactly that charge, but only through the poll; the probe above shows the hook writes the line (and the DW7 check then fails). Fix: in `paid()` (or `onEvent` before it), an intent with neither `firm_id` nor `invoice_id` metadata answers "not one of our pay pages: ignored" with no audit line; keep the line for a `firm_id` naming another firm. Add the pass/fail to `check_fo7c2b_card_event.ts`: the `notOurs` intent through the hook writes nothing.

**2. Important: a firm's own payment in any currency other than CAD or USD makes the hook answer 500 on every retry and stops that firm's poll** (`api/src/client-money/card/stripe-rail.ts:9` and `:13`, reached from `payments.ts:48` and `poll.ts:54`). Bug class: unhandled foreign input (a throw on data that is not ours). `intentOf` throws `a payment in EUR is not ours` from `currencyOf`. On base nothing called `readPaymentIntent` or `listSucceededIntents` (`git grep` at `331ca3733`: interface and adapters only); this PR calls them on every payment event of the account and on every intent it lists. Hook: the error is not `RailAccountGone`, so it is rethrown, the transaction rolls back and the route answers 500; Stripe retries the event for about three days and can disable an endpoint that keeps failing, which would stop every firm's events. Poll: `listSucceededIntents` throws for the whole account, so for 73 hours after one such sale the firm's missed card payments are never recovered (`failed++` each hour). Fix: in the adapter's list, skip intents whose currency is not CAD or USD (they can never be ours: the pay page only makes those); in `readPaymentIntent`, throw a typed refusal (or return the intent with a not-ours marker) that `onEvent` answers as "not ours: ignored". Test: the fake cannot make such an intent today; give the fake a way to add one (or check `intentOf`/the list on a EUR `Stripe.PaymentIntent` object) with a pass and a fail.

**3. Nit: the fake's `listSucceededIntents` still shares the stored metadata object** (`api/src/client-money/card/rail.ts:128`, `{ ...p.intent }`), while this diff deep-copied it in `readPaymentIntent` (`rail.ts:126`). Bug class: aliased test double. Fix: `metadata: { ...p.intent.metadata }` there too.

**4. Nit: the "event and poll at the same moment" claim has no concurrent test** (`invoices/money.ts:151`, comment "under the invoice's lock: the event and the poll at the same moment make one payment"). Bug class: claim the tests do not prove (safe here: the unique index backstops it, and the losing transaction rolls back and retries). Fix, if cheap: run the hook and `poll.run()` together with `Promise.all` on one paid intent and assert one payment.

(The PR body's `SUITES_RESULT` line is still a placeholder; fill it before asking for merge.)

## Questions (left-out work, REVIEW.md §1)
* Part 2 (the copy's fake pay page, `check_fo7c2b_fake_pay_page.ts`, j_61 W5) is the next PR: named in the PR body.
* `payment.card_not_recorded` lines reach no screen or home item yet (the builder's Question 2): a later row should surface them, or the "refund it" instruction is never seen.

## Journey test
Not scored this round: part 1 has no screen (the client's pay page and the copy's fake pay page are part 2), so a browser walk is not possible and no journey-test report is written. The API-level journey (link, paid card, return with no event, event, settled link; decline words; later paid attempt; missed event and poll) was walked through the suite and the probe above; Important 1 is the one break it found. The reviewer's one journey score for FO-7c2b belongs to part 2's check, where j_61 W5 can be walked.

**Verdict: Block** until Importants 1 and 2 are fixed with a failing test first (risky PR: each fixed or resolved with a one-line reason, REVIEW.md §5). Round 2 reads only `git diff cdaf9b448066971f386e728bdad3e3f3917a2e69..HEAD`.

Reviewer: Changes cdaf9b448066971f386e728bdad3e3f3917a2e69
