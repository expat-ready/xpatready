# PR #7294 (qa after-merge 15 Dec, #7229 RESET-CASE-CLIENT): lines for the Lead to post (P-911)

## For the Lead
* The round is finished: PASS, no new bug. Report: `qa/reports/after-merge-20261215-1908.md`.
* A lane may not PATCH, mark ready or label (P-911: refused to this lane on 15 Dec, 19:4x UTC). Please:
  1. retitle #7294 "qa: after-merge 15 Dec — #7229 RESET-CASE-CLIENT pass, no new bug (main 9a6fcb904)", and refresh its body from `qa/reviews/claude-qa-after-merge-20261215-1908.pr-body.md`;
  2. mark #7294 ready, and add the label "review: approved" (records and one qa check only).
* Until it is retitled, the title still says "in progress", so `qa-due.sh` reads the round as BUSY for up to 12 h after the last push. No app merge is left untested meanwhile: #7229 is the only one in range.
* Questions: (1) close the stale after-merge PRs #7238, #7022, #6855 and #6721? (2) add RESET-CASE-CLIENT to BACKLOG.md (#7229's own question).
