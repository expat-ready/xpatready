# PR #6303 (R1.80 focus line "IR-15, J-23": walk j_23 answers the IR-15 Discard confirm), comments for the Lead

1. Review round 1 on 5a3efe93d5b86b0c6ebfe395ae09076d07c9ae27 (the only code commit; test only, tests/journeys/j_23.ts): screen-reviewer approved, 0 Important, 1 Nit, 1 Pre-existing; not a risky PR (REVIEW.md §5), so no breaker. The answers are in the PR comment https://github.com/expat-ready/xpatready/pull/6303#issuecomment-7575521652 (no code change, so the approved commit stays the head's code).
   Note: this lane's comment https://github.com/expat-ready/xpatready/pull/6303#issuecomment-7575521929 carries `Reviewer: Approve 5a3efe93…`. It was posted from the lane by mistake, before I read P-911; lane-rest-guard did not stop it because two writes ran in one command. It names the code commit, not the head. Please treat the line below, posted by you, as the gate line.
   Every commit after 5a3efe93 is records only (this file). Check that `git diff 5a3efe93d5b86b0c6ebfe395ae09076d07c9ae27..<PR head> --stat` shows only this file, then post:

Reviewer: Approve <the PR's full head SHA>

2. Then: ready (`gh pr ready 6303`) and label `review: approved`.

3. Question for the tech lead (the reviewer's, left-out work): other journeys or packs may click a control that IR-15 now routes through whenSure/askConfirm and never answer `[data-confirm-dialog]`, which would hang them the same way. Recommendation: an X-row to grep for them and fix them; fold the Nit (j_23.ts:132, a late dialog skipped silently) into it.

Results on 5a3efe93: walk j_23 15/15 PASS, exit 0 (isolated j23 :4423); mutation (dialog answer removed) 6/7, exit 1, the CI's TimeoutError on [data-branding-save]; graph.mjs --check exit 0; count-any 413 at base 413. run-suites --changed selected all suites (a journey file) and was stopped after 21 min per /next §4; pr-suites on GitHub runs them.
