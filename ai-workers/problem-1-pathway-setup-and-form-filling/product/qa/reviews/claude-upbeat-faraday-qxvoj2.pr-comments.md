# PR #6758 (QA439-DECIDERS-FIRST): lines for the Lead to post (P-911)

The P-911 hook refused this lane's own post of the line below ("the body holds gate line(s) the Lead posts, not a lane"), so it is kept here for the Lead to post.

Comment 1: the review line. Context: round 1 was Changes on 49e3b537c6 and round 2 was Block on 35d9b8e3ba; both are on the PR. A fresh reviewer then reviewed the whole head (REVIEW.md §6) and found 0 Important. Its 2 Nits are test-only and are kept as follow-ups:
- F-N1: the screens' `-1` has no test of its own.
- F-N2: the tests' copies of the order differ from the page only in edge cases.

The review is in product/screens/QA-439-question-order/review.md.

Fresh reviewer: Approve 3fa42bd43e33a24c83d17978ced6f596f8c6dbbe

The fresh reviewer read the diff 444f5880f9..3fa42bd43e and confirmed that it holds only records (the PR body and review.md), no code or test. The commit after 3fa42bd43e adds only this file. If the label guard needs the Approve to name that newer head, say so here and the lane will ask the fresh reviewer for a records-only confirmation of it.

Next, for the Lead: mark the PR ready (`gh pr ready 6758`), then add the label "review: approved".

Rows still needed (from the reviews; not changed here):
- each person's sex-identifier questions are asked before the application's "Is this a request…" (round 1, P2);
- "About the application" starts with a part called "Personal details" that holds the application's own questions (fresh reviewer, F-P1);
- `/api/demo/status` returns 403 on every client load (round 1, P1).

## Comment 2 (13 Dec, after the full check's part 4 failure; posted by the Lead)

The full check on 65dc08690a failed in part 4: `check_bk16_family_forms_api.ts` gave 21/30. The fix is a re-capture of the BK-16 fixture (PR body item 10). The fresh reviewer then read `git diff 65dc08690a..28a4272964` and found 0 Important:
- each of the four releases has one moved placement (person.full_name into personal_details) and new hashes;
- the check gives 30/30 on a fresh copy;
- with the old fixture put back, it fails 21/30, as CI did.

The P-911 hook refused this lane's own post of the line below.

Reviewer: Approve 28a4272964673d311379febf943860c9d7d30442

The commit after 28a4272964 adds only this section, which is a records file and no code.
