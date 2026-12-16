# Review: PR #5670 (R1.106 records) at c813f6e773eba4b40f650c1ed95654dc7960604b

A fresh reviewer read only the diff against origin/main, 7 Dec ~15:5x IST.

**Important:** none.

Checks:
1. Nine files: qa records, one qa probe and its README line. No api/, web/, engine/, prisma/ or workflow file.
2. clauses.tsv: the R1.105 lines match main's byte for byte. R1.106 1-2 are confirmed, citing an existing report at 735c64b6d. `clauses.py check`: 301 clauses, 110 R1 rows, 0 problems.
3. The CAPABILITIES R1.106 row stays Partial, and the report says the same.
4. The probe hard-codes no score value (P-170).
5. No personal names and no secrets.
6. BUGS.md removes only QA-906, which is added to BUGS-CLOSED.md.

Nits (no change; records):
* The probe's "every other FSW line is null" passes even if there are no other lines. Its earlier step requires `fsw.age`, so the grid is there. A count of at least 1 is a later tidy-up.
* The report's first Records section names aa8cca580. The re-walk section at the end names 735c64b6d, and clauses.tsv cites that commit. Both runs are in the report.
* The probe's usage-line path style (cosmetic).

Reviewer: Approve c813f6e773eba4b40f650c1ed95654dc7960604b

Every commit after c813f6e77 adds only this file.
