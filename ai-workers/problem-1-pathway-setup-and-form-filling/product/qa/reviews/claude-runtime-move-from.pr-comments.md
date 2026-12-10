Comments to post on R1.52-F3b's draft PR (#6248), in order (body: claude-runtime-move-from.pr-body.md). Gate lines (Reviewer: …), `ready` and the `review: approved` label are the Lead's to post (lane-rest-guard.py refuses them from a lane).

1. Reviewer: Approve ab99288d5bcf1bbc76a6cb34837ae1d894c68ddf
   (round 1, fresh screen-reviewer: Approve, 0 Important, 1 Nit, 0 Pre-existing; report claude-runtime-move-from.review.md. It re-ran both suites on this head (pf19mi 147/0, refile browser 21/21) and the mutation (guards removed: pf19mi F3b red, refile browser M2 and U3 red). No breaker: no screen, money, permission or schema change (an additive optional body field). Commits after ab99288d add only records: the review report and this file.)

2. Then: `gh pr ready 6248` and the label `review: approved` (Lead).

3. Follow-up for the Lead (not blocking; reviewer Nit 1): `api/src/platform/MODULE.rows/PF-19mi-3.md:1` still documents `/move {record}` and `.unfile(ctx, emailId)`; add `from?` to both in the next runtime PR that touches the mailbox (carrying it here would need a new review round).
