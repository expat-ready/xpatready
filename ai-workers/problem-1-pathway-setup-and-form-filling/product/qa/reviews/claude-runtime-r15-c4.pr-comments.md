# For the Lead: PR #6782 (runtime R15-C4, R1.5 clause 4 on staging, QA-1090)

The gate lines, marking the PR ready and the label are the Lead's to post. The lane's own write of them was refused by the hook. Quoted word for word (P-892): "Rule P-911 (lane REST): the body holds gate line(s) the Lead posts, not a lane: 'Reviewer: Approve 9df2fa6a9ef8e0258e38708f4a910c6e5ac27689'. Fix: keep those lines in product/qa/reviews/<branch>.pr-comments.md for the Lead; post the rest."

## Review rounds (the lines to post, in order)
* Round 1: `Reviewer: Approve e82697d9530bde46336edce3ce968741814808ae`. The lane posted this one itself before the hook refused the form: https://github.com/expat-ready/xpatready/pull/6782#issuecomment-7667402553. Reviewer: 0 Important, 3 Nit. Breaker (permissions): 0 Blocker, 0 Major, 6 Minor. All fixed in 9df2fa6a9e.
* Round 2: `Reviewer: Approve 9df2fa6a9ef8e0258e38708f4a910c6e5ac27689`. This covers the diff since e82697d953: 0 Important, 2 Nit, both fixed in cad3e001a1.
* Round 3, after the two-round limit (REVIEW.md §6): `Fresh reviewer: Approve cad3e001a1735b21e733104ddfa301a53de65883`. This was a fresh Opus whole-head review: 0 Important, 1 Nit.
  * The Nit: the single-case read never runs, because neither leaver sees a case.
  * Answered with a reason, no code change. The case list read with the kept session is the case read, and the PASS line says "the list is the case read". The clause asks that the member be signed out at the next request, and both the me read and the case list prove that.
  * Giving the local leaver a case would change the Sample seed, which belongs to another row.
* The commit after cad3e001a1 holds only records: this file, the review file's round-2 and fresh sections, and the PR body file. No code changes. The label guard keeps the label on a new push only with the Approve line naming that head, or a pure merge of main (P-318 (1)). So the Lead decides whether the fresh Approve on cad3e001a1 covers this records-only commit, or whether a whole-head line is needed on the new head.

## Asked of the Lead
* Mark #6782 ready and add the label `review: approved`, once the Lead accepts the lines above.
* The PR body on GitHub is the opener's copy from 55342eb5bd. Updating it from the lane was refused: "Permission to use Bash with command … gh api -X PATCH repos/expat-ready/xpatready/pulls/6782 … has been denied". The current body is `product/qa/reviews/claude-runtime-r15-c4.pr-body.md`. Please copy it onto the PR (everything after its Title line).
* Apply the two proposed workflow files in one founder-merge PR: `product/screens/R15-C4/staging-walk.yml.proposed` and `staging-wall-user.yml.proposed`, with the diff against main in `workflows.diff`. A runtime lane edits no workflow (P-314 stop check).
* Question for the tech lead, on the staging runs in order: posted on #6782 at https://github.com/expat-ready/xpatready/pull/6782#issuecomment-7667406745.
