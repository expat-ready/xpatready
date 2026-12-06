# qa capability R1.57 re-walk — 6 Dec 2026, evening (after #5392, QA-885)

Cloud qa, Opus 5.5 medium (P-930), for Lead 41. origin/main fetched at 22:00 IST: **b8eb29a41**. Live AI off, test mode only, no Stripe key in this copy, US$0. Item: re-walk R1.57 for Works after #5392 (QA-885: the card rail's Checkout offers the card only; j_57 opens Card if a chooser shows) and #5299 (FO-7c part 5, the test-mode proof).

## Verdict: Partial, 2 of 3 clauses (unchanged). Clause 1 still not confirmed: W4 still times out on Stripe's hosted page after #5392
#5392's change is on main (`api/src/client-money/card/stripe-rail.ts:63`, `allowed_payment_method_types: ["card"]`), and the keyed walk ran on its merge. **W4 fails the same way as before**, so W5, W6 and W9 cannot run on the keyed rail. QA-885 stays open: #5392's own plan said "If that run still times out on `#cardNumber`, QA-885 reopens", and it does. Not Works (P-339: all 3 clauses on a keyed run on main).

## j_57 on main, keyed (Stripe test mode), as merged
walks-stripe run [47643362327](https://github.com/expat-ready/xpatready/actions/runs/47643362327), job j_57 [146063335144](https://github.com/expat-ready/xpatready/actions/runs/47643362327/job/146063335144), push of **194e23c35** (the merge of #5392), environment stripe-test, key `sk_test_` (masked). Result: **17 PASS, 10 FAIL** (as on a14dcd7ec, run 47609001370).
* PASS: setup (2) · **W1 the account read from Stripe, PENDING → ACTIVE, charges on** · W1 fails as designed (second check changes nothing; case officer 403 ×2; firm B NOT_CONNECTED, firm A untouched) · W2 the pay link for the full amount, part amount 422, trust request 404 · W3 the door (firm, number, amount, creates nothing) and **the card offered** · W7 firm B offers no card, its offline/contact line · W8 walls (firm B 404; settled link 404) · W1 Getting paid › Card payments words · W2 Copy pay link by screen · W3 the pay page: number, amount due, one "Pay CAD 1,250.00 by card", no amount field.
* **FAIL: W4.** The page reached `checkout.stripe.com` (the URL wait did not time out), then `note: Stripe's hosted page (test mode, the firm's own account): TimeoutError: locator.fill: Timeout 30000ms exceeded.` W3 passed at 11:25:56Z, the note came at 11:27:06Z: 70 s = 30 s on the optional `#email` (caught) + the 8 s probe for `#cardNumber` + 30 s on the `#cardNumber` fill. **No "NOTE QA-885: Checkout showed a payment method chooser" line** in the log: the probe found neither the card field nor a Card accordion, radio or button. So the page was not a folded chooser; it showed none of Stripe's Checkout field ids j_57 uses.
* FAIL after W4: W5 return page, W5 card payment into OPERATING (`"none"`), W5 never trust, W5 Paid (`{"status":"Open","due":125000}`), W6 decline (same timeout at 11:28:20Z), W6 unpaid (30000, passes in substance but no card was tried), W6 reason (`declined: null`, trail 0), W6 declined state, W9 Money › Payments.
* No newer keyed run: walks-stripe runs on push only when j_57's paths change, and none did up to b8eb29a41 (`git diff 194e23c35 origin/main` touches no `client-money`, `j_57.ts` or `walks-stripe.yml`; other journeys and one unrelated migration moved). Not dispatched again: the same tree failed twice (a14dcd7ec, 194e23c35) the same way, and a cloud lane asks the Lead for walks runs.

**What the page showed is not seen.** The artifact `walk-j_57-stripe-194e23c35…` (id 15984679841, its step shots and trace) cannot be downloaded here; quoted refusal: `Forbidden (agent proxy: no rule or network setting allows this host)` for `productionresultssa16.blob.core.windows.net`. Not worked around. **Likely, not confirmed:** Checkout on this API version (stripe 23.1.0, 2026-10-28.endive) renders its card fields differently (new field ids or a frame), or the session shows an error page for the connected account. Whoever opens the trace (Mac: `npx playwright show-trace`) can tell in a minute. Nothing in the app's data says the session failed: W3's door offered the card and the button sent the client to `checkout.stripe.com`.

## j_57 on main, fake rail (clauses 2 and 3 re-confirmed)
`J57_RAIL=fake` (no Stripe key here), fresh isolated copies at **b8eb29a41** (qa57r1 :4471, qa57r2 :4472, `PLATFORM_IDENTITY=local`, started and stopped in one command): **27/29 twice**. The only FAILs are the two Stripe-only steps, labelled "part missing: test-mode proof": W1's read from Stripe and W4's test mode.
* W5: `CARD:OPERATING:125000`; no trust entry for the client; exactly one card payment and one receipt; invoice `{"status":"Paid","due":0}`. W9: Money › Payments lists `R-0002 · Card · CAD 1,250.00 · INV-0001 · Operating · Clear`.
* W6: amount due unchanged (30000), no card payment; `declined` and the one `payment.card_failed` line carry "Your card was declined."; the pay page shows "Your last card payment was declined: Your card was declined. Nothing was charged", the card still offered.

## Clauses (clauses.tsv)
1. "A client pays by card through the firm's own account in test mode": **not**. Test-mode parts that pass on the keyed run: W1 (account ACTIVE from Stripe), W3 (card offered, sent to Stripe). The card on Stripe's page (W4) fails (QA-885, still open after #5392).
2. "the money is booked to operating, never trust (P-567)": **confirmed** on the fake rail at b8eb29a41 (W5, W9). Not yet on the keyed rail (blocked by W4).
3. "a failed card leaves the invoice unpaid with the reason": **confirmed** on the fake rail at b8eb29a41 (W6). Not yet on the keyed rail (blocked by W4).

## Like a person
No display in this cloud copy, so no headed walk; the walk's own screens (1440 px, the client's pay page and the staff side) ran headless in j_57 twice. The shared demo (:4400) is not reachable from a cloud copy, so its read-only walk was not done. Nothing new found on the screens j_57 reaches; the blocked step is Stripe's own page.

## Not tested here
Coverage (c8), the graph and the full suites: this is a one-capability re-walk with no app change since the last qa beyond #5392, whose PR ran its suites. Stripe's page itself (the artifact host is refused here).

## Bugs
No new row. **QA-885 (Major) stays open**, with this evidence: after #5392 the keyed W4 still times out on `checkout.stripe.com`, and no method chooser was found (run 47643362327). Its "likely cause" (no method filter) is now ruled out as the whole cause. 0 Blocker · 0 Critical · 0 new Major · 0 Minor.

## Questions for the Lead
1. Can someone on the Mac open the trace in artifact `walk-j_57-stripe-194e23c35…` (run 47643362327) and say what Checkout showed at W4: a card form with other ids, a frame, or an error? That decides QA-885's next fix (j_57's selectors, or the session on the connected account).

## Suggestions
* *Needed for the proof · Scaffolding:* on a Stripe-page timeout, j_57 should print the page's title, URL path and the first 300 characters of its visible text to the log, so a cloud lane can read W4's state without the artifact.
* *Later · Scaffolding:* the R1.57 W6 "unpaid" step reads 30000 even when no card was tried; it could say "not reached" when W6's decline did not happen.

## Update 7 Dec ~02:0x IST: after #5507 (QA-885, j_57 fills Stripe Checkout inside its frames), for Lead 43
origin/main fetched at 01:58 IST: **4051c72dd**. Keyed j_57 on #5507's merge: walks-stripe run [47694796606](https://github.com/expat-ready/xpatready/actions/runs/47694796606), job j_57 [146226284209](https://github.com/expat-ready/xpatready/actions/runs/47694796606/job/146226284209), on **bcfcb3155**. Nothing j_57 runs changed up to 4051c72dd. j_91 passed in the same run. Result: **17 PASS, 10 FAIL** again; the same steps fail.
* **W4 still fails, one step further on.** The note changed from `locator.fill` (the card number field) to `note: Stripe's hosted page (test mode, the firm's own account): TimeoutError: locator.click: Timeout 30000ms exceeded.` So the card field was found, which `need()` requires before any click. W6 fails the same way (20:06:47Z).
* **Which click (not confirmed; trace unread).** The log has no NOTE line: no "chose CAD" note and no "Link opt-in not found" note. So either the CAD click timed out (only reached if US$ showed), or the final **Pay** click did (`[data-testid=hosted-payment-submit-button]`, else a "Pay …" button). W3 passed at 20:05:22.9Z and the note came at 20:06:04.97Z: 42 s = 30 s on the click + about 12 s before it. That fits the field probes before Pay (email 3 s, name 3 s, country 2 s, postal 3 s, Link 3 s). The CAD path would reach its click within a few seconds. **Most likely the Pay click is not actionable** (disabled, covered or still loading), but only the trace can confirm it.
* The artifact `walk-j_57-stripe-bcfcb3155…` (id 16006686892) is still refused here: `Forbidden (agent proxy: no rule or network setting allows this host)`. Not worked around.
* Per Lead 43's brief ("if W4 still fails, report the trace step and stop"), no fake-rail rerun this time: clauses 2 and 3 stand on b8eb29a41 (above). Verdict unchanged: **Partial, 2 of 3**; clause 1 not confirmed.
* **Question for the tech lead:** open the trace of run 47694796606's j_57 artifact at W4's last action. Is it the Pay click, and what blocks it (button disabled, an overlay such as Link's phone prompt, or a field Stripe still marks invalid)? QA-885 stays open.
