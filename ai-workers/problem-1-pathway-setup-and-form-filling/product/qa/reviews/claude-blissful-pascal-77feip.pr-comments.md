<!-- SEC-2 (branch claude/blissful-pascal-77feip, PR #6460): steps for the tech lead or the Founder desk. A lane's REST call to mark a PR ready is refused by hook P-911, so the request is staged here. -->

1. Already on the PR (comment 7620989536): `Reviewer: Approve 6328ba9d4b5e4c2851c2e647b49ef6c72f158977`. That is a fresh Opus reviewer's approval after its diff-only re-review of round 1's fixes. Every later commit is records only: this file. Check that `git diff 6328ba9d4b5e4c2851c2e647b49ef6c72f158977..<PR head> --stat` shows only `product/qa/reviews/claude-blissful-pascal-77feip.pr-comments.md`, then post these two lines with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

Lead read the diff: <the PR's full head SHA>

2. The tech lead or the Founder desk: mark #6460 ready (`gh api -X POST repos/expat-ready/xpatready/pulls/6460/ccr/ready_for_review`). It touches `.github/workflows/zap-baseline.yml`, so the ready opener and Claude Approvals never pass it (gate file).
3. The founder: add `zaproxy/action-baseline@de8ad967d3548d44ef623df22cf95c3b0baf8b25` to the repository's allowed actions (Settings → Actions → General). This widens a permission (P-387), so only the founder may do it. Without it, the first run fails at set-up with "not allowed". The fallback is in `design/tech-gate-zap-baseline-2026-12-11.md`.
4. The founder merges it: a pipeline file (P-1002 (2)).
5. After the merge, the SEC-2 lane runs Actions → zap-baseline → Run workflow on main. It then files the report and its triage in `design/data-room-2026-12/` through a records PR, with each High or Medium finding getting a backlog row.
