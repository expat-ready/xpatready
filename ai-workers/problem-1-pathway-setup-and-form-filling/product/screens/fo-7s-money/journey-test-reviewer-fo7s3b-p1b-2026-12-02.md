# Journey test (reviewer): FO-7s3b part 1b, Pay from trust on an issued invoice (R1.58)

Reviewer role, 2 Dec 2026. Commit `40784b0fed1a8300ceb2829296bf5405a5d2d006` on `claude/laughing-fermat-hydim0`.
* **Copy:** isolated copy rv3p on :4771, built from a clean `git archive` of that commit with a fresh web build. Never :4400 and never :4754.
* **Settings:** Live AI off, PLATFORM_IDENTITY=local, the Sample firm and Sample figures only. US$0.

## Journeys (persona · goal · expected)
1. **Main path.** Billing person · "settle Client B's invoice from the money they gave us". Invoice → Pay from trust… → the amount is prefilled at the lower of available and due → Pay. Expected: "Paid from trust: CAD X · Balance due: CAD Y", and the invoice re-reads.
2. **Alternate.** The person lowers the amount, or pays the rest so the invoice becomes Paid. Expected: the button goes.
3. **Empty.** A client with no trust money, and a draft. Expected: no button.
4. **Error.** An amount over the limit; two people paying at once. Expected: refused at the field; one wins and the other reads "Only CAD 130.00 is available."
5. **Asks.** A repeat within 2 minutes; an uncleared cheque; both together. Expected: each asks once, and the payment goes through once after the confirms.
6. **Wrong role.** A Case Officer. Expected: no button, and the route answers 403.
7. **Recovery.** The answer is lost after the server saved (network drop, 504). Expected: never "Nothing was paid".
8. **Across the boundary.** After a pay, the invoice detail shows Paid from trust and the new balance; the ledger sums to the balance.

## How it was walked
* **The builder's check** `check_fo7s3b_pay_browser.ts` ran on my copy: **25/25**. It covers journeys 1-4, the plain cases of 5, 8, keyboard, axe, and the 375, 1024 and 1440 px widths.
* **My own headless Playwright probe** (scratch, not committed) covered 5 (both asks together), 6 and 7, plus focus after "Change the amount".
* **Not walked:** no visible-browser walk by a person in this sandbox. The steps were driven through what a person sees: clicks, typing and reading text.

## What held
* **Prefill and facts line:** "Available from Client B before a case: CAD 1,130.00 · Balance due: CAD 2,000.00", prefilled at 1130.00.
* **Two people at once:** exactly one withdrawal, and the other panel shows the API's words and the new figure.
* **Over the limit:** 130.01 is refused at the field, and nothing is written.
* **Asks:** the repeat ask and the uncleared ask each write nothing until confirmed. The confirm pays once.
* **Settled invoice:** it becomes Paid, and the button goes. The ledger entries sum to the balance shown.
* **Roles:** a Case Officer sees no button, and a direct POST answers 403 MISSING_PERMISSION.
* **No third way out:** none on the invoice, Trust or the client's Money view (P-603).
* **Keyboard:** Tab, Enter and Escape work, and focus returns to the button. axe 0 serious, and no sideways scroll.

## Findings
* **Major (review I1):** a repeat payment of money that has not cleared loops between the two asks for ever. Nothing is ever paid. `pay-from-trust.tsx:57-58`.
* **Major (review I2):** after a lost answer or a 504, the panel says "Nothing was paid from trust" while the database holds the withdrawal. `pay-from-trust.tsx:72-77, 91`.
* **Major (review I3):** no test proves that only the invoice's case counts.
* **Minor (review N2):** "Change the amount" leaves focus on the dialog, not on the amount box.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | The main path works; journey 5 (both asks) cannot be completed (I1) |
| Next step obvious | 1 | Prefilled amount, one primary, one confirm per ask |
| Plain words | 1 | The API's words, the payer and the case named |
| Feedback and state | ½ | A false "Nothing was paid" on an unknown outcome (I2) |
| Correct data | 1 | One withdrawal under a race; the ledger matches; the route refuses over-limit |
| Error recovery | ½ | Refusals recover; a lost answer misleads (I2); the ask loop (I1) |
| Accessibility and screen sizes | 1 | Keyboard, axe 0 serious, three widths (N2 is minor) |
| Speed | 1 | Panel and answers well under 1 s on Sample data |
| Visual quality | 1 | Team panel and controls; one heading; tabular figures |
| Trust and sources | ½ | The figure names the payer and the case and is the server's; "Unconfirmed: no counsel" shown; but the unknown outcome is presented as certain (I2) |
| **Total** | **7/10** | |

**Verdict: below the pass line (8).**

## Fixes that raise it, most valuable first
1. **I2:** an "unknown outcome" state for network errors and 5xx answers.
2. **I1:** keep every acknowledgement given since the panel opened, and send them all.
3. **I3:** a case-scoped pass and fail line.
4. **N2:** move focus to the amount box after "Change the amount".

## What I could not test
A real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder), and 200 % zoom by hand.
