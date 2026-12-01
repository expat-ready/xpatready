# Journey test (reviewer): FO-7s3a part 3, trust money in by screens (R1.58)

Reviewer role, 1 Dec 2026, commit `6c4cff9a395cdcb71d5a603bb043d787f904c308` (PR #4498). Isolated copy fo7s3a3rv on :4765, never :4400. Live AI was off, PLATFORM_IDENTITY=local, Sample firm and Sample figures only. Concept: `concept-trust.md` walk steps 3-4 and (e). Review: `review-fo7s3a-p3.md`.

## Journeys (persona · goal · expected)
1. **Main path.** Billing person · "ask Client B for CAD 1,130.00 before the work, then record it when it comes in". On the client's Money page: Trust → New trust request… → Send → Open the request → Record trust deposit… → e-Transfer → Record. Expected: DR-… sent, emailed with the trust details; R-… (trust receipt); the request turns Paid.
2. **Alternate.** Record trust deposit from the client's page, before a case, with a currency choice. Expected: one TRUST deposit and receipt.
3. **Empty settings.** The trust details are blank. Expected: "saved, not sent", no number, and the page says what to do.
4. **Error.** No purpose, no cancel reason, a too-large amount, a duplicate reference. Expected: refused at the field or asked, with nothing written.
5. **Wrong role.** A Case Officer outside the view, by URL; and one with the view but no money key. Expected: not found; facts only, with no actions.
6. **Recovery.** A double click, no answer, a re-read after Paid. Expected: one deposit, and the panel keeps its receipt.
7. **Rule changes mid-task.** The Owner switches Yes → No while a panel is open (deposit, and Record payment with Trust picked). Expected: nothing is recorded into trust, and the person is told.
8. **Across the boundary.** The request page → the client's Money page (the party link); the trust held then feeds Pay from trust (FO-7s3b).

## How it was walked
The builder's check `check_fo7s3a_p3_trust_requests_browser.ts` ran on my copy: **28/28**. It covers journeys 1-6 with keyboard and axe at 1440 and 390 px. My own Playwright probe (a scratch script, not committed) walked 5 (no money key), 7, the 1024 px and 200 % layouts, the case read failing, and a long non-English purpose. I read the database after each step. I worked through scripts with screenshots, not a headed pane: this sandbox has no visible display.

## What held
* Main path: "DR-0001 sent · CAD 1,130.00 requested · Emailed to Client B Sample with your trust account's details". The amount on the request is prefilled at 1130.00 and the currency is fixed. The receipt line reads "R-… (trust receipt) recorded · Receipt emailed to …". One TRUST payment, one DEPOSIT entry and one TRUST receipt in the database.
* There is no Card or Card terminal anywhere on the deposit. Two fast clicks write one deposit. A duplicate reference asks, and Record anyway writes it once.
* Blank trust details: the API's words, no number, and the page explains "cancel and make it again".
* Wrong role: not found with no amount (C5). A Case Officer with the view sees the facts and no buttons.
* Deposit panel open, then No with money held: "This firm no longer takes money into trust… Nothing was saved."
* 1024 px and 200 %: no sideways scroll, and Send stays visible. A 260-character purpose with ü and 日本語 wraps inside its column.

## Findings
* **Major (review I1):** Yes → No while Record payment is open with **Trust account** picked records the money into **operating**, with no word about it. `payments/record-payment.tsx:91`; probe: R-0005, `received_into = OPERATING`.
* **Minor (review N1):** a failed case read leaves "Loading cases…" with the select disabled, and the request goes "before a case". `trust/requests/new-request.tsx:121`.
* **Minor (review N2):** the not-found link goes to Invoices, not Trust. `trust/requests/detail.tsx:31`.
* **Question:** a Paid request still offers Record trust deposit as its primary action (review Question 1).

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-3 end in the written result (check lines D1, Q1, Q2, Q4) |
| Next step obvious | 1 | "Open the request" after sending; one primary per page |
| Plain words | 1 | "Asks Client B to pay money into your trust account before the work…" |
| Feedback and state | ½ | Good saved, sending and held states; the case read failure has none (N1) |
| Correct data | ½ | The deposit and request rows are exact; I1 records into the wrong account |
| Error recovery | 1 | No answer → resend on the same key; the duplicate question; held words |
| Accessibility and screen sizes | 1 | K lines (keyboard, axe 0 serious); 1024 px and 200 % probe |
| Speed | 1 | No wait over 1 s seen on the copy |
| Visual quality | 1 | Team controls, tabular figures, status chip with a word |
| Trust and sources | ½ | No AI here. The rule sources are in the code headers, but the panel can show a recorded payment with no account named (I1) |

**8 / 10, pass** (8 or more, no 0). To raise it, most valuable first: fix I1 (correct data, trust); add a failed state for the case read (feedback).

## Not tested
A real screen reader. A headed, visible-browser walk (no display here). An intended user's unaided walk: D17 and D20 stay with the founder. Live email delivery.
