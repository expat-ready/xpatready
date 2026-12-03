# FO-7c2b part 2 (the copy's fake card pay page): break report

Branch `claude/runtime-fo7c2b-pay` at 9bd4c870a (`git diff origin/main...9bd4c870a`). Breaker, 3 Dec 2026.
Probes: scratch scripts (not committed) that copy `tests/check_fo7c2b_fake_pay_page.ts`'s app (scratch database on
127.0.0.1:54329, PF-4's guard, PF-12's walls, the real hook, pay door and page). No product code changed. The PR's own check: 17 passed, 0 failed.

## Findings

**M1 (Major): after an API restart the fake reuses intent ids, so a paid card is silently not recorded.**
`fakeCardRail` counts from 1 in memory (`rail.ts:119`, `cs_fake_${++n}` and `pi_Fake${n}` at `rail.ts:142`). The recorder treats
an intent id that a payment of this firm already holds as a replay (`invoices/money.ts` `recordCard`, `had()` by `stripePaymentIntentId`).
Before this PR the fake could not take a payment on a running copy (`notReady`). With this PR it is the copy's whole card path, and copies restart often (`restart-api.sh`, `isolated.sh`).
Steps: on one database, server 1 (local, fake) makes a session for invoice I1 and presses Pay. Restart (a new `makeCardRail`, same database, same port). Make a session for invoice I2 and press Pay.
Observed: server 2's session is `cs_fake_1` again, with intent `pi_Fake1`. Pay answers 303 to `/money/pay/<token>/done` (the client is told it is paid), but I2 has `0` payments and the door still shows 1,000.00 due. `money_payment` has a single CARD row, `pi_Fake1 -> I1`. The hourly poll cannot fix it: the same replay rule applies.
Expected: each Pay on a copy records one payment for its own invoice. For example, ids unique across restarts (random or time-based, as the event id already is at `rail.ts` `pageEvent`). Add a check: a second rail on the same database pays a new invoice.
Impact: j_61 W5 re-walked on the same copy after a restart would fail, or a walker would read a wrong "paid".

**m1 (Minor): a failed hook delivery says "Nothing was recorded" and asks the client to pay again, though the fake has already taken the card. This leads to two payments.**
`pageEvent("pay")` marks the intent succeeded and the session paid before the page posts to the hook (`rail.ts:179`). If the hook fails, the page answers 502 "The test payment was not delivered to this copy. Nothing was recorded. Open the invoice's pay link again." (`fake-pay-page.ts:95`).
Steps (hook's `receive` made to throw once): press Pay, then reopen the pay link.
Observed: 502 with that text, and 0 payments. In the same 10-minute slot the door gives back the same, now-dead session, so the page is 404. In the next slot there is a new session, and Pay records 1 payment. The poll then finds the first succeeded intent: `2:CARD/OPERATING/100000,CARD/OPERATING/100000` on a 1,000.00 invoice, with the second 1,000.00 as extra.
Expected: either the fake leaves the intent unpaid when delivery fails (the page "took no card"), or the words say the card was taken and the copy records it at the next poll, without asking for a retry.

**m2 (Minor): anyone who can reach the copy can count session ids, read any open page, and pay or decline it. This includes another firm's invoices, and works cross-site.**
`SESSION = /^cs_fake_[0-9]{1,12}$/` (`fake-pay-page.ts:38`), and the ids are sequential across all firms (`rail.ts:142`). The page's comment says the session id is "the only key, as the processor's page address is", but Stripe's ids cannot be guessed.
Steps: without signing in, GET `/api/public/fake-rail/pay/cs_fake_1` … `cs_fake_40`.
Observed: every open session answers 200 with the invoice number and amount (for example "Invoice INV-0001 | CAD 1,000.00"). A POST to `<id>/decline` with `Origin: https://evil.example` is taken (303), and a `payment.card_failed` audit line is written on that invoice. Pay works the same way. The pages have no form token.
Expected: an unguessable id, such as `cs_fake_<random>`. This is a local-only page, but the :4400 demo is local (see m3).

**m3 (Minor): the PR body says "On the demo: none (the demo is not `local`)". That is false.**
`start.sh:19` exports `PLATFORM_ENVIRONMENT=local` ("the Mac demo is local"), and WAY-OF-WORKING says "The demo is :4400". The demo has no Stripe settings, so it now registers the page, binds the fake with `anyAccount`, and clears `notReady`. "Pay by card" is offered for any firm whose account row is ACTIVE.
Expected: the PR body's "What could break" and "On the demo" lines name the :4400 demo, or the demo keeps the card off.

**n1 (Nit): a trailing slash breaks the buttons.** GET `/api/public/fake-rail/pay/cs_fake_1/` answers 200. The forms' relative `action="cs_fake_1/pay"` (`fake-pay-page.ts:55-56`) then resolves to `…/pay/cs_fake_1/cs_fake_1/pay`, which is 404.
Expected: an absolute action (`/api/public/fake-rail/pay/<id>/pay`).

**n2 (Nit): the loopback hook call has no timeout** (`fake-pay-page.ts:91`). A hook that hangs holds the client's request open with no end. Expected: an `AbortSignal.timeout`, then the 502.

## What held
* Double pay: 12 concurrent POSTs to Pay gave one 303 and eleven 404s, with 1 payment. Decline, Pay and Decline at once gave one payment; the decline that read the intent after it succeeded recorded it once.
* Replaced or expired page: the old session after a later slot's session (`expireOtherHostedPayments`) is 404 on Pay, with 0 payments. The old session after a new pay link is 404 on GET and on Pay. A session past `expires_at` gives `hostedPage` and `pageEvent` null.
* Amount: Pay takes no input. The recorder reads the amount from the rail's intent, never from the event body.
* Other firm: the event's account and metadata come from pay.ts's session. Part 1's checks (metadata firm = account firm) are untouched.
* Hostile `Host`, `X-Forwarded-Host` and `X-Forwarded-Proto`: the hook is still this server's (127.0.0.1, the socket's port, a fixed path), and the Location header is still the copy's own `/done` address.
* XSS: an invoice line `<img src=x onerror=alert(1)>` never reaches the page (the description is `Invoice <number>`), and the number is escaped. The id must match the regex before use. The page has no script and sends `no-store`, CSP and `no-referrer`.
* Open redirect: the success and cancel addresses are built from `appUrl` and the pay-link token by pay.ts. No request value reaches Location.
* 404s: unknown, malformed (`cs_fake_0001`, `CS_FAKE_1`, `%2F..`, `.json`), used or expired sessions all give the one `LINK_NOT_WORKING` 404. A GET on `/pay` is 404.
* Environment gate: test and production do not register the page, and the guard and constructor throw. On test with only the key the card stays off (409). On local with both settings the Stripe rail is bound and the page is 404 (the PR's check, re-run green).
* Signature: page events verify only with the rail's random per-start secret, and the hook path is the real signature-first one.
* `anyAccount`: an account the rail never made reads as active only through `readAccount`. That runs only on a signed `account.*` event, which nobody outside the server can sign. A deauthorized account still refuses. The door reads only the database row (`pay.ts:132-136`).
* 502 path: the status is really 502 (`@HttpCode(303)` does not override it).

## Verdict: Changes
M1 makes the copy's card path record nothing after any restart while the page tells the client "Done". Fix M1 (and preferably m1-m3) before merge.

## Round 2 (ed22f8ae2, `git diff 9bd4c870a..ed22f8ae2`)

Breaker, 3 Dec 2026. The PR's checks were re-run: `check_fo7c2b_fake_pay_page.ts` 22 passed, 0 failed, and `check_fo7c_card_payments.ts` 43 passed, 0 failed.
Probes: a scratch copy of the check's app, with the hook's `receive` wrapped to be slow or to fail before or after the real recorder runs (not committed, then deleted).

**r2-m1 (Minor): the undo also runs when the hook did record the payment, so the page says "nothing was recorded" for a paid invoice, and the fake's books no longer match.**
`act` calls `ev.undo()` whenever the hook's answer is not 2xx or takes more than 10 s (`fake-pay-page.ts:93,97`). Neither case proves that nothing was recorded.
Steps A: the hook records the payment, then answers 500. Steps B: the hook records it but takes 11 s to answer (the page aborts at 10 s and the handler keeps running).
Observed (A and B): 502 "No test card was charged and nothing was recorded. Go back and try again.", but `money_payment` has `1:CARD/OPERATING/100000`, the door is 404 (paid), and the fake's intent is back to `requires_payment_method` (`listSucceededIntents` 0). The page is open again (200) and offers Pay for a paid invoice. Pressing it gives 303 "done" and still one payment, because the intent id is the same and is read as a replay. No money is doubled.
Expected: the page does not claim a fact it did not check. Either (a) after a failed delivery, read the invoice's payment by intent id before undoing (undo only if there is none, and otherwise answer like the success), or (b) keep the undo but change the words to "This copy did not confirm the test payment. Open the invoice's pay link to see whether it was paid." Add a check: the hook records, then fails, and the page's words and the fake's intent agree with `money_payment`.
Case C held: the hook is slow before it reads the intent (12 s). The undo at 10 s wins, the hook then reads `requires_payment_method` and records nothing. The 0 payments, page 200 and door 200 agree with the words.

**r2-m2 (Minor): a failed Decline's undo overwrites a Pay that succeeded in the meantime.**
`undo` puts back the snapshot taken when its own event was made (`rail.ts:181,184`), whatever happened after that. A Decline leaves the page live (`paid` is still null), so Pay can run while the Decline's hook is in flight.
Steps E: press Decline while the decline hook is slow and then fails. 200 ms later, press Pay (its hook records). Then the Decline's 502 arrives.
Observed: Pay 303 and 1 payment, then the Decline's undo puts the intent back to `requires_payment_method` with `paid` null. The page reopens (200) for the paid invoice. `listSucceededIntents` is 0 for an intent the books hold as paid. Pay again gives 303 and still 1 payment (replay).
Expected: undo only if the intent is still in the state this event set (a per-intent version, or compare `status`, `failure` and `paid` with what `pageEvent` wrote), otherwise do nothing. Add the interleaving as a check.

## Round 2: what held
* Random ids (M1, m2 fixed): two fresh local rails give different `cs_fake_1r<24 hex>` ids, and the intent id carries the same tag (`pi_Fake1r…`), so a payment after a restart is not read as a replay. Guessed ids all give the one 404: the right counter with the wrong random part, the counter alone, upper-case `R`/hex, a 13-digit counter. pay.ts keeps no session id in the database (the key hashes the request), so a restarted copy makes a fresh page and never returns an address the new rail does not know. Event ids (`evt_FakePage<n><time>`) cannot repeat across restarts.
* Double press while the hook is slow (2 s): the first Pay gives 303. A second Pay and a Decline during the wait are 404 (`live` refuses a paid intent). 1 payment, 1 succeeded intent.
* Undo after a hook that throws before recording (the PR's case): 502, intent not succeeded, page open. Retry records exactly one payment. The round 1 m1 path (pay in the next slot) cannot now make a second succeeded intent.
* A 502 whose payment was recorded (A) cannot lead to a second session: the door is 404 because the invoice is paid, so `POST /session` is 404.
* HTML 404: GET and POST give `text/html`, `no-store`, the same CSP (`default-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`), no Location, and the same words for unknown, used, expired and not-local. Nothing about the session leaks.
* Absolute form actions (n1) and the 10 s hook timeout (n2) are in place. The trailing-slash page posts to the right session.
* Onboarding on local: `onboard` checks `notReady ?? onboardNotReady` first (`account.ts:75`), before step-up and before any rail call. It is the only path to `createAccount` or `accountLink`. The 503 names no setting. The hook still verifies on local (400 SIGNATURE for another secret) and stays 503 off local (`client-money-card.ts:49,51`).
* PR body (m3): "What could break" and "On the demo" now name the :4400 demo as `local`.

## Round 2 verdict: Approve (ed22f8ae2)
M1 and m1-m3, n1 and n2 are fixed. r2-m1 and r2-m2 are Minor: they happen only on the local copy, need a hook that fails after it records or a Decline racing a Pay, and never double a payment. They should be fixed in a follow-up (or before merge if cheap). Both are wrong words and a fake intent out of step with the books, not money.
