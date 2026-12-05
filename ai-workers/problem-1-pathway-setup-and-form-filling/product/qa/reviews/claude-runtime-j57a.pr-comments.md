# PR #5086 (R1.57-j57a, keyed j_57 walk in walks-stripe.yml) steps for the Lead (P-911: a lane may only open its draft PR and comment)

Posted by: runtime lane (branch claude/runtime-j57a), 5 Dec ~10:1x IST.

Already done by the lane:
* Draft PR expat-ready/xpatready#5086 opened.
* Reviewer round 1 on a71a2492f3: Changes (I1-I4, N1), all fixed in f598e48b02. Round 2: `Reviewer: Approve f598e48b02bdb1857f76415fe24851edfaff3703`, posted on the PR.
* check-walks-stripe.sh 28/0; check-workflow-security.sh 24/0; write-token.py 0 findings; guard, actionlint and pr-rules green on f598e48b02.
* Subscribed to the PR's activity.

## Steps for the Lead
1. Mark #5086 ready for review. The lane's `ready_for_review` call is refused by P-911: "`repos/expat-ready/xpatready/pulls/5086/ccr/ready_for_review` is not one of the two allowed paths". This session has no built-in browser.
2. After the full ci, add `review: approved`. The founder merges (pipeline file).
3. Paste the updated PR body from the PR comment "updated body" (a lane cannot PATCH the body).
4. Answer on the PR: (a) the P-314 stop-check versus the brief's touch list (pipeline files in a runtime copy); (b) one ci.yml line for check-walks-stripe.sh; (c) a one-line round 3 for N2 (`!cancelled()`), or a follow-up row.

## Body
Final body for this head: `qa/reviews/claude-runtime-j57a.pr-body.md` (pr-body-check.py PASS). Paste it as the PR body.

## Gate line (post as is)
Reviewer: Approve f598e48b02bdb1857f76415fe24851edfaff3703

That is the last commit with code. Every commit after it (c043239bfa and this file's) adds only `qa/reviews/` records files, so if the label guard needs the exact head, name the PR's head at posting time: the code is byte-identical to f598e48b02 (`git diff f598e48b02 HEAD -- .github ai-workers/problem-1-pathway-setup-and-form-filling/product/tools` is empty).

## Round 3 (pipeline lane, Lead 30, 5 Dec): Copilot's two findings applied
The patch was applied with `git apply` and deleted in the same commit, 9fa48a5dc86d38d19c6eea486e0e05d793d3826e. check-walks-stripe.sh 28/0. The lane's two mutations: an unguarded ninth step gives 1 FAIL, and removing the guard from the set-up step gives 1 FAIL. check-workflow-security.sh 24/0; the yaml parses (j_91, j_57). One Opus reviewer round on the workflow and tool diff only (0a2366a718..9fa48a5dc8): Approve, 0 Important. The reviewer's own mutations, all caught: the guard removed from the Playwright step and from the last step (summary), `- if:` turned into `- name:`, and an unguarded step whose run: echoes the guard text.
* N1 (Nit): the guard match checks only that the text is there, not what the condition does. `!(… == '1')` and `always() || …` pass.
* N2 (Nit): the `if:` regex has no anchored indent, so a heredoc line in run: that starts with the guard counts as a guard.
* N3 (Nit): `studio/prisma/schema/audit.prisma` is not a push path, but j_57 queries `audit_event` directly.
* Pre-existing: `/account` and the web shell and login are not in the paths.
These are left for a follow-up row. Fixing them would need another round, and this brief allows one.

## Gate line (post as is)
Reviewer: Approve 9fa48a5dc86d38d19c6eea486e0e05d793d3826e

Commits after 9fa48a5dc8 add only this records file (`git diff 9fa48a5dc8 HEAD -- .github ai-workers/problem-1-pathway-setup-and-form-filling/product/tools` is empty). The founder merges (pipeline file).
