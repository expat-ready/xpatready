# FO-6j break report: sign and pay by single-use link (R1.61, PR #4556)

Head `c9cfad7870e36208e66767548b5ef016ba87769e`, branch `claude/runtime-fo6j-sign-pay`. Breaker, 1 Dec 2026.
How: the row's own check (19/19 pass); a scratch scenario script built on it (a scratch DB, the real `SigningDoorController`
+ `PublicPayController`, the fake rail, FO-7b's `InvoiceMoney`, `CardPay.makeLink` as staff); and J-61 on an isolated copy
(`brk_fo6j`, :4472, `PLATFORM_IDENTITY=local`, stopped after). US$0, fake rail only, no outside network.
Paths below are under `prototype/studio/`. Fixed nothing.

## Findings

**M1 Major: a link whose agreement was withdrawn or updated after the client signed still asks the client to pay.**
Did: signed client link, then the request set `CANCELLED/WITHDRAWN` (and, separately, `CANCELLED/UPDATED`). Both are real
paths: `endRetainerSigning` and the firm signer's decline end a `CLIENT_SIGNED` request (`signing/decline.ts:11`, `service.ts`).
Expected: the door's withdrawn or updated words, and no Pay. Actual: `GET` gives `TO_PAY` "This agreement has been signed. … asks
you to pay invoice INV-0005"; `POST …/pay` gives 200 and a working pay link (both reasons). The client has just been sent
"Agreement withdrawn". Cause: `ended()` puts `signedAt` before the cancel reason (`door.ts:88`), and `state()`/`pay()` hand
every SIGNED to `payStep` (`door.ts:186`, `door.ts:169`). Fix: offer the pay step only while the request is `CLIENT_SIGNED`
or `SIGNED` (and say whether `SIGNED_OFFLINE` counts); otherwise answer the WITHDRAWN or UPDATED words.

**M2 Major: the signing link silently undoes staff's replacement of the pay link.** Did: Pay on the signing link (binds INV-0001),
then staff made a new pay link for INV-0001 (`makeLink`, for example to kill a forwarded link), then the signing link again.
Expected: the staff link stays the invoice's only link, and the signing link stops paying or says to use the firm's newer link.
Actual: the derived link gives 404 (correct), but the signing link's `GET` answers `TO_PAY` INV-0001 again (binding lost,
`pay.ts:204` finds no row, so `firstPayable` picks the same invoice). Pay gives 200 and rebinds the derived token (`pay.ts:231`),
and the staff link just emailed to the client now gives 404 `LINK_NOT_WORKING`. 3 `invoice.pay_link_made` lines; the last is by
`system:signing-door`. So anyone holding the signing link can restore a link the firm revoked and kill the firm's own link.
Fix: keep a lasting binding (the signer to the invoice id, set on the first Pay). A bound invoice whose hash is no longer
this link's is "ended, use the firm's newest link", never re-bound.

**M3 Major: "it works once" breaks; a used or unbound link moves on to the person's next invoice.** (a) After M2's steps,
INV-0001 was paid in full through the staff link. The signing link then answers `TO_PAY` **INV-0002** (CAD 200.00), not USED,
and Pay binds INV-0002. (b) The client never pressed Pay, INV-0003 was paid by e-transfer, and the link now offers INV-0004.
Until the request expires, the link is a standing pay portal for every later invoice of that person, whatever its matter.
Expected (R1.61, j_61 W6): after one use, USED. Cause: USED exists only while `pay_link_token_hash` still equals the derived hash
(`pay.ts:204-208`). Fix: the same lasting binding as M2, fixed at the first `TO_PAY` offer or Pay; once that invoice is settled,
USED.

**m1 Minor: two signed links of one person (consultation agreement and retainer) fight over one invoice.** Pay on link 1, then
link 2: link 2 still shows `TO_PAY` and its Pay rebinds the invoice. Link 1's pay link gives 404. 2 audit lines. Same root as M2.

**m2 Minor: Pay that races a staff payment says "used … paid" on a link that was never used.** Unbound link, client with
INV-0010 and INV-0011. Pay at the same moment as a full e-transfer on INV-0010 gives 409 `LINK_USED` "the agreement is signed
and its invoice is paid" (`pay.ts:229`). The next GET offers INV-0011. The 409 has no `state`, so the page keeps the Pay button
under a sentence saying the link is used (`sign-page.tsx:293`). Fix: re-pick on that path, or answer "this changed, open the
link again".

**m3 Minor: USED says "its invoice is paid" when it was credited, written off or refunded.** Bound INV-0012 was credited in full
and GET gives USED with `USED_WORDS` "… its invoice is paid" (`door.ts:55`, `pay.ts:253`). That is a false statement about money
to the client. Fix: neutral words ("this invoice takes no payment now") or a word for each status.

**m4 Minor: a locked firm (SECURITY_LOCK) still shows the Pay step.** GET gives `TO_PAY` with the amount and "Pay CAD 170.00".
The click gives 409 `NOT_AVAILABLE`. That part held: nothing is stored and there is no audit line. Fix: `signedStep` asks
`payAllowed` and, when the firm takes no payment, answers SIGNED plus the neutral sentence (PF-27 stand-in, P-607 fail closed).

**m5 Minor: a firm with no card account gets a pay link and an audit line, and is told "You pay by card".** Firm B has no
ACTIVE account. Pay gives 200, stores the hash, writes `invoice.pay_link_made` (replacing any staff link), and only the next
call (`/session`) gives 409 `CARD_NOT_OFFERED` with offline details. The page first says "You pay by card on a secure payment
page" (`sign-page.tsx:322`). Fix: let `TO_PAY` carry whether the card is offered, and show the offline details at once
without binding.

**m6 Minor: EXPIRED says "Ask the firm for a new payment link", but the old one still pays.** The link was bound before
expiry and is now past expiry. GET gives EXPIRED with those words (`door.ts:162`), while `GET /api/public/pay/<derived>` still
gives 200 and a session can be made. Fix: either the pay door stops honouring a derived token past the signing link's expiry,
or the words stop telling the client the link has ended.

**m7 Minor: on the page, a 404 from the pay door turns a working signing link into "This link does not work."**
`PayView` sends every failure through `endedBy` (`sign-page.tsx:293`), and `endedBy` turns any 404 into `not-found`. If staff
replace the link, or a payment lands, between `/pay` and `/session`, the pay door gives 404 `LINK_NOT_WORKING`. Found by
reading the code; not run in a browser. Fix: after a pay-door failure, read the door's state again.

**m8 Minor (found by reading the code, not run): Back from the hosted payment page.** `busy` is never reset (no `pageshow`
handler), so a page restored from the browser's back-forward cache shows a spinning, disabled Pay. Stripe's
success and cancel addresses are FO-7c's `/money/pay/<token>`, and the web app has no route for them. That path is FO-7c's
Sample, so it is noted, not counted here.

**n1 Nit:** `firstPayable` reads only the 50 oldest invoices (`pay.ts:245`), so a 51st open one is never offered. Each
signed-link GET runs up to 50 `invoiceFacts` reads, and the page polls the GET every 10 s.

## What held
- Another firm's token under this firm's id, a malformed token and an upper-case firm hex: all give the one 404 `LINK_NOT_WORKING`, and nothing is stored.
- Before signing, Pay gives 409 `NOT_SIGNED`. A declined link gives 409. An expired link that was never signed stays EXPIRED, with no invoice shown.
- Deposits, drafts and other people's invoices are never offered or bound. A partial payment updates the amount shown (CAD 200.00 left).
- 10 Pay clicks at once: all 200 with the same link, and exactly 1 audit line (the row lock and the `had === hash` check work).
- GET writes nothing: no hash and no audit line after repeated reads, and no stray door audit lines (count 0).
- The pay token is `sha256("fo6j-pay\0"+token)` behind the firm hex: one-way and domain-separated. No answer contains the signing token's secret part.
- Answers carry only the firm name, the invoice number and the amount: no client name or email.
- A body with any field gives 422. `text/plain` gives 415. Answers carry `no-store` and `no-referrer`. The per-(address, token) limit (30 a minute, shared with GET) gives 429.
- Real wiring on the isolated copy (J-61): W1-W4 and W8 pass, so the page shows "1. Sign (done) 2. Pay" with the invoice and amount. W5-W7 fail only because FO-7c's card-event recording is not on main (J-61 names that part), so the page cannot reach USED after a card payment.

Breaker: Changes c9cfad7870e36208e66767548b5ef016ba87769e
