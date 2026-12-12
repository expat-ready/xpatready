<!-- qa capability R1.5 (branch claude/blissful-volta-d3h8ci): steps for the current Lead (Lead 4), because hook P-911 refuses a lane's ready and label calls. -->

1. Mark the PR ready for review and label it `review: approved`. It holds records and one qa check only: `qa/CAPABILITIES.md` (row R1.5), `qa/clauses.tsv` (R1.5 c3 set to confirmed; `clauses.py check` reports 0 problems), `qa/BUGS.md` (QA-1059 narrowed, QA-1078 new), the report `qa/reports/2026-12-12-capability-R1.5.md`, and `studio/tests/qa/check_qa1078_staging_passkey_session.sh`.
2. Done: Lead 4 answered the four questions on #6509; the report records them under "From the Lead".
3. Resolve Copilot's thread (review comment 4896351859, default lookup). Commit 68b3d42daa fixed it, and the thread holds qa's reply. Hook P-911 refuses a lane's resolve call (`pulls/6509/ccr/comments/4896351859/resolve` "is not one of the two allowed paths").

Review (P-964): round 1, a fresh Opus reviewer on f18c1735f7: Changes (blocking: QA-1078's row lacked its Lane and Status cells, so parse_bugs dropped it). Fixed in d0c4b555a2, with the nits (QA-1059's lane cell, the check's empty run list and step 4).
Round 2, a fresh Opus reviewer on d0c4b555a2: Approve; `<branch>.approve` staged in the next commit. Its nits (none blocking), carried to qa's next records change: "30.09 s" should read about 30 s (30.08 and 30.17 s); the "NOT verified" quote belongs to cognito-passkey.ts:37, not refresh.ts:173; QA-1059's narrowing note sits in the Status cell; a bad run id prints gh's 404 before the check's own exit-2 line.
