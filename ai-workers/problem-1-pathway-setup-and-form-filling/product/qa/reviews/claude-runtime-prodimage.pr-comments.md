<!-- DD-3 (branch claude/runtime-prodimage, PR #6527): steps for the tech lead or the Founder desk. A lane's REST call to mark a PR ready or label it is refused by hook P-911, so the requests are staged here. -->

1. Already on the PR (comment 7643196069): `Reviewer: Approve 0d2f7585c844791e781ae62938313f761efc9a82`. That is a fresh Opus reviewer's approval: round 1 found 1 Important and 2 Nits, all fixed, and round 2 was a diff-only review of the fixes. Every later commit is records only: this file. Check that `git diff 0d2f7585c844791e781ae62938313f761efc9a82..<PR head> --stat` shows only `product/qa/reviews/claude-runtime-prodimage.pr-comments.md`, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. The tech lead: apply `product/qa/reviews/claude-runtime-prodimage.deploy-yml.patch` to `.github/workflows/deploy.yml`, in this PR or in a pipeline PR that merges with it. A lane may not edit workflows (P-314), and `git apply --check` on main 145bf8b43a is clean. Without it, the next staging deploy runs `prisma migrate deploy` from the serving image, which has no prisma CLI any more, and the deploy stops at the migration step with nothing deployed.
3. The tech lead or the Founder desk: mark #6527 ready (`gh api -X POST repos/expat-ready/xpatready/pulls/6527/ccr/ready_for_review`). The ready opener leaves it as a draft because of the gate files (`tools/skeleton-smoke.sh`, `studio/deploy/`). Marking it ready starts the `skeleton` workflow, which builds both Dockerfile targets for real; the docker build could not run in the lane's cloud container (Docker Hub answered 429).
4. The founder merges it, together with or after step 2's deploy.yml change: these are gate and pipeline paths.
5. Before the founder's next hand `cdk deploy` of xr-staging: pass `--parameters MigrateImageDigest=<digest of the latest <tag>-migrate image>` beside ImageDigest. A line in RUNBOOK-deploy.md belongs in the Lead's records PR.
6. After the merge: the staging deploy's run id (the row's last Done-when line) and the image size from the `skeleton` run go in the records.
