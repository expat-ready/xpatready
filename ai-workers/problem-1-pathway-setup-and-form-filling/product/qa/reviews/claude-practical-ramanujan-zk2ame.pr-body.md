Title: records: shape S3 batch 1

**Records only (BACKLOG.md, focus-list.md, this body).** Shaping session S3 of compressed plan v2 (P-991, P-992; `design/compressed-plan.md` §2-§3). Scope: moscow.csv's Should rows in "Additional requirements", first half (rows 1-40 in CSV order, CR-462 to CR-559). Live AI off; cost US$0. No gate file, app code, RULES.md or DECISIONS.md touched.

## What
A new BACKLOG section "Compressed plan v2, Should rows shaped by S3", batch 1, 8 rows Ready:

| Row | Register | Area | Size | Focus (R1 item) | Waits on |
|---|---|---|---|---|---|
| AG17-PLAN | CR-538 | runtime | M | R1.20 | CS-98b, CS-98d, CS-98s2 |
| AG17-LINK | CR-539 | screens | S | R1.98 | CS-98e, CS-98s2 |
| AG17-QNR | CR-541 | runtime | M | R1.98 | AG17-1 (schema baton), CS-98b, CS-98s3a |
| AG17-PACK | CR-542 | runtime | S | R1.98 | nothing (startable now) |
| AG17-RETAINER | CR-543 | runtime | M | R1.53 | AG17-1, AG17-QNR (baton), CS-98b, CS-98s3b |
| AG17-OFFER | CR-544 | runtime | M | R1.54 | CS-98b, AG17-12 (buttons) |
| AG1-RECOVER | CR-462 | runtime | M | R1.5 | PF-4bs3b, **the Lead's dup answer (Q2)** |
| AG1-LICENCE | CR-463 | forms | M | R1.92 | IJ-2 |

Each row has its duplicate check, touch list, waits-on, the R1 item it sits under (one new line in `focus-list.md`, section "Compressed plan Should: S3"), a size, a testable Done when ending "Stop after 3 tries" (LR-121), its area, and its decision IDs quoted (P-954, P-963, P-567, P-170, P-541, plus the section's P-967, P-971, P-991, P-992).

Order: the LMIA chain rows first, as briefed. In my 40 rows the LMIA rows are the six AG-17 extras (CR-538 to CR-544); CS-98r, AG17-1..12, CP9-x are already Ready (Must, rows 1542-1569), and **no row of the form-edit chain (AG7109-E1 → AD) is in my scope**: all six are already Ready Must rows (CR-452 to CR-458), so there was nothing of that chain to shape.

## Done when; stop after 3 tries
* `bash tools/check-docs.sh` exits 0 ("docs OK") on this branch.
* `tools/focus-check.py` passes briefs naming each row (tried: "/next runtime AG17-PLAN (R1.20)", "/next runtime AG17-PACK", "Build R1.98 row AG17-QNR", "/next forms AG1-LICENCE for R1.92": exit 0 each).
* Every row in this batch is in BACKLOG Ready or a question below.

Duplicate check: searched BACKLOG*.md, `qa/BUGS.md`, `design/completion-register.csv`, `design/requirements-triage-2026-12-08/triage.csv`, open PRs titled "shape" (none from S1-S6 yet, 10 Dec), and `main`'s code at c9d33d85c (each row's grep is in its row): **found DD-7a** for AG1-RECOVER (Q2); **partial IJ-2** for AG1-LICENCE (dependency, not a copy); the plan limit for AG17-PLAN is on main (the row adds only what is missing); AG-17-84's contacts part is met by the data model (AG17-LINK adds the proof only); none for the rest.

## Founder steps
None in batch 1 (no row here needs a founder action).

## Questions for the tech lead
1. **Must or Should for the six AG-17 extras.** The brief says "LMIA is MUST (P-992)"; moscow.csv marks CR-538..CR-544 Should, and P-992 (2) names "22 rows" (the CS-98 core, AG17-1..12, AG17-C/-EVm, CP9-x), which do not include these six cut-list Keep rows. Recommendation: keep them Should as the CSV says (the plan's Must date stays honest), but queue them first in their lanes because they extend the Must chain; AG17-PACK can start now.
2. **AG1-RECOVER vs DD-7a** (P-526, found). DD-7a "staff forgot-password (check PF-4bs first)" is an unshaped register follow-up (TRK-8D-40, BACKLOG line 1517). Recommendation: AG1-RECOVER stays (it is shaped, and covers the lost-phone reset too); DD-7a is marked "closed into AG1-RECOVER" on TRK-8D-40. AG1-RECOVER does not start until you answer.
3. **AG17-OFFER's template home.** There is no firm document-template module on main (R1.45/R1.46 are email wording). Recommendation: a `JOB_OFFER` kind on the retainer templates (`FoRetainerKind`), reusing their upload, placeholder check and docx worker: one enum value and one migration, no new module. The alternative (a new AG-12 document-template module) is about L.

## Notes
* Focus-check's row pattern (`[A-Z]{1,4}-…`) does not read ids such as `AG17-PLAN` or `AG1-RECOVER` (letters then digits before the dash), the same as Lead 94's `AG17-1` line; briefs pass on the R1 item they name, so each row names its R1 item. Not changed here (a tool).
* Sizes re-set at shaping: AG17-PLAN S → M (the emergency pause is the larger part), AG17-RETAINER S → M (the link needs a table).
* Batches 2-5 follow (32 rows), one PR each.
