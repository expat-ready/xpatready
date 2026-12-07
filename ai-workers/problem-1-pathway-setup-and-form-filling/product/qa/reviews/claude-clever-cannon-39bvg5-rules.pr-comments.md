<!-- D4/E3 follow-up to #5682 (branch claude/clever-cannon-39bvg5-rules): lines for the Lead or the Founder desk to post, each as its own PR comment. A lane's gate lines are refused by hook P-911, so they are staged here. -->

1. Review (on 8be6a8ab0bf1b8c5fba2f81d9c570330a5ecb0e2): a fresh Opus reviewer approved, 0 Blocker, 0 Major, 3 Minor. It matched the 15 appended rows to RULES.md at 7f07ae66f (15 of 15), confirmed the rebase added nothing beyond the approved 47dcb7fd8..7df4fd91 change, checked P-337, P-385, P-822, P-823, P-734 and step 5 against ready-opener.sh, qa-pr-opener.sh, lead-read-paths.txt, lane-preflight.sh and .mergify.yml, and ran check-docs ("docs OK") and records-keep-facts (exit 0) on a scratch worktree.
   * Minor 1: step 5's "read-first lines" of `tools/lead-read-paths.txt`: that file's own header still calls only the lines before "# --- read-after money" read-first, while ready-opener reads up to "# --- read-after public". P-823 names the right marker; the header is a tooling file, left for the Lead.
   * Minor 2: this records-only PR opens ready and can merge without an Approve, the same gap that merged #5682 unreviewed.
   * Minor 3: the two earlier Approves (on 117d5696 and 7df4fd91) were reviewer reports in the lane session, not PR comments (the PR had merged by then).
   Every commit after 8be6a8ab0 is records only (this file). Check that `git diff 8be6a8ab0bf1b8c5fba2f81d9c570330a5ecb0e2..<PR head> --stat` shows only this file, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>
