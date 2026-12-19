# Review comments: claude-self-serve-case-door-1797656049 (PR 7889)

## Round 1 (fresh Opus screen-reviewer, head 73e117e6d2 tree)
Changes: I1, the corporate refusal skipped itself because the program lookup missed. Fixed by finding the program by label. Record: screens/SELF-SERVE-CASE-DOOR/review.md. Breaker: Pass (F1 Minor, intended; F2 fixed by the same-firm actorId rule): screens/SELF-SERVE-CASE-DOOR/break-report.md.

## Round 2 (fresh Opus screen-reviewer, app tree 30617e41e500c39e4fe4f9804d83ec916e9183a4, head 57650feacb91933ff296874e4ca0663f3939896e)
Approve. Nits N1 (the PR body names user-F; done) and N2 (the upload picture does not show the line; left for later). Record: screens/SELF-SERVE-CASE-DOOR/review-2.md. Head 57650feacb91933ff296874e4ca0663f3939896e differs from 30617e41e5 only in records (the PR body and review-2.md); no file under prototype/ changed.

Reviewer: Approve 57650feacb91933ff296874e4ca0663f3939896e

## Round 3 (fresh Opus screen-reviewer; round 1 whole changes since 2c3bdc5a on head 8c9e3e2a14, round 2 diff only on head f421e787b4)
Round 1: Changes. I1 (Important): the firm-wall 404 steps were answered by the database row rule (CS-W4), not by the door's own firm check; their words claimed more. N1 (nit): r172 "staging" overstated. P1 (pre-existing): no HTTP step can reach the door's own firm check since the 7 Dec row rules. Fixed in f421e787b4: the steps name the row rule; a direct call of the door proves its own check (red with the check off, green with it on; probes on the PR). Round 2: Approve f421e787b4, no findings. Record: screens/SELF-SERVE-CASE-DOOR/review-3.md. Head 4542075aa3f9021215f62caf4732ef9877e9005e differs from f421e787b4 only in that record; no file under prototype/ changed.

Reviewer: Approve 4542075aa3f9021215f62caf4732ef9877e9005e
