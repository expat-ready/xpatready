<!-- DD-3 (branch claude/runtime-prodimage, PR #6527): steps for the tech lead or the Founder desk. A lane may not post a Reviewer line, mark a PR ready or label it (hook P-911), so those are staged here. -->

1. The Approve to post: after round 4, the lane's Opus reviewer approved head `9475f8b643044880aae2e89036919eced44f4be7` (round 4 is in `product/screens/DD-3/review.md`).
   * Round 3 was a fresh reviewer's whole-head review, `Fresh reviewer: Changes 10541d8f47…`. Its one Important (the one-off tools on the service image needed tsx) and its two Nits are fixed at the root.
   * Round 4 was a diff-only review of `10541d8f47..a8f6c77b6a`: 0 Important, 0 Nit. 9475f8b643 is claude[bot]'s pure merge of main and touches none of DD-3's files.
   * The commit that adds this note is records only: `review.md` round 4 and this file. Check that `git diff 9475f8b643044880aae2e89036919eced44f4be7..<PR head> --stat` shows only those two files, then post this line with the PR's full head SHA (or rely on claude[bot]'s APPROVED review on the head, as Lead 5 wrote on the PR after #6533):

Reviewer: Approve <the PR's full head SHA>

2. Done: Lead 5 applied the deploy.yml patch as 29cae0676c. Its changed lines are identical to the staged `claude-runtime-prodimage.deploy-yml.patch` (checked by the lane and by the reviewer in round 4).
3. The tech lead or the Founder desk: mark #6527 ready (`gh api -X POST repos/expat-ready/xpatready/pulls/6527/ccr/ready_for_review`). The ready opener leaves it as a draft because of the gate files. Ready starts the `skeleton` workflow, the first real `docker build` of both targets: Docker Hub answered 429 to the lane's cloud container, so the lane replayed the Dockerfile's steps outside docker.
4. The founder merges it: these are pipeline and gate paths (`.github/workflows/deploy.yml`, `studio/deploy/`, `tools/skeleton-smoke.sh`).
5. Before the founder's next hand `cdk deploy` of xr-staging: pass `--parameters MigrateImageDigest=<digest of the latest <tag>-migrate image>` beside ImageDigest. `deploy/cdk/README.md` and `RUNBOOK-deploy.md` now say so.
6. After the merge: the staging deploy's run id (the row's last Done-when line) and the image size from the `skeleton` run go in the records.
