# Journey test (reviewer): FO-7s3a part 2, the trust question and Received into, 1 Dec 2026

Commit `ce187debb793613a7717d7796960212d09acba4c`. Isolated copy fo7s3arv on :4761 (never :4400), AI_LIVE=off. Sample firm and Sample figures. Legal readings: Unconfirmed, no counsel.

## Journeys (written from concept-trust.md (f) and concept-payments.md (c) before the walk)
1. **Main path: Owner, "turn on trust".** Money → Invoices → the question → Yes. Expected: Saved, Trust in the menu, not asked again.
2. **Main path: Billing or Owner, "record a deposit that reached the trust account".** Invoice → Record payment… → Received into: Trust account → Record. Expected: a TRUST payment, applied to the invoice, and the trust balance after.
3. **Alternate: money that arrived in operating.** Same as journey 2, picking Operating account. Expected: OPERATING, with no trust entry.
4. **Empty or not yet: a firm that has not answered (Billing person).** Expected: no question and no trust word anywhere.
5. **Error: no pick.** Expected: refused on the field, focus moves to it, nothing written.
6. **Error: card terminal into trust.** Expected: not offered, with the reason. **A cheque into trust:** expected the API's question first.
7. **Error: the answer read fails (the network or the API).** Expected: the panel does not record blind.
8. **Wrong role:** the Billing person answers through the API. Expected: 403.
9. **Recovery and boundary:** payment page → Download receipt (keyboard). The receipt fails to download: a message in words.

## How it was walked
The builder's check `check_fo7s3a_p2_trust_browser.ts` (journeys 1-6, 8 and 9, keyboard and axe) passed **30/30** on my copy. I added my own Playwright probe (headless; the visible-browser pane was not available in this session):
* journey 7, by routing `GET …/trust/answer` to 500;
* the panel at 1024 px and at 720 px (1440 at 200 %);
* the payment page, and the receipt download failing with a 500.

I read the database after each step (`money_payment.received_into`, trust entries, audit lines, through the check's own SQL lines).

## What held
* **Question:** AG-6-59 r2's exact words. The Owner only; the Billing person sees nothing, and the API refuses them (403). Yes by keyboard → YES saved with who and when, one audit line, Trust in the menu without a reload, and the question is not asked again.
* **Received into:**
  * There is no default. No pick shows "Choose where the money arrived…" on the field, and nothing is written.
  * Trust → DEPOSIT plus WITHDRAWAL_TO_INVOICE, and the panel says "Paid from it to INV-… CAD 1,000.00 · trust balance after CAD 0.00".
  * Operating → OPERATING, with no entry.
* **Card terminal:** Trust is disabled, with "A card terminal payment goes to the operating account only." The API refuses it too (422).
* **Cheque into trust:** the API's "not cleared … Record anyway?" comes first, then one TRUST payment.
* **Extra into trust:** "It stays in Client B Sample's trust balance", with no Keep as credit.
* **Download receipt:** saves `R-0001.pdf` (%PDF-). Out of view: "Payment not found", and the PDF gives 404.
* **Layout and accessibility:** 390, 720, 1024 and 1440 px have no sideways scroll, and axe finds 0 serious.

## Findings
* **Major (review I1):** journey 7 failed. With the firm at YES and the answer read failing, the panel showed no Received into. Bank transfer CAD 100.00 → Record → written as **OPERATING**, and the payment's page says "Received into: Operating account". Code: `payments/record-payment.tsx:37` and `:63`, with FO-7b's default `api/src/client-money/invoices/money.ts:91`. A stale cached answer (30 s) does the same.
* **Minor (review N1):** a failed receipt download is titled "Not saved" (`payments/detail.tsx:142`).

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W0 and W1 by screens; journeys 1-6 and 8-9 pass |
| Next step obvious | 1 | "Trust is now in the Money menu"; Record payment shows where the money went |
| Plain words | 1 | AG-6-59 r2 words; reasons in words (card terminal, cheque) |
| Feedback and state | ½ | Saved and recorded states are clear; a failed answer read shows nothing (I1); "Not saved" on a download (N1) |
| Correct data | ½ | Exact when the read works; a wrong account is possible when it fails (I1) |
| Error recovery | ½ | Field error and focus are good; an answer-read failure is not recoverable on screen (I1) |
| Accessibility and screen sizes | 1 | axe 0 serious; keyboard radio group; 390, 720, 1024 and 1440 px |
| Speed | 1 | Each step answered well under 1 s on the copy |
| Visual quality | 1 | Team controls; the panel reads cleanly at 1024 px |
| Trust and sources | ½ | No AI here. The answer's who and when are not on screen ("Last changed…" waits on Getting paid) |
| **Total** | **8/10** | Pass (8 or more, no 0) |

To raise it, most valuable first:
1. Fix I1 (this raises correct data, error recovery and feedback).
2. Title the download failure "No receipt" (N1).
3. Show "Last changed … by <Owner>" once Getting paid lands.

## Not tested
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* A visible-browser walk (headless only in this session).
* Two Owners answering at once (the PUT's last-write behaviour belongs to FO-7t, not this screen).
