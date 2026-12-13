<!-- ADOPT-04 (branch claude/youthful-faraday-ramgvn, PR #6866): steps for the Lead or the Founder desk. A lane's ready, label and PATCH are refused by hook P-911, so they are staged here. -->

1. The reviewer approved the code at 921227048693ca8713695080b8d93c54cbf63f06 (round 3, confirm-only, allowed by the Lead's line on #6866). Every later commit is records only: the reviewer's round-3 notes and this file. Check that `git diff 921227048693ca8713695080b8d93c54cbf63f06..<PR head> --stat` shows only `product/screens/ADOPT-04/review.md` and `product/qa/reviews/claude-youthful-faraday-ramgvn.pr-comments.md`. Then post, with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Then: ready, label `review: approved`.
3. PR body: add the lane's counts from the comments "Counts on c5f66741" (issuecomment-7677232753) and "Counts on 92122704" (issuecomment-7677550534). Add "R2-1: accepted by the tech lead, follow-up ADOPT-04b (#6907)". Add "Question for the tech lead: split `SignInCard` out of `platform/frame.tsx` so /sign-in/callback is public again (follow-up)".
