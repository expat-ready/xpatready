<!-- screens lane, QA930-FOCUS-REST (#6762's reviewer Pre-existing 4-5), branch claude/screens-qa930-focus-rest, 13 Dec: steps for the Lead, since a lane's PR creation, gate lines, ready and label are refused (P-911). -->

1. **Open the PR (refused here).** Quoted word for word (P-892); nothing was routed around:
   > Permission to use Bash with command `… gh api repos/expat-ready/xpatready/pulls -X POST -f title="$T" -f head=claude/screens-qa930-focus-rest -f base=main -F draft=true -F body=@…/body.md …` has been denied.

   Open a draft PR from `claude/screens-qa930-focus-rest` to `main`: the title is line 1 of `qa/reviews/claude-screens-qa930-focus-rest.pr-body.md` (after `Title: `), and the body is that file from its third line (`pr-body-check.py` PASS). It is stacked on #6762 (queued): until #6762 merges, the diff shows #6762's commits too; this row's code is commit 150cc924e2.
2. Gate lines for you to post (P-911: a lane may not), in this order:
   * `Reviewer: Changes 150cc924e2a0f7070a39123b8e12badc7e5e7e7a` (round 1: 1 Important, Cancel/Escape focus fell to the page; fixed in 6059e05968 with a fail test first).
   * `Reviewer: Approve 6059e05968f4c80d836917f68f8aa0aafbbed293` (round 2, `screens/fo-7s-money/review-qa930-focus-rest.md`). Every commit after it is records only, so the line for the head you label is `Reviewer: Approve <that head's full SHA>`.
3. Mark it ready (the full check runs once, P-371) and label `review: approved`. It is stacked on #6762: label it after #6762 merges (then the diff is this row's alone). Merge main only if GitHub shows a conflict.
4. Questions for the tech lead (also in the PR body): (1) keep S4 M1's 300 ms / 9 s scenario waits; (2) a small row giving `ConfirmItsYou` a `returnFocus` prop, so closeAsk no longer needs its frame; (3) the two eslint errors in `section.tsx`, which are on main too, need a row.
