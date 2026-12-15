# PR comments for branch claude/runtime-se2-front-office (SE-2, #6896) — the Lead posts these (a lane may not, P-911)

Change 1 (title): set the PR title to the body file's `Title:` line, "migration: runtime: SE-2 — …" (the PR adds a migration).

Change 2 (body): replace the PR body with `product/qa/reviews/claude-runtime-se2-front-office.pr-body.md` (without its `Title:` line).

Comment 1 (review line, round 1):

Reviewer: Block 38a2e92edc05c338a06f80fb4e7211fb8f7b8fba

Comment 2 (review line, round 2):

Reviewer: Block c30fc2a92b5f6fc09a6b9c253b66825a5f6baa6b

Comment 3 (review line, round 3, diff-only on the merge-main head; review Changes, breaker Changes):

Reviewer: Changes d48d729d95d419e6111bdc6c65d6f1a7f4b672f4

Comment 4 (review line, round 4, the last; diff-only d48d729d..13a06051 on the picker's session fix; review Approve, breaker Approve, no Blocker or Major):

Reviewer: Approve 13a06051ef1e60ef8552cc45d3ab293bbf693a11

Note: the only commit after 13a06051ef is this lane's reviews-file update (this file and the PR body file under product/qa/reviews/, no app code).

Change 3 (after Comment 4): mark #6896 ready for review and add its merge label. A lane's `ready_for_review` call was refused by hook P-911 ("is not one of the two allowed paths").

Round 5 (15 Dec, Lead 3's resume): main merged again (77d358ae2), the migration re-dated to `20261215110000_audit__se2_front_office_actor`, `check_bk4a_browser.cjs` fixed for the sixth "More people" card, breaker Approve on roles (02c36c0141). The fresh whole-head reviewer runs on the commit that adds this note; its line `Reviewer: Approve <full sha>` (or Fresh reviewer: …) is in the lane's hand-over comment and message, with no commit after it. Then Change 3 again: ready for review and the merge label.

Round 6 (15 Dec, Lead 3 allows round 6): pr-suites' five red parts on bb0d121c fixed in the suites (usage lines ×2, FO-7t holders with user-F by the catalogue, FO-1b counts from firms.json, pff3 picks a one-grant person: it failed alone too). The fresh exact-head review runs on the commit that adds this note; its `Reviewer: Approve <full sha>` line is in the lane's hand-over comment, no commit after it.
