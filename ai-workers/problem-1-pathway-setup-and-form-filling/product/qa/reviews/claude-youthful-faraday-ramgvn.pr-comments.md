<!-- ADOPT-04 (branch claude/youthful-faraday-ramgvn, PR #6866): steps for the Lead or the Founder desk. A lane's ready, label and PATCH are refused by hook P-911, so they are staged here. -->

1. The reviewer approved the code at 921227048693ca8713695080b8d93c54cbf63f06 (round 3) again at 1429f4c667532bbec841903d22864322db40c2c0 (round 5: the split check's condition waits, LR-151), and at b21472b4547fde19d146b7555fe45b7fd6793770 (round 4, delta: the one-line CI `types` fix in tests/check_adopt04_chunks.ts:79; typecheck PASS, chunk check exit 0 with the same counts; see product/screens/ADOPT-04/review.md "Round 4"). Every later commit is records only. Check that `git diff 1429f4c667532bbec841903d22864322db40c2c0..<PR head> --stat` shows only `product/screens/ADOPT-04/review.md` and this file. Then post, with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>
Lead read the diff: <the PR's full head SHA>  (reviewer-gate: the PR touches the Lead-read path modules/client-money/routes.tsx)

2. Then: ready, label `review: approved`.
3. PR body: add the lane's counts from the comments "Counts on c5f66741" (issuecomment-7677232753) and "Counts on 92122704" (issuecomment-7677550534). Add "R2-1: accepted by the tech lead, follow-up ADOPT-04b (#6907)". Add "Question for the tech lead: split `SignInCard` out of `platform/frame.tsx` so /sign-in/callback is public again (follow-up)".
