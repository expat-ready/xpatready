# claude/runtime-staging-wall (#6561): steps for the tech lead and the founder (P-911: a lane posts no label, ready or merge)

* Reviewer: Approve 441ec154e5d075d0451c351cd93b9c4c297e7218 (round 3, allowed by Lead 7 on #6561; `screens/STAGING-SEED-2/review.md`). The commits after it are records only: check with `git diff --stat 441ec154..<head>`.
* Founder merge: `deploy/cdk/lib/deploy-access.ts` and `deploy/cdk/lib/service.ts` change. After the merge, the founder runs `cdk diff` of `xr-deploy-access` against the live stack. It must show only the three statements in the PR body. Then the founder runs the `cdk deploy`.
* The tech lead copies `product/screens/STAGING-SEED-2/staging-wall-user.yml.proposed` to `.github/workflows/staging-wall-user.yml` in a separate pipeline PR, which the founder merges. Follow-up nit R3-N1 belongs in that PR: a `::warning::` line when the job reports pending terms.
* Then the lane runs the dry run first. If the firm is missing or refused, it stops and asks on #6561 / #6466.
