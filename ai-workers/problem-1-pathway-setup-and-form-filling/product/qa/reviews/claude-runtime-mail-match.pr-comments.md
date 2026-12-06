<!-- PF-19mi part 1 (branch claude/runtime-mail-match, PR #5432): lines for Lead 39, the Founder desk or the qa PR opener to post, each as its own PR comment, in this order. This cloud lane's GitHub token is refused (gh: invalid token), so nothing is posted from the lane. -->

1. Review round 1 on c1b3f6e80d567952d413c103018bbaed9b3fb066 (Opus reviewer: Changes, 3 Important, 3 Nit; Opus breaker: fail, 3 Major, 7 Minor; breaker: yes, personal data, cross-firm). Each finding is answered in the PR body ("Review findings"): every Important and Major fixed with a fail test (071596dae1, e3e57de220), the Minors as Questions 4 to 9. The worse verdict of round 1:

Reviewer: Changes c1b3f6e80d567952d413c103018bbaed9b3fb066

2. Round 2 (reviewer on the diff since c1b3f6e80d, breaker on e3e57de220): ROUND2_PLACEHOLDER

3. Question for the tech lead (Lead 39): wiring. The touch list names no feature file, so the sync and the Unmatched inbox are not bound in the app yet. Recommendation: part 2 or PF-19ms adds api/src/features/platform-mailbox-sync.ts and one queue call at the end of connectIn (no bypass use). Full text: PR body, Question 1.

Hand-over (16:10 IST, 6 Dec): done: PF-19mi part 1 built, 41/41 on check_pf19mi_inbound.ts, round 1 findings fixed; next step: round 2 verdicts, then the Approve line, ready and the label; head e3e57de220d8dc634a44e866f9c847d4cdfc3abf.
