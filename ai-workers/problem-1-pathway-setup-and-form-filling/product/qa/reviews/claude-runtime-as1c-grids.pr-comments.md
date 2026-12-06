# PR comments for the AS-1c parts 2-4 PR (branch claude/runtime-as1c-grids, stacked on #4993), for the Lead to post

Cloud runtime lane, 6 Dec, for Lead 32. Lanes never open a PR: the qa PR opener App opens the draft from `claude-runtime-as1c-grids.pr-body.md` (Depends-On: #4993). Post each line as its own comment, in order.

1. Reviewer line. Round 1 (Opus screen-reviewer, fresh context, 9b27373750) was Changes, with 2 Important and 2 Nits. Round 2 (diff-only, 9b27373750..ed88cc4205) was Approve: 0 Important, 1 Nit (`product/screens/AS-1c/review-parts-2-4.md`). The Nit is answered, not fixed: C2's condition check also matches a number in the row's points cell, so one band (spouse language CLB 4 → 5) can move unseen. The data is right, and the reviewer checked it by hand and by mutation. Narrowing the check would mean a new head and a third round, so it goes with Question 3's follow-up row. ed88cc4205 is the reviewed head; the one commit after it adds only these records (review-parts-2-4.md and this file). If ready-opener needs the exact head, the Lead posts the Approve with the head shown on the PR, after checking that only these two files changed:

Reviewer: Approve ed88cc42055e6e732187c3f54f2cde3f2fd647b9

2. Evidence line:

AS-1c parts 2-4, 6 Dec, runtime lane (isolated copies only, live AI off, US$0):
- check_as1c_express_entry_cited 25/25 on an isolated copy (C1-C6: every row cited word for word, values and condition numbers in their quotes, three hand-worked profiles FSW 70/78/32 and CRS 469/390/711, education missing gives Possibly eligible, the generator's files, listAssessable() and two loads giving one release).
- j_106 10/11 on two fresh copies, twice before and twice after round 1's fixes: W0-W4 pass, W5 waits on CS-106c.
- Regression, each exit 0: as2d1 56/56, as2d2 65/65, as1g 67/67, as1x 22/22, as1m 52/52, as1s 34/34, as2a 74/74, j_107 23/23.
- typecheck: no new errors. graph --check 0; count-any 413 = base.

3. Hand-over line:

Hand-over: AS-1c parts 2-4 on claude/runtime-as1c-grids (stacked on #4993), reviewed head ed88cc42055e6e732187c3f54f2cde3f2fd647b9. State: Express Entry's FSW gates and the FSW and CRS grids are cited from canada.ca (reads of 5 and 6 Dec through the web-fetch tool) and released as assessment only by tests/runtime/setup_express_entry.ts; review round 2 Approve. Next steps: #4993 merges, this draft becomes ready, and the Lead answers Questions 1-5 in the PR body. Question 1 is whether the fetch-tool read stands until the Mac's browser read confirms it. R1.106 then waits only on CS-106c (j_106 W5).

## Round 3, 6 Dec 00:4x UTC (after the PR went ready)

CI's `types` check failed on 99de846631 with TS2339 at tests/check_as1c_express_entry_cited.ts:173: the band type in C2's loop lacked `when`. My earlier local type check had run before round 1's fixes. Fixed in 9baf7e2458, a one-line type annotation; typecheck.mjs then reported no new errors (15 known), and check_as1c pure was 22/22. The same reviewer did a diff-only round 3 on 99de846631..9baf7e2458: Approve, 0 findings (`screens/AS-1c/review-parts-2-4.md`). REVIEW.md §6 makes this round 3, so it needs the Lead's line first. After 9baf7e2458 there are only records (review-parts-2-4.md and this file). If ready-opener needs the exact head, post the Approve with the head shown on the PR. Lines to post, in order:

Lead allows round 3: CI's types check found a one-line TS2339 in the AS-1c check after round 2's Approve; the fix is a type annotation only.

Reviewer: Approve 9baf7e24580df832c56d6e3a92aaf2260f73acd7
