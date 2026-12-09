<!-- DEPLOY-ENV-PRECHECK (branch claude/blissful-rubin-f41zgm): lines for the qa PR opener, the Lead or the Founder desk to post, each as its own PR comment, in this order. A lane does not open or edit PRs (P-911). -->

0. Check the PR's title is the body file's first line: `runtime: DEPLOY-ENV-PRECHECK — deploy.yml checks the live task definition for every setting the new image requires, before it migrates (pipeline: .github/ gate files, founder merges)`.

1. Review round 1, on 68817fe8dc5bf230dcf50893f4e5b38d451fee90 (the only code commit): a fresh Opus reviewer approved, with 0 Important, 1 Nit and 0 Pre-existing (qa/reviews/claude-blissful-rubin-f41zgm.review.md). Nit 1 (the stale header comment in deploy.yml) is left for the next deploy.yml PR, so the approved code stays the head's code. Every commit after 68817fe8dc is records only. Check that `git diff 68817fe8dc5bf230dcf50893f4e5b38d451fee90..<PR head> --stat` shows only qa/reviews/claude-blissful-rubin-f41zgm.* files, then post this line with the PR's full head SHA:

Fresh reviewer: Approve <the PR's full head SHA>

2. Question for the tech lead: row DEPLOY-ENV-PRECHECK is not in main's BACKLOG.md. Recommendation: add it in a records PR.

3. Question for the tech lead (the reviewer's, left-out work): more of the loader's start-up refusals still only show up after the migration has run: a Passkey secret with no client id, a BoldSign webhook secret with no API key, and values with a bad shape. Recommendation: an X-row that adds the name-only rules to deploy-settings-check.mjs.

4. Note: .github/ holds gate files, so the founder merges this PR (P-214, P-975 (c)). CI is red only because GitHub Actions is billing-locked ("account is locked due to a billing issue"): no code cause.
