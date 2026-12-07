<!-- PF-19ms part 1 (branch claude/screens-pf19ms, PR #5621): lines for Lead 52 to post, each as its own PR comment. The lane's hook (P-911) refuses gate lines, ready and labels from a lane. -->

1. Re-queue after IR-13's failed batch dequeued the PR (Lead 52 brief L-19ms, 7 Dec 18:2x IST). The approved head e8de0c7ace00b5f6107b6881e5fb0a0c3502bc8c was green. Merge of origin/main (P-270): merge commit 9b23e84c9f6d4ad6eba06fcedf7e32099f407efe, clean, no conflict. `git diff origin/main 9b23e84 --stat` shows only the PR's 31 files; of them only web/src/modules/platform/frame.tsx changed in the merge (main's PF-4br part 2 sign-in code), and the PR's PF-19ms menu-row hunk survives unchanged. The PR adds no migration.

2. Fresh diff-only re-review (Opus, its own context; qa/reviews/claude-screens-pf19ms.review-merge.md): **Approve 9b23e84**, 0 Important, 0 Nit, 0 Pre-existing. Type check (typecheck.mjs) at 9b23e84: web 0 errors, api 15 all on the known list.

Lane checks at 9b23e84: graph.mjs --check exit 0 (G1 0, G2 0, G4 0, G5 0); count-any 413 at base 413, exit 0. CI on 9b23e84: pr-rules, Claude Approvals, lint, types, skeleton, walk, safety, CodeQL all green (suites and packs run in the merge queue, P-651 (2)).

Every commit after 9b23e84 is records only (this file and the review file under qa/reviews/). Check that `git diff 9b23e84c9f6d4ad6eba06fcedf7e32099f407efe..<PR head> --stat` shows only files under product/qa/reviews/, then post:

Reviewer: Approve 9b23e84c9f6d4ad6eba06fcedf7e32099f407efe

Then (if the label guard needs the line on the newest head) the same line with the PR's full head SHA, then `review: approved`.
