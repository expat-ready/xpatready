# Hand-over: runtime lane, PF-4bs parts 3a and 2b (3 Dec, ~06:3x IST)

## Part 3a: PR #4660 (branch `claude/dazzling-davinci-m5j9me`)
* Lead 4 approved head b4f4cbd80, and the queue gate labelled it. The PR is in the Mergify merge queue; it was estimated to merge at about 01:13 UTC.
* `review-rounds` fails (3 rounds, limit 2), but it is not a merge condition. One comment on the PR explains it.
* Nothing is left for the lane. If the queue drops the PR, read the queue comment first.

## Part 2b: no PR yet (branch `claude/runtime-pf4bs-2b`)
* Code head: c767a8bc0, approved by a fresh reviewer (`product/screens/PF-4bs-2b/review-r3-fresh.md`). The breaker approved round 2 (`break-report-r2.md`). Every commit after c767a8bc0 is records only: the review record, the PR body and this file.
* PR body: `product/qa/reviews/claude-runtime-pf4bs-2b.pr-body.md` (pr-body-check PASS). Lead 4 asks the founder to open the PR from this branch, then pastes this body, does the sign-in read and posts `Reviewer: Approve c767a8bc0380dae8e6205bd6755d3a0e073608f7`.
* The `review-rounds` gate may fail again: 3 rounds, and the third was a fresh reviewer. If so, it needs the Lead's `Lead allows round 3:` line.
* Answered (Lead 4): the 3,400-character attempt cap is accepted. Breaker m6 is a follow-up row, whose text is under "Follow-up row" in the body. The reviewer's nits are left.
* Records: `product/screens/PF-4bs-2b/`
  * reviews: review.md, review-r2.md, review-r3-fresh.md
  * breaks: break-report.md, break-report-r2.md
  * journey: journey-test-reviewer-2026-12-03.md
  * challenge.md
* Suite: `npx tsx --tsconfig api/tsconfig.json tests/check_pf4bs_sign_in.ts` from `prototype/studio`, 89/89. It uses a scratch database on 127.0.0.1:54329.
* Owed outside the merge (the founder's staging proof against a real pool), first checks:
  * that ADMIN_USER_PASSWORD_AUTH's challenges carry `USER_ID_FOR_SRP` (without it every sign-in is 502);
  * a Session's real length;
  * whether a Session survives a wrong code.

## Lane state
* No new part is started: WIP is 20 against a cap of 14 (Lead 4).
* Working copies:
  * the main copy is on `claude/dazzling-davinci-m5j9me`;
  * worktree `/home/user/wt-2b` is on `claude/runtime-pf4bs-2b`, clean.
* Lesson: a breaker agent's cleanup once force-removed a builder worktree, losing uncommitted work. Brief review agents never to create or remove worktrees, and commit before starting them.
