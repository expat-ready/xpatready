# Break report: claude/festive-fermat-4y5e9m @ 0e977ce1b9 (base 236fd5dd13)

Bulk Minor fixes on the money paths: QA-912 (a trust request's paid amount, net of reversals), QA-615 (busy draft invoice writes), QA-282 (a signed-out browser gets a sign-in page, not a 401's JSON) and QA-845 (refusals in Send / Edit amount / Don't send).
I tested on the isolated copy `brkg` on :4447 (`AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400, and stopped it at the end (its database was dropped).
I used the HTTP routes as user-R (the Owner) and user-O (a Case Officer), checked the database with psql, and drove the browser with Playwright at 1024 px.
The probe scripts are in the scratchpad and nothing was committed. The data is Sample.

## Breaks

### B1 (Major; existed before this PR, and QA-845 leaves it open): "Don't send" on a request a colleague already sent cancels the sent request, and the screen says the client was not emailed
- **Steps:** open a PREPARED deposit request page (`/money/trust/requests/:id`). Another tab then sends it (it gets a number). In the first tab press Don't send…, type a reason and press Don't send.
- **Expected:** QA-845's stated case, "sent in another tab". The server refuses with ALREADY_SENT and the page shows the warning, as Send and Edit amount do.
- **Actual:** the server answers 200 and cancels the **sent, numbered** request (database: `DR-BRK-daf80f cancelled=true`).
  The page shows, in the ok tone: "Not sent: … deposit request is cancelled, with no number. The client is not emailed." All three claims are false: the request was sent, has a number, and the client was emailed.
- **Where:** `web/src/modules/client-money/trust/requests/prepared-actions.tsx:86-88`. The `stop` call goes to `/cancel` with no "still prepared" condition, and `api/src/client-money/trust/service.ts:155-187` (cancel) accepts a request in either state.
  The ENDS_PREPARED handling (`ALREADY_SENT`) never fires on this path. The audit line records an ordinary cancel of a sent request, not a Don't send.
- **Why Major:** a person meant to stop an unsent request and silently cancelled one the client already holds. They are told the opposite of what happened.
  The fix is small: Don't send asks the server to refuse unless the request is still PREPARED. This is not new scope: it is the case QA-845 names.

### B2 (Minor): QA-282's sign-in page goes to the staff sign-in from client and system addresses
- **Steps:** while signed out, `GET` with a browser Accept header (`text/html,…,*/*;q=0.8`) on `/api/portal/me`, `/api/link/documents` or `/api/system/staff`.
- **Expected:** a client (Client link or portal) or a system operator is sent to their own way in, or the page does not point to a door that is not theirs.
- **Actual:** all three answer 401 with the same page, whose only link is the staff `/sign-in`. A client who opens a file address from an expired session is told to sign in where they have no account.
- **Where:** `api/src/main.ts:182-185`: `SIGN_IN_PAGE` is one fixed page for every 401, whichever guard refused.

### B3 (Minor): QA-615's busy words blame "this invoice" when the whole app is busy, and every route waits about 9 s while one draft is flooded
- **Steps:** (a) 300 line-adds at once to each of 4 drafts (1,200 requests). (b) 450 line-adds at once to one draft; 1.5 s later, six single calls: a line on a quiet draft, a new draft, the trust request list, reading a draft, a trust deposit and `/api/platform/me`.
- **Actual:**
  - (a) 604 × 201 and 596 × 503 DRAFT_BUSY. Two drafts that had almost no traffic of their own got only 7 and 4 lines saved. The person adding one line to their own quiet draft reads "This invoice is being changed by other requests right now", which is false for that invoice.
  - (b) no errors, but every one of the six calls took 8.3–8.9 s, including `/platform/me`. The flood's waiters hold pool connections while queued on one invoice's row lock (`maxWait` 10 s). No 503 carries a `Retry-After` header.
- **Expected:** the busy words should not name the invoice unless the lock is that invoice's. Optional: the 503 says when to retry.
- **Where:** `api/src/client-money/invoices/drafts.ts:61-72`. P2028 (a connection pool timeout) and a row lock timeout share one sentence.
- This is adversarial load (far more than one person typing), so it is Minor.

## What held
- **QA-912, net paid** (`trust/reads.ts:29-35`, `trust/list.ts:62`), on the request's own read and on the list:
  - 300 + 200 on a 500 request, the 200 cheque reversed as Returned: Part paid 30000. The `status=Part paid` filter finds it and `status=Paid` does not.
  - A partial correction of 123.45 against a 500 deposit (written by SQL, since no API route writes a partial one): Part paid 37655.
  - A refund of 200 out of 500 paid: stays Paid 50000, and Cancel → 409 PAID.
  - The whole amount refunded, then the cheque reversed as Returned: Sent 0.
  - Reversed in full: Sent 0. The `Sent` filter finds it and `Paid` / `Part paid` do not. Cancel → 200 Cancelled, and the request then reads Cancelled 0.
  - Overpaid 100 + 50, then the 50 reversed: Paid 10000, and the "more than requested" note goes away.
  - A reversed deposit that names no request leaves other requests untouched.
  - C5 (case and client scope): once the officer's view-all keys were removed, the officer gets 404 on the read and an empty list.
  - Corrections of a deposit are always negative and at most the deposit (a database trigger), so the clamp at 0 never hides anything. Lookups are indexed (`money_trust_entry (firm_id, payment_id)`, `(firm_id, corrects_entry_id)`).
  - The same rule as the cancel's (`service.ts:176`).
  - A second reversal is refused at the preview.
- **QA-615, under load:**
  - 200 concurrent line-adds to one draft: 200 × 201 in 5.7 s, positions 1..200 with no gaps, 200 audit lines.
  - 520 concurrent: 500 × 201 plus 20 × 409 TOO_MANY_LINES, positions 1..500.
  - No 500 and no 409 "Already exists" in any run. Each 503 saved nothing: line counts equal 201 counts, and every saved line has its audit line.
- **QA-282, the sign-in page:**
  - A browser Accept header, `text/html` or `text/*`: an HTML page with no route or detail reflected.
  - `*/*`, `application/json`, axios-style `application/json, text/plain, */*`, `text/html;q=0.1, application/json`, `application/problem+json` or no Accept: problem+json.
  - POST and HEAD keep problem+json. A 404 is never the page. A garbage bearer token gets the page (correct, it is a 401).
  - `/sign-in` is a real web route (`web/src/App.tsx:67`).
- **QA-845, in the browser at 1024 px:**
  - Send after the request was sent elsewhere: the warning "DR-… is already sent. Nothing was changed." in the status line, focus on it, row actions gone, status Sent.
  - Don't send after it was cancelled elsewhere: the warning, with focus on it.
  - Edit amount after it was sent elsewhere: the dialog closes, the warning shows, and pressing Enter submits the dialog.

## Verdict
QA-912, QA-615 and QA-282 hold. The Major (B1) comes from the cancel route, not from this diff, but it falsifies the "sent in another tab" case QA-845 claims to cover, so QA-845 should not count as done until Don't send refuses a request that has already been sent.
