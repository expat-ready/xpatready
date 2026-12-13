<!-- STAGING-SEED part 1 (branch claude/runtime-staging-seed, PR #6516): steps for the tech lead. Hook P-911 refuses a lane's REST write other than a draft PR or a comment, so ready and label are staged here (Lead 6, 12 Dec: "Finish #6516 and leave it labelled"). -->

1. **Reviews:** the lane's Opus reviewer approved 6f88285a69c8137083e81247a83c9cb7a7c55bf2 in round 2, diff only (`screens/STAGING-SEED/review.md`). Every later commit is records only. Check that `git diff 6f88285a69c8137083e81247a83c9cb7a7c55bf2..<PR head> --stat` shows only these three files:
   * `product/qa/reviews/claude-runtime-staging-seed.pr-body.md`
   * `product/screens/STAGING-SEED/review.md`
   * this file
2. **Ready:** after #6533 the gate passes on claude[bot]'s APPROVED review of the exact head, and the ready opener then marks the draft ready by itself, within its 20-minute sweep. There is no gate file in this PR. If it is still a draft after that, mark it ready yourself: `gh api -X POST repos/expat-ready/xpatready/pulls/6516/ccr/ready_for_review`.
3. **Label:** once it is ready and claude[bot] has approved the head, add the label: `gh api -X POST repos/expat-ready/xpatready/issues/6516/labels -f "labels[]=review: approved"`.
4. **Lead read:** `/prototype/studio/tools/deploy-smoke.sh` is a read-first path (`lead-read-paths.txt`). Post `Lead read the diff: <PR head>` once you have read it.
