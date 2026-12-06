Question for the tech lead (QA-N6):
1. The three by-design `missing` lines in tests/pf28-allow-list.json (system staff resend-invite and cancel-invite, erasure cancel: {} is a valid body). They follow your end-sessions/reactivate ruling on #3487. Accept?
2. QA-881: Money uses the firm's day on Invoices (Lead 7) and the UTC day on Exports and the statement (FO-7s5). Which one should a date mean?
3. Integrations' Business numbers line names no adapter (Jobs does: "pg-boss (in our database)"). Is that intended? j_119 now allows that one line only.
4. Batch 1 stays red until QA-882, QA-883 and QA-884 (runtime) are fixed. After merge, please dispatch walks on main with `j_10 j_111 j_119` (a cloud lane cannot).
Label: `review: approved` (records and qa walks; it touches tests/pf28-allow-list.json, which you may want to rule on first).
