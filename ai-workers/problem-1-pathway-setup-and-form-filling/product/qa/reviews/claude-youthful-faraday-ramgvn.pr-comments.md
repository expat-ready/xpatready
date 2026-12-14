<!-- ADOPT-04 (branch claude/youthful-faraday-ramgvn, PR #6866): steps for the Lead or the Founder desk. A lane's ready, label and PATCH are refused by hook P-911, so they are staged here. -->

1. The reviewer approved the code at 921227048693ca8713695080b8d93c54cbf63f06 (round 3) again at 1429f4c667532bbec841903d22864322db40c2c0 (round 5: the split check's condition waits, LR-151), and at b21472b4547fde19d146b7555fe45b7fd6793770 (round 4, delta: the one-line CI `types` fix in tests/check_adopt04_chunks.ts:79; typecheck PASS, chunk check exit 0 with the same counts; see product/screens/ADOPT-04/review.md "Round 4"). Every later commit is records only. Check that `git diff 1429f4c667532bbec841903d22864322db40c2c0..<PR head> --stat` shows only `product/screens/ADOPT-04/review.md` and this file. Then post, with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>
Lead read the diff: <the PR's full head SHA>  (reviewer-gate: the PR touches the Lead-read path modules/client-money/routes.tsx)

2. Then: ready, label `review: approved`.
3. PR body: add the lane's counts from the comments "Counts on c5f66741" (issuecomment-7677232753) and "Counts on 92122704" (issuecomment-7677550534). Add "R2-1: accepted by the tech lead, follow-up ADOPT-04b (#6907)". Add "Question for the tech lead: split `SignInCard` out of `platform/frame.tsx` so /sign-in/callback is public again (follow-up)".

## Staged 14 Dec (rounds 6 and 7, as the tech lead asked on #6866, issuecomment-7687033674)

Round 6 approved 019652b8 (the hold-banner check wait). Round 7 approved 7067dc67: `move()` in `components/workspace.tsx` uses the transition only for a move to another page (a same-page query or hash change is immediate, CI parts (8) pf117), and the PF-6f race waits for the first post (CI parts (1)). Both are in product/screens/ADOPT-04/review.md. Every later commit is records only: `git diff 7067dc670c504bb5a18cc86868dfb4e0f08a7cd5..<PR head> --stat` shows only review.md and this file.

Reviewer: Approve 7067dc670c504bb5a18cc86868dfb4e0f08a7cd5

The Lead-read line needs a re-read: 7067dc67 changes app code (`components/workspace.tsx`, 5 lines in `move()`) since the tech lead's read of 019652b8.

## Staged 14 Dec, round 8 (replaces the round-7 line above)

Round 8 approved 2426eba1: `focusBack()` in `modules/platform/terms/terms-gate.tsx` waits (at most 10 s) for the page's heading when the page underneath is still loading (CI parts (21), check_pf5t DW7). Mutation proven: the old code fails DW7 with the account chunk held. Every later commit is records only: `git diff 2426eba19600c8f11287d9e42222858e137de76f..<PR head> --stat` shows only review.md and this file.

Reviewer: Approve 2426eba19600c8f11287d9e42222858e137de76f

Lead-read: app code changed since the read of 019652b8 in `components/workspace.tsx` (7067dc67) and `modules/platform/terms/terms-gate.tsx` (2426eba1). Reviewer's pre-existing note: check_pf5t can crash at line 167 ("Show more" not visible after publish()) about 2 runs in 6 locally, with or without 2426eba1; a test race, not this change.
