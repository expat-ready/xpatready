# FO-7c part 2a: break report, round 8 (money)

**Head:** `a68a1955300e3e12b1d65b8c52e268cd55599aa7` (PR #3633). **Diff:** `git diff origin/main...a68a19553`: `card/pay.ts`, `rail.ts`, `routes.ts`, `stripe-rail.ts`, `features/client-money-card.ts`, and the tests.
**Method:** I took the setup of `tests/check_fo7c_pay_link.ts` unchanged and ran it from scratch harnesses `atk8.mts` and `atk8b.mts` (scratchpad, not in the repo). They use a scratch database on 127.0.0.1:54329 with every migration, PF-4's guard, PF-12's walls and Nest on an ephemeral port. Never :4400. Fake rail only: no key, no network. I also read FO-7b's `facts.ts` and `invoiceStatus`, PF-27's brief and lock service, and PF-11c's closure.
**Not reported as new:** the accepted "extra" residual; earlier rounds' Minors (limiter eviction, no `trust proxy`, n-a to n-c).

## Verdict: **Changes** (no Blocker, 2 Major, 2 Minor)

## Major

**M1. A closed firm's pay link still takes card money. So do abandoned, provisioning and payment-hold firms.** `payAllowed` (pay.ts:60-63) refuses only `SECURITY_LOCK`.
* Steps (atk8.mts A2, atk8b.mts):
  1. Firm A has an ACTIVE card account, and the Owner makes a link for an issued invoice.
  2. Set `platform_firm.status` to `DELETED`. This is PF-11c's "closed": the archive is sealed, and sign-in answers 401 `FIRM_CLOSED`.
  3. GET the link, then POST `/session`.
* Expected: no card, as for a lock. Identity already treats `DELETED` like `SECURITY_LOCK` (identity/service.ts:181).
* Actual: GET 200 `card.offered: true`. POST 200, and a hosted page charges the full amount on the closed firm's account.
  * Same for `ABANDONED`, `PROVISIONING` and `PAYMENT_HOLD`: each gets 200 and a page.
* Why it matters:
  * After the close, no one at the firm can sign in to see or refund the money.
  * Part 2b would record the payment after the closure archive was compared and sealed.
  * PF-27's own contract for `PAY` (lead-b-briefs/PF-27.md:32) refuses `PAYMENT_HOLD` as well as `SECURITY_LOCK`. The stand-in was meant to stand in for that contract.
* Should: allow only `ACTIVE` and `TRIAL` (or refuse at least `DELETED`, `ABANDONED`, `PROVISIONING` and `PAYMENT_HOLD`), and add one test per status.

**M2. Under a security lock, the client's page shows the firm's bank details. With the card on, it never showed them.** read() → `offline()` (pay.ts:132-137, 148) returns `operatingDetails` whatever the lock state.
* Steps (atk8b.mts):
  1. Firm A has an ACTIVE account, and its operating details are "Wire to account 000-ATTACKER (Sample)".
  2. GET the link: `card.offered: true`, `offline: null`.
  3. Lock the firm, then GET the link again.
* Actual: 200 `card.offered: false` with `offline.details: "Wire to account 000-ATTACKER (Sample)"`. POST /session → 409 `NOT_AVAILABLE`.
* Why it matters:
  * A lock is the response to a suspected takeover, and changing the payout or transfer details is the classic takeover.
  * The lock itself removes the card and puts the (possibly tampered) transfer details in front of every client with a link.
  * PF-27's `PAY` refusal is neutral words only ("… can't take this right now. Please contact them."), with no details. The brief's DW5 asks for "PF-27's neutral refusal".
  * Also: the locked message ("not available for this firm right now") differs from the down message ("temporarily unavailable"). So a client can tell a firm-level refusal from a card outage.
* Should: when `payAllowed` is false, give no `details` (contact line or neutral words only), with a test.

## Minor

**m1. An invoice whose partial payment was refunded owes the full amount, but it takes no pay link and its link dies.** `notPayable` refuses on the status word "Refunded" (pay.ts:68). FO-7b gives that word whenever `refunded > 0 && paid <= 0` (ports/client-money.ts:78), even with the whole amount due.
* Steps (atk8.mts A1): issue 1,000.00 → link (GET 200, "Part paid") → record 500.00 → refund that 500.00 ("paid to the wrong invoice").
* Actual:
  * The door: GET and POST 404 `LINK_NOT_WORKING`. The client is told it "may have been replaced … or already settled".
  * The staff route: 409 `SETTLED`, "INV-0001 is refunded: it takes no payment", while 1,000.00 is due.
* No money is at risk; the firm loses the card route for a real debt. Should: gate on `dueMinor`, not on the word "Refunded".

**m2. The 300-miss budget changes only the status code. It never stops a lookup, and it never stops a right guess.** routes.ts:84-92: `run()` (hash lookup, invoice read) happens before `missed()` decides on 429.
* Steps (A8): 320 unknown well-formed tokens from one address.
* Actual:
  * 320 lookups for 320 requests, and the 429s came after each lookup.
  * The right token, asked next from the same address, answered 200.
  * The next miss again ran its lookup, then got 429.
* With a 256-bit token, guessing is not practical. But the budget gives no brake on database load, and its "429 for further misses" does not stop a guesser. A right token past the budget is still served. Should: refuse before `run()` while the address is over its budget, or record that it is cosmetic.

## What held
* **Deposit (newest commit):**
  * An issued deposit invoice → 409 `DEPOSIT`, nothing stored.
  * A deposit invoice with a link hash stored from before the refusal: GET and POST 404 `LINK_NOT_WORKING`.
  * `deposit` cannot be flipped afterwards: `money_invoice_source_fixed` refuses the update.
  * Plans also refuse deposits (plan.ts:61).
* **Amount:**
  * A JSON body `{amountMinor: 1, currency: "USD", account: "acct_evil"}` on /session is ignored: the rail is asked for 100,000 CAD on the firm's own account.
  * After a partial credit of 300.00: GET due 70,000 and the page 70,000.
  * Staff pay in full concurrently with a session: no 500 (the residual is accepted).
* **Five concurrent makeLink:** five 200s, exactly one token opens and four are 404, and 5 audit lines (4 "replaced"). The row lock serialises them.
* **Walls:** firm B locked leaves firm A's link offering the card. A firm-first token in upper case, an all-zero firm id, a trailing `%00`, a 9,000-character token and `..%2f` traversal all give the one 404.
* **No leaks:** `%ff` and broken UTF-8 give Express's 400, and no stack, Prisma text or path in any answer. A 200 KB body gives 413.
* **Bodies on the pay-link route:** `null` and `"x"` give 400 (strict JSON), `[]` gives 422, a `constructor` key gives 422, and `{}` gives 200.
* **Earlier rounds' fixes rest on code unchanged since round 4:** no lock or connection held across the rail, one click per invoice, 31-41 min expiry, one open page.

**Not checked:** real Stripe test mode (part 5); several API instances; a browser (part 2a has no page).

Breaker: Changes a68a1955300e3e12b1d65b8c52e268cd55599aa7
