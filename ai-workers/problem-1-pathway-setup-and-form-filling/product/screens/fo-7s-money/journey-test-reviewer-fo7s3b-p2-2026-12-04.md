# Journey test (reviewer): FO-7s3b part 2, the To move page, at b4da7690a71cc07a7754327c647cc674a1869957, 4 Dec 2026

Isolated copy on :4765 (`xr_studio_rv7s3b`, `AI_LIVE=off PLATFORM_IDENTITY=local`, web rebuilt at this head). I never used :4400.
Persona: a Billing person (role BILLING_FINANCE, key `agent/payment:record`) at the Sample firm, with trust answered Yes.
Data: Sample clients, each with a trust deposit and an issued invoice paid in full from trust (CAD 123.45 and USD 67.89).
Tools: the builder's check (22/22 here) and my own Playwright walk (a scratch script; it is not committed).

## Journeys and what happened
1. **Main path:** "Record the move I just made at the bank."
   * The list is visible in 458 ms. Each line reads "Move CAD 123.45 from trust to operating — INV-0007, Rv… Sample", with "Open INV-0007" and "…'s money" links.
   * Ticking a line and pressing "I moved these" gives "Recorded: CAD 123.45, trust → operating, bank transfer 4 Dec 2026 (1 line)." Focus moves to that result.
   * Held.
2. **Alternate, two currencies, one refused:** "I ticked CAD and USD, but a colleague already recorded the USD line."
   * CAD was recorded. For USD, the page asked "A cheque has not cleared yet" over the server's words "…a reversal left it short. Move anyway?" (review I3; P1 on the server).
   * After the refresh the USD line was gone and the page said "0 lines ticked". "Move anyway" still sent the line (N1), and the page then showed the database's refusal in minor units, "6789 USD…" (P2).
   * Only one USD batch exists. The data held.
3. **Evening in Toronto:** "Record today's transfer at 19:55."
   * The browser was set to America/Toronto at 00:55 UTC on 4 Dec, so the local day was 3 Dec.
   * The date field showed **2026-12-04** (review I1).
4. **Double click on "I moved these":** one batch only (`sending` ref). Held.
5. **Undo from two tabs:** the first undo went through the API (201). On the page, Undo said "This batch is already undone. Nothing was saved." Held.
6. **Undo with a future bank-return date:** "The date the bank sent the money back can't be in the future." Nothing was sent. Held.
7. **Reload after recording:** "Undo this batch…" is gone. This is the concept's gap G9, named in the PR's Q1; it is not a finding.
8. **Wrong role by URL:** a Case Officer sees "You don't have access to this page.", and the API answers 403 (T1). Held.
9. **Empty, and trust off:** the empty list shows the concept's words, and trust off says "This page is not available for your firm." with no trust word (T8). Held.
10. **1024 px at 200 % (512 CSS px), 375 and 1440 px:** no sideways scroll. axe finds 0 serious issues (K). Screenshots at 1440 and 512 px look clean: one primary action, totals per currency.

## Data underneath
* The batches came from my walk: CAD had 1 batch.
* The undo wrote one undoing batch; a second undo was refused.
* The client's balance did not move (j_58 W4: 25/25 per the PR).
* The server's audit line comes from `to-move.ts:116`.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 4 and 5 |
| Next step obvious | 1 | Tick, date, one primary button; a result line with Undo |
| Plain words | ½ | The heading "A cheque has not cleared yet" is false in the reversal case (I3); the database's words show cents (P2) |
| Feedback and state | 1 | Each batch is named, focus moves to the result, "N lines ticked" |
| Correct data | ½ | The default transfer date is tomorrow in Canadian evenings (I1) |
| Error recovery | ½ | The question stays after its line left the list (N1); the database still refuses |
| Accessibility and screen sizes | 1 | axe 0 serious; keyboard path; Escape returns focus; 375, 512, 1024 and 1440 px |
| Speed | ½ | The list shows in 458 ms, but there is one detail read per invoice (I2) |
| Visual quality | 1 | Screenshots at 1440 and 512 px |
| Trust and sources | 1 | Server figures only; "Unconfirmed: no counsel"; refusals in the database's words |

**8/10, a pass with no 0.**
Fixes that would raise the score, most valuable first:
1. The I1 default date.
2. The I3 heading.
3. The I2 single read.
4. N1, the stale question.

Could not test: a real screen reader, or an intended user's unaided walk (D17 and D20 stay with the founder).
