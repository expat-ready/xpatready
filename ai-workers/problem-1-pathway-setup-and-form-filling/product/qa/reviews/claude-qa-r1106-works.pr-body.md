qa: capability R1.106 — Works: j_106 11/11 on main's head 38064eb3a (walks 47824650786), clauses 1-2 confirmed

**qa capability R1.106, Q-106 (Lead 52 via Founder desk 3), cloud qa lane, Opus 5.5 medium.** Live AI off, US$0. Records only, no app code.

Duplicate check: no open PR names R1.106. #5670, the earlier R1.106 records, has merged.

## Verdict
**Works.** Both clauses were confirmed in #5670 (merged). P-339 is now met: walks run [47824650786](https://github.com/expat-ready/xpatready/actions/runs/47824650786), job 146648376995, passed j_106 11/11 on 38064eb3a, which is main's head.

## Changes
* `product/qa/CAPABILITIES.md`: R1.106 moves from Partial to Works, with the run id and job.
* `product/qa/clauses.tsv`: R1.106 lines 1-2 stay confirmed and now cite the new report at 38064eb3a.
* `product/qa/reports/2026-12-07-capability-R1.106-works.md`: new report.

`clauses.py check`: 301 clauses, 110 R1 rows, 0 problems.

## Review
A fresh reviewer read the diff only and checked run 47824650786 and job 146648376995 itself. It found 0 Important and 1 Nit. The Nit: the report says 38064eb3a was main's head "when the run ended". The run as a whole was still going (j_98), so "when job 146648376995 ended" is the exact wording. 38064eb3a was main's head at dispatch and when the j_106 job ended. The report is left as it is so the approved commit stays the head's records. Every commit after bc8a27f4f changes only this body file.

Reviewer: Approve bc8a27f4fa6d24178d349eab5fcb4b9881fe4bf8

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouZ74BezLn1zeJaHxc
