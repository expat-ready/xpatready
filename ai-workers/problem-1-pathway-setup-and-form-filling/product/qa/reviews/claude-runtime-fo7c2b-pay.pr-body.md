Shared contract: none changed. No migration. Client money's card rail (`card/rail.ts`) gains two fake-only calls; the Stripe adapter is untouched.

## Explainer
What changed: on a lane copy (PLATFORM_ENVIRONMENT=local) with no Stripe settings, the client's "Pay by card" now opens the copy's own test payment page instead of an unreachable `.example` address. The page shows the amount and two buttons, "Pay (test card)" and "Decline (test card)"; each makes the fake card processor send its signed event to the same hook the real processor uses, so the payment is recorded exactly as it would be in production (by part 1's recorder, never by the page).
Why: FO-7c2b part 2 (R1.57, R1.61 j_61 W5), the last part between R1.61 and Works (qa I on #4794): a walk could not pay an invoice on a copy.
What could break: nothing outside `local`. In test and production the page is never registered (the start fails if it is) and a missing Stripe setting still leaves the card off, as before. On `local` with no settings, which includes the :4400 demo (`start.sh` sets `local`), the card is now offered (it was off) for a firm with an ACTIVE connected account, the hook verifies the fake's events, and `PaymentAccounts` reads any connected account written by SQL as active on the fake. Connecting an account ("Set up card payments") still answers 503 there, as before (review I1). Part 1's `check_fo7c_card_payments.ts` "503 on both" check now proves both sides: off `local` both 503; on `local` onboarding 503 and the hook verifies (400 SIGNATURE for another secret).

## What and why
Row FO-7c2b, "Part 2", as written in `product/design/backlog-drafts-S1-2026-12-02.md` (part 1 merged as #4722). Touches the row's part 2 files: `features/client-money-card.ts`, `card/rail.ts`, new `card/fake-pay-page.ts`, new `tests/check_fo7c2b_fake_pay_page.ts`, and the row's module-card lines; after review also `card/account.ts` (`onboardNotReady`, I1), part 1's `tests/check_fo7c_card_payments.ts` (the 503 check, I1) and `tests/journeys/j_61.ts` (the refused-words regex, P1). `card/routes.ts` is not changed: the page has its own controller, as the signing stand-in does.

## Plan
1. `makeCardRail(settings)` (testable without a start): both Stripe settings → Stripe; else on `local` → the fake with `payBase` (the copy's own `/api/public/fake-rail/pay`) and `anyAccount` (the walk's SQL-written ACTIVE account), `notReady` null, `fakePay` set; else the fake with `notReady` as before.
2. The fake rail: `hostedPage(id)` (open, unpaid, unexpired) and `pageEvent(id, "pay" | "decline")`, which succeeds or declines the intent (Sample decline words: Stripe's test-card "Your card was declined.", `generic_decline`) and returns the signed event and the return address.
3. `FakePayPageController` (`api/public/fake-rail/pay`): GET shows the amount and the two forms (HTML, no script, `no-store`, CSP); POST pay/decline POSTs the event's exact bytes to `/api/hooks/stripe-connect` on the request's own port (loopback), then 303. Unknown, malformed, used or expired: the one 404. The constructor and `assertFakePayPageAllowed` refuse any environment but `local`; every request checks `local` and the fake bound again.
4. `cardFeatureFor(env)` registers the page on `local` only, as `signingFeatureFor` does.

## Done when (this part); stop after 3 tries on any one failing check
Done when: every bullet of the row's Part 2 tests has a passing and a failing test in `tests/check_fo7c2b_fake_pay_page.ts`, part 1's suite still passes, and ci is green.
* On local with the fake: the session's address is the copy's own origin (pass); Pay records one CARD payment into OPERATING through the hook, 303 to the success address (pass); with the hook's handler stubbed, Pay pays nothing (fail: the page writes nothing).
* Decline leaves the invoice unpaid, 303 to the cancel address, the door shows the decline words (fail); after a decline the page still takes a card (pass).
* test and production: the feature does not register the page and the guard and the constructor refuse it (fail, both); a request is 404 and pays nothing (fail, both); local registers it (pass).
* test with the key but no webhook secret: `notReady` kept, no page fake, page 404, card not offered, session 409 (fail).
* local with both settings: the Stripe rail, page 404, nothing paid (fail).
* Unknown, malformed or used session id: 404 on the page and its buttons (fail).
* Review findings (breaker, below): a guessed id is 404 (fail); a restart never reuses an id (fail); a failed hook is a 502 that claims nothing, the card taken back (fail); a hook that records then fails keeps one payment (fail); a late Decline's undo keeps a Pay (fail), then a retry records exactly one (pass); absolute form actions with a trailing slash (pass).

Mutation: fake-pay-page.ts no request-time environment check -> "a request to the page on test/production is the one 404" fails (exit 1)
Mutation: client-money-card.ts notReady cleared on every environment -> "on test with the key but no webhook secret ... not offered" fails (exit 1)
Mutation: rail.ts the fake's page address on the .example host -> "the session's address is on the copy's own origin" fails (exit 1)
Mutation: fake-pay-page.ts the hook not called -> "Pay records one CARD payment through the hook" and the decline checks fail (exit 1)
Mutation: rail.ts ids without the random part -> "a guessed session id ... is the one 404", "two fresh local rails ... never hand out the same ... id" and the address check fail (exit 1)
Mutation: fake-pay-page.ts no undo on a failed hook -> "a hook that does not take the event is a 502 ..." and "trying again after the 502 records exactly one payment" fail (exit 1)
Mutation: fake-pay-page.ts relative form actions -> "the buttons post to absolute addresses" fails (exit 1)
Mutation: client-money-card.ts onboardNotReady null on local -> check_fo7c_card_payments.ts "makes no account (503) ..." and "that 503 answer names no setting" fail (exit 1)
Mutation: fake-pay-page.ts the 404 as JSON -> "a used session id is the one 404", "a guessed session id" and "an unknown or malformed session id" fail (exit 1)
Mutation: rail.ts event id without the random part -> "two fresh rails' first page events never share an event id" fails (exit 1)
Mutation: rail.ts undo without the state compare -> "a late Decline's undo after a Pay keeps the payment" fails (exit 1)
Mutation: fake-pay-page.ts the 502's old words ("nothing was recorded") -> "a hook that records and then fails" and "a hook that does not take the event" fail (exit 1)
Mutation: fake-pay-page.ts no Content-Security-Policy -> "the page shows the amount ... no-store and a CSP" and "Pay (test card) records one CARD payment" fail (exit 1)

## Checks
* `tsx studio/tests/check_fo7c2b_fake_pay_page.ts`: 25 passed, 0 failed (exit 0).
* `tsx studio/tests/check_fo7c2b_card_event.ts` (part 1, rail.ts changed): 53 passed, 0 failed (exit 0).
* `check_fo7c_card_payments.ts` 43/43 (41/43 at 9bd4c870a, review I1), `check_fo7c_pay_link.ts` 52/52, `check_fo6j_sign_then_pay.ts` 58/58.
* `typecheck.mjs` (CI's own step): PASS, no new type errors.
* Each mutation above: run, caught (exit 1), reverted.

## Review findings
Breaker (`product/screens/FO-7c2b/break-report.md`), verdict Changes on 9bd4c870a; every finding fixed in the next commit:
* M1 (Major): the fake's ids restarted at 1 after a server restart, so part 1's `recordCard` read a new `pi_Fake1` as a replay of the old payment and recorded nothing. Fix: on a copy the ids carry 96 random bits (`cs_fake_<n>r<24 hex>`); test "two fresh local rails ... never hand out the same ... id".
* m1: a hook that did not take the event left the fake intent succeeded but said "Nothing was recorded"; a retry was 404 and the hourly poll could record it later. Fix: the event's `undo()` takes the test card back, and the 502 says "No test card was charged"; tests "a hook that does not take the event is a 502 ..." and "trying again after the 502 records exactly one payment".
* m2: sequential ids let anyone on the copy open and pay another firm's page. Fix: the random part above; test "a guessed session id ... is the one 404".
* m3: the body said the demo is not `local`; it is (`start.sh`). Fixed in "What could break" and "On the demo".
* n1: relative form actions broke with a trailing slash. Fix: absolute actions; test "the buttons post to absolute addresses".
* n2: the loopback call to the hook had no timeout. Fix: `AbortSignal.timeout(10 s)` (Sample), a timeout is the 502 above.

Reviewer (`product/screens/FO-7c2b/review.md`), verdict Changes on 9bd4c870a; fixed in the commit after 59d3ef102:
* I1 (Important): on `local`, onboarding wrote a fake PENDING account and sent the Owner to an unreachable host, and part 1's suite failed 2 of 43. Fix: `onboardNotReady` keeps onboarding the 503 on the local fake while the hook verifies; part 1's check updated to prove both environments (it fails with the fix removed).
* I2 (Important): the body's demo line. Fixed (with 59d3ef102 and now onboarding named).
* N1: the failed-hook state, fixed by m1 above.
* N2: the 404 is now a short HTML page, as the signing stand-in's `gone()`; tests read its words and content type.
* N3: the checks now assert content-type, no-store and the CSP on the page and the 303.
* P1 (pre-existing): j_61's refused-words regex now includes "has been used" (W6/W7 wording).
* CI on #4798 (8759d89d4): `fast` failed PF-23m's log scan (a bare `why` shorthand in `account.ts`'s log call): renamed to `{ why: reason }`, `check_pf23m_log_calls.ts` 15/15. `walk j_61` failed W7's "no new mail" (19/20): W6/W7 counted every email, and W5's card receipt arrives through the outbox at its own time (reviewer round 2's note); they now count only signing-code emails.
* Copilot on #4798 (comment 4784527842): the fake page's event id is now restart-safe (a random part); answered in `product/qa/reviews/claude-runtime-fo7c2b-pay.copilot-answers.md`.
* Reviewer round 4 (diff-only e4ab93519..f06d2af98, `review.md`): Approve, no findings.
* Merge queue (shard 11 on 89cc8e2fd): QA-53's reviewed lists did not name the page. Added: the read `/api/public/fake-rail/pay/:id` as open, and the two POSTs to PUBLIC_WRITES, with a check that an unknown session id is the one 404 for both (`tests/check_forms_qa53.ts` 53/53 on an isolated copy); the two POSTs are also on `tools/safety/route-sweep.ts`'s reviewed list.
* Reviewer round 5 (diff-only 89cc8e2fd..e92f33933): Approve; one optional Nit (the QA-53 404 check reads only the status, as the sign-fake one does; the page's own 404 words are asserted in `check_fo7c2b_fake_pay_page.ts`): left as is.
* Question (guessable ids): answered by M1/m2 above.

Breaker round 2 (`break-report.md`, "Round 2"): Approve on ed22f8ae2 with two Minors, both fixed in the next commit:
* r2-m1: a hook that recorded and then failed (or answered after 10 s) got the 502 "nothing was recorded" although the payment was. Fix: the 502 claims nothing ("This copy did not confirm the test payment. Open the invoice's pay link to see whether it was paid ..."); a second Pay is a replay, so one payment. Test "a hook that records and then fails".
* Reviewer round 2 (`review.md`): Approve on ed22f8ae2; its Nit N4 (after a 10 s timeout the 502 could say "nothing was recorded" untruly) is the same case as r2-m1 and fixed by the same words.
* Reviewer round 3 (diff-only, `review.md`): Approve on e4ab93519, no findings.
* r2-m2: a failed Decline's undo could reopen a page a Pay had paid meanwhile. Fix: the undo runs only while the intent is as its own event left it. Test "a late Decline's undo after a Pay keeps the payment".

## Questions
None.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only FO-7c2b's own row), open PRs (none on the fake pay page; #4722 part 1 merged), main's code at the branch point (`fake-rail.example` only in rail.ts; no `fake-rail/pay` route) and qa/BUGS.md; none.
Docs read: none (no new library API: Stripe's `webhooks.generateTestHeaderString` as rail.ts's `sign` already uses; Nest `@HttpCode`/`@Res({ passthrough })` as the signing stand-in).
Cost: US$0 (no model call; live AI off; no network: loopback only).
On the demo: the :4400 demo runs `local` (`start.sh`), so after merge an invoice's pay link for a firm with an ACTIVE connected account offers "Pay by card", which opens this test page; the same on a lane copy started with `isolated.sh`.
Card unchanged: the row's items are in `api/src/client-money/MODULE.rows/FO-7c2b.md` (two part 2 lines added).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsGp1szoKoZypaHJ7e
