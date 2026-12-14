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

4. The diff-only review of the CI fix (`screens/QA-1110/review-fresh.md`, section "Round after fresh Approve (CI fix)") is **Approve ce8c5ef67e**: 0 Important, 2 Nit, 1 Pre-existing. c119 30/0, s6 37/0 and forms_s4 114/0 pass on its own copy. After ce8c5ef67e only records changed: this file and review-fresh.md. Post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

   For TYPE-SCALE-NITS (Lead's row), from that review:
   * Nit 4: the source note's wrap narrows the Meaning column at 1024 px (189 → 141 px); add a min width to that cell, or wrap only the quoted field id.
   * Nit 5: the Forms status pill also wraps at 1440 px; use `whitespace-normal xl:whitespace-nowrap`.
   * Pre-existing: the same cell's other pills ("Retire returned", "Deletion waiting") never wrap. With a returned retire request the Forms table is 791 px in its 750 px box at 1024 px (772 px with 11 px chips). Make them wrap too, and add a 1024 px check with a returned request.

5. **Item 4 updated (Lead 9's answer, 14 Dec 02:34 UTC): merged main instead of a re-run.**
   * `453af05a52a3fdc850ec7dd4e9b1e7c25c4e53cf` is a pure merge of origin/main ceed1f1e73 into 5befc61507. It brings only main's changes, so the Approve carries over (PIPE-247c).
   * The commit after it changes only this file.
   * Tail-read: `git diff 453af05a52a3fdc850ec7dd4e9b1e7c25c4e53cf..<PR head> --stat` shows only this file, and `git diff 5befc6150750d3414b4c5e0f10c02deed5b571c1 453af05a52a3fdc850ec7dd4e9b1e7c25c4e53cf` equals main's own changes.
   * On the merged head, in this copy: `check_demo_script.ts` 7/0, `check_pl10_tokens.ts` 70/0, `type-scale.mjs` exit 0 (main's new files are on the scale too), `graph.mjs --check` exit 0.
   * Then post this line with the PR's full head SHA, and add the label `review: approved` (09:00 list):

Reviewer: Approve <the PR's full head SHA>
