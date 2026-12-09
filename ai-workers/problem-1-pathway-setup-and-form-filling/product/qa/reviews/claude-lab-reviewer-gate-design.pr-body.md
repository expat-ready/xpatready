Title: records: LAB-AUTONOMY — design note: the reviewer gate as a required merge-queue check (challenged once)

Records only (a design note under product/design/). It opens ready and goes to the records queue (P-915). Live AI off, US$0.

* **Why:** today the lane's reviewer gate acts at draft → Ready, not at merge. The queue never reads the reviewer's verdict, and Claude Approvals approves non-gate paths with no review, so anyone who presses Ready skips the review. The founder's P-975 (a) "PRs open ready" can't be done safely until the gate moves to the merge queue. This is plan item 1 of LAB-AUTONOMY (P-980). Lead 80 asked for the note first.
* **Source:** https://docs.mergify.com/configuration/conditions.md ("Qualifying checks by GitHub App"; commit statuses vs check runs), read 9 Dec. The code read is listed in §5 of the note.
* **What the note decides:** (1) which events post the check, and who signs it: the qa PR opener App, qualified `@<slug>/reviewer-gate`; (2) how a merge-from-main head keeps its Approve: `judge_pr()` with #6113's rule; (3) the go-live order: observe 24 h, then require, then open ready.
* **Challenge:** one fresh challenger round. Verdict "Sound with changes", 7 findings, all taken (§6). One finding is stated rather than fixed: a lane can satisfy today's gate alone (claude[bot] approves everything, and the lane stages `.approve`). That predates this note.
* **Question for the tech lead:** choose R (the required check; needs the founder's App permission Checks: write) or S (turn unreviewed ready PRs back into drafts; no founder step, but it does not give "open ready"). Recommended: R.
* **Risk:** none (a note). **Undo:** revert.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
