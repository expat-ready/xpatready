<!-- qa after-merge wave 1 (branch claude/qa-after-merge-20261211-w1, PR #6456): steps for Lead 1, since a lane's PATCH / ready / label is refused by hook P-911. -->

1. Set PR #6456's body to the verdict table in `qa/reports/2026-12-11-after-merge-wave1.md` (the same lines are posted as a PR comment).
2. Mark #6456 ready for review and label it `review: approved` (records + qa check only: qa/CAPABILITIES.md, qa/clauses.tsv (3 lines, so `clauses.py check` stays 0 problems), the report, and the QA-1075 steps added to `tests/qa/check_qa_6409_ij1_after_merge.ts`).
