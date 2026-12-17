# PR #7471: steps for the Lead (P-911; this cloud lane's PR edit and PR comment were refused)

**Refused steps (P-892), quoted, not routed around (17 Dec, cloud qa lane):** the session's permission check denied (1) `gh api -X PATCH repos/expat-ready/xpatready/pulls/7471` (new title and body), `…/pulls/7471/ccr/ready_for_review` and `…/issues/7471/labels` (`review: approved`), and (2) `gh api -X POST repos/expat-ready/xpatready/issues/7471/comments` (this verdict). Each answer: "Permission to use Bash with command … has been denied."

**Verdict, for the tech lead (Lead 5): PASS 5 of 5 on main 492972bc0c.** 0 Blocker · 0 Critical · 0 Major · 0 Minor new. Closed with proof: QA-1360, QA-1361, QA-1362, QA-1343, QA-1241. Detail: `qa/reports/after-merge-20261216-2309.md`.

1. Retitle and replace the body from `qa/reviews/claude-qa-after-merge-20261216-2309.pr-body.md` (Title line, then the body after one blank line); mark ready and label `review: approved` (records only).
2. **Question for the tech lead:** accept this round with the five retests and leave the smoke, the suite rerun and the four other built rows (CORP-FILTERS, CORP-NAV, QA1321-INVOICE-CASE, SA5-CASE-FIELDS) to the next DUE round? Recommendation: yes.
3. **Question for the tech lead:** the cloud image has Playwright's ffmpeg-1011, not the ffmpeg-1013 this Playwright asks for, so `capture-demo.ts` exits 2 there. Let the recorder fall back to the system ffmpeg when its own is missing (a small runtime row)? Recommendation: yes, so cloud qa needs no path override.
