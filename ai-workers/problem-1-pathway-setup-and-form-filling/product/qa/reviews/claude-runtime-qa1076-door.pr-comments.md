<!-- QA1076-DOOR (branch claude/runtime-qa1076-door, PR #6632): lines for the qa PR opener, Lead 11 or the Founder desk to post, each as its own PR comment, in this order. A lane may post only plain comments (hook P-911), so the gate line, ready and the label are staged here. -->

1. Review rounds: round 1 on 6b62b3172eadc81bf4597b4ae546836bbfbed583. The reviewer approved (0 Important, 1 Nit, 1 Pre-existing), and the breaker (permissions) approved (0 Blocker or Major, 1 Minor). The lane posted round 1's line on the PR. The breaker's Minor 1 was fixed in 3d5cc7758fed82202b0da5736ef6377f4410fd83; the reviewer's Nit 2 is the new check line 5. Round 2 was diff only (6b62b3172e..3d5cc7758f): the reviewer approved with 0 Important, 0 Nit, 0 Pre-existing, and re-ran the check (16/16) and check_csw3_firm_scope (166/166) on its own copy. Every commit after 3d5cc7758f is records only (product/qa/reviews/claude-runtime-qa1076-door.*). Check that `git diff 3d5cc7758fed82202b0da5736ef6377f4410fd83..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Question for the tech lead: #6564 (IJ-3, labelled) also edits `api/src/features/case-firm-door.ts`, in `sessionPerson`, `staffSessionRequired` and their import line. This PR changes `doorFirm`, `DoorLookups` and `dbLookups`. The reviewer's trial merge of #6564's branch into 6b62b3172e was clean. Recommendation: either order, no baton hand-over.

3. Question for the tech lead (the reviewer's left-out work): for a client with cases in two firms, `/api/runtime/documents/:id*` and `/api/runtime/clients/:id*` still fall back to the client's firms and answer 409. GJ11 does not reach them, and the row names items and filings only. Recommendation: a small follow-up row, built the same way (a definer lookup per path, limited to the client's own firms), if a pack meets it. Also the leak inside one firm, which was there before this PR (an existing id gets 403, a made-up one 404, because the handlers look up before the role check). The reviewer suggests `mayReach(actor, "officer")` before the lookup.

4. Question for the tech lead: R1.82. No `Completes:` line is in the body, because this row is one part of the item. GJ11 now passes on one copy in both orders, and gj-packs.json's `passing` flag is qa's to set. Recommendation: qa sets GJ11 passing (with `passedOn`) after the merge, then `Completes: R1.82` goes on the item's last PR.

Then: `gh pr ready 6632`, and the label `review: approved`.
