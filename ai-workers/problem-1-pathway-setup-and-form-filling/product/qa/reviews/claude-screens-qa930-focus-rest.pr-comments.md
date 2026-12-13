<!-- screens lane, QA930-FOCUS-REST (#6762's reviewer Pre-existing 4-5), branch claude/screens-qa930-focus-rest, 13 Dec: steps for the Lead, since a lane's PR creation, gate lines, ready and label are refused (P-911). -->

1. **Open the PR (refused here).** Quoted word for word (P-892); nothing was routed around:
   > Permission to use Bash with command `… gh api repos/expat-ready/xpatready/pulls -X POST -f title="$T" -f head=claude/screens-qa930-focus-rest -f base=main -F draft=true -F body=@…/body.md …` has been denied.

   Open a draft PR from `claude/screens-qa930-focus-rest` to `main`: the title is line 1 of `qa/reviews/claude-screens-qa930-focus-rest.pr-body.md` (after `Title: `), and the body is that file from its third line (`pr-body-check.py` PASS). It is stacked on #6762 (queued): until #6762 merges, the diff shows #6762's commits too; this row's code is commit 150cc924e2.
2. Gate lines for you to post: (filled in after the review)
