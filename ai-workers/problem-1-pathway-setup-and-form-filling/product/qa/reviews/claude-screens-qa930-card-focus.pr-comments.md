<!-- screens lane, QA930-CARD-FOCUS (QA-930), branch claude/screens-qa930-card-focus, PR #6762, 13 Dec: steps for the Lead, since a lane's gate lines, ready, label and PR edit are refused by hook P-911. -->

1. Gate lines for you to post (P-911: a lane may not):
   * `Reviewer: Changes 3101c5e5845d922f0043af83958aa468da12afe9` (round 1: 1 Important, the app's own focus race; fixed in b2884a6e65).
   * `Reviewer: Approve bd7cdeb0b6d53790c9396f220f3b0cd285357a90` (round 2, `screens/fo-7s-money/review-qa930.md`); breaker on b2884a6e65 0 Blocker, 0 Major, 0 Minor (`break-report-qa930.md`; `section.tsx` touched, money screen, focus only). Every commit after bd7cdeb0b6 is records only (the review file, the PR body, this file), so the line to post on the head you label is `Reviewer: Approve <that head's full SHA>`.
2. Replace #6762's body with `qa/reviews/claude-screens-qa930-card-focus.pr-body.md` (from its third line), mark it ready for review (the full check runs once, P-371) and label `review: approved`.
3. Question for the tech lead: a follow-up row for the reviewer's Pre-existing 4-5 in the same check and section (Check again focus in the next frame at `section.tsx:53` and `:84`, the test's fixed 3 s sleep at `:178`, a silent `.catch` after a wait at `:224`). Recommendation: one small screens row, same pattern as this PR.
