<!-- CP1-UPLOAD-STATE (branch claude/serene-gates-p08d8t, PR #6421): lines for the Lead (98) or the Founder desk to post, each as its own PR comment, in this order. Hook P-911 keeps gate lines and labels off a lane's gh api, so they are staged here. The PR is already ready for review (marked on GitHub at 05:49 UTC). -->

1. Review round 1 (on 4ce22cb911): the reviewer Approved with 3 Nits; the breaker asked for Changes (1 Major: a failed repeat ask unmounted the list and aborted an upload on another line; 3 Minor). All were answered in 0492928679 (PR body, "Round 2").

Reviewer: Changes 4ce22cb911f0f735e27bc78242c547e0149b32b7

2. Review round 2 (on 5c92b8030e): 1 Important ("Upload complete" beside the removal words) and 2 Nits, all fixed in a364a9377b (PR body, "Round 3"). An open Important after round 2 is a Block (REVIEW.md §6).

Reviewer: Block 5c92b8030eb084883e67d09a9e5451a362032fe3

3. Fresh whole-head review (REVIEW.md §6, because no Lead was reachable from the cloud lane for a round 3 line): 0 Important, 2 Nits. Both are deferred as Question 5. Copilot raised the same two points; its threads are answered.

Fresh reviewer: Approve 2aa82778e6db6841696ccd8523b4f355037d2892

4. After that approval, `gates` failed on be47fe7a4b: ESLint react-hooks "Cannot access refs during render" in link-page.tsx. It was fixed in 0da9d7338b (the files seen before an upload are kept in state, not a ref). A reviewer read the diff 2aa82778e6..0da9d7338b: 0 Important, 0 Nit, eslint exit 0. `check_cp1_upload_state_browser.ts` passed 16/16, exit 0, twice on a fresh copy built from 0da9d7338b. Then pr-suites part 12 failed on 46a9aceb5e: run-suites.sh refused the new check's usage line (LR-110 form). It was fixed in af2a8a153c: the line now has the runner's form, and the check takes `<port> xr_studio_<name>`. A reviewer read the diff 0da9d7338b..af2a8a153c: 0 Important, 1 optional Nit (a manual-stop hint), Approve. `run-suites.sh --only check_cp1_upload_state_browser.ts`: PASS 16/16. Every commit after af2a8a153c is records only. Check that `git diff af2a8a153c84787b11fbbe8fed9f1297d377be1b..<PR head> --stat` shows only product/qa/reviews/claude-serene-gates-p08d8t.* files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

5. Then add the label `review: approved`.

6. Questions for the tech lead: Questions 1-5 in the PR body (platform client words vs CR-654; Sample wording; the "Received" pill while checking; lines with several named files; the small follow-up row for the reviewer's and Copilot's two Nits).
