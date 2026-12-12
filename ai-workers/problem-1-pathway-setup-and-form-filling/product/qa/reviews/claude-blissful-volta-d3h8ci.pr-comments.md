<!-- qa capability R1.5 (branch claude/blissful-volta-d3h8ci): steps for the current Lead (Lead 4), because hook P-911 refuses a lane's ready and label calls. -->

1. Mark the PR ready for review and label it `review: approved`. It holds records and one qa check only: `qa/CAPABILITIES.md` (row R1.5), `qa/clauses.tsv` (R1.5 c3 set to confirmed; `clauses.py check` reports 0 problems), `qa/BUGS.md` (QA-1059 narrowed, QA-1078 new), the report `qa/reports/2026-12-12-capability-R1.5.md`, and `studio/tests/qa/check_qa1078_staging_passkey_session.sh`.
2. Answer the four questions in the report's "Questions for the Lead": c4 on staging, QA-1078's screenshots, the staging walk's colour, and QA-1075's reopen rule.
3. Resolve Copilot's thread (review comment 4896351859, default lookup). Commit 68b3d42daa fixed it, and the thread holds qa's reply. Hook P-911 refuses a lane's resolve call (`pulls/6509/ccr/comments/4896351859/resolve` "is not one of the two allowed paths").
