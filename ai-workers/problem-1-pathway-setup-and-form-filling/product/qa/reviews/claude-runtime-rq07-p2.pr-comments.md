# PR comments for RQ-07-P2 (branch claude/runtime-rq07-p2): the Lead acts on these

The lane does not mark a PR ready or label it (P-911); these are left for the Lead. The lane posts the round lines as PR comments once the qa PR opener has opened the PR (its runs were queued on GitHub at 05:25 UTC, 13 Dec).

**Round lines, in order:**
1. `Reviewer: Changes 1ad35fddaa389c1ecf8f372fc0cefbf75cae30c0` (round 1: reviewer Changes, 2 Important (I-1, I-2), 3 Nit, 1 Pre-existing; breaker (permissions) Approve, 0 Blocker, 0 Major, 3 Minor; all answered in 8f3736900a, PR body "Review round 1").
2. `Reviewer: Approve 8f3736900a86f1667756511838d09dd8d06a206a` (round 2, diff 1ad35fddaa..8f3736900a: 0 Important, 2 Nit, N-4 and N-5, answered in the body).
3. `Fresh reviewer: Approve 5cdf72f54205983f67d9bda297da3e9b233ea17f` (REVIEW.md §6: after round 2's Approve the typecheck found TS2835 in `case-links-rule.ts`; the one-line fix made a new head, and a third round needs the Lead's line, so a fresh reviewer reviewed the whole head: 0 Important, 2 Nit (F-1 a detached doc comment in contracts/runtime.ts; F-2 the preset is dropped without a word when the client's "Open a case?" offer waits or the page reloads), 1 Pre-existing (P-1 `/api/demo/status` 403). Staged in `claude-runtime-rq07-p2.approve` (P-964).

**Ready for label:** the head adds only files under `product/qa/reviews/` and `product/screens/` (records) on top of the approved 5cdf72f54205983f67d9bda297da3e9b233ea17f (`git diff 5cdf72f54205983f67d9bda297da3e9b233ea17f..HEAD --stat`).

**Left for the Lead, in order:**
1. Mark ready and add `review: approved` (P-312, P-317), once the qa PR opener has opened the draft.
2. The PR body's Questions 1-4 (the source case's client; module-cards.py failing on main; the other end's words; `Completes: R1.3` or not).
3. Nits F-1 and F-2 (fresh reviewer) and N-4, N-5 (round 2): recommendation, one small follow-up Minor row for F-2 (a line "The link to C-… could not be kept: open a case from the offer first") and N-5; F-1 and N-4 can ride with it.
