<!-- PF-19mi part 1 (branch claude/runtime-mail-match, PR #5432): lines for Lead 39, the Founder desk or the qa PR opener to post, each as its own PR comment, in this order. This cloud lane's GitHub token is refused (gh: invalid token), so nothing is posted from the lane. Every finding is answered once in the PR body, "Review findings". -->

1. Review round 1 on c1b3f6e80d (Opus reviewer: Changes, 3 Important, 3 Nit; Opus breaker, "breaker: yes (personal data, cross-firm)": fail, 3 Major). All fixed with fail tests in 071596dae1 and e3e57de220.

Reviewer: Changes c1b3f6e80d567952d413c103018bbaed9b3fb066

2. Review round 2 on the diff c1b3f6e80d..e3e57de220 (reviewer: Changes, 1 Important N1, 2 Nit; breaker: fail, 2 Major, one of them the same as N1). All fixed with fail tests in 50668eed11.

Reviewer: Changes e3e57de220d8dc634a44e866f9c847d4cdfc3abf

3. Both rounds used (REVIEW.md §6.3): a fresh reviewer (no earlier round) reviewed the whole head 50668eed11: Approve, 0 Important, 3 Nit. A fresh breaker on the same head: fail, 1 Major (a +tag of the firm's own mailbox learned), the fresh reviewer's Nit 2. Fixed with fail tests, with Nits 1 and 3, in fa9c369532. The fresh reviewer's round 2 on the diff 50668eed11..fa9c369532: Approve, 0 findings; the fresh breaker's re-attack on fa9c369532: pass. The worse verdict on fa9c369532 is Approve:

Fresh reviewer: Approve fa9c369532ad98aa59eba07edc0d44ed67caa909

4. Every commit after fa9c369532 is records only (product/qa/reviews/claude-runtime-mail-match.*). Check that `git diff fa9c369532ad98aa59eba07edc0d44ed67caa909..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA (the label guard's line; ready-opener then marks the PR ready), and add the label `review: approved`:

Reviewer: Approve <the PR's full head SHA>

5. Question for the tech lead (Lead 39): wiring. The touch list names no feature file, so the sync and the Unmatched inbox are not bound in the app yet. Recommendation: part 2 or PF-19ms adds api/src/features/platform-mailbox-sync.ts and one queue call at the end of connectIn (no bypass use). Full text and Questions 2 to 13: PR body.

Results on fa9c369532: check_pf19mi_inbound.ts 48/48; 12 mutations run, 10 caught, 2 survived with the reason said (PR body); typecheck no new error in a changed file; graph.mjs --check exit 0; count-any 413 at base 413. run-suites --changed chose 93 suites (mostly "reads every file in api/src" guards): left to the PR's GitHub check (stopped here when the code changed).

Hand-over (16:10 IST, 6 Dec, before the 17:30 account switch): done: PF-19mi part 1 built, reviewed (fresh reviewer Approve, fresh breaker pass on fa9c369532ad98aa59eba07edc0d44ed67caa909), pushed with its body; next step: post lines 1 to 5 above on #5432 (the lane cannot post), then ready (ready-opener) and the label; after merge, part 2 (sending as the mailbox) in the runtime lane; code head fa9c369532ad98aa59eba07edc0d44ed67caa909.
