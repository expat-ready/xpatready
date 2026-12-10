Comments to post on R1.52-F3b's draft PR (#6248), in order (body: claude-runtime-move-from.pr-body.md). Gate lines (Reviewer: …), `ready` and the `review: approved` label are the Lead's to post (lane-rest-guard.py refuses them from a lane).

1. Reviewer: Approve ab99288d5bcf1bbc76a6cb34837ae1d894c68ddf
   (round 1, fresh screen-reviewer: Approve, 0 Important, 1 Nit, 0 Pre-existing; report claude-runtime-move-from.review.md. It re-ran both suites on this head (pf19mi 147/0, refile browser 21/21) and the mutation (guards removed: pf19mi F3b red, refile browser M2 and U3 red). No breaker: no screen, money, permission or schema change (an additive optional body field). Commits after ab99288d add only records: the review report and this file.)

2. Then: `gh pr ready 6248` and the label `review: approved` (Lead).

3. Follow-up for the Lead (not blocking; reviewer Nit 1): `api/src/platform/MODULE.rows/PF-19mi-3.md:1` still documents `/move {record}` and `.unfile(ctx, emailId)`; add `from?` to both in the next runtime PR that touches the mailbox (carrying it here would need a new review round).

4. Reviewer: Approve 3fba184e830b43e210f4f56544004b8a91033166
   (round 2, on the diff since ab99288d: the CI fix for `check_pf28_inputs` (`unfile missing → 404`): Un-file's `from` moved to the query. Approve, 0 Important, 1 Nit (H1's labels in check_pf19mi_inbound.ts:920/924 still say "the body" for Un-file: carried with Nit 1 to the next mailbox PR). The reviewer re-ran pf19mi 147/0, pf28 52/52, refile browser 21/21, and a mutation (both-or-neither rule off → F3b 422 line red). Commits after 3fba184e add only records.)
   Then the label `review: approved` again (the push after the first label needs it, P-318).
