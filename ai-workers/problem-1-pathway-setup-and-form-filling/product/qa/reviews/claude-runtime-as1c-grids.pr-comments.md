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

## Round 4, 6 Dec 00:5x UTC (Copilot's review on #5296)

Copilot found 7 issues on 31cea79bea. Five are fixed in 6d79b1ced6:
- the stale grid: a grid is skipped only when its hash matches the file's, with a new C6 fail case;
- the 10-year window and the primary occupation, the Canadian credential, and the job-offer funds exemption, all quoted from a fourth read of the FSW page (6 Dec);
- the work gate now reads a yes/no fact for the cited minimum experience.

Two are Questions 6 and 7 in the PR body: facts that only the grids use, and the taxonomy. Each thread has a reply.

The same reviewer did a diff-only round 4 on 31cea79bea..6d79b1ced6 and approved head e6b4c5d552, which adds only PR-body lines (`screens/AS-1c/review-parts-2-4.md`): 0 Important, 2 Nits. The Nits are answered, not fixed. 4.1: the C6 refusal match reads the message ("Waits for a release"), not the code. 4.2: a malformed grid file now throws before the door. That only happens if the generated file is broken, and C5 (`--check`) catches it first.

Evidence:
- check_as1c: 26/26 on a fresh copy (:4437), and again on a rerun of the same copy; 22/22 pure.
- j_106: 10/11 twice on fresh copies. W5 is CS-106c's, and CI shows the same on e6b4c5d552.
- typecheck: no new errors. count-any: 413. generator --check: 0.

After e6b4c5d552 there are only records (review-parts-2-4.md and this file). REVIEW.md §6 needs the Lead's line for this round. If ready-opener needs the exact head, post the Approve with the head shown on the PR.

Lines to post, in order:

Lead allows round 3: round 4 answers Copilot's review on #5296 (stale-grid hash check, three citations from a fourth read, the work gate's yes/no fact); diff-only review, 0 Important.

Reviewer: Approve e6b4c5d5527d1aa656eb36d9773a53ae26103cf4

## Round 4, restaged after a merge of main (6 Dec 01:3x UTC, Lead 34 on #5296)

Lead 34 asked for a merge of main: main had broken pr-suites part 7 through tests/qa/qa_r118_part2_walk.ts, and its fix is #5307 at 80e9147a9e. 2c666c6a528eb1e48ae1429f12c9d8ea3a9e9dfd is that merge and nothing else. Compared with e6b4c5d552, the branch's own files are unchanged (`git diff e6b4c5d552 2c666c6a528eb1e48ae1429f12c9d8ea3a9e9dfd` over the branch's files is empty). migration-slots: PASS. After the merge, check_as1c pure gives 22/22 and check_launch_options 30/30. Only records follow 2c666c6a528eb1e48ae1429f12c9d8ea3a9e9dfd (this file).

Lines to post, in order:

Lead allows round 3: round 4 answers Copilot's review on #5296 (stale-grid hash check, three citations from a fourth read, the work gate's yes/no fact); diff-only review, 0 Important; then a pure merge of main (Lead 34).

Reviewer: Approve 2c666c6a528eb1e48ae1429f12c9d8ea3a9e9dfd

## Round 5, 6 Dec 02:0x UTC (pr-suites part 1: B164)

pr-suites part 1 on 891403a5d9 failed B164 (check_b164_no_engine_keys.ts). It reported "grid.with_spouse" as a combination key in four places, all from AS-1x's code (this branch is stacked on #4993). The fix belongs to AS-1x: b94f574b3f on claude/runtime-as1x, test file only. "grid" joins NOT_KEYS, and ee.fsw is still caught. That fix was reviewed diff-only in AS-1x's round 5 (Approve, 0 Important) and pushed to #4993 at a59ec44fda.

57d71161b249a9dd96f059199f634351f8df3b98 merges claude/runtime-as1x into this branch and carries nothing else: the B164 file plus AS-1x's records. B164 gives 68/68 here. This PR's own files are unchanged since e6b4c5d552. Only records follow 57d71161b249a9dd96f059199f634351f8df3b98.

Lines to post, in order:

Lead allows round 3: round 5 is a merge of #4993's B164 fix (test file only, reviewed there); this PR's own files are unchanged since e6b4c5d552.

Reviewer: Approve 57d71161b249a9dd96f059199f634351f8df3b98

## Round 6, 6 Dec 07:0x UTC (main moved: CS-106c and a migration clash; Lead 37)

The fast job on 7de6a37409 failed migration slots: main took 20261205223000 and 20261205230000. #4993's lane re-stamped AS-1x's migration to 20261206062600 (487e0eb16a). Main's CS-106c test then failed 44/45 with AS-1x merged, because its "scores it carried" line had passed only on empty lists. The fix went to #4993 (fbc64c20b2, round 7 there, Approve, 0 Important).

59811a395e582e39821de697b69a20aa553bb825 merges claude/runtime-as1x into this branch (its re-stamp, a merge of main, the CS-106c fix and records) and carries nothing else. This PR's own files are unchanged since e6b4c5d552.

Evidence:
- check_cs106c: 46/46 on a fresh copy.
- check_as1x 22/22; check_as1c 26/26.
- j_106: 11/11 twice on fresh copies. W5 is now green, because CS-106c is on main.
- migration-slots: PASS. typecheck: no new errors.
- If check_pf117_deactivate_handover is red (500 staff_domains_unreadable), that is main's QA-887 (Lead 37): no change here.

Only records follow 59811a395e582e39821de697b69a20aa553bb825.

Lines to post, in order:

Lead allows round 3: round 6 merges #4993's re-stamp and CS-106c test fix (reviewed there as round 7); this PR's own files are unchanged since e6b4c5d552.

Reviewer: Approve 59811a395e582e39821de697b69a20aa553bb825

## Round 7, 6 Dec 07:4x UTC (merge of main for QA-887, Lead 38, P-933)

f02707da1d037ff393276fb8deb0f893a8958ba5 merges origin/main to bring in #5389, the QA-887 fix: staff.ts, check_pf117_deactivate_handover.ts, the QA-887 row in qa/BUGS.md, and #5389's records. There was no conflict. This PR's own files are unchanged by it: `git diff f02707da1d037ff393276fb8deb0f893a8958ba5^1 f02707da1d037ff393276fb8deb0f893a8958ba5` over the branch's 31 files is empty. Merge-only, diff-only review: Approve, 0 findings (screens/AS-1c/review-parts-2-4.md, "Round 7 (merge-only)"). migration-slots: PASS. Only records follow f02707da1d037ff393276fb8deb0f893a8958ba5.

Lines to post, in order:

Lead allows round 3: round 7 is a merge of main for QA-887's fix (#5389), allowed by Lead 38 (P-933); merge-only review, 0 findings.

Reviewer: Approve f02707da1d037ff393276fb8deb0f893a8958ba5

## Round 8, 6 Dec 09:1x UTC (takeover, diff-only; Lead 38)

A new lane took over and found nothing red. On 886e7a5d409fafdd25d4cc3778ec116cd24e2b36 every check is green, including walk j_106 and pr-suites. The merge waits only on Mergify's depends-on rule for #4993, which is still a draft and is ahead at 93353e1c75.

Main merges with no conflict, so main was not merged again (P-270). Local runs on fresh copies: j_106 11/11, check_as1c 26/26, check_as1x 22/22, check_cs106c 46/46, migration-slots PASS. Diff-only review: Approve, 0 findings (screens/AS-1c/review-parts-2-4.md, "Round 8").

These lines replace the round 6 and round 7 lines above, which were not posted. Only records follow 886e7a5d409fafdd25d4cc3778ec116cd24e2b36.

Lines to post, in order:

Lead allows round 3: rounds 6-8 carry #4993's re-stamp and CS-106c test fix (reviewed there) and a merge of main for QA-887 (#5389, P-933); this PR's own files are unchanged since e6b4c5d552; diff-only review, 0 findings.

Reviewer: Approve 886e7a5d409fafdd25d4cc3778ec116cd24e2b36

## Round 9, 6 Dec 10:3x UTC (Lead 39: walk j_106 red on #4993 alone)

**Finding: j_106 passes only with AS-1c's data, so it cannot pass on #4993 alone.**

`walk j_106` on #4993's head 93353e1c75 (job 146030485364) gives 5/10:
- W0 passes, and so does W5 (CS-106c, on main).
- W1-W4 fail. Each one names its own gap as missing AS-1c:
  - W1: `"assessable":[]`, `"grids":"none"`;
  - W2 and W3: "no Express Entry release to assess (AS-1c)";
  - W4: Express Entry is not among the lead's assessable programs.

The walk is main's own file (tests/journeys/j_106.ts); #4993 does not touch it. Its W1-W4 need AS-1c's cited FSW and CRS grids and the Express Entry release, which only #5296 adds. On #5296, which holds AS-1x plus AS-1c, j_106 is 11/11 in CI and locally. Changing the walk to pass without AS-1c would hide a real gap (P-405), so no fix was made.

**#5296 now holds every #4993 commit.** 1a5bd82601c58fb2fad1f78e7fc69c8370de8751 merges origin/claude/runtime-as1x at 93353e1c75. That merge is records only: claude-runtime-as1x.handover.md, its pr-comments.md and screens/AS-1x/review.md, +24 lines, with no conflict. Before it, the two branches had no difference in #4993's 13 code and test files. `git merge-base --is-ancestor 93353e1c75 1a5bd82601c58fb2fad1f78e7fc69c8370de8751` is true.

**Proposal for the Lead:** merge #5296 alone, and close #4993 as included.
1. Remove the line `Depends-On: #4993` from #5296's body. It is the only Mergify protection still blocking #5296.
2. Post the lines below. Records follow 886e7a5d40, the head that was reviewed: round 8, and #4993's own already-reviewed records (AS-1x round 8, Approve).
3. When #5296 merges, close #4993 with: "Included in #5296 (every commit is an ancestor of its head); AS-1x was reviewed and approved here, rounds 1-8."

Lines to post on #5296, in order (these replace round 8's):

Lead allows round 3: rounds 6-9 carry #4993's re-stamp, CS-106c test fix and records (reviewed there), and a merge of main for QA-887 (#5389, P-933); this PR's own files are unchanged since e6b4c5d552; diff-only review, 0 findings.

Reviewer: Approve 886e7a5d409fafdd25d4cc3778ec116cd24e2b36
