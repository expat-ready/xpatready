# Fresh review: PR #5084, FO-7s2 part 2 (R1.57, card payment of invoiced fees)

Fresh reviewer (REVIEW.md §6: a reviewer with no earlier round on this PR, reviewing the whole head). Head 07248c1eb3847ec2d358c02bd741226d7e55b7b9. I read the whole diff against the merge base 26e03c4970 (12 product files plus the records). I did not use the earlier review or the break report for my conclusions. This is a risky PR (money, a public page, a shared contract), so REVIEW.md §5 applies.

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked
* **The server's list of actions (BR-10: actions come only from `allowedActions`).**
  - In `api/src/client-money/reads/actions.ts:31`, PAY_LINK needs three things: an owing invoice, the `agent/payment:online` key, and `deposit !== true`.
  - This matches FO-7c's server refusal, `notPayable` in `card/pay.ts:69-75`. That refusal stays the real gate, since the route checks again.
  - `reads/invoices.ts:161` passes `f.view.deposit` to the list. P-567 (3) (no card money into trust; no pay link on a deposit invoice or a trust request) holds on both the screen and the API.
* **The declined card's reason (P-916: a failed card leaves the invoice unpaid and shows why).**
  - `invoices.ts:156` reads FO-7c part 2b's `lastCardFailure`, and only on an issued invoice. That function already returns nothing when nothing is due, or when a payment landed after the decline.
  - The staff notice (`detail.tsx:238`) and the client's notice (`pay-page.tsx:468`) both show the processor's words. Nothing is invented.
* **The public page's safety.**
  - Calls go out with `credentials: "omit"` and `referrerPolicy: "no-referrer"`, plus a meta tag that asks the browser for no referrer.
  - `safeCheckoutUrl` (`pay/contract.ts:333`) follows only https `*.stripe.com` pages, with no user name or password in the address, or this copy's own fake pay page on the same origin with no query.
  - The token's shape is checked before any call is made.
  - `workspace.tsx:50-52` adds `/money/pay` to the public paths and to SIGN_LINK, so the token is never stored in a tab list. I checked both places that use SIGN_LINK (lines 108 and 134).
  - The routes are mounted bare (`App.tsx:47`, `moduleRoutes`), so no staff frame and no staff session are involved.
* **The return page's logic (`pay-page.tsx:477-514`).**
  - "Payment received" shows only in the browser tab that went to the hosted page for this link, within 2 hours.
  - The pay page clears that mark when it mounts and on `pageshow` (the cancel address, or Back).
  - A typed, forwarded or dead `/done` address never claims a payment.
  - I walked through these cases in order: decline then a second card, decline then typed `/done`, Pay then Back then typed `/done`, and a 404 with and without the mark. Each gives the right state.
* **Money booking (P-916).** P6 reads the database: one CARD payment of the full amount into OPERATING, no trust entry, the invoice Paid and the link closed. P7 reads it too: no payment, status Open, the full amount still due.
* **Contract drift.** `invoices/contract.ts` (Action enum, `cardFailure`) matches the API types. I searched every other check: none asserts an exact list of actions apart from the two this PR updates (`check_fo7q_reads.ts`, `check_fo7s1_invoices_browser.ts`).

## The PR's check, run on my own copy (port 4794, never :4400)
`zsh studio/tools/isolated.sh frev 4794 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local` and then `check_fo7s2_pay_browser.ts 4794 xr_studio_frev`: **45/45 passed, exit 0**. It covers P1-P8 and K (375 px and 1440 px, keyboard, axe-core with 0 serious, no referrer, no page error). The working tree stayed clean.

## Findings

**N1 (Nit, the row's test not fully replayed).** `tests/check_fo7s2_pay_browser.ts`, P2. The FO-7s2 row in `BACKLOG.md` names "a restricted account shows the offline details and no card form", but the check only seeds "not connected".
- The screen takes the same branch for any `card.offered: false` (`pay-page.tsx:451`), and FO-7c owns which account statuses count as offered. So this is coverage wording, not a bug.
- Fix: seed one `RESTRICTED` account in P2, or name the gap in the PR.

**N2 (Nit, wording that can be wrong).** `pay-page.tsx:486-488`. In the tab that went to the hosted page, a 404 on `/done` always says "The invoice is settled, so this link now closes".
- A 404 also happens when staff press Copy pay link again while the client is on Stripe's page, because that replaces the link.
- Fix: neutral words such as "This link is now closed. If your card was accepted, your receipt comes by email."

**N3 (Nit, concept detail).** `pay-page.tsx:450,480`. While loading, the page shows a line of text; `concept-pay-page.md` (States, Loading) asks for a skeleton of the summary card. The concept's real rule still holds: no card button appears and then vanishes.

## Journey test (reviewer role; the one journey score for this check)
I did not write a separate report file, because the brief allows only this file. My journeys come from `concept-pay-page.md`:
* the main path: the Owner presses Copy pay link, then the client opens the link at 375 px, pays and lands on the return page;
* the account is down, so the client sees the offline details;
* the card is declined, so the client sees the reason and can try again;
* a typed or forwarded `/done` address;
* a replaced or settled link;
* the wrong role (no Copy pay link without the key);
* a deposit invoice and a trust request (no link);
* Back from the hosted page.

All of them were replayed in a real Chromium by the check above, with the database read underneath. I also looked at the screenshots: `fo7s2p-card-declined-375.png`, `fo7s2p-offline-375.png` and `fo7s2p-copy-pay-link-1440.png`.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | P6 pays and books one CARD payment into OPERATING |
| Next step obvious | 1 | one primary button; the declined state says "You can try again" |
| Plain words | 1 | "Online payment is temporarily unavailable", "Nothing was charged" |
| Feedback and state | 1 | "being confirmed", the declined notice, the closed-link page |
| Correct data | 1 | P6 and P7 read from SQL: no trust entry, invoice Open after a decline |
| Error recovery | 1 | after a decline the Pay button comes back; "Back to the invoice to try again" |
| Accessibility and screen sizes | ½ | axe 0 serious at 375 px and 1440 px, keyboard reaches the button; 400 px and 1024 px not run |
| Speed | ½ | not measured: no `JOURNEY_STRICT=1`, LCP or CLS run |
| Visual quality | 1 | the screenshots are clean, and a long reason wraps at 375 px |
| Trust and sources | 1 | names Stripe's secure page and the firm as the payee; Sample labelled |

**Score 9/10: pass** (8 or more, no 0). To raise it, add a `JOURNEY_STRICT=1` timing run and the 1024 px width.

**Not tested:** an unaided walk by a real client, a real screen reader, and Stripe test mode itself (j_57 part 5, out of scope by the Lead's decision).

## Questions (left out, for the Lead's rows)
* **CI on the head.** On 07248c1, `ci` and `pr-suites` show "skipped" (`gh api …/check-runs`). The PR's Done-when needs them green, and `run-suites --changed` selects ALL because `workspace.tsx` is shared. The label must wait until they actually run green.
* **j_57 "green twice".** It is not provable without a Stripe test key and network access. Stripe test mode is out of scope by the Lead's decision. j_57 still needs its W6 to read `declined`, as the handover says.
* Already named as out of scope: "Send pay link" (R1.57-later), a PDF link on the pay page, PF-13's logo, the stale comment at `card/pay.ts:37`, and the Minors m2-m5, N2 and N3 from the earlier rounds.

Verdict: Approve 07248c1eb3847ec2d358c02bd741226d7e55b7b9
