# Journey test (reviewer): Sales tax numbers on Plan and billing (SA4-TAXNUM, R1.21), 11 Dec 2026

Fresh reviewer for PR #6423. I tested head 4e148d16b3; head 230e19d0e8 differs only by a migration folder rename, so the
behaviour is the same. Isolated copy on :4741 (`PLATFORM_IDENTITY=local`, `PLATFORM_GST_HST_NUMBER=987654321RT0001`),
headless Playwright. Each firm was made through the sign-up door. Screenshots are in the reviewer's scratch folder (not
committed).

## Journeys (persona: the firm's Owner unless noted)
1. **Main path, Quebec firm, 1024 px, keyboard only.** "Add numbers" is reached by Tab. The form opens with focus on the
   checkbox. I entered the GST/HST number only and pressed Enter: refused with "Please check: QST number." and focus moved
   to the QST field. I entered a malformed QST: the field's words gave the Sample format. With a correct QST, the save
   worked and the saved note took focus. The database had one row; the audit line held `*_before: null` and `*_after`.
2. **Zoom and phone.** 512 px (1024 at 200 %) and 400 px with the form open: no sideways scroll.
3. **Owner and Admin, Ontario, nothing recorded.** The Owner saw "Add numbers" and the warning. The Admin read "Not
   recorded yet. Only your firm's Owner can change these." and saw no button.
4. **"Not registered" by keyboard.** Space ticks the box and hides both fields. Tab goes to "Save numbers", then Enter.
   The page then shows "Your firm declared it is not registered for GST/HST or QST."
5. **Errors and odd input.** 60 characters: "This is too long: at most 40 characters." on the field, with focus there. Arabic-Indic
   digits: refused. A double click on Save wrote one audit line, not two.
6. **Across the boundary: the invoice.** The Quebec firm's stand-in invoice listed From (Sample name and address, our
   GST/HST number from settings, a Sample QST number) and Billed to (the firm, its address, GST/HST and QST numbers).
   It also had the number, date, period, plan and price, "Discount: none", the GST row, total tax, amount due and the
   payment terms.
7. **Recovery.** After a reload the numbers are still there. Cancel returns focus to Edit. Two tabs: the last save wins.
   The older tab shows its own answer until it reads again (acceptable for a single Owner).

## What held
Server roles (Admin got 403 in the check), the database's format checks, the firm wall, the copy taken at issue, the
words on each refused field, focus handling, and axe-core (no violations in the section at 1024 and 1440 px).

## Findings (numbers as in `review-sa4-taxnum.md`)
* Minor (Nit 1): "Not recorded yet." appears three times for a Quebec firm with nothing recorded
  (`tax-numbers-section.tsx:48-49,59`).
* Pre-existing 1: a Quebec invoice charges GST only, while printing the firm's QST number.
* Pre-existing 2: console 503s from `GET /billing/change-plan` without Stripe, so `JOURNEY_STRICT=1` would fail this page.
* The test gap (Important 1) is about the checks, not what a user sees.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 3 and 4 saved and showed the numbers |
| Next step obvious | 1 | "Add numbers" beside the heading; the warning says it is needed before the first invoice |
| Plain words | ½ | Repeated "Not recorded yet." (Nit 1) |
| Feedback and state | 1 | Saved note takes focus; "Nothing changed." when the same numbers are saved again |
| Correct data | 1 | One row, normalised form, audit before and after, invoice copy fixed at issue |
| Error recovery | 1 | Field words, focus on the first refused field, values kept |
| Accessibility and screen sizes | 1 | Keyboard only; axe clean; 400, 512, 1024, 1440 px |
| Speed | 1 | Page ready in 0.47-0.65 s |
| Visual quality | 1 | Same controls and layout as Business address |
| Trust and sources | 1 | "the CRA's format", "Sample format", and Sample lines on the invoice |

**9.5/10, pass** (8 or more, no 0).

Not tested: a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).
