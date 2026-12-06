<!-- PF-11x (branch claude/magical-heisenberg-mw0hmo, PR #5328): lines for Lead 35 or the Founder desk to post, each as its own PR comment, in this order. The lane's hook (P-911) refuses gate lines, ready and labels from a lane. -->

1. Review round 1 (on 7db9932c8509a46862ca0141d023af6583675604): reviewer Changes (1 Important), breaker Changes (1 Major, the same finding). Already on the PR (posted by the lane before the hook refused gate lines: issuecomment-7450327438); nothing to post for round 1.

2. Review round 2 (diff 7db9932c8..423f939e8): reviewer Approve and breaker Approve (0 Blocker, 0 Major) on the code commit 423f939e83081d7393bb4af2339e6bc9a423a145; the reviewer then confirmed Approve on 511ff44d37f9a33e431c0436f2fdc67a4d1baadd (records only since 423f939e8). Every commit after 423f939e8 is records only (product/qa/reviews/claude-magical-heisenberg-mw0hmo.{pr-body,review,break-report,pr-comments}.md). Check that `git diff 423f939e83081d7393bb4af2339e6bc9a423a145..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Questions for the tech lead: already posted on the PR (issuecomment-7450329495); the body's Questions 1-3 hold the full list (README words in platform-sections.ts held by #5220; SECRET_FIELD's `hash` drops validated_copy.facts_hash; older schema gaps letting another firm's ids onto a firm's case rows, for CS-W4's keys part).

Results on 423f939e8 / a68dec7fe: check_pf11x_case_firm_export.ts 18/18; run-suites --changed 65 chosen, 64 PASS, 1 quarantined (check_screen01_api.ts), exit 0; graph.mjs --check exit 0; count-any 413 at base 413. Then: ready, label `review: approved`.

4. Merge of main (QA-887 fix, Lead 38, P-933), 6 Dec 13:1x IST: merge commit fc33af45885fcdfb2da4d8f03498aa25d6aa5744, clean, no conflict; it changes none of the PR's 10 files. Merge-only, diff-only re-review (Opus reviewer): **Approve fc33af458**, 0 Important, 0 Nit (main's tableSection unchanged; the new `case_client.lead_assessment` column is exported by the clients section, not secret-like; no new case table). After the merge: check_pf11x 18/18, check_pf11_firm_export 82/82. This replaces item 2's line: check that `git diff fc33af45885fcdfb2da4d8f03498aa25d6aa5744..<PR head> --stat` shows only files under qa/reviews/ (this file and the hand-over), then post:

Reviewer: Approve <the PR's full head SHA>

Then ready and `review: approved`.

5. Fresh diff-only re-review (Lead 39, 6 Dec): the PR head 23b4a0c089807f4035d66cb5ef6ea24295690ced was re-reviewed against the approved merge fc33af458 (records only: pr-comments and handover; no app change; the PR still holds its 10 files): reviewer Approve, 0 Important, 0 Nit. This replaces items 2 and 4. Post this line:

Reviewer: Approve 23b4a0c089807f4035d66cb5ef6ea24295690ced

The only commit after 23b4a0c08 is this records commit (this item and the hand-over line), so if the label guard needs the line on the PR's very newest head, check `git diff 23b4a0c089807f4035d66cb5ef6ea24295690ced..<PR head> --stat` shows only these two qa/reviews files and post the same line with that head's full SHA. Then ready and `review: approved`.
