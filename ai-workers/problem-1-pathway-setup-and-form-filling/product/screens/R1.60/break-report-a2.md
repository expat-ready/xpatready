# R1.60 part a2 — break report (PR #4480, head 6dbe6b74)

Breaker, 1 Dec. Scope: rules.md part a2 (R7, R9-R11, R17, B5, B6, B9, cases 8-11 and 16): Send, Edit amount, Don't send, and the Paid / Part paid read. No app code changed, nothing committed.
Harness: the PR's own `tests/check_r160_deposit_send.ts` (44/44 pass), copied to the scratchpad with these attacks added (X1-X15). It uses its own scratch database on 127.0.0.1:54329 (dropped afterwards) and the trust routes over HTTP in-process with local sign-in. Port 4400 was never used. Fake mail, US$0, no network.
Result: 65 checks pass. The one red line (X5) was a fault in my own harness (`-0` is sent in JSON as a valid `0`), not in the app.

## Blocker
None.

## Major
None.

## Minor
**m1. A Send that emails nobody still takes a DR- number, reads "Sent", and cannot be sent again.** (X10)
- Steps: prepare a request; set `fo_person.email = null` (or bind a MailPort that throws); POST `…/requests/:id/send`; GET it; POST send again.
- Observed: 200 `{status:"Sent", number:"DR-0016", email:"NO_ADDRESS"}`, or `email:"NOT_SENT"` when the mail fails. The read says Sent. Send again gives 409 ALREADY_SENT.
- Expected: the trust details reach the client, or the person is told to fix the address before a number is spent. There is a way to send it again.
- Not a Major: the answer does carry `email: NO_ADDRESS` / `NOT_SENT`, and #3033's `createRequest` does the same. Worth an X-row (send again) in G4's link row or later.
- `trust/service.ts:186-190` (email after commit), `:372-380`.

**m2. Edit amount accepts any estimated tax, whatever the amount.** (X5)
- Steps: PATCH `{amountMinor: 2147483646, estimatedTaxMinor: 1}`. Also `{amountMinor: 1, estimatedTaxMinor: 2147483646}`: the sum is capped, but the tax is not tied to the amount.
- Observed: 200. Send then emails "Please pay CAD 21,474,836.47". A tax 1,000 times the deposit is also taken.
- The API also has no idea of "prices include tax". On such a firm, a person who types the price shown (CAD 1,000.00 with tax inside) as `amountMinor`, plus its tax, asks for the tax twice (1,115.04).
- R10 asks only for whole cents above 0 in the same currency, so this is within the rules. It is a typo trap for the screen (FO-7s3a part 2), not for this route.
- `trust/service.ts:58-60`.

**m3. Edit amount is allowed in states where Send is refused.** (X7, X12)
- Steps: answer trust NO (PUT `/answer` gives 200), then PATCH the PREPARED request. Separately, take a retainer out of SIGNED (WITHDRAWN, by SQL), then PATCH its request.
- Observed: 200 Prepared both times. Send is correctly refused in both (TRUST_OFF; RETAINER_NOT_SIGNED offering cancel).
- Harmless (nothing leaves, no number), but the actions are inconsistent. `heldPrepared` (`service.ts:325-335`) checks neither.

**m4. The email's purpose line repeats itself.** It reads "…as the deposit for: Deposit on signing: Deposit on signing." Cause: a1's purpose `Deposit on signing: ${label}` (`on-signed.ts:92`) placed in the template's "deposit for: {{purpose}}" (`samples/fo7t-trust-wording.txt`). Cosmetic, and it shows on every email.

**Noted, not counted:** a firm `operating_name` holding CR/LF reaches the MailPort `subject` unchanged ("…from Sample Firm\r\nBcc: thief@example.com"). `ports/mail.ts:27` does not refuse it. This is older than this PR: #3033's `trust_request` subject does the same, and a2 adds no way to set the name.

## Attempts that held
- **X1. Six Sends at once on one request.** Exactly one 200 and five 409 ALREADY_SENT. One email, one `request_sent` audit line, one number (`FOR UPDATE` in `heldPrepared`).
- **X2. Two requests sent at once.** Distinct, gap-free DR- numbers. The firm's series ran DR-0001 to DR-0016 with no gap, including after refused Sends.
- **X3. Send, Edit and Cancel at once, 6 rounds, all orders.**
  - Never a 5xx.
  - Whenever a request went out, the email's figure equals the stored amount + tax (an Edit that commits first is what gets emailed; an Edit after the Send gets 409).
  - A request cancelled before Send has no number and no email.
- **X4. Ids.**
  - An uppercase id acts on the same row (`idOf` lowercases it), and a later lowercase Send gets 409.
  - `not-a-uuid`, the all-zero uuid, `%00` and `'--` each get 404, never a 5xx.
- **X5. Hostile Edit bodies are refused 4xx and change nothing.**
  - Refused: a string, a negative, 1e20, 1.5, null, true, {}, [], a string tax.
  - Refused: extra `number`, `sentAt` and `personId` fields, `"cad"`, an array body, a text body (400).
  - Refused: an amount or tax that makes the total pass MINOR_MAX, and 2^53+1.
  - A total of exactly MINOR_MAX is stored, sent and read without overflow.
- **X6. A body on Send is ignored.** `{amountMinor:1, to:"evil@…"}`: the stored figures and the stored client are used.
- **X7. Trust answered NO after preparing.** Send gets 409 TRUST_OFF, with no number and no email.
- **X8. A client merged away (by SQL).** Send gets 409 PARTY_MERGED, takes no number from the series, sends no email. Don't send still works.
- **X9. Text in the email.**
  - A client named `{{trustDetails}}{{total}}` comes out literally: the placeholders are filled once, never again inside a filled value.
  - Trust details are only the Owner's own text, and the database check `money_text_ok` refuses a line break in them.
  - The email has no card, no link and no attachment (the PR's case 8, plus a check of my own).
- **X11. Other firms.**
  - Firm B through the route, with uppercase ids: 404 for Send, Edit and Cancel.
  - Firm B's service handed a scope naming firm A's client: 404 on Send and Edit, because the firm filter comes first.
  - Firm A's request is unchanged.
- **X12. The real G5 check (the retainer's signed state).** With the retainer WITHDRAWN, Send through the app's own wiring gets 409 RETAINER_NOT_SIGNED with `offer:["cancel"]`, and no number.
- **X13. Wrong callers.** Anonymous Send gets 401. A Case Manager and a Case Officer get 403 on Send, Edit and Don't send (PR case 9). A money scope (C5) without the client gets 404 (PR case 9).
- **X15. Money on the request.**
  - A deposit on a PREPARED (unsent) request is refused 409 by the database (`money_payment_write`), so Edit can never change a request that has money on it.
  - A deposit and a Cancel at once on a sent request: one 409 MONEY_RULE and one 200 Cancelled, never a 5xx.
  - With the tax edited to 0 and CAD 1,000.00 paid, the read says Paid with no "more than requested" note.
- **The PR's own cases hold:** 8 (no trust details, then DR- with the right figures), 10 (Edit only while PREPARED, before-and-after audit), 11 (Don't send gives no number; a sent request keeps its number), 16 (R17 on the fake, and refusing when no reader is bound), B6, and the Paid / Part paid fix (breaker a1 r7 M1).

## Verdict
Approve: no Blocker and no Major. m1-m4 are for the Lead to triage; none takes the wrong money, writes to the wrong client, crosses firms or the money scope (C5), or numbers a request it must not.
