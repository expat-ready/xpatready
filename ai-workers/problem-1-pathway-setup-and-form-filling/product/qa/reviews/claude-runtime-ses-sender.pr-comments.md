<!-- SES-SENDER (branch claude/runtime-ses-sender): lines for the qa PR opener, the Lead or the Founder desk to post, each as its own PR comment, in this order. A lane does not post or open PRs itself. Touches deploy/cdk: the founder merges. -->

1. Review round 1 (on 85e0629760cc3500694028fecd9cb366a4c6a80f): the Opus reviewer asked for changes (1 Important: the deploy order was not in RUNBOOK-deploy.md; 3 Nits). All were fixed in 8c4b54fa65282e35add2877ec38ceb5bed17139a. Record: product/screens/SES-SENDER/review.md.

Reviewer: Changes 85e0629760cc3500694028fecd9cb366a4c6a80f

2. Review round 2, diff only (85e0629760..8c4b54fa65): the reviewer approved, with 0 Important and 1 Nit (R2-1, a doc line left for the next runbook PR: synth refuses the command in words). Every commit after 8c4b54fa65 is records only (product/qa/reviews/claude-runtime-ses-sender.*, product/screens/SES-SENDER/). Check that `git diff 8c4b54fa65282e35add2877ec38ceb5bed17139a..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA (the label guard's line, P-318):

Reviewer: Approve <the PR's full head SHA>
