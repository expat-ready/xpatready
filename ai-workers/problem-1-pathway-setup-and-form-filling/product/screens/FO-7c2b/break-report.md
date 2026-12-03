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
