# Break report: FO-7s3b part 1c (R1.58, trust money in the ledger and To move): Refund to client on a client's Money page

Breaker (Opus 5.5, did not build it), 3 Dec 2026. **Code head `bac534a8d`**, web/dist rebuilt from it by `isolated.sh`. Isolated copy `brk7s3c` on :4763, database `xr_studio_brk7s3c`, `AI_LIVE=off PLATFORM_IDENTITY=local`. It was started and stopped in each of the three runs, and was never :4400. Probe: a scratch Playwright and API script, not committed. It seeds Sample clients, a company, cases, cheques and an invoice the way `tests/check_fo7s3c_refund_browser.ts` does. Scope: concept-trust.md (e) "Refund to client…" (AG-6-23, AG-6-60 r1-r4, P-603), the PR's Done-when lines, and its backend (`service.ts refund`, `money-out.ts refundTrust`). Pay from trust (part 1b), the issue tick (1d), To move (part 2) and the cross-place pick (part 3) are out of scope.

**Summary: 0 Blocker, 1 Major, 2 Minor.**

## Findings

**M1. Major: the place a person chose changes by itself when the page reloads its figures, and the refund then comes out of the other place (AG-6-60 r1).**
* **Did:** Client M7 holds CAD 300.00 on case C-2026-00002 and CAD 500.00 before a case.
  * I opened the panel, chose the case, and typed 100.00, Cash, a reason, and a reference with a hidden direction mark.
  * Another session refunded all CAD 300.00 from the case through the API.
  * I clicked Refund. The server answered 422 for the reference, and the panel reloaded the page's figures (`:87`).
  * I fixed the reference and clicked Refund again.
* **Expected:** the panel says the case no longer holds money and asks the person to choose again. Nothing is refunded from a place they did not pick.
* **Actual:** after the reload, the "Held" list had one place left. `chosen` fell back to it, so the select read "Before a case: CAD 500.00" with no notice. The second click recorded "Refunded CAD 100.00 … Still held before a case: CAD 400.00." The database row is `case_id null, 10000`.
* **Why it matters:** a refund can't be undone (P-603), and the person chose the case's money.
* **Other ways to trigger it:** any reload of the summary while the panel is open. Examples are any non-ask refusal (`:87`) and another panel's invalidation of `["fo","money"]`. It also happens with a "Record anyway" answer still held, because a place change made by the code bypasses `edit`.
* **Where:** `web/src/modules/client-money/trust/refund-to-client.tsx:40`: `held.find((p) => placeKey(p) === where) ?? (held.length === 1 ? held[0] : undefined)`. A `where` that was chosen but is now missing should give no place, not the last one left.
* **Seen in the test:** with the case emptied, a NOT_AVAILABLE refusal does the same switch: the facts line jumps to "before a case: CAD 0.00" (see m1).

**m1. Minor: the server's "Only CAD X is available." figure sticks to the panel and is applied to the other place.**
* **Did:** Client M1 holds CAD 300.00 on a case and CAD 500.00 before one. I chose the case and typed 300.00. Another session refunded CAD 250.00 from the case. I clicked Refund and got "Only CAD 50.00 is available.", which is correct.
* **Then:** I switched "Held" to "Before a case: CAD 500.00" and typed 400.00.
* **Expected:** up to CAD 500.00, and the refund is recorded.
* **Actual:**
  * the facts line says "Held for … before a case: **CAD 50.00**" while the option beside it says CAD 500.00;
  * Refund is refused on the panel with "Enter an amount up to CAD 50.00.";
  * this lasts until the panel is closed and opened again;
  * after M1's switch it reads "before a case: CAD 0.00 / Up to CAD 0.00".
* **Effect:** no wrong write, only a wrong figure and a valid refund blocked.
* **Where:** `refund-to-client.tsx:36`, `:41` and `:83`. `limit` is set per panel, not per place, and `edit` (`:48`) and the place select (`:105`) never reset it.

**m2. Minor: under "Someone else", typing the client's own name records a refund to "another payee".**
* **Did:** POST with `payee: { name: "<the client's full name>", reason: "same person" }`. This is what the panel sends for "Someone else" (`:69`).
* **Expected:** the same answer as `payee.personId = the client`, which is "This is the payer: leave the payee out…", or at least a warning.
* **Actual:** 201. The row has `payee_name` set to the client's name, and the audit summary reads "refunded from trust to another payee". The ledger and audit then say the money went to a third party when it went to the client.
* **Where:** `api/src/client-money/trust/service.ts:333-338` compares ids only. The panel has no payee picker, so the name is the only way.
* **Why only Minor:** a reason is required and kept.

## Attempts that held (expected = actual)
* **Amounts, API:** 422 for 0, -100, 1.5, "100", "abc", null, 1e15 and 2^31. 400 for a body that is not JSON. 422 for an extra key (`payer`) and for method CARD ("never by card"). 409 "Only CAD 1,000.00 is available." for 100001. Nothing was written for any of them.
* **Amounts, panel:** "0", "-5", "1.005", "abc", Arabic-Indic digits and 99999999999999 are refused at the field. "1,000.00" and "500.01" over the limit get "Enter an amount up to …". "  12  " refunds CAD 12.00.
* **Whose money:** another client's case gives 422 "This case is another client's.". An unknown case gives 404. Person and company together give 422. A company id as personId, and a person id as companyId, give 404. USD over the USD held gives "Only USD 200.00". EUR gives 422. Over a client's own CAD 50.00 gives "Only CAD 50.00". Before-a-case money never counts the case's money ("Only CAD 500.00").
* **Company client (UI):** one button, and "Refunded CAD 12.34 … to Pine Bakery …", recorded on `company_id`.
* **Roles:** the Case Officer has no button and gets 403 MISSING_PERMISSION (agent/refund:create). No token gives 401. The other Sample firm gets 404.
* **Trust answer:**
  * No, with money held: "Refund to client…" stays (concept (e)), New trust request and Record trust deposit are gone, and the API records the refund.
  * Another firm whose trust does not show: the API answers 404 "No such trust record".
* **Dates:**
  * through the API: tomorrow is refused ("can't be in the future"); three days back, before the deposit, gets "never dated before this money came into trust"; 2026-02-30 and 2026-13-01 get "does not exist"; "26-01-01" gets a format error; 0001-01-01 is refused;
  * on the panel: 2020-01-01 shows "Not refunded … never dated before this money came into trust."
* **Text:** these are refused at the field: a blank reference, a reference of only a zero-width character, a direction override, 101 characters and a tab. A blank or whitespace-only payee name, a payee with no reason and an empty `payee` give 422. The client's own personId plus a reason is refused.
* **Duplicates:**
  * a different letter case, full-width letters and outer spaces still ask "already recorded … Record anyway?";
  * a random or forged `duplicateOf` (the client's deposit id) is asked again;
  * two confirms at once give 1×201 and 1×409;
  * 5 same-reference refunds at once give 1×201 and 4×409;
  * another client using the same reference is not asked.
* **Uncleared:** "CAD 10.00 of this is a cheque not yet cleared. Refund anyway?". `false` is asked again, and `"true"` as a string gives 422. After an aborted "Refund anyway", switching the place there and back is asked again (`edit` clears the answer). While a question shows, every field is disabled.
* **Concurrency:**
  * 10 refunds at once of about CAD 100 from CAD 900 gave 8×201 and 2×NOT_AVAILABLE. The balance is exactly what is left, and no row is below zero.
  * A refund of CAD 400.00 racing Pay from trust of CAD 400.00 on the same CAD 500.00: one wins, and the other gets "Only CAD 100.00 is available.".
  * A double click wrote 1 refund, and Enter pressed 5 times wrote 1.
* **Lost answer:** a 502 with an HTML body shows "No answer yet / could not confirm", never "not refunded". A 200 that is not JSON gives "Refunded … The new balance is in the ledger.".
* **Reload and Back:**
  * reloading during the POST: no dialog and no row (the request never reached the server);
  * Back with the panel open returns to the invoices list;
  * Forward shows the page with the button and no stale dialog.
* **Keyboard:** the panel opens with focus on "Held". Tab stays inside the panel. A question takes the focus. Escape returns focus to the button.
* **Layout and axe:** a 100-character Greek, Arabic and Latin name wraps in the facts line and in "Refund to" (screenshot `brk-512-2.png` in the breaker's scratchpad). The page and the panel have no sideways scroll at 375, 1024, 1440, 200 % of 1440 and 200 % of 1024. axe-core (WCAG 2.2 A/AA) finds 0 serious or critical issues with the panel open and its errors shown. There were no page errors.
* **P-603:** the Owner and Billing see only Send statement…, Move to a case and Refund to client… on the client's Money page. There is no Transfer, Withdraw, Move out, Adjust or Edit balance.
* **Database underneath:** after each run, every party's and currency's rows sum to its newest `balance_after_minor` (0 differ), and no balance is below zero. The summary's trust figures (total 549.00; case 50.00, before a case 499.00) equal the database's.

## Not checked
* A real screen reader.
* A narrow-scope role holding agent/refund:create: no Sample role has one (C5 goes through `caseOf` and `partySeen`).
* A refetch when the window regains focus: it is off app-wide (`lib/api.ts:46`).

Breaker: Changes bac534a8d561dfb70c693bd05dc00a3dd0a34cd3
