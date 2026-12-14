**qa capability retest, Majors C, on main e57e8e959a.** Records only: `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, a report, this body and the Lead's steps file. No app code, tools or workflows.

**Verdict:** the 9 Majors are closed and none was reopened. Open Majors in this batch go from 9 to 0. No new bugs.

* **Closed after retest (Majors):** QA-497, QA-314, QA-885, QA-928, QA-929, QA-930, QA-931, QA-1091, QA-1124.
  * Each check ran twice, first try, on its own isolated copy through `run-suites.sh --only`.
  * Every suite has CI first-try records since its fix, except held (QA-497) and qa206 (QA-314), which no pr-suites run picked after their fixes (c212, QA-931, has first-try records after #6687: reviewer round 1). Those two rest on the local first tries.
  * No retry-only pass of any of these suites appears in a repo comment after its fix.
  * QA-885 is closed on main's keyed walks-stripe run 49121378790 (j_57 27/0).
* **QA-808:** its row moved to `BUGS-CLOSED.md`. It was closed 1 Dec, fixed by #4529.
* **QA-1123:** closed as a duplicate of QA-1110 (P-1012 (1)). QA-1110 stays open.
* **Minors closed:** QA-210, QA-861, QA-862, QA-876, QA-917. Each fix is on main and its check is green twice (QA-917: nightly j_77 77/0).
* **Not-a-defect:** QA-211 (it meets P-120 as written; a preference) and QA-525 (a test gap; the code covers it).
* **Minors named by a main commit:** only qa and records commits name them, no fix commit, so none was closed on that ground.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 0 Minor new.

Report: `product/qa/reports/2026-12-13-capability-retest-majors-c.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov8tnr4fQuF9b3px3f
