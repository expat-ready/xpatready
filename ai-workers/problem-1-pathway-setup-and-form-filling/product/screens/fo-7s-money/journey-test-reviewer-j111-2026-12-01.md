# Journey test (reviewer): J-111, R1.111 (client statement and period exports for the accountant), 1 Dec 2026

Head `9d9351a9079b82f7d75efc39134ace3d499c169c`, PR #4575. Copy j111r on :4614 (own database), never :4400. The walk was scripted (j_111.ts)
and run twice on one copy (18/18 each time, about 10 s), plus three mutation runs (see review-j111.md). I read the screenshots w1-w4 at 1440 px.

## Journeys
1. **Main.** Persona: the Billing person.
   * Open the client's Money view, then Send statement.
   * Read each currency block's running balance, then Send. The panel says "Statement sent to <client>".
   * Money › Exports: today, all files, Start export, then Ready.
   * Download Invoices, Payments, Refunds and Trust ledger. The sums match the statement for the day.
2. **Next step.** Money › Invoices for the same day lists the client's 3 invoices. Getting paid, the concept's real next step, is not built.
3. Not walked in this journey (covered by FO-7s5's own check): wrong dates and no file chosen on Exports, a wrong role, two tabs.

## What held
* The statement panel shows each currency apart: CAD 1,000 → 1,500 → 1,200, USD 400, trust CAD 200. Opening and closing are in words.
* Exports shows Ready, 7 files and their row counts, "No records in this period" for empty files, and "days are cut in UTC".
* The data underneath: CSV sums equal the statement for the day, and there is one `money_export.created` audit line.
* Axe finds 0 serious findings on the statement panel and on Exports. No page errors.

## Findings
None beyond review-j111.md's two Nits (j_111.ts:156 softened wait; j_111.ts:138 midnight UTC edge).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W1-W3 pass, twice |
| Next step obvious | ½ | W4 ends at Invoices; Getting paid not built |
| Plain words | 1 | "Your files are ready to download.", "No records in this period" |
| Feedback and state | 1 | Ready badge; "Statement sent to <client>" |
| Correct data | 1 | Sums equal the statement; mutations caught |
| Error recovery | ½ | Not walked here (qa's W4 dropped; covered by FO-7s5's check) |
| Accessibility and screen sizes | ½ | Axe 0 serious; only 1440 px in this journey |
| Speed | 1 | Whole walk about 10 s; export Ready within seconds |
| Visual quality | 1 | Screenshots w1, w3: team look, clear tables |
| Trust and sources | 1 | Sample marked (expiry, wording); UTC stated |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

To raise it: move W4 to Getting paid when it exists; add 400 and 1024 px states to the journey.
Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).
