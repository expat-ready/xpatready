# PR #5575 (FO-3s6-FOCUS, QA-907) — lines staged for the Lead (a lane never labels, marks ready or merges)

* The order asked for a PR that is not a draft. The lane hook refused it, quoted: "Rule P-911 (lane REST): a lane opens a pull request as a draft only (`-F draft=true`)." So the PR is a draft; marking it ready is the Lead's step below.
* The reviewer's `Reviewer: Approve <full head SHA>` line is posted as a PR comment on the final head (a comment moves no head), with the hand-over comment.
* For the Lead, once that line is posted: `gh pr ready 5575`, then the label `review: approved` (the full check runs once at ready).
