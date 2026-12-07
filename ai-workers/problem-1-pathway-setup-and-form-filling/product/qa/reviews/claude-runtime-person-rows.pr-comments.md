Answers to round 1 (Opus reviewer, Approve 05f672d719ab5f731fddc94163dc1b4b512c40c3), no code change:
* Nit 1 (filing-changes.tsx:31, "the case's lifecycle" names no control): kept. The row asks only to drop "not built here"; naming Withdraw changes what the sentence promises and belongs with the case lifecycle screen's words. Offered as a follow-up to the tech lead.
* Nit 2 (filing-changes.tsx:121, whitespace-nowrap): kept for now. At 400 px the line scrolls inside the table's own box and the page does not scroll sideways (the reviewer's own walk). It keeps "V300000501" from breaking mid-number; a later push would need a new review round. Folds into QA-413 (400 px table) if the Lead wants it.
* Pre-existing 3 (mid-word names at 400 px): QA-413, not this row.
* Pre-existing 4 (Add buttons on a recorded case): question 1 in the PR body (fold into QA-433).

Question for the tech lead: no check covers a person on someone else's application or a co-filed sponsor once the case is recorded (the reviewer's). Recommendation: add both rows to check_ir5_person_rows_browser.cjs in a follow-up if IR-6 touches this table.
