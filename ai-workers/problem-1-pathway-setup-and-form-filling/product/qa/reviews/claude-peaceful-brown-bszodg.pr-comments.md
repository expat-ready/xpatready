<!-- PF-F3g (#4883, branch claude/peaceful-brown-bszodg): lines for Lead 17 or the Founder desk to post, each as its own PR comment, in this order. The cloud lane cannot comment (GraphQL 403). Earlier lines: product/pr-bodies/PF-F3g-pr-comments.md (post those first if not yet posted). -->

1. Round 3 (merge of origin/main 8bfbfcf94d into the branch; merge-only, the PR's 11 files unchanged by it). The reviewer approved the merge commit 8f1077f89401e2854261504d464b3eef56926f17; every commit after it is records only (product/screens/PF-F3g/review.md and this file). Check `git diff 8f1077f89401e2854261504d464b3eef56926f17..<PR head> --stat` shows only those two, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Results on 8f1077f894: deploy/cdk `npm test` 199/199 (isolated worktree copy), `npm run synth` exit 0, `run-suites.sh --changed origin/main..HEAD` exit 0 (check_engine 44/44, check_pf8s_sealed_stores 39/0, check_w1_start_setup 26/26, check_w1_structure 81/81, check_dv_backbone_browser 8/0, check_case_engine 86/86; check_screen01_api quarantined, P-205).

3. Then mark ready (the full check runs once, deploy-synth.yml included) and add the label `review: approved`. Deploy stays the founder's (see "Deploy order" in pr-bodies/PF-F3g.md); no live AWS call and no priced action by the lane.

Hand-over (4 Dec, Lead 17's lane on the new account): main merged in (8f1077f894, no conflict), suites green, reviewer round 3 Approve 8f1077f894; next step: post lines 1-3 above, ready, label, watch CI to merge before 13:00 IST 6 Dec (R1.66's AWS window 6 Dec 14:00-17:00); head = this commit (see git log).
