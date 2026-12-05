# qa capability R1.57 — 5 Dec 2026 (Lead 30's ask)

Cloud qa, Opus 5.5 medium, started by the desk for Lead 30. Main's head **25531258a**. Isolated copy `qa57` on :4471, live AI off, no Stripe key, US$0. The shared demo was not touched.

## Verdict: Partial — one part missing: part 5, the test-mode proof (row **R1.57-j57a**, #5086, open, waiting for the founder's merge)
All other parts are on main. j_57 in fake-rail mode (`J57_RAIL=fake`, R1.57-j57b) scored **24/26 twice**. The only two FAILs are the steps that only Stripe's test mode can prove, and each one's label says "part missing: test-mode proof, part 5":
* **W1**: the account read *from Stripe*. On this copy the account is written ACTIVE by SQL as a stand-in.
* **W4**: the card is paid on *Stripe's* hosted page in test mode. The fake hosted page's own W4 step passes.

**The keyed j_57 walk is still pending:** #5086 (walks-stripe.yml, environment stripe-test, J57_STRIPE_ACCOUNT) is open and not merged. R1.57 moves to Works only on that run's verdict on main (P-339).

## qa's last missing parts (4 Dec, 3e561a1b5): are they on main now?
| Part | On main? | Evidence |
|---|---|---|
| FO-7c (the API) | **Yes**, for R1.57's scope | part 1 #2938 (22 Nov), part 2a #3633 (1 Dec: pay link, pay door), part 2b #4722 + #4798 (3 Dec: paid by the event, decline with reason, poll, the copy's fake rail). FO-7c part 3 (card refunds) is outside R1.57's done-when (shape-r1.57.md, "Not in R1.57"). |
| FO-7s2 later parts: pay links on the invoice | **Partly, as scoped by P-916**: "Copy pay link" is on main (#5084, 5 Dec 11:03Z). "Send pay link" (email) and the break alert moved to follow-up row **R1.57-later** (P-916, "Copy pay link serves launch day; no clause dropped"). That row is not a clause of R1.57. |
| FO-7s2 later parts: the client's public pay page | **Yes**: #5084 (pay page, return page "being confirmed", declined state, offline details) |
| j_57 journey (part 0) | **Yes**: #3692, 5 Dec 13:05Z; j57b fake-rail mode included |
| Part 5, the test-mode proof | **No**: R1.57-j57a, #5086 open |

## Clauses (clauses.tsv)
1. "A client pays by card through the firm's own account in test mode": **not**. The test-mode part waits on #5086. On the fake rail the payment works end to end (W2-W5).
2. "the money is booked to operating, never trust (P-567)": **confirmed**. W5: one payment `CARD:OPERATING:125000`; no trust entry for the client; exactly one card payment and one receipt; the invoice Paid, due 0. W9: Money › Payments lists it (Card, Operating, Cleared).
3. "a failed card leaves the invoice unpaid with the reason": **confirmed**. W6: amount due unchanged (30000), no card payment; the door's `declined` and the one `payment.card_failed` trail line carry "Your card was declined."; the pay page shows "Your last card payment was declined: Your card was declined. Nothing was charged and the invoice is still unpaid. You can try again."

Clauses 2 and 3 are proven by the app's own booking and decline code. The rail only delivers the signed event, so the fake rail is a fair stand-in for them. Clause 1 names test mode and stays open.

## Also passed (both runs)
W1 fail (case officer 403) · W2 full amount only (a part amount gets 422) · W2 a trust request gets no pay link (404) · W3 the no-login door creates nothing · W3 the pay page has one "Pay … by card" button and no amount field · W7 firm B with no account gets offline details, no card · W8 another firm's staff get 404; a settled link gets the same not-found as an unknown one · W1 Getting paid › Card payments words (FO-7s2 part 1) · W2 Copy pay link by screen.

Screenshots (1440 px): taken in the qa copy only (qa PNGs are git-ignored); j_57 writes the same four (w1, w2, w3, w9) to `product/screens/J-57/screenshots/` on every run.

## Not tested in this round
Stripe test mode itself (no key here; it is #5086's job). Headless 400/1024 px, 200% zoom and axe on the pay page: FO-7s2 part 2's own check covers 375 px, keyboard and axe (merged #5084; not rerun here). c8 coverage and the full suites: not rerun. This was a single-capability re-score, and suites run on main's CI.

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor.

## Questions for the tech lead
None. One recommendation: once #5086 merges, dispatch walks-stripe on main for j_57, and qa re-scores R1.57 from that run (W1, W4 and clause 1).

## Suggestions
* *Later · Scaffolding:* j_57 writes its screenshots into `product/screens/J-57/screenshots/` on every local run, which leaves the copy dirty. A qa run could write them to its own report folder instead.
