<!-- QA-887 (branch claude/happy-johnson-2hpm77, PR #5389, opened by the App): lines for the current Lead to post on #5389, in order, each its own comment. The lane's hook (P-911) keeps gate lines and labels with the Lead. URGENT (P-214): main's PF-117 suite is red until this merges. -->

1. Reviewer: Approve e286b3763ec65c6bac42f0fc8f13cdf906dae2de

2. Round 2 (diff-only, e286b3763e..efa5b1c86d, records only) approved efa5b1c86dc3d773e40194f1a4fd716b93c9fd14 (Opus reviewer Approve; the breaker approved round 1's code, which is unchanged). Every later commit is records only (product/qa/reviews/). Check `git diff e286b3763ec65c6bac42f0fc8f13cdf906dae2de..<PR head> --stat` shows only product/qa/reviews/, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Then mark ready (the full check runs once: staff.ts is reachable from the shell, so every browser suite) and add the label `review: approved`.

4. Question for the tech lead: QA-887 is used twice. Open #5288 (qa R1.54) also gave its row the number QA-887 (06:47Z). Recommendation: #5288 takes QA-888 (free on main and in every open PR's BUGS.md changes at 12:3x IST). Question 2 (clock sources, a later row) is in the PR body.

Hand-over (6 Dec, runtime lane, QA-887): root cause staff.ts:196 (grant ended by the app clock, before a grant dated by the database's clock → 23514 → 500; the suite's fixed 06:00Z fake clock made it a time bomb). Fixed in the app (SQL greatest(now, granted_at)) and the suite, plus a fail test. check_pf117_deactivate_handover 34/34 on the branch and on fresh main fb52067a49 + fix; 32/1 on main reproduced; mutation proven. Reviewer Approve r1 and r2, breaker Approve r1. Next step: the Lead posts lines 1-2, ready, label.
