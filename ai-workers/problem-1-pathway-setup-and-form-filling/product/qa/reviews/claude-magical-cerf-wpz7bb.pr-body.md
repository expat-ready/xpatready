## What
qa capability R1.1, clause 2 only (records only). I re-read "database, files and logs in Canada, read from the cloud account" from PF-8e's committed reads (#4889, `product/reports/aws-evidence/2026-12-04/`). No AWS call, live AI off, US$0. Tested on main d5cccb8e7.

## Result
* `sha256sum -c SHA256SUMS`: **4/4 OK** (15-r11-read.sh, 16-p23.sh, 15-r11-read.out, 16-p23.out). The full sha256 lines are in qa's R1.1 note and the report.
* Every region is in Canada. Database, ECS, 5 buckets, the log group, secrets and Cognito are in ca-central-1. In ca-west-1 there is the backup copy vault, plus CDKToolkit and its asset bucket. No other enabled region holds a stack, database or cluster.
* **Clause 2 confirmed** in `qa/clauses.tsv` (R1.1 is now 1/3). **R1.1 stays Partial with no verdict (P-606).** Parts missing: the smoke's signed-in step (PF-8cs) and a production deploy.
* Report: `qa/reports/2026-12-06-capability-R1.1-clause-c.md`. `clauses.py check`: 0 problems.

## Question for the tech lead
1. Lead 15's words "ca-west-1 holds only the backup copy vault" are not exact. ca-west-1 also holds CDKToolkit and its CDK asset bucket. Both are in Canada, so the clause holds, but I recorded the exact wording.
2. QA-877 is used twice. The R1.22 row on #5275's branch should become **QA-879** (the highest number on main is QA-878). qa does not push to another session's branch, so that branch's owner renumbers it, unless you tell me to.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPTHHvdzVPQvsPETcv
