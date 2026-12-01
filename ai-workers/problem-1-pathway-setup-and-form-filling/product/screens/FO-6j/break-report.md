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

## Round 2 (diff only, head `526c6a666e859f6bb08799cdd9f638bb29864058`)
How: `git diff c9cfad787..526c6a666`; round 1's scenario script re-run against the new signatures plus new attacks (a scratch DB
with every migration from empty, the real door and pay controllers, the fake rail, FO-7b's `InvoiceMoney`); the page by reading.
No isolated copy was needed. US$0. Paths are under `prototype/studio/`. Fixed nothing.

### Round 1, re-run
- **M1 fixed** (money): a withdrawn or updated request after the client signed: GET `SIGNED`, Pay 409 `NOTHING_TO_PAY`, nothing stored. The words are n2.
- **M2 fixed:** a staff link after a bind: GET `REPLACED`, Pay 409 `REPLACED`, the staff link still 200, the derived link 404, 2 audit lines.
- **M3 (a) fixed:** the bound invoice is paid through the staff link: `USED`, Pay 409, and the next invoice is never bound or given a hash.
  **M3 (b) unchanged:** an unbound link whose invoice was paid another way offers INV-0004. That is judgement call 4, the Lead's, so it is not counted.
- **m1 fixed:** link 2 never offers the invoice bound to link 1 (`SIGNED`, Pay 409). Link 1's pay link stays 200, with 1 audit line.
- **m2 fixed:** Pay racing a full e-transfer gives 409 `CHANGED` "Open the link again". The next GET offers the next invoice.
- **m3 fixed:** a credited bound invoice gives `USED` "…nothing is left to pay on its invoice."
- **m4 fixed:** a locked firm gives `SIGNED` and Pay 409, with nothing stored. With a bound invoice: `SIGNED` while locked, the binding is kept, and `TO_PAY` comes back once unlocked.
- **m5 fixed:** with no card, GET has `card.offered:false` and the firm's offline details. Pay gives 409 `CARD_NOT_OFFERED`, with no hash, no binding and no audit line. The page shows the offline details without a call (`sign-page.tsx:291`).
- **m6 fixed by words:** EXPIRED now says "Ask <firm> how to pay.", and the derived pay link still answers 200.
- **m7 and m8 fixed (by reading):** a pay-door failure re-reads the state (`sign-page.tsx:305-307`), and `pageshow` clears `busy`. m10 is a side effect of this change.
- **n1:** the cap is gone; see n3.

### New findings
**M4 Major: Pay binds, and sends the client to pay, a different invoice from the one the page showed.**
(a) A person has links L1 and L2 and invoices X1 (CAD 50.00) and X2 (CAD 900.00). L2's page shows "Pay CAD 50.00" for X1. L1 presses Pay
(binding X1), then L2 presses Pay. Result: 200 for **INV-0022 (X2)**, and X2 is now bound to L2 for good. (b) One link shows X1, X1 is paid
by e-transfer, then the client presses Pay on the open tab (the Pay view does not poll). Result: 200 for X2, which is bound for good.
Expected: 409 `CHANGED` "Open the link again", the case m2's fix was made for. Actual: `signedLink` picks again on its own
(`pay.ts:230`, `firstPayable` `pay.ts:269`), and the page goes straight to the hosted page (`sign-page.tsx:296`) without comparing `l.number` with
`p.invoice.number`. So a button labelled "Pay CAD 50.00" leads to a CAD 900.00 checkout and fixes the link to an invoice the client never
saw. Stripe's own page still shows the real amount, so no money moves without the card step. Fix: the POST names the invoice the page
showed (or its number), and the server answers `CHANGED` when its pick differs; at minimum the page reloads when `l.number !== p.invoice.number`.

**m9 Minor: a click racing the first bind answers "There is nothing to pay on this link."** Did: 20 Pay clicks at once on one unbound
link, 15 rounds. In 1 round, 2 clicks gave 409 `NOTHING_TO_PAY` (with no `state`); round 2's 10-click run had 2 more. Cause: `signedStep` reads the
binding (`pay.ts:206`), and then `firstPayable` (`pay.ts:215`) excludes the invoice the winner bound and committed in between, so the answer is null.
A GET in that window answers plain `SIGNED` with no Pay. The page re-reads, so it recovers. The API answer is still false. Fix: when no binding was
found and `firstPayable` is empty, read the binding again, or `signedLink` answers `CHANGED` for null.

**m10 Minor (by reading): a refusal that leaves the link payable now shows no words.** A `/session` 429 ("Too many payment pages
asked for at once", `pay.ts:50`) or a 5xx from the rail goes to `reload()` (`sign-page.tsx:307`). The view flashes "loading" and PayView
mounts again with `error` reset, so the client sees the same Pay button and no reason. Round 1 showed `q.detail`. Fix: re-read
only on 404 or 409; for 429 and 5xx keep `setError(q.detail ?? LOST)`.

**m11 Minor (the Lead decides): a bound link whose agreement is then withdrawn still takes a card.** Did: bind, then
`CANCELLED/WITHDRAWN`. The signing link says "This agreement has been signed." with no Pay, but `POST /api/public/pay/<derived>/session` gives
200 and a payment page. The client has been told "Agreement withdrawn". Under judgement call 1 the invoice may still be owed, so this is
for the Lead: either the pay token stops with the request, or this is the intended behaviour and should be written down.

**n2 Nit:** a withdrawn or updated request after the client signed answers "This agreement has been signed.", not the withdrawn or updated
words. `ended()` checks `signedAt` first (`door.ts:91`, not in this diff). The money part of M1 is fixed.
**n3 Nit:** `firstPayable` has no cap and reads every issued invoice one by one, including settled ones. Its comment says "nothing
due … never read" (`pay.ts:268-270`), but only deposits and bound invoices are filtered in SQL. Measured: 120 settled invoices and 1 open one
give a GET of 304 ms on average, against 8 ms with 1 open one. Fix: filter on the amount due in SQL, or put back a cap.
**n4 Nit:** `signing_signer_id` is "written once" only by convention: an issued invoice's binding can be cleared in SQL (`update … set
signing_signer_id = null` is accepted; `money_invoice_write` does not freeze it). After rollback.sql every binding is gone, so a used link
reopens to the next invoice (the rollback file says so).

### What held (round 2)
- 10 and 20 clicks at once on one link: exactly 1 audit line and one binding. 5 rounds of 2 clicks at once (a double click): all 200.
- 15 clicks at once over 5 links of one person with 5 invoices: no link ever bound 2 invoices and no invoice 2 links. The losers got
  `CHANGED`; retries bound one more link per round. Every bound hash is its own link's derived hash, with 1 audit line per invoice.
- The partial unique index refuses a second invoice for one signer in SQL. Prisma's error text matches the `signedLink` catch, so it maps to `CHANGED`.
- REPLACED, then another staff link, then a partial payment: still `REPLACED`, and the staff link pays. Once paid in full: `USED`, Pay 409.
- A partial credit on a bound invoice: `TO_PAY` with the new amount (CAD 250.00 of 400.00).
- Pay racing a staff `makeLink` on an unbound invoice: no 5xx. It ends bound and payable, and the audit line says the earlier link stops.
- Migrations from empty apply clean. rollback.sql (with 17 bound rows) drops the index, the column and the migration row, and runs clean
  a second time. Applying `migration.sql` again is clean.

## Round 3 (diff only, `c9cfad787..073e3c8ed`; head `2d73899f979223ae947d094f99d5ffb9f54458a6`)
How: round 2's harness with Pay's new body (a scratch DB with every migration from empty, the real door and pay controllers, the fake
rail, FO-7b's `InvoiceMoney`); the page by reading. No isolated copy was needed. US$0. Paths are under `prototype/studio/`. Fixed nothing.

### Round 2, re-run
- **M4 (a) fixed:** L2 shows INV-0001. L1 pays it, then L2 sends `{invoice:"INV-0001"}`: 409 `CHANGED` "Open the link again".
  INV-0002 gets no binding, no hash and no audit line. L2 opens again, shows INV-0002, and Pay gives 200 for INV-0002.
- **M4 (b) fixed:** the shown invoice is paid by e-transfer, then Pay with its number gives 409 `CHANGED`. Neither invoice is bound or hashed.
- **m9 fixed (one invoice):** 15 rounds of 20 clicks at once on one link: all 200, with 1 audit line each. Round 2 saw 2 false
  `NOTHING_TO_PAY` in the same run. With two invoices it is still there; see m12.
- **m10 fixed (by reading):** `sign-page.tsx:308-309`. A 429 from either door has no `state`, so `endedBy` gives null and `setError(q.detail)` runs.
  A 5xx does the same, and only 404 and 409 re-read.

### New findings
**m12 Minor: a click racing its own link's first bind answers `CHANGED` when the person has a second open invoice.** Did: 80 rounds,
each with one person, invoices X1 and X2 and one link showing X1, then 20 Pay `{invoice:X1}` plus 8 GETs at once. In 1 round, one click got
409 `CHANGED` (1 in 1,600). X2 was never bound and there was 1 audit line. Expected: 200, because this link holds X1. Cause: `signedStep` reads
the binding (`pay.ts:206`), and the winner commits before `firstPayable` (`pay.ts:215`). That now skips X1 and returns X2. m9's re-read (`pay.ts:217`) runs
only when `v` is null, so the door sees X2 ≠ X1 (`door.ts:182`). A GET in the same window can show X2 for a link bound to X1; not seen in 640 GETs.
No money moves: the page re-reads and shows X1. Fix: when `!bound`, read the binding again after `firstPayable` whatever `v` is.

**n5 Nit: after `CHANGED` the page shows a new amount with no words.** `sign-page.tsx:308` reloads, and PayView mounts again with
`error` cleared. A client who pressed "Pay CAD 50.00" now sees "Pay CAD 900.00" with only the new heading. It takes a second, deliberate
click, so this is a Nit. Fix: carry the refusal's words ("This invoice changed… Open the link again." or "The amount changed") into the next view.

### What held (round 3)
- Spoofing: the server picks again and compares, so a client can only name the invoice the link would offer anyway. Each of these gave
  409 `CHANGED` and nothing was bound, hashed or audited: the person's own second invoice; another person's invoice; another firm's
  `INV-0001`; lower case; `""`; spaces only; full-width `ＩＮＶ`; a trailing zero-width space.
- 41 and 10,000 characters, a number, null, an array, a missing field, no body: 422 `INVALID` with "Nothing was saved". An extra field `id` gives 422.
  The answers never echo the value sent.
- Leading or trailing spaces, NBSP, tab or newline around the right number: trimmed, then 200 for that invoice. The result is the same invoice, so this is harmless.
- Order of checks: a bound link given another number gives `CHANGED`, and its own number gives 200. A used link gives `USED` whatever number is sent.
  On a firm without a card, a wrong number gives `CHANGED` and the right one gives `CARD_NOT_OFFERED`, with nothing bound (A559; the page never calls).
- Two links naming the same number: 15 rounds of 3 links × 3 clicks at once. Each round, exactly one link got 200 (three times) and the
  other six clicks got `CHANGED`. The shown invoice had exactly 1 audit line, and the second invoice was never bound.
- `CHANGED` cannot loop forever. Each `CHANGED` means an invoice was bound or paid, and a person has a finite number of invoices. 6 links of one person and
  6 invoices, each looping GET then Pay(shown) at once: all bound in 1-6 tries, 6 distinct bindings. A moving target (each shown invoice
  paid just before Pay): `CHANGED` ×3, then `NOTHING_TO_PAY`, then GET `SIGNED`, with nothing bound. m9's recursion (`pay.ts:217`) runs only
  while `!bound`, and the call inside it finds the binding, so it ends.

Breaker: Approve 2d73899f979223ae947d094f99d5ffb9f54458a6
