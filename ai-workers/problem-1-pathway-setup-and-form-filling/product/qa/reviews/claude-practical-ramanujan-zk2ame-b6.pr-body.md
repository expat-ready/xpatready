Title: records: shape S3 batch 6

**Records only (BACKLOG.md, focus-list.md, this body).** Shaping session S3, compressed plan v2 (P-991, P-992), batch 6, the last: CR-559 AG18-CASE, split into **AG18-CASE** (open cases) and **AG18-NOTES** (notes as history), plus the two in-place edits of batch 2 rows (now on main from #6276) that batch 4 recorded. Live AI off; US$0. No gate file, app code, RULES.md or DECISIONS.md touched.

## What
| Row | Register | Area | Size | Focus (R1 item) | Waits on |
|---|---|---|---|---|---|
| AG18-CASE | CR-559 (AG-18-23, -24, -95, -102) | runtime | M | R1.35 | AG7-IMPORTCASE, AG18-CLOSEDa; **Q1** |
| AG18-NOTES | CR-559 (AG-18-29) | runtime | S | R1.35 | AG18-CASE |
| AG7-IMPORTCASE (edited) | CR-496 | runtime | M (unchanged) | R1.35 | nothing |
| AG1-LEAVER (edited) | CR-464 | runtime | L (unchanged) | R1.75 | IJ-2, AG1-LICENCE; now also calls AG11-DEACT |

**The edits:** AG7-IMPORTCASE no longer builds the Not started state, its send check, key dates or Start, because S4's AG18-QUIET, AG18-DATES and AG18-START (#6269) own them; it keeps release binding, imported values as proposals and Verify imported values (AG-7-63 rules 1, 2, 3, 8; AG-7-117). AG1-LEAVER's "automation tasks meant for them are created unassigned (AG-1-47)" is now built once by AG11-DEACT for every module.

## Done when; stop after 3 tries
* `bash tools/check-docs.sh` exits 0 ("docs OK") on this branch (main 67ab33fa plus this commit).
* `tools/focus-check.py` passes "/next runtime AG18-CASE (R1.35)" and "Build R1.35 row AG18-NOTES" (exit 0).

Duplicate check: searched BACKLOG*.md (S4's AG-18 section, #6269), `qa/BUGS.md` and main's code at 67ab33fa: no `CASE` or note import target (the person target is the only one); no `createImportedCase` or old-number column; notes are created only by staff. S4's AG18-CLOSEDa/b, -DATES, -DUP, -QUIET and -MONEY say they wait on AG18-CASE: its target file is where they add their branches.

## Founder steps
None in batch 6.

## Questions for the tech lead
1. **Firm-service matters at import (AG-18-100).** A matter mapped to a firm service should become a firm-service case, but main has no firm-service case kind (AG-7-111; `grep -rn "FIRM_SERVICE\|firmService" api/src prisma`: none). Recommendation: AG18-CASE imports only pack-program matters now; a service-mapped group shows "No program or service: not imported as a case" (rule 7's own fallback, clients kept), and AG-18-100 becomes a row that waits on AG-7-111's case kind. The alternative is to shape AG-7-111 now, which is outside this scope.
2. **CR-559 split into two rows** (AG18-CASE M, AG18-NOTES S), as CR-502 was in batch 3, so each is one small PR. Recommendation: accept; the register's single M covered the case target only.

## Notes
* With this batch, all 40 rows of my scope (moscow.csv Should rows 1-40 of "Additional requirements", CR-462 to CR-559) are shaped in batches 1-6, except the rows already Ready as Must (CR-452..458, CS-98r, AG17-1..12, CP9; batch 1's note) and the Could CR-524 (batch 4's note). No founder-step rows.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqjVa5rurwZKLsftnR
