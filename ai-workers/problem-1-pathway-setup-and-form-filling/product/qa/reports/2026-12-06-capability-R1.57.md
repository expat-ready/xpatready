# qa capability R1.57 — 6 Dec 2026 (Lead 37's ask)

Cloud qa, Opus 5.5 medium, for Lead 37. Main's head **a05569241** (Lead 37's read, 10:08 IST). The keyed walk ran on **a14dcd7ec** (the merge of #5299, FO-7c part 5). Nothing j_57 runs changed between a14dcd7ec and a05569241. The three studio files touched there (two test files and the NewCase contract, `contracts/runtime.ts`) are outside walks-stripe's paths and outside anything j_57 calls. Live AI off, no live Stripe key, test mode only, US$0. The shared demo was not touched.

## Verdict: Partial, 2 of 3 clauses. Clause 1 still not confirmed: on Stripe's hosted page the walk cannot fill the card (QA-885)
#5299 fixed what 5 Dec could not show: **W1 now passes on Stripe test mode**. The Owner's check reads the firm's connected account from Stripe: PENDING (seeded) → ACTIVE, charges on. The card is then offered (W3). **W4 fails on Stripe's hosted page**, so W5, W6 and W9 cannot run on the keyed rail. R1.57 stays Partial (P-339: Works needs all 3 clauses on a keyed run on main).

## j_57 on main, keyed (Stripe test mode)
walks-stripe run [47609001370](https://github.com/expat-ready/xpatready/actions/runs/47609001370), job j_57 145954738405, on push of a14dcd7ec. Environment stripe-test, key `sk_test_` (masked). The key's own account is acct_1UbvT1HcKzI5jQfN, and the firm's connected account (J57_STRIPE_ACCOUNT) is acct_1UjSRVHcKzK7qc7x. Score: **17 PASS, 10 FAIL**. j_91 in the same run: success.
* PASS: setup (2) · **W1 the account read from Stripe** · W1 fail: the second check changes nothing, with no second audit line · W1 fail: case officer 403 on the status and on the check · W1 fail: firm B's check gives NOT_CONNECTED and does not touch firm A · W2 the pay link for the full amount · W2 fail: part amount 422 · W3 the door creates nothing · **W3 card offered** · W8 cross-firm 404 · W2 fail: trust request 404 · W8 settled link not-found · W7 firm B offline details · W1 Getting paid › Card payments words · W2 Copy pay link by screen · W3 the pay page has one "Pay … by card" button and no amount field.
* **FAIL: W4.** The page reached `checkout.stripe.com`, then: `note: Stripe's hosted page (test mode, the firm's own account): TimeoutError: locator.fill: Timeout 30000ms exceeded.` (04:41:12 → 04:42:17Z). That is about 30 s on the optional `#email` (caught), then 30 s on `#cardNumber`, which never became fillable.
* FAIL as a result of W4: the W5 return page, W5 card payment into OPERATING ("none"), W5 never trust, W5 Paid (`Open`, 125000), and W9 Money › Payments with no card row. W6 hit the same timeout on Stripe's page (04:43:25Z), so its decline, unpaid, reason and declined-state steps fail too.
* Earlier keyed runs: 47603765432 (dc21f4316, before #5299) failed at W1 (PENDING, card not offered), so this run is the first to reach Stripe's page.

**Likely cause (not confirmed; the artifact's step shots could not be downloaded here, because the cloud proxy refuses the artifact host):** the card rail's Checkout session (`api/src/client-money/card/stripe-rail.ts:59`) sets no `payment_method_types`. Checkout then shows the connected account's dynamic payment methods, as an accordion or with Link first, and the card fields stay collapsed until "Card" is chosen. j_57's `payOnStripe` (j_57.ts:80-86) fills `#cardNumber` straight away. Platform billing's own session restricts itself to card (`platform/billing/stripe.ts:84`, `allowed_payment_method_types: ["card"]`).

## j_57 on main, fake rail (clauses 2 and 3 re-confirmed)
`J57_RAIL=fake` on isolated copies on a05569241 (qa57 :4471, qa57b :4472; `PLATFORM_IDENTITY=local`). Score: **27/29 on each fresh copy (twice)**. The only two FAILs are the Stripe-only steps, each labelled "part missing: test-mode proof": W1's read from Stripe and W4 on Stripe's page.
* W5: `CARD:OPERATING:125000`, no trust entry for the client, exactly one card payment and one receipt, the invoice Paid with 0 due. W9: Money › Payments lists the card payment.
* W6: the amount due is unchanged (30000) and there is no card payment. The door's `declined` and the one `payment.card_failed` line carry "Your card was declined." The pay page shows "Your last card payment was declined: … Nothing was charged".
* A second run on the *same* copy gave 25/29: the two W1 audit-line counts failed because run 1's audit line was still there. That is a harness effect, not a product one; the fresh copy gives 27/29.

## Clauses (clauses.tsv)
1. "A client pays by card through the firm's own account in test mode": **not**. W1 and W3 pass in test mode; W4, the card on Stripe's page, fails (QA-885).
2. "the money is booked to operating, never trust (P-567)": **confirmed** (fake rail, W5 and W9, at a05569241). Not yet shown on the keyed rail, because W4 blocks it.
3. "a failed card leaves the invoice unpaid with the reason": **confirmed** (fake rail, W6, at a05569241). Not yet shown on the keyed rail.

## Bugs
**QA-885** · Bug · Major · R1.57 clause 1 · j_57 W4/W6 cannot pay on Stripe's hosted page. Self-assigned: QA-881 to QA-884 are on open #5339. 0 Blocker · 0 Critical · 1 Major · 0 Minor.

## Not tested in this round
Headed walk on Stripe's page (no key in this container, by design). Headless 400/1024 px, 200% zoom and axe on the pay page (FO-7s2 part 2's own check, merged #5084). c8 and the full suites: not rerun for this single-row re-score.

## Questions for the tech lead
1. Fix QA-885 in the app (limit the card rail's Checkout to card, which matches "card payment" and the platform billing session), in j_57 (choose "Card" when Checkout shows an accordion), or both? Recommendation: the app. R1.57 is card payment, and a non-card method (bank debit) would settle later, by a path R1.57 does not book. Owning lane: runtime.
2. After the fix merges, walks-stripe runs j_57 on the merge. Either qa re-scores from that run, or dispatch it on main (a cloud lane cannot reach the artifact host, so the run's step shots need the Mac or a lane that can).

## Suggestions
* *Needed for the proof · Scaffolding:* walks-stripe's summary could print j_57's `note:` lines, and the walk could save the page's visible text when a Stripe step times out, so a lane without artifact access can still see why.
* *Later · Scaffolding:* the fake-rail W1 audit-line count assumes a fresh copy; a second run on the same copy fails it. It could count lines since the walk began.
