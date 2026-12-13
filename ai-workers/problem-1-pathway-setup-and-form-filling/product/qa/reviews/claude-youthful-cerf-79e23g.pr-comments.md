<!-- QA-1110 / QA-1123 type scale (branch claude/youthful-cerf-79e23g, PR #6883): steps for the Lead or the Founder desk. A lane's gh api PATCH, ready and label are refused by hook P-911, so they are staged here. -->

0. Set PR #6883's body to `qa/reviews/claude-youthful-cerf-79e23g.pr-body.md`. It adds the suites, the three reviews, the embed sheet and inline screenshots. The GitHub body is still the first draft.

1. Reviews:
   * Round 1 on 10286132ef: **Changes**. 2 Important on the check, fixed in b0cc8eb4f4.
   * Round 2 on b0cc8eb4f4: **Block**. 1 Important, fixed in 92cb46b051.
   * Fresh reviewer on the whole head 92cb46b051 (REVIEW.md §6): **Approve**, 0 Important (`screens/QA-1110/review-fresh.md`).

   After 92cb46b051 only records files changed: the body, `review.md`, `review-fresh.md` and this file. Check that `git diff 92cb46b051de4fb673d547519c53e42b2aa50ab6..<PR head> --stat` shows only those. Then post this line with the PR's full head SHA, mark the PR ready, and label it `review: approved`:

Reviewer: Approve <the PR's full head SHA>

2. Questions for the tech lead are in the body. Recommendations: keep 13 → 14 px; one qa re-score of the six rows P-1012 names; one small follow-up row for the fresh reviewer's Nit 1 and the bare `<sup>`.

3. After the Lead's ready at 18:07 UTC, the full CI run showed parts 3 and 6 red from this PR: two library tables were 3-20 px too wide at 1024 px. Fixed in 9213717c9a, a layout-only change in `pages/library.tsx` and `pages/library-forms.tsx` with no size changed; the suites pass on fresh copies. That push needs a diff-only review (the fresh reviewer's count allows one more round, REVIEW.md §6). Then post `Reviewer: Approve <head>` again and add the label. Part 22 (`check_demo_script.ts`, R1.5 on scene 6) is red on main too, not this PR's.
