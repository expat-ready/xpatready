# PR comment lines for branch claude/runtime-pf4br-refresh (PF-4br part 1, stacked on #4895), for the Lead (Lead 18) to post

This cloud lane cannot comment on the PR (GraphQL 403; gh api not used). Post each line as its own comment, in this order, if not already posted:

1. `Reviewer: Changes 4c8cf3ce04c40a41adfaacd3f5d5cc7456d78839` (round 1: reviewer Changes, breaker Changes; all fixed)
2. `Reviewer: Block dd57f4b2d149c007e417ea45257940278db081c1` (round 2: I4, `/session/end` needed Cognito; fixed, with nits 5-7)
3. `Reviewer: Approve 7da0b446bedffd15a74c33064df0ce086bbc5b02` (round 3, diff-only, as the Lead allowed; 0 Important, 1 Nit left for part 2)
4. `Hand-over: state: PF-4br part 1 approved at round 3 on 7da0b446bedffd15a74c33064df0ce086bbc5b02 (head 15325f4b5a+ adds records only). Stacked on #4895 (Depends-On). Next step: #4895 merges, then this merges on green checks. The founder's Cognito staging walk on 7 Dec 12:00-14:00 IST checks that a refreshed token keeps auth_time (PR body Question 1). Part 2 (web, CDK RefreshTokenValidity, Nit 8) is a later PR.`

## 5 Dec, for Lead 24 (diff-only round after the merges; the P-911 hook refuses a lane posting gate lines)

- (Lead's own line first, if the Lead allows it: `Lead allows round 4: merges of main and #4895's head plus records, diff-only`)
- `Reviewer: Approve 1bc74c83a6fec2cafc7b2d3c3d0735856beadef2`. The reviewer approved ca79ff6968b0fc5166fd2ee7c490e89bcd3c3637, which is the clean merges plus records, with 0 Important and 0 Nit (screens/PF-4br-1/review.md, round 4). 1bc74c83a6fec2cafc7b2d3c3d0735856beadef2 adds only that section, and the commit that adds this list is records-only too (REVIEW.md §6).
- After #4895 merges, the lane merges main once more and runs a round-5 diff-only review, then adds its line here.

## 5 Dec, round 5 (diff-only, after #4895 merged), for Lead 26

- `Reviewer: Approve <the branch head: the commit that adds this entry>`. The reviewer approved aa452e746d3c2e9852856bfcc62d7722975d8938 (merge of main after #4895, no conflicts) with 0 Important and 0 Nit; screens/PF-4br-1/review.md has the round 5 section. The commit that adds this entry is records-only (review.md, the pr-body and this file) and is the final head. Its full SHA is in the lane's PR comment.
- `Lead allows round 5:` (if review-rounds needs it): a diff-only round on the merge of main after the stacked base #4895 merged.

## 5 Dec, after queue draft #5131 failed check_forms_qa53, for Lead 26

- `Lead allows round 6:` the PR's two new @StaffSignIn doors added to check_forms_qa53's reviewed DOORS list (dd27a004c1, tests only) plus a clean merge of main (c5d39597e3) and records; the lane's 2 rounds for this brief are used (P-916), so it did not start a reviewer.
- `Reviewer: Approve <the branch head: the records commit after dd27a004c1>`, once the Lead has read the diff, or a reviewer round if the Lead wants one. Full SHA in the lane's PR comment.

## 5 Dec, round 6 (diff-only, Lead 26 allowed), for Lead 26

- `Reviewer: Approve <the branch head: the commit that adds this entry>`. The reviewer approved cdae1a2d2eacd549a597774651417cf6c372851f with 0 Important and 0 Nit (screens/PF-4br-1/review.md, round 6). Since round 5 the only code change is check_forms_qa53.ts (+4/-2): the security reviewer's DOORS list names `POST /api/platform/session/refresh` and `/end`, each 401 REFRESH_HEADER_MISSING with a reason line. The commit that adds this entry is records-only (review.md, the pr-body and this file). Its full SHA is in the lane's PR comment.
