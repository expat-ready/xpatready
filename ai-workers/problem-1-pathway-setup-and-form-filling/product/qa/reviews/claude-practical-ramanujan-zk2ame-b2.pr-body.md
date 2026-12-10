Title: records: shape S3 batch 2

**Records only (BACKLOG.md, focus-list.md, this body).** Shaping session S3, compressed plan v2 (P-991, P-992), batch 2 of 5: moscow.csv Should rows 3-10 of my scope (CR-464 to CR-496). Batch 1 is #6268 (section intro and conventions; this batch's rows sit under it, so if #6268 merges first this PR may need `origin/main` merged in at the end of BACKLOG.md and focus-list.md, P-270). Live AI off; US$0. No gate file, app code, RULES.md or DECISIONS.md touched.

## What
| Row | Register | Area | Size | Focus (R1 item) | Waits on |
|---|---|---|---|---|---|
| AG1-LEAVER | CR-464 | runtime | L | R1.75 | IJ-2, AG1-LICENCE |
| AG3-PROSPECTQ | CR-472 | screens | M | R1.106 | nothing |
| AG4-PUBLIC | CR-473 | runtime | S | R1.37 | nothing |
| AG6-ADDCOST | CR-483 | runtime | M | R1.56 | AG17-8 |
| AG7-DECFIX | CR-489 | runtime | S | R1.77 | nothing |
| AG7-EMPQ | CR-494 | runtime | M | R1.98 | AG17-QNR (#6268), CS-98b; **Q1** |
| AG7-FORMONLY | CR-495 | forms | M | R1.80 | AG7109-E1, -E4, -AD |
| AG7-IMPORTCASE | CR-496 | runtime | M | R1.35 | nothing |

Each row: duplicate check with its grep, touch list, waits-on, R1 item (one focus-list line), size, a testable Done when ending "Stop after 3 tries" (LR-121), area, decision IDs quoted.

## Done when; stop after 3 tries
* `bash tools/check-docs.sh` exits 0 ("docs OK") on this branch.
* `tools/focus-check.py` passes briefs naming the rows (tried "/next runtime AG7-DECFIX (R1.77)", "/next forms AG7-FORMONLY": exit 0).

Duplicate check: searched BACKLOG*.md, `qa/BUGS.md`, the completion register, the 8 Dec triage, `design/ag7109-build-rows-2026-12-09.md`, open PRs ("shape": only #6268) and `main`'s code at c9d33d85c. Found and resolved in the rows (no copy built twice): **partial** PF-29e (tasks handover on main) and FO-3a1d for AG1-LEAVER; **partial** QA-756/FO-3pa for AG4-PUBLIC (the row is proof plus the missing parts); **partial** AG17-8 for AG6-ADDCOST (built on its port, no second store); **partial** the new-row correction in `case-close.ts` for AG7-DECFIX; AG7-EMPQ uses AG17-QNR's store (depends, no overlap); AG7-FORMONLY replays AG7109's edits (depends, no overlap); AG7-IMPORTCASE is the case-side half and AG18-CASE (batch 5) the import target.

## Founder steps
None in batch 2.

## Questions for the tech lead
1. **AG7-EMPQ and P-963 (1).** P-963 (1): "The employer portal in Release 1 is read-only ... staff complete items on the employer's behalf". AG-7-122 sends the employer a no-login questionnaire link (the same kind of link a person gets, C6.16), which is not the portal. Recommendation: build the link as shaped (staff can still fill on behalf); if you read P-963 as "no employer input at all", AG7-EMPQ shrinks to the employer row with "Fill on behalf" only (S).
2. **AG7-DECFIX changes today's behaviour**: a second plain "Record decision" on a decided filing now answers 409 "Use Correct decision" (so every correction has a reason). Recommendation: accept (AG-7-58 asks for the reason); qa's R1.77 walk is re-run after it merges.

## Notes
* Sizes re-set at shaping: AG1-LEAVER M → L (leads, cases, bookings and types in one transaction), AG6-ADDCOST S → M, AG7-EMPQ S → M, AG7-FORMONLY S → M (each: the reason is in its row).
