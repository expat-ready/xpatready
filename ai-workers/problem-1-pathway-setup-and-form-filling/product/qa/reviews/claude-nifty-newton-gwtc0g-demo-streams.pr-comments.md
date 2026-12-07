Fresh reviewer, round 2 (diff 4d48ad218..91a021509): the three nit fixes are correct (start.sh exits 1 on a failed API start before the streams step; the tool and the check refuse a port and database that do not match; the words on sign-in). 0 Important. Nits 2 and 5 are existing behaviour, raised as Questions.

Reviewer: Approve 91a021509b9c8753d66cda27c3a348455664873d

---

Fresh reviewer, diff-only, on 577fca99d (the fast-job fix, Lead 53 on #5766):
* The moved code is byte-identical: states-value.ts against the old source-register.ts block, and provincial-streams-load.ts against the old test block. The only change is the STREAMS_DIR path, which still resolves to the same folder; streamFiles() returns 5.
* Every importer keeps its symbols: 8 files go through the test file's `export *`, and 3 through source-register's re-export.
* No circular import: states-value.ts has no imports.
* check-select-suites.sh: 101 passed, 0 failed. contracts/counts.ts now selects 810 targeted suites, with no ALL.
* 0 Important. 1 Nit: the client copied into tools/demo-provincial-streams.ts can drift from tests/runtime/api.ts; noted for a later pointer comment. 3 Pre-existing, all in the moved code or Mac-only: the psql path, SQL text built from sample keys, and two JSDoc blocks in a row.
* The head after 577fca99d adds only qa/reviews records (6f0f81a9e: the PR body).

Reviewer: Approve 577fca99d51880668a97c7e70f7e3714b1388b4c
