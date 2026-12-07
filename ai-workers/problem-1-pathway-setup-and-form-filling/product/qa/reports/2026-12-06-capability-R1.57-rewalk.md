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

## Update 7 Dec ~04:1x IST: after #5539 (the Pay button and CAD inside Stripe's frames, 3a5a6ef5), for Lead 43
origin/main fetched at 04:04 IST: **6ec1ce8e0**, the merge of #5539 itself. Keyed j_57 on that head: walks-stripe run [47707330615](https://github.com/expat-ready/xpatready/actions/runs/47707330615), job j_57 [146265750006](https://github.com/expat-ready/xpatready/actions/runs/47707330615/job/146265750006). j_91 passed in the same run. Result: **21 PASS, 6 FAIL** (was 17/10). One run; nothing was retried, because the remaining failure is the same every time (below).
* **Passes now on Stripe test mode:** W1 (account ACTIVE read from Stripe), W3 (card offered). **W4: the card pays on Stripe's hosted page and comes back to the return page.** The log notes `NOTE  QA-885: the walk chose CAD (#currency-cad checked)`. Also W5: the return page says "being confirmed". W6: Stripe declines 4000 0000 0000 0002 on its page, and the invoice stays unpaid (30000). QA-885 (the walk could not get through Stripe's page) is fixed by #5507 and #5539.
* **FAIL (6), all after Stripe's page, all needing Stripe's event:**
  * W5: no card payment booked (`"none"`); never-trust (no payment to count); the invoice stays `{"status":"Open","due":125000}`.
  * W6: the reason (`{"declined":null,"trailWords":"","trail":0}`); the declined state on the pay page (`""`).
  * W9: Money › Payments shows only the seeded e-Transfer (`R-0001 · e-Transfer · CAD 200.00 · INV-0003`), no card row.
* **Why (read from main's code, not the trace):** in keyed mode **nothing delivers Stripe's events to the walk's copy**. The runner cannot be reached by Stripe, and no endpoint is registered in the test account. j_91 solves this with `tests/journeys/stripe-relay.ts` (StripeRelay: lists the account's events and POSTs them, signed, to the copy's webhook). **j_57 never starts it** (no import, no call; the relay already takes `account` for the Connect route, its header says "Shared with R1.57's builder"). walks-stripe does make and export `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET` for j_57, but nothing signs with it. The app's own fallback, the card poll (`card/poll.ts`), runs hourly (`23 * * * *`); the walk waits at most 90 s. So W5, W6's reason and W9 cannot pass on the runner as j_57 stands. This is a gap in the walk, not shown to be in the product. The fake rail (its own signed event) books the same payment into OPERATING (27/29 at b8eb29a41).
* **Clauses on the keyed run at 6ec1ce8e0:** 1 "pays by card through the firm's own account in test mode": **confirmed** (W1, W3, W4 on Stripe test mode). 2 (operating, never trust) and 3 (failed card unpaid with the reason): confirmed on the fake rail only; **not shown on a keyed run** (W5, W6, W9 above). **Verdict: Partial. Works needs W5, W6 and W9 to pass on a keyed run on main (P-339)**, which needs j_57 to relay the connected account's events (`payment_intent.succeeded`, `payment_intent.payment_failed`, `checkout.session.completed`) to the copy's Connect webhook, signed with the run's `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET`.
* **Suggestion (*Needed for the proof · Scaffolding*):** in j_57's keyed mode start `StripeRelay` with `account: J57_STRIPE_ACCOUNT` and the Connect secret before W4, and stop it at the end (as j_91 does). A tests-only change, for the runtime or evidence lane; qa does not build it.

## Update 7 Dec ~06:xx IST: after #5553 (QA-885b, j_57 starts StripeRelay in keyed mode), for Lead 43: **Works**
No workflow was dispatched (Lead 43's limit). #5553 merged at 05:36 IST as **abdfd70a9**, and that push started walks-stripe by itself: run [47720232157](https://github.com/expat-ready/xpatready/actions/runs/47720232157), j_57 job [146306803471](https://github.com/expat-ready/xpatready/actions/runs/47720232157/job/146306803471), conclusion **success** (j_91 green too). origin/main's head at scoring is **44a349659**. None of the 33 paths walks-stripe watches (j_57, its imports, client-money, the workflow) changed between abdfd70a9 and 44a349659, so no newer keyed run was started and this run stands for main's head.
* **j_57 keyed on Stripe test mode: 27 PASS, 0 FAIL.** The key's own account is acct_1UbvT1HcKzI5jQfN; the firm's connected account is acct_1UjSRVHcKzK7qc7x.
  * W1: the account is read from Stripe, PENDING → ACTIVE, charges on, with its fail cases.
  * W2, W3: the pay link and the door; the card is offered.
  * **W4:** the card pays on Stripe's hosted page (`NOTE QA-885: the walk chose CAD`) and comes back.
  * **W5:** paid by Stripe's event (relayed): `CARD:OPERATING:125000`, no trust entry, exactly one card payment and one receipt, `{"status":"Paid","due":0}`.
  * **W6:** Stripe declines 4000 0000 0000 0002; the invoice stays unpaid (30000); `declined` and the one `payment.card_failed` carry "Your card was declined."; the pay page shows the declined state, "Nothing was charged", and still offers the card.
  * W7, W8: the walls hold.
  * **W9:** Money › Payments lists the card payment, received into Operating. The walk ends at R1.58's first step.
* **Local re-runs at 44a349659** (J57_RAIL=fake, no Stripe key here; fresh isolated copies qa57s1 :4471 and qa57s2 :4472, each started and stopped in one command): **27/29 twice**. They fail only the two Stripe-only steps (W1's read from Stripe, W4's test mode), which the keyed run above passes. Same verdict on both rails.
* **Clauses (all on the keyed run at abdfd70a, standing for 44a349659):** 1 pays by card through the firm's own account in test mode: **confirmed** (W1, W3, W4). 2 booked to operating, never trust (P-567): **confirmed** (W5, W9). 3 a failed card leaves the invoice unpaid with the reason: **confirmed** (W6).
* **Verdict: Works** (P-339: every clause on a keyed run on main, run id in the row). QA-885 (and QA-885b) are fixed: #5392, #5507, #5539, #5553. The QA-885 row can move to history; it was not moved in this PR (BUGS.md is edited by other open qa PRs).
* **Question for the tech lead:** j_57 has no acceptance pack, so the protected set (works-set.mjs) cannot re-run R1.57 on each batch: the keyed walk needs the stripe-test environment, main only. As with R1.56 and j_56, R1.57's guard is walks-stripe on every push to main that touches its paths. Is that the agreed guard for a Stripe-keyed Works row, or should a fake-rail j_57 join the protected set?

## Update 7 Dec ~08:1x IST: second keyed run, for Lead 45: Works holds
Lead 45 asked for j_57 keyed twice after 3a5a6ef560 (QA-885: Pay and CAD inside Stripe's frames) and c241e72f44 (QA-885b: the keyed relay). **Both commits are ancestors of abdfd70a9**, so the 27/27 run above (47720232157) already walked them. A second walks-stripe run started by itself on a later push to main: [47728212533](https://github.com/expat-ready/xpatready/actions/runs/47728212533), j_57 job [146332373192](https://github.com/expat-ready/xpatready/actions/runs/47728212533/job/146332373192), on **a5a4f8015** (the merge of #5432). It ended **success, j_57 27 PASS, 0 FAIL**, and j_91 was green. In it:
* W4 pays on Stripe's page (`NOTE QA-885: the walk chose CAD`).
* W5: Paid into Operating.
* W6: `{"declined":"Your card was declined.","trailWords":"Your card was declined.","trail":1}`, and the pay page says "Nothing was charged and the invoice is still unpaid".
* W9: `R-0002 · Card · CAD 1,250.00 · INV-0001 · Operating · Cleared`.

origin/main at 08:05 IST is **a09207351**; none of walks-stripe's 33 watched paths changed from a5a4f8015 to it. No dispatch was needed for the second run. W4 did not fail in either run, so there is no failing trace to read. **Verdict unchanged: Works**, on two keyed runs on main.

## Final, 7 Dec ~08:4x IST (Lead 45): Works
origin/main **cea92632c** (08:34 IST). A j_91 change started a third walks-stripe run, [47736754554](https://github.com/expat-ready/xpatready/actions/runs/47736754554) (job 146361685152, on 08fb6763d): j_57 **27 PASS, 0 FAIL**. Nothing walks-stripe watches changed from 08fb6763d to cea92632c. **Works**, on keyed runs 47720232157 and 47728212533, and 47736754554 at main's head.

