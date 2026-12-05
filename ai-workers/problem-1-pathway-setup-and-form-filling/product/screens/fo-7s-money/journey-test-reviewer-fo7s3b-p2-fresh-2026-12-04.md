# Journey test (reviewer, fresh): To move, FO-7s3b part 2, head b1233354af97ab9bd3e7686f75d9e30439b74386, 4 Dec 2026

Isolated copies only (`rv7s3c` :4765, `j58r` :4466, `rvwalk` :4767; `AI_LIVE=off PLATFORM_IDENTITY=local`), Sample firm and figures. Walk script in the reviewer's scratchpad (headless Playwright, a person's clicks and keys only; data checked in the database).

## Journeys
1. **Main (Billing person):** Money › Invoices → menu "To move" → three lines (CAD 960.50, CAD 300.00 from a cheque, USD 200.00), totals per currency → "All in CAD" → keep today's date → "I moved these" → cheque question → "Move anyway" → "Recorded: CAD 1,260.50, trust → operating, bank transfer 4 Dec 2026 (2 lines)." Held: 1 batch in the database, lines left the list.
2. **Alternate (two currencies):** check T3: one batch per currency, the page names both. Held.
3. **Empty:** check T8: the concept's empty words, no "I moved these". Held.
4. **Error, bad input:** nothing ticked → "Tick at least one line you moved.", focus on the first tick; no date or a future date → words, nothing saved (T3). Held.
5. **Error, another session moved the line:** T5 (refusal in the database's words), T14 (part moved: "changed in another session … Nothing was saved."). Held.
6. **Wrong role by URL:** Case Officer → "You don't have access to this page.", route 403, no menu item (T1). Held.
7. **Recovery:** double click "I moved these" → one question, then one batch; Undo with no reason refused, with a reason (long, Japanese text) lines back; reload → "Recorded" rows gone (gap G9: Undo of a past batch is not offered, PR question 1).
8. **Across the boundary:** j_58 W4: Pay from trust (API) → the page records the move → Undo → record again; client's trust balance unchanged. 25/25.

## What held / findings
All the above held. Findings (detail in `review-fo7s3b-p2-fresh.md`): Nit 1, the cheque question names an amount but the lines carry no client, so with several lines the person cannot tell which one it means (screenshot 1440-ask); Nit 2, the 25-day and back-to-trust words have no test line; Pre-existing 1, the server's acknowledgement covers clients it never asked about (`to-move.ts:160-175`). No Blocker or Major.

## Automated replay
`check_fo7s3b_tomove_browser.ts`: 32/32 (axe 0 serious on the page and Undo panel; 375/1024/1440 px; keyboard; no page error). My walk: axe 0 (WCAG 2.2 A/AA), no sideways scroll at 400, 640 (200 % zoom), 1024, 1440. One run each (the builder ran the check repeatedly at 30/30 and 32/32).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1, 1 batch; j_58 W4 |
| Next step obvious | 1 | One primary "I moved these"; question offers "Move anyway" / "Change the ticks" |
| Plain words | ½ | Lines lack "— INV-0002, Client B" (PR Q2); refusals show cents and a table name (pre-existing, Q4) |
| Feedback and state | 1 | Recorded / Undone rows, ticked count, focus to refusal or question |
| Correct data | 1 | Exactly one batch per click and per currency; undo returns lines; balance unchanged (j_58) |
| Error recovery | 1 | Re-read before the question; failed re-read keeps the list; "already undone" marked Undone |
| Accessibility and screen sizes | 1 | axe 0; keyboard; 400-1440 px and 200 % |
| Speed | 1 | List in 423 ms, one read per view |
| Visual quality | 1 | Team components; screenshots 1440, 1024, 200 % |
| Trust and sources | ½ | No AI; "Unconfirmed: no counsel" shown; a line's origin only by link, not named |

**9/10, no 0: pass.** Raise the two halves: names on the list read (PR question 2), and the route wording its refusals in money terms (PR question 4).

## Could not test
A real screen reader; an intended user's unaided walk (D17, D20: the founder's); past batches (gap G9); a line over 25 days old and a credit note's back-to-trust line on real data.
