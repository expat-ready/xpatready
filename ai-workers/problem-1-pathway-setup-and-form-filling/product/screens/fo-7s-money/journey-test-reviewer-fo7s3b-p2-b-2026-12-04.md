# Journey test, reviewer role: FO-7s3b part 2, the To move page (head b4da7690a7), 4 Dec 2026

Isolated copies on :4761 and :4458, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400. The steps were scripted in Playwright (the builder's check and my scratch probe), the way a person uses the page. The database was read underneath.

## Journeys
1. **Main.** A Billing person: Money › To move, tick "Move CAD 960.50 from trust to operating — INV-…, Client B", keep the date, then "I moved these". Expected: one batch, the line gone, "Recorded: CAD 960.50, trust → operating …". **Held** (T3; probe).
2. **Two currencies.** Tick a CAD line and a USD line. Expected: two batches, both named. **Held** (T3: "2 CAD,USD").
3. **Undo.** "Undo this batch…" without a reason, then with one. Expected: refused in words, then the line is back. **Held** (T4, j_58 W4).
4. **Error: moved in another tab.** Expected: the database's refusal, and no second batch. **Held** (T5).
5. **Error: a cheque not yet cleared.** Expected: "… Move anyway?", nothing written until it is answered. **Held** (T6). The heading is wrong in the reversal case (review I3).
6. **Wrong role.** A Case Officer: no menu item, the page says no access, the API answers 403. **Held** (T1).
7. **Empty, and trust off.** The concept's empty words; with trust off, no trust word. **Held** (T8).
8. **Recovery.** A double click on "I moved these" writes one batch (probe). Reload shows the list in 196 ms. A batch recorded before a reload cannot be undone on the page (gap G9, named in the PR).
9. **Evening in Toronto.** At 00:55 UTC (19:55 on 3 Dec in Toronto), keeping the default saved transfer date 2026-12-04. **Failed** (review I1).
10. **Across the screen boundary.** "Open INV-…" and "<client>'s money" links go to the invoice and to the client's Money view. The next step, the monthly check, is not built yet (FO-7m).

## Data underneath
* There is one `money_move_batch` per currency and direction, with lines at the server's open amounts.
* An undo writes one reversing batch, and `open_minor` comes back (T4, j_58).
* The client's trust balance does not change (j_58 W4).

## Break pass
* Double submit: one batch.
* Two tabs: refused in the database's words.
* Wrong role by URL: 403.
* More than 100 lines in "All in CAD": the server would refuse it (review N2).
* A stale question after the list refreshes (review N3).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-4 |
| Next step obvious | 1 | One primary action; "N lines ticked" |
| Plain words | ½ | I3: the heading says a cheque when the case is a shortfall |
| Feedback and state | 1 | Each batch is named; focus moves to the result |
| Correct data | ½ | I1: the wrong default transfer date in a western evening |
| Error recovery | ½ | N3: the stale question; no undo after a reload (G9) |
| Accessibility and screen sizes | 1 | axe 0 serious; keyboard; 375/1024/1440 px and 200 % zoom |
| Speed | ½ | I2: one invoice read per line (6 for 6) |
| Visual quality | 1 | Screenshots at 1440 px and at 1024 px 200 % |
| Trust and sources | 1 | The server's figures and words; "Unconfirmed: no counsel" |
| **Total** | **8 / 10** | Pass, no 0 |

**Fixes that raise the score, most valuable first:** I1 (correct data), I2 (speed), I3 (plain words), N3 (error recovery).

**Could not test:** a real screen reader, or an intended user's unaided walk (D17 and D20 stay with the founder).
