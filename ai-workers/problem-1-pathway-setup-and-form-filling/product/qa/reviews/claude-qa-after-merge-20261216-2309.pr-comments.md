# PR #7471: steps for the Lead (P-911; a lane may only POST a draft PR or a comment)

**Refused steps (P-892), quoted, not routed around (17 Dec, cloud qa lanes):** the night-list session's `gh api -X PATCH …/pulls/7471`, `…/ccr/ready_for_review`, `…/issues/7471/labels` and `-X POST …/issues/7471/comments` were denied ("Permission to use Bash with command … has been denied."). The after-merge session's PATCH is refused by hook P-911 (lane REST).

**Verdict:** PASS. 25 of 25 app merges in 0d4567bdf..33580de4e pass. 0 new bugs. QA-1360, QA-1361, QA-1362 and QA-1241 are closed (retested on 33580de4e and on 492972bc0c). QA-1343 stays Open for 2 of its 16 addresses (signed out `/cases/clients/<unknown>`): the replay sweep still counts them.

1. Retitle the PR and replace its body from `qa/reviews/claude-qa-after-merge-20261216-2309.pr-body.md` (the Title line, then the body after one blank line). Mark it ready and label it `review: approved` (records only).
2. **Question for the tech lead:** merge #7379 (the 0d4567bdf verdicts, and qa-due.sh's baseline), then close #7294 and #7022 as superseded? Recommendation: yes.
3. **Question for the tech lead:** QA-1343: the night-list session closed it; this round re-opened it for 2 addresses. Keep those on QA-1343, for the screens lane? Recommendation: yes.
4. **Question for the tech lead:** let the recorder fall back to the system ffmpeg when Playwright's ffmpeg-1013 is missing (a small runtime row)? Recommendation: yes; both sessions needed a path override.
