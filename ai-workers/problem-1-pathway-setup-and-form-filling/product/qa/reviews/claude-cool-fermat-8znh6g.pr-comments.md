<!-- RETRY-FIX, item R1.3 (branch claude/cool-fermat-8znh6g, PR #6543): lines for Lead 5 or the Founder desk to act on, in this order. Hook P-911 refuses a lane's ready, label and gate writes, so they are staged here. The lane has already posted the round-1 and round-2 reviewer lines as PR comments. -->

1. Review: round 1 on f0816fa184 was Changes (I1: the loop logs were missing; P1: the focus was moved in a frame, which proved to be fo7s3a's real cause). Both are fixed. Round 2, on the diff f0816fa184..c4cc91a804, is Approve, with 0 Important (`qa/reviews/claude-cool-fermat-8znh6g.review.md`, round 2 at the end). The breaker on cd0dca5de2 found that the change holds; F1–F4 were already there before (`.break.md`). The lane posted `Reviewer: Approve c4cc91a8040f84f1d6d79beb55584553ccb08243` on the PR.
   Every commit after c4cc91a804 is records only (product/qa/reviews/claude-cool-fermat-8znh6g.*). Check that `git diff c4cc91a8040f84f1d6d79beb55584553ccb08243..<PR head> --stat` shows only those files. Then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Then mark it ready (`ccr/ready_for_review`) and add the label `review: approved`.

3. Question for the tech lead: `check_csd1_part3.ts` (and csd5 BR-1, ag9). The scan starts only on the minute sweep, behind pg-boss's 30 s cron check, so a file can wait up to about 90 s. May the runtime lane queue the file's scan when it is stored, as its own row, and change the suites that read SCANNING in the same PR? Recommendation: yes (the body's Questions have the evidence).

4. Question for the tech lead: one row for the breaker's F1–F4 on the payment dialog, F1 first. F1: typing during the send loses the focus to "Record anyway?", and the next Enter records. Recommendation: yes.

5. Not done here: `check_pf22s_views_browser.ts`. No first-try log was posted between 1 and 12 Dec, so its cause cannot be found yet. This PR does not complete R1.3 (no `Completes:` line).
