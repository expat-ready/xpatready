Reviewer: Approve 6bdb367bf8e616eaf4ee93b178f07f005d0c113f

PR #3861 (R1.95, PF-22v saved views and the custom-field filter). The worse of the reviewer's and the breaker's verdicts on the exact head.
* Reviewer round 7 (diff-only f9adaeeb3..e37b4214e, the merge of origin/main holding #3860): Approve, 0 Important, 0 Nit, 0 Pre-existing.
* Breaker round 5 (the merge's new code: portal tokens, support sessions, firm walls, row-level security): Approve e37b4214e3048048fdcf0b0ba7d493ec83b7c735, nothing new.
* Reviewer round 8 (records only, e37b4214e..6bdb367bf: review.md, break-report.md, pr-3861-body.md): Approve 6bdb367bf8e616eaf4ee93b178f07f005d0c113f, 0 Important.
* Checks and the J-95 walk (13/23; every part 1-3 step passes, the 10 fails are PF-22s screens): in pr-3861-body.md, "Since the last Approve (f9adaeeb3)".

Question for the tech lead: review rounds. Reviewer rounds 7-8 and breaker round 5, all diff-only on a merge of main. Recommendation: allow them as run (`Lead allows round 3:`); no PF-22v code changed since the round 6 Approve.

Note (not this PR's code): check_pf28_inputs.ts's usage line omits `--tsconfig studio/api/tsconfig.json`; tsx then fails on parameter decorators. With it: 51/51.


Recorded on review/3861 under A552 (Lead 16, 2 Dec): this session was refused the GitHub write (PR comment and body edit). The PR body text to post is `ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PF-22v/pr-3861-body.md` at this commit, the same file as at #3861's head 6bdb367bf. Reviewer's round 7 and breaker's round 5: `ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PF-22v/review.md`, `ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PF-22v/break-report.md`. Round 8 (records only, 6bdb367bf): reviewer Approve, 0 Important, 0 Nit.
