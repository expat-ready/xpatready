Title: records: shape S3 batch 5

**Records only (BACKLOG.md, focus-list.md, this body).** Shaping session S3, compressed plan v2 (P-991, P-992), batch 5: moscow.csv Should rows 26-33 of my scope (CR-532, CR-548 to CR-557). CR-559 AG18-CASE, the last row, is batch 6 with the batch 2 edits batch 4 recorded. Batch 1 is #6268 (section intro and conventions), batch 2 #6276; batches 3 and 4 are on their branches (`-b3`, `-b4`), waiting for the PR opener, whose runs were queued at the time of this push. All batches append at the end of BACKLOG.md and focus-list.md, so a later merge may need `origin/main` merged in (P-270). Live AI off; US$0. No gate file, app code, RULES.md or DECISIONS.md touched.

## What
| Row | Register | Area | Size | Focus (R1 item) | Waits on |
|---|---|---|---|---|---|
| AG13-DATEDTASK | CR-532 | runtime | M | R1.75, R1.74 | AG11-MINDER |
| AG15-VIS | CR-548 | runtime | M | R1.62 | CP9-2b |
| AG15-WORK | CR-549 | runtime | S | R1.63, R1.101 | AG7-QUESTBACK |
| AG15-BEHALF | CR-552 | runtime | S | R1.54, R1.63 | AG15-WORK |
| AG15-EMAIL | CR-554 | runtime | M | R1.62 | nothing |
| AG15-FILINGS | CR-555 | runtime + screens | S | R1.62 | AG15-VIS |
| AG16-NUMBERING | CR-556 | runtime + screens | S | R1.56 | nothing; **Q1** |
| AG16-VIEW | CR-557 | screens | S | R1.20, R1.98 | PF-6vt, AG17-PLAN |

Each row: duplicate check with its grep, touch list, waits-on, R1 items (one focus-list line), size, a testable Done when ending "Stop after 3 tries" (LR-121), area, decision IDs quoted.

## Done when; stop after 3 tries
* `bash tools/check-docs.sh` exits 0 ("docs OK") on this branch (main 67ab33fa plus this commit).
* `tools/focus-check.py` passes "/next runtime AG15-VIS (R1.62)", "Build R1.56 row AG16-NUMBERING", "/next runtime AG13-DATEDTASK for R1.75" (exit 0); the control "Build R1.999 row X" exits 1.

Duplicate check: searched BACKLOG*.md, `qa/BUGS.md`, the completion register and main's code at 67ab33fa. Found and resolved in the rows: **partial** CP9-1/CP9-2b/CP9-5 for AG15-VIS (it adds three switches on CP9-1's table, no second table); **partial** AG7-QUESTBACK (batch 3) for AG15-WORK (it extends that Still needed read with payments, message asks, age and the client words; no `ClientWorkItem` table); **partial** FO-7s1 for AG16-NUMBERING (numbers are taken at issue; nothing sets the series); **partial** PF-6vt and AG17-PLAN (batch 1) for AG16-VIEW (it adds only the every-plan rule and the read-only banner); AG13-DATEDTASK writes the unused `PlatTask.sourceKey`, and AG11-ESC/AG11-MINDER send alerts, not tasks; none for AG15-BEHALF, AG15-EMAIL, AG15-FILINGS.

## Founder steps
None in batch 5.

## Questions for the tech lead
1. **AG16-NUMBERING leaves out yearly or monthly restart and per-office series** (AG-6-44 rules 4, 6, under Advanced). The moscow size is S, and both rules change `money_take_number` (a money-path migration). Recommendation: keep them out of this row and add one Could row "AG16-NUMBERING-b"; a firm moving over needs the prefix and next number first.
2. **AG15-WORK meets the card's `ClientWorkItem` with a read, not a table.** Every status already lives with its owner (checklist line, document, invoice, signature), so a copy would drift. Recommendation: accept the read; if a later row needs an item of its own (a message ask with a due date), it adds the table then.
3. **AG15-BEHALF's legal point** (a firm-made signature is false and worthless, so "on behalf" is never offered for a signature) is marked **Unconfirmed: no counsel**. The row is safe either way, because it only refuses.

## Notes
* Sizes re-set at shaping: AG13-DATEDTASK S → M (two-way completion and the guard rule), AG15-EMAIL S → M (codes, lock, banner). Each row gives the reason.
* No immigration value is in these rows; email and banner wording is the requirement card's own, held as an editable template.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqjVa5rurwZKLsftnR
